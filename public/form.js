// Step Further holiday support form.
// Set the Turnstile site key before launch. The secret stays on the Worker.
// POST /api/ticket JSON:
//   { persona, category, email, first_name, last_name, phone?, issue_detail, "cf-turnstile-response" }
// Success: { "ok": true, "reference": "..." }
// Failure: { "ok": false, "error": "validation|verify|rate_limited|unavailable|closed", "fields": { "email": "..." } }

const TURNSTILE_SITE_KEY = "";
const SUBMIT_URL = "/api/ticket";
const PARENT_ORIGINS = [
  "https://stepupstepfurther.org",
  "https://www.stepupstepfurther.org",
  "https://stepfurtherstg.wpenginepowered.com",
  "https://staging.stepupstepfurther.org",
  "https://nationalta1stg.wpenginepowered.com",
  "https://nationalta1stg.wpengine.com"
];

const ERRORS = {
  verify: "We couldn't verify this submission. Please try again.",
  rate_limited: "You've sent several requests. Please wait a minute and try again.",
  unavailable: "We couldn't submit your request. Please try again in a few minutes.",
  closed: "This form is only available January 1–3, 2027.",
  validation: "Please check the form and try again."
};

const embedded = window.parent !== window;
if (embedded) document.documentElement.classList.add("sf-embedded");

const surveyJson = {
  title: "Step Further Support Request",
  description: "Our engagement center is currently closed. Please submit your question or issue below and our team will follow up with you.",
  showQuestionNumbers: "off",
  completeText: "Submit Ticket",
  completedHtml: "<h2>Thank you for reaching out.</h2><p>Your ticket has been received and our team will review it as soon as possible.</p>",
  pages: [
    {
      name: "support_ticket_page",
      elements: [
        {
          type: "dropdown",
          name: "persona",
          title: "What is your role as it relates to this question or issue?",
          isRequired: true,
          placeholder: "Select your role...",
          choices: [
            "Parent / Guardian",
            "Public School, Charter School or District",
            "Private School or Network",
            "Business/Non-Profit Partner",
            "Donor",
            "Current SUFS Provider or Potential Provider",
            "Other"
          ]
        },
        {
          type: "radiogroup",
          name: "category",
          title: "Which category best describes your type of issue or question?",
          isRequired: true,
          choices: [
            "I have a question about donations",
            "I am having a technical issue when making my donation",
            "Something else"
          ]
        },
        {
          type: "text",
          name: "email",
          title: "Email Address",
          inputType: "email",
          isRequired: true,
          maxLength: 254,
          autocomplete: "email",
          validators: [
            {
              type: "email",
              text: "Please enter a valid email address."
            }
          ]
        },
        {
          type: "text",
          name: "first_name",
          title: "First Name",
          isRequired: true,
          maxLength: 60,
          autocomplete: "given-name"
        },
        {
          type: "text",
          name: "last_name",
          title: "Last Name",
          isRequired: true,
          maxLength: 60,
          autocomplete: "family-name",
          startWithNewLine: false
        },
        {
          type: "text",
          name: "phone",
          title: "Phone Number",
          inputType: "tel",
          isRequired: false,
          maxLength: 30,
          autocomplete: "tel"
        },
        {
          type: "comment",
          name: "issue_detail",
          title: "Issue / Question Detail",
          isRequired: true,
          maxLength: 4000,
          rows: 5,
          autoGrow: true,
          placeholder: "Please describe your question or issue in detail..."
        },
        {
          type: "html",
          name: "verification",
          titleLocation: "hidden",
          html: "<div id=\"sf-turnstile\"></div>"
        }
      ]
    }
  ]
};

Survey.settings.showMaxLengthIndicator = false;

