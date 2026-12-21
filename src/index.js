import {
  ZENDESK_FIELD_IDS,
  buildZendeskTicket,
  referenceCode,
  validateTicket,
  windowStatus
} from "./ticket.js";

const MAX_BODY_BYTES = 16 * 1024;
const MAX_TURNSTILE_TOKEN = 2048;

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store"
};

function respond(request, started, status, body, details) {
  const line = JSON.stringify({
    outcome: details.outcome,
    http_status: status,
    duration_ms: Date.now() - started,
    cf_ray: request.headers.get("cf-ray") || undefined,
    colo: request.cf && request.cf.colo,
    reference: details.reference,
    persona: details.persona,
    category: details.category,
    has_phone: details.has_phone,
    issue_chars: details.issue_chars,
    zendesk_status: details.zendesk_status,
    zendesk_error: details.zendesk_error,
    zendesk_detail_keys: details.zendesk_detail_keys,
    config_problem: details.config_problem,
    zendesk_field_ids: details.zendesk_field_ids,
    ticket_id: details.ticket_id,
    turnstile_errors: details.turnstile_errors
  });
  if (status >= 500) console.error(line);
  else console.log(line);
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function turnstileEnabled(env) {
  return env.TURNSTILE_ENABLED === "true";
}

function configProblem(env) {
  if (!env.ZENDESK_CLIENT_ID || !env.ZENDESK_CLIENT_SECRET) return "secrets";
  if (turnstileEnabled(env) && !env.TURNSTILE_SECRET_KEY) return "secrets";
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(env.ZENDESK_SUBDOMAIN || "")) {
    return "subdomain";
  }
  return "";
}

async function readBody(request) {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return { error: "too_large" };
  const buffer = await request.arrayBuffer();
  if (buffer.byteLength > MAX_BODY_BYTES) return { error: "too_large" };
  return { text: new TextDecoder().decode(buffer) };
}

async function verifyTurnstile(env, token, remoteIp) {
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      secret: env.TURNSTILE_SECRET_KEY,
      response: token,
      remoteip: remoteIp || undefined
    })
  });
  let result;
  try {
    result = await response.json();
  } catch {
    return { ok: false, unavailable: true, errors: ["non_json"] };
  }
  if (result.success !== true) {
    const errors = Array.isArray(result["error-codes"])
      ? result["error-codes"].filter((code) => typeof code === "string").slice(0, 8)
      : [];
    return { ok: false, errors };
  }
  return { ok: true };
}

async function zendeskError(response) {
  let data;
  try {
    data = await response.json();
  } catch {
    return { error: "non_json" };
  }
  const details = data && data.details && typeof data.details === "object" ? Object.keys(data.details) : [];
  return {
    error: data && typeof data.error === "string" ? data.error : "unknown",
    detail_keys: details
  };
}

async function getZendeskAccessToken(env) {
  const response = await fetch(`https://${env.ZENDESK_SUBDOMAIN}.zendesk.com/oauth/tokens`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json"
    },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: env.ZENDESK_CLIENT_ID,
      client_secret: env.ZENDESK_CLIENT_SECRET,
      scope: "tickets:write"
    })
  });
  if (!response.ok) {
    const failure = await zendeskError(response);
    return {
      ok: false,
      status: response.status,
      error: failure.error,
      detail_keys: failure.detail_keys
    };
  }
  let data;
  try {
    data = await response.json();
  } catch {
    return { ok: false, status: response.status, error: "non_json" };
  }
  if (!data || typeof data.access_token !== "string" || !data.access_token) {
    return { ok: false, status: response.status, error: "missing_token" };
  }
  return { ok: true, access_token: data.access_token };
}

