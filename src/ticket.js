export const PERSONAS = [
  "Parent / Guardian",
  "Public School, Charter School or District",
  "Private School or Network",
  "Business/Non-Profit Partner",
  "Donor",
  "Current SUFS Provider or Potential Provider",
  "Other"
];

const PERSONA_VALUES = {
  "Parent / Guardian": "parent_/_guardian_temp",
  "Public School, Charter School or District": "public_school__charter_school_or_district",
  "Private School or Network": "private_school_or_network_temp",
  "Business/Non-Profit Partner": "business/non-profit_partner_temp",
  "Donor": "donor_temp",
  "Current SUFS Provider or Potential Provider": "current_sufs_provider_or_potential_provider",
  "Other": "other_temp"
};

export const CATEGORIES = [
  "I have a question about donations",
  "I am having a technical issue when making my donation",
  "Something else"
];

const CATEGORY_VALUES = {
  "I have a question about donations": "i_have_a_question_about_donations_temp",
  "I am having a technical issue when making my donation": "i_am_having_a_technical_issue_temp",
  "Something else": "something_else_temp"
};

const FIELDS = {
  persona: 51241683058445,
  category: 51061200865421,
  email: 18756752389389,
  name: 37766346577037,
  phone: 16514966016781,
  schoolYear: 29724099515917
};

const GROUP_ID = 51241829732493;
const TICKET_FORM_ID = 50430074735373;
const BRAND_ID = 50599659703181;
const SCHOOL_YEAR = "27/28";
const TAGS = ["webform"];

const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function referenceCode(bytes) {
  let code = "";
  for (const byte of bytes) {
    code += REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length];
  }
  return code;
}

function cleanText(value) {
  return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

function field(fields, name, message) {
  fields[name] = message;
}

export function validateTicket(input) {
  const fields = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, fields };
  }

  const persona = typeof input.persona === "string" ? cleanText(input.persona) : "";
  const category = typeof input.category === "string" ? cleanText(input.category) : "";
  const email = typeof input.email === "string" ? cleanText(input.email) : "";
  const firstName = typeof input.first_name === "string" ? cleanText(input.first_name) : "";
  const lastName = typeof input.last_name === "string" ? cleanText(input.last_name) : "";
  const phoneRaw = typeof input.phone === "string" ? cleanText(input.phone) : "";
  const issue = typeof input.issue_detail === "string" ? cleanText(input.issue_detail) : "";

  if (!PERSONAS.includes(persona)) field(fields, "persona", "Select your role.");
  if (!CATEGORIES.includes(category)) field(fields, "category", "Select a category.");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    field(fields, "email", "Enter a valid email address.");
  }
  if (!firstName || firstName.length > 60) field(fields, "first_name", "Enter your first name.");
  if (!lastName || lastName.length > 60) field(fields, "last_name", "Enter your last name.");
  if (phoneRaw && (phoneRaw.length > 30 || !/^[0-9+\-().\s]+$/.test(phoneRaw))) {
    field(fields, "phone", "Enter a valid phone number.");
  }
  if (!issue || issue.length > 4000) {
    field(fields, "issue_detail", "Describe your question or issue.");
  }

  if (Object.keys(fields).length) return { ok: false, fields };

  return {
    ok: true,
    ticket: {
      persona,
      category,
      email,
      first_name: firstName,
      last_name: lastName,
      name: `${firstName} ${lastName}`,
      phone: phoneRaw,
      issue_detail: issue
    }
  };
}

export function windowStatus(now, config) {
  if (config.enforceWindow !== "true") return { open: true };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(config.start) || !/^\d{4}-\d{2}-\d{2}$/.test(config.end)) {
    return { error: "window" };
  }
  try {
    const day = new Intl.DateTimeFormat("en-CA", {
      timeZone: config.timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(now);
    return { open: day >= config.start && day <= config.end };
  } catch {
    return { error: "timezone" };
  }
}

export function buildZendeskTicket(ticket, reference) {
  const customFields = [
    { id: FIELDS.persona, value: PERSONA_VALUES[ticket.persona] },
    { id: FIELDS.category, value: CATEGORY_VALUES[ticket.category] },
    { id: FIELDS.email, value: ticket.email },
    { id: FIELDS.name, value: ticket.name },
    { id: FIELDS.schoolYear, value: SCHOOL_YEAR }
  ];
  if (ticket.phone) customFields.push({ id: FIELDS.phone, value: ticket.phone });

  return {
    ticket: {
      subject: "Step Further Support Request",
      requester: { name: ticket.name, email: ticket.email },
      comment: { body: `Reference: ${reference}\n\n${ticket.issue_detail}` },
      ticket_form_id: TICKET_FORM_ID,
      group_id: GROUP_ID,
      brand_id: BRAND_ID,
      tags: TAGS,
      custom_fields: customFields
    }
  };
}

export const ZENDESK_FIELD_IDS = [
  FIELDS.persona,
  FIELDS.category,
  FIELDS.email,
  FIELDS.name,
  FIELDS.phone,
  FIELDS.schoolYear
];