const survey = new Survey.Model(surveyJson);
survey.focusFirstQuestionAutomatic = false;
if (embedded) {
  survey.widthMode = "responsive";
  const issue = survey.getQuestionByName("issue_detail");
  if (issue) issue.rows = 3;
}
survey.applyTheme({
  isPanelless: embedded,
  cssVariables: {
    "--sjs2-color-utility-surface-survey": "#ffffff",
    "--sjs2-base-unit-radius": "2px",
    "--sjs2-typography-font-family-text": "Arial, \"Helvetica Neue\", Helvetica, sans-serif",
    "--sjs2-color-fg-basic-primary": "#222b40",
    "--sjs2-color-component-question-default-title": "#19284d",
    "--sjs2-color-component-survey-header-default-title": "#19284d",
    "--sjs2-color-project-brand-600": "#e31837",
    "--sjs2-palette-red-600": "#e31837",
    "--sjs2-color-component-action-neutral-primary-default-bg": "#e31837",
    "--sjs2-color-component-action-neutral-primary-hovered-bg": "#c4122d",
    "--sjs2-color-component-action-neutral-primary-default-label": "#ffffff",
    "--sjs2-color-component-action-neutral-primary-hovered-label": "#ffffff"
  }
});

if (!TURNSTILE_SITE_KEY) {
  const verification = survey.getQuestionByName("verification");
  if (verification) verification.visible = false;
}

let turnstileWidgetId = null;
let submitting = false;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parentOrigin() {
  try {
    const origin = new URL(document.referrer).origin;
    return PARENT_ORIGINS.indexOf(origin) === -1 ? "" : origin;
  } catch (error) {
    return "";
  }
}

function reportHeight() {
  const origin = parentOrigin();
  if (!origin || window.parent === window) return;
  const height = Math.ceil(document.documentElement.scrollHeight);
  window.parent.postMessage({ type: "sf-form-height", height: height }, origin);
}

function resetTurnstile() {
  if (window.turnstile && turnstileWidgetId !== null) {
    window.turnstile.reset(turnstileWidgetId);
  }
}

function turnstileToken() {
  if (!window.turnstile || turnstileWidgetId === null) return "";
  return window.turnstile.getResponse(turnstileWidgetId) || "";
}

function loadTurnstile() {
  if (!TURNSTILE_SITE_KEY) return;
  window.sfTurnstileReady = function () {
    const slot = document.getElementById("sf-turnstile");
    if (!slot || turnstileWidgetId !== null) return;
    turnstileWidgetId = window.turnstile.render(slot, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: "light",
      callback: reportHeight
    });
    reportHeight();
  };
  const script = document.createElement("script");
  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=sfTurnstileReady";
  script.async = true;
  document.head.appendChild(script);
}

function payload() {
  const data = Object.assign({}, survey.data);
  delete data.verification;
  if (!data.phone) delete data.phone;
  data["cf-turnstile-response"] = turnstileToken();
  return data;
}

function applyFieldErrors(fields) {
  if (!fields) return;
  Object.keys(fields).forEach(function (name) {
    const question = survey.getQuestionByName(name);
    if (question) question.addError(escapeHtml(fields[name]));
  });
}

survey.onCompleting.add(async function (sender, options) {
  if (submitting) {
    options.allow = false;
    return;
  }

  if (TURNSTILE_SITE_KEY && !turnstileToken()) {
    options.allow = false;
    options.message = "Please complete the verification and try again.";
    return;
  }

  submitting = true;
  try {
    const response = await fetch(SUBMIT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload())
    });
    let body = {};
    try {
      body = await response.json();
    } catch (error) {
      body = {};
    }

    if (!response.ok || body.ok === false) {
      options.allow = false;
      const code = response.status === 429 ? "rate_limited" : body.error;
      options.message = ERRORS[code] || ERRORS.unavailable;
      applyFieldErrors(body.fields);
      resetTurnstile();
      submitting = false;
      reportHeight();
      return;
    }

    if (body.reference) {
      sender.completedHtml +=
        "<p class=\"sf-reference\">Reference: " + escapeHtml(body.reference) + "</p>";
    }
  } catch (error) {
    options.allow = false;
    options.message = ERRORS.unavailable;
    resetTurnstile();
    submitting = false;
    reportHeight();
  }
});

survey.onAfterRenderSurvey.add(function () {
  reportHeight();
  loadTurnstile();
});

survey.onResize.add(reportHeight);

document.addEventListener("DOMContentLoaded", function () {
  survey.render(document.getElementById("surveyContainer"));
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(reportHeight);
    observer.observe(document.body);
  }
});
