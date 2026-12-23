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
const LANG_KEY = "sf-form-lang";

function loc(en, es) {
  return { default: en, es: es };
}

const STRINGS = {
  en: {
    title: "Step Further Support Request",
    verify: "We couldn't verify this submission. Please try again.",
    rate_limited: "You've sent several requests. Please wait a minute and try again.",
    unavailable: "We couldn't submit your request. Please try again in a few minutes.",
    closed: "This form is only available January 1–3, 2027.",
    validation: "Please check the form and try again.",
    verification: "Please complete the verification and try again.",
    reference: "Reference:",
    fields: {
      persona: "Select your role.",
      category: "Select a category.",
      email: "Enter a valid email address.",
      first_name: "Enter your first name.",
      last_name: "Enter your last name.",
      phone: "Enter a valid phone number.",
      issue_detail: "Describe your question or issue."
    }
  },
  es: {
    title: "Solicitud de Soporte de Step Further",
    verify: "No pudimos verificar este envío. Inténtelo de nuevo.",
    rate_limited: "Ha enviado varias solicitudes. Espere un minuto e inténtelo de nuevo.",
    unavailable: "No pudimos enviar su solicitud. Inténtelo de nuevo en unos minutos.",
    closed: "Este formulario solo está disponible del 1 al 3 de enero de 2027.",
    validation: "Revise el formulario e inténtelo de nuevo.",
    verification: "Complete la verificación e inténtelo de nuevo.",
    reference: "Referencia:",
    fields: {
      persona: "Seleccione su función.",
      category: "Seleccione una categoría.",
      email: "Ingrese una dirección de correo electrónico válida.",
      first_name: "Ingrese su primer nombre.",
      last_name: "Ingrese su apellido.",
      phone: "Ingrese un número de teléfono válido.",
      issue_detail: "Describa su pregunta o problema."
    }
  }
};

const embedded = window.parent !== window;
if (embedded) document.documentElement.classList.add("sf-embedded");

let currentLang = "en";
let manualLang = false;

function normalizeLang(value) {
  const lang = String(value || "").trim().toLowerCase();
  if (lang === "es" || lang.indexOf("es-") === 0) return "es";
  if (lang === "en" || lang.indexOf("en-") === 0) return "en";
  return "";
}

function storedLang() {
  try {
    return normalizeLang(sessionStorage.getItem(LANG_KEY));
  } catch (error) {
    return "";
  }
}

function queryLang() {
  try {
    return normalizeLang(new URLSearchParams(window.location.search).get("lang"));
  } catch (error) {
    return "";
  }
}

function copy() {
  return STRINGS[currentLang] || STRINGS.en;
}

