import assert from "node:assert/strict";
import test from "node:test";
import { CATEGORIES, PERSONAS, buildZendeskTicket, referenceCode, validateTicket, windowStatus } from "../src/ticket.js";

function validInput(overrides = {}) {
  return {
    persona: "Donor",
    category: "I have a question about donations",
    email: "ada@example.com",
    first_name: "Ada",
    last_name: "Lovelace",
    phone: "555-0100",
    issue_detail: "The donation page will not load.",
    ...overrides
  };
}

test("accepts a complete ticket and drops an empty phone", () => {
  const result = validateTicket(validInput({ phone: "   " }));
  assert.equal(result.ok, true);
  assert.equal(result.ticket.phone, "");
  const payload = buildZendeskTicket({ ...result.ticket, phone: "" }, "AB12CD34");
  assert.equal(payload.ticket.comment.body.startsWith("Reference: AB12CD34\n\n"), true);
  assert.equal(payload.ticket.comment.html_body, undefined);
  assert.equal(payload.ticket.requester.email, "ada@example.com");
  assert.equal(payload.ticket.requester.name, "Ada Lovelace");
  assert.equal(
    payload.ticket.custom_fields.find((field) => field.id === 37766346577037).value,
    "Ada Lovelace"
  );
  assert.equal(payload.ticket.subject, "Step Further Support Request");
  assert.equal(payload.ticket.ticket_form_id, 50430074735373);
  assert.equal(payload.ticket.group_id, 51241829732493);
  assert.equal(payload.ticket.brand_id, 50599659703181);
  assert.deepEqual(payload.ticket.tags, ["webform"]);
  assert.deepEqual(
    payload.ticket.custom_fields.map((field) => field.id),
    [51241683058445, 51061200865421, 18756752389389, 37766346577037, 29724099515917]
  );
  assert.equal(
    payload.ticket.custom_fields.find((field) => field.id === 29724099515917).value,
    "27/28"
  );
  assert.equal(
    payload.ticket.custom_fields.find((field) => field.id === 51241683058445).value,
    "donor_temp"
  );
  assert.equal(
    payload.ticket.custom_fields.find((field) => field.id === 51061200865421).value,
    "i_have_a_question_about_donations_temp"
  );
});

test("keeps a phone number and rejects an invalid one", () => {
  const kept = validateTicket(validInput());
  assert.equal(kept.ticket.phone, "555-0100");
  const payload = buildZendeskTicket(kept.ticket, "AB12CD34");
  assert.equal(payload.ticket.custom_fields.some((field) => field.id === 16514966016781), true);

  const rejected = validateTicket(validInput({ phone: "call me maybe" }));
  assert.equal(rejected.ok, false);
  assert.equal(rejected.fields.phone, "Enter a valid phone number.");
});

test("requires a first name and a last name", () => {
  const result = validateTicket(validInput({ first_name: "  ", last_name: "" }));
  assert.equal(result.ok, false);
  assert.equal(result.fields.first_name, "Enter your first name.");
  assert.equal(result.fields.last_name, "Enter your last name.");
});

test("rejects unknown persona and category values", () => {
  const result = validateTicket(validInput({ persona: "parent", category: "donations" }));
  assert.equal(result.ok, false);
  assert.ok(result.fields.persona);
  assert.ok(result.fields.category);
});

test("rejects Spanish persona and category labels", () => {
  const result = validateTicket(validInput({ persona: "Donante", category: "Algo más" }));
  assert.equal(result.ok, false);
  assert.ok(result.fields.persona);
  assert.ok(result.fields.category);
});

test("accepts the public school persona and rejects the retired district wording", () => {
  const accepted = validateTicket(validInput({ persona: "Public School, Charter School or District" }));
  assert.equal(accepted.ok, true);
  const payload = buildZendeskTicket(accepted.ticket, "AB12CD34");
  assert.equal(
    payload.ticket.custom_fields.find((field) => field.id === 51241683058445).value,
    "public_school__charter_school_or_district"
  );
  const rejected = validateTicket(validInput({ persona: "District, Private School or Network" }));
  assert.equal(rejected.ok, false);
  assert.ok(rejected.fields.persona);
});

test("maps every persona choice to its Zendesk tag", () => {
  const tags = {
    "Parent / Guardian": "parent_/_guardian_temp",
    "Public School, Charter School or District": "public_school__charter_school_or_district",
    "Private School or Network": "private_school_or_network_temp",
    "Business/Non-Profit Partner": "business/non-profit_partner_temp",
    "Donor": "donor_temp",
    "Current SUFS Provider or Potential Provider": "current_sufs_provider_or_potential_provider",
    "Other": "other_temp"
  };
  assert.deepEqual(PERSONAS, Object.keys(tags));
  for (const persona of PERSONAS) {
    const accepted = validateTicket(validInput({ persona }));
    assert.equal(accepted.ok, true);
    const payload = buildZendeskTicket(accepted.ticket, "AB12CD34");
    assert.equal(
      payload.ticket.custom_fields.find((field) => field.id === 51241683058445).value,
      tags[persona]
    );
  }
});

test("maps every category choice to its Zendesk tag", () => {
  const tags = {
    "I have a question about donations": "i_have_a_question_about_donations_temp",
    "I am having a technical issue when making my donation": "i_am_having_a_technical_issue_temp",
    "Something else": "something_else_temp"
  };
  assert.deepEqual(CATEGORIES, Object.keys(tags));
  for (const category of CATEGORIES) {
    const accepted = validateTicket(validInput({ category }));
    assert.equal(accepted.ok, true);
    const payload = buildZendeskTicket(accepted.ticket, "AB12CD34");
    assert.equal(
      payload.ticket.custom_fields.find((field) => field.id === 51061200865421).value,
      tags[category]
    );
  }
});

test("rejects oversized issue text", () => {
  const result = validateTicket(validInput({ issue_detail: "a".repeat(4001) }));
  assert.equal(result.ok, false);
  assert.ok(result.fields.issue_detail);
});

test("window is inclusive of January 1 through January 3, Eastern time", () => {
  const config = {
    enforceWindow: "true",
    timeZone: "America/New_York",
    start: "2027-01-01",
    end: "2027-01-03"
  };
  assert.equal(windowStatus(new Date("2027-01-01T04:59:00Z"), config).open, false);
  assert.equal(windowStatus(new Date("2027-01-01T05:00:00Z"), config).open, true);
  assert.equal(windowStatus(new Date("2027-01-04T04:59:00Z"), config).open, true);
  assert.equal(windowStatus(new Date("2027-01-04T05:00:00Z"), config).open, false);
  assert.equal(
    windowStatus(new Date("2026-12-14T12:00:00Z"), { ...config, enforceWindow: "false" }).open,
    true
  );
});

test("reference codes use the supplied bytes", () => {
  assert.equal(referenceCode([0, 1, 31]), "AB9");
});