async function createZendeskTicket(env, ticket, reference) {
  const token = await getZendeskAccessToken(env);
  if (!token.ok) return token;

  const payload = buildZendeskTicket(ticket, reference);
  const response = await fetch(`https://${env.ZENDESK_SUBDOMAIN}.zendesk.com/api/v2/tickets.json`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token.access_token}`,
      "content-type": "application/json",
      accept: "application/json"
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const failure = await zendeskError(response);
    return {
      ok: false,
      status: response.status,
      error: failure.error,
      detail_keys: failure.detail_keys
    };
  }
  let data;
  try {
    data = await response.json();
  } catch {
    return { ok: false, status: response.status, error: "non_json" };
  }
  const created = data && data.ticket;
  return {
    ok: true,
    status: response.status,
    ticket_id: created && created.id,
    ticket_status: created && created.status
  };
}

export default {
  async fetch(request, env) {
    const started = Date.now();
    const url = new URL(request.url);
    if (url.pathname !== "/api/ticket") {
      return respond(request, started, 404, { ok: false, error: "unavailable" }, { outcome: "unavailable" });
    }
    if (request.method !== "POST") {
      return respond(request, started, 405, { ok: false, error: "unavailable" }, { outcome: "unavailable" });
    }

    const contentType = (request.headers.get("content-type") || "").toLowerCase();
    if (!contentType.startsWith("application/json")) {
      return respond(request, started, 415, { ok: false, error: "validation" }, { outcome: "validation" });
    }

    const body = await readBody(request);
    if (body.error) {
      return respond(request, started, 413, { ok: false, error: "validation" }, { outcome: "validation" });
    }

    let input;
    try {
      input = JSON.parse(body.text);
    } catch {
      return respond(request, started, 400, { ok: false, error: "validation" }, { outcome: "validation" });
    }

    const validated = validateTicket(input);
    if (!validated.ok) {
      return respond(
        request,
        started,
        400,
        { ok: false, error: "validation", fields: validated.fields },
        { outcome: "validation" }
      );
    }

    const ticket = validated.ticket;
    const context = {
      persona: ticket.persona,
      category: ticket.category,
      has_phone: Boolean(ticket.phone),
      issue_chars: ticket.issue_detail.length
    };

    const limit = await env.TICKET_LIMITER.limit({
      key: request.headers.get("cf-connecting-ip") || "unknown"
    });
    if (!limit.success) {
      return respond(request, started, 429, { ok: false, error: "rate_limited" }, {
        outcome: "rate_limited",
        ...context
      });
    }

    const window = windowStatus(new Date(), {
      enforceWindow: env.ENFORCE_WINDOW,
      timeZone: env.FORM_TIMEZONE,
      start: env.WINDOW_START,
      end: env.WINDOW_END
    });
    if (window.error) {
      return respond(request, started, 503, { ok: false, error: "unavailable" }, {
        outcome: "unavailable",
        ...context
      });
    }
    if (!window.open) {
      return respond(request, started, 403, { ok: false, error: "closed" }, {
        outcome: "closed",
        ...context
      });
    }

    const problem = configProblem(env);
    if (problem) {
      return respond(request, started, 503, { ok: false, error: "unavailable" }, {
        outcome: "unavailable",
        config_problem: problem,
        ...context
      });
    }

    if (turnstileEnabled(env)) {
      const token = typeof input["cf-turnstile-response"] === "string" ? input["cf-turnstile-response"] : "";
      if (!token || token.length > MAX_TURNSTILE_TOKEN) {
        return respond(request, started, 400, { ok: false, error: "verify" }, {
          outcome: "verify",
          ...context
        });
      }

      let turnstile;
      try {
        turnstile = await verifyTurnstile(env, token, request.headers.get("cf-connecting-ip"));
      } catch {
        return respond(request, started, 503, { ok: false, error: "unavailable" }, {
          outcome: "unavailable",
          ...context
        });
      }
      if (!turnstile.ok) {
        return respond(
          request,
          started,
          turnstile.unavailable ? 503 : 400,
          { ok: false, error: turnstile.unavailable ? "unavailable" : "verify" },
          {
            outcome: turnstile.unavailable ? "unavailable" : "verify",
            turnstile_errors: turnstile.errors,
            ...context
          }
        );
      }
    }

    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const reference = referenceCode(bytes);

    let created;
    try {
      created = await createZendeskTicket(env, ticket, reference);
    } catch {
      return respond(request, started, 503, { ok: false, error: "unavailable" }, {
        outcome: "unavailable",
        reference,
        zendesk_field_ids: ZENDESK_FIELD_IDS,
        ...context
      });
    }
    if (!created.ok) {
      return respond(request, started, 502, { ok: false, error: "unavailable" }, {
        outcome: "unavailable",
        reference,
        zendesk_status: created.status,
        zendesk_error: created.error,
        zendesk_detail_keys: created.detail_keys,
        zendesk_field_ids: ZENDESK_FIELD_IDS,
        ...context
      });
    }

    return respond(request, started, 200, { ok: true, reference }, {
      outcome: "created",
      reference,
      zendesk_status: created.status,
      ticket_id: created.ticket_id,
      zendesk_field_ids: ZENDESK_FIELD_IDS,
      ...context
    });
  }
};