const surveyJson = {
  title: loc("Step Further Support Request", "Solicitud de Soporte de Step Further"),
  description: loc(
    "Our engagement center is currently closed. Please submit your question or issue below and our team will follow up with you.",
    "Nuestro centro de atención está cerrado en este momento. Envíe su pregunta o problema a continuación y nuestro equipo se comunicará con usted."
  ),
  showQuestionNumbers: "off",
  completeText: loc("Submit Ticket", "Enviar Ticket"),
  completedHtml: loc(
    "<h2>Thank you for reaching out.</h2><p>Your ticket has been received and our team will review it as soon as possible.</p>",
    "<h2>Gracias por comunicarse con nosotros.</h2><p>Su ticket ha sido recibido y nuestro equipo lo revisará lo antes posible.</p>"
  ),
  pages: [
    {
      name: "support_ticket_page",
      elements: [
        {
          type: "dropdown",
          name: "persona",
          title: loc(
            "What is your role as it relates to this question or issue?",
            "¿Cuál es su función en relación con esta pregunta o problema?"
          ),
          isRequired: true,
          requiredErrorText: loc("Response required.", "Seleccione su función."),
          placeholder: loc("Select your role...", "Seleccione su función..."),
          choices: [
            { value: "Parent / Guardian", text: loc("Parent / Guardian", "Padre/Guardián") },
            { value: "Public School, Charter School or District", text: loc("Public School, Charter School or District", "Escuela Pública, Escuela Chárter o Distrito") },
            { value: "Private School or Network", text: loc("Private School or Network", "Escuela Privada o Red") },
            { value: "Business/Non-Profit Partner", text: loc("Business/Non-Profit Partner", "Colaborador Comercial/Sin Fines de Lucro") },
            { value: "Donor", text: loc("Donor", "Donante") },
            { value: "Current SUFS Provider or Potential Provider", text: loc("Current SUFS Provider or Potential Provider", "Proveedor Actual de SUFS o Proveedor Potencial") },
            { value: "Other", text: loc("Other", "Otro") }
          ]
        },
        {
          type: "radiogroup",
          name: "category",
          title: loc(
            "Which category best describes your type of issue or question?",
            "¿Qué categoría describe mejor su tipo de problema o pregunta?"
          ),
          isRequired: true,
          requiredErrorText: loc("Response required.", "Seleccione una categoría."),
          choices: [
            { value: "I have a question about donations", text: loc("I have a question about donations", "Tengo una pregunta sobre donaciones") },
            { value: "I am having a technical issue when making my donation", text: loc("I am having a technical issue when making my donation", "Estoy teniendo un problema técnico al hacer mi donación") },
            { value: "Something else", text: loc("Something else", "Algo más") }
          ]
        },
        {
          type: "text",
          name: "email",
          title: loc("Email Address", "Dirección de Correo Electrónico"),
          inputType: "email",
          isRequired: true,
          requiredErrorText: loc("Response required.", "Ingrese una dirección de correo electrónico válida."),
          maxLength: 254,
          autocomplete: "email",
          validators: [
            {
              type: "email",
              text: loc("Please enter a valid email address.", "Ingrese una dirección de correo electrónico válida.")
            }
          ]
        },
        {
          type: "text",
          name: "first_name",
          title: loc("First Name", "Primer Nombre"),
          isRequired: true,
          requiredErrorText: loc("Response required.", "Ingrese su primer nombre."),
          maxLength: 60,
          autocomplete: "given-name"
        },
        {
          type: "text",
          name: "last_name",
          title: loc("Last Name", "Apellido"),
          isRequired: true,
          requiredErrorText: loc("Response required.", "Ingrese su apellido."),
          maxLength: 60,
          autocomplete: "family-name",
          startWithNewLine: false
        },
        {
          type: "text",
          name: "phone",
          title: loc("Phone Number", "Número de Teléfono"),
          inputType: "tel",
          isRequired: false,
          maxLength: 30,
          autocomplete: "tel"
        },
        {
          type: "comment",
          name: "issue_detail",
          title: loc("Issue / Question Detail", "Detalle del Problema / Pregunta"),
          isRequired: true,
          requiredErrorText: loc("Response required.", "Describa su pregunta o problema."),
          maxLength: 4000,
          rows: 5,
          autoGrow: true,
          placeholder: loc(
            "Please describe your question or issue in detail...",
            "Describa su pregunta o problema en detalle..."
          )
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

function updateLangSwitch() {
  const buttons = document.querySelectorAll(".sf-lang [data-lang]");
  buttons.forEach(function (button) {
    const active = button.getAttribute("data-lang") === currentLang;
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function refreshPersonaLabel() {
  const persona = survey.getQuestionByName("persona");
  const input = document.querySelector('[data-name="persona"] input');
  if (!persona || !input || !persona.value) return;
  const choices = persona.visibleChoices || persona.choices || [];
  const match = choices.find(function (choice) {
    return choice.value === persona.value;
  });
  input.value = match ? (match.text || match.value) : persona.value;
}

function applyLanguage(lang, options) {
  const next = normalizeLang(lang) || "en";
  const data = Object.assign({}, survey.data);
  currentLang = next;
  survey.locale = next === "es" ? "es" : "";
  if (Object.keys(data).length) survey.data = data;
  document.documentElement.lang = next === "es" ? "es" : "en";
  document.title = copy().title;
  updateLangSwitch();
  if (options && options.manual) {
    manualLang = true;
    try {
      sessionStorage.setItem(LANG_KEY, next);
    } catch (error) {}
  }
  requestAnimationFrame(refreshPersonaLabel);
  reportHeight();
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
  const messages = copy().fields;
  Object.keys(fields).forEach(function (name) {
    const question = survey.getQuestionByName(name);
    if (question) question.addError(escapeHtml(messages[name] || fields[name]));
  });
}

function requestParentLang() {
  const origin = parentOrigin();
  if (!embedded || !origin) return;
  window.parent.postMessage({ type: "sf-form-ready" }, origin);
}

window.addEventListener("message", function (event) {
  if (PARENT_ORIGINS.indexOf(event.origin) === -1) return;
  if (!event.data || event.data.type !== "sf-form-lang") return;
  if (manualLang) return;
  const next = normalizeLang(event.data.lang);
  if (next) applyLanguage(next);
});

survey.onCompleting.add(async function (sender, options) {
  if (submitting) {
    options.allow = false;
    return;
  }

  if (TURNSTILE_SITE_KEY && !turnstileToken()) {
    options.allow = false;
    options.message = copy().verification;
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
      options.message = copy()[code] || copy().unavailable;
      applyFieldErrors(body.fields);
      resetTurnstile();
      submitting = false;
      reportHeight();
      return;
    }

    if (body.reference) {
      sender.completedHtml +=
        "<p class=\"sf-reference\">" + copy().reference + " " + escapeHtml(body.reference) + "</p>";
    }
  } catch (error) {
    options.allow = false;
    options.message = copy().unavailable;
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
  const saved = storedLang();
  if (saved) {
    manualLang = true;
    applyLanguage(saved);
  } else {
    applyLanguage(queryLang() || "en");
  }

  const switcher = document.querySelector(".sf-lang");
  if (switcher) {
    switcher.addEventListener("click", function (event) {
      const button = event.target.closest("[data-lang]");
      if (!button) return;
      applyLanguage(button.getAttribute("data-lang"), { manual: true });
    });
  }

  survey.render(document.getElementById("surveyContainer"));
  requestParentLang();
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(reportHeight);
    observer.observe(document.body);
  }
});
