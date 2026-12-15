# Step Further Donations — Holiday Support Ticket Form

## Overview
When **Step Further** donations open on **January 1, 2027**, the engagement center will be closed. We need a basic web form to allow users to submit support tickets as an alternative to live assistance.

- **Active Window:** January 1, 2027 – January 3, 2027
- **Form Library:** [SurveyJS](https://surveyjs.io/documentation)
- **Integration:** Submissions will be linked to **Zendesk** (coordinated with Jvon) for monitoring.

---

## Field Mapping & Requirements

| Field Name to Display | SurveyJS Field `name` | SurveyJS Type | Zendesk Field ID | Required |
| :--- | :--- | :--- | :--- | :--- |
| What is your role as it relates to this question or issue? | `persona` | `dropdown` | `50421928844685` | Yes |
| Which category best describes your type of issue or question? | `category` | `radiogroup` | `51061200865421` | Yes |
| Email Address | `email` | `text` (`email`) | `18756752389389` | Yes |
| Name | `name` | `text` | `37766346577037` | Yes |
| Phone Number | `phone` | `text` (`tel`) | `16514966016781` | No *(confirm if required)* |
| Issue / Question Detail | `issue_detail` | `comment` | Open Text *(Ticket Description)* | Yes |

### Choice Lists

#### Persona (SF) — `50421928844685`
- Parent / Guardian
- Private School or Network
- Public School, Charter School or District
- Existing Donor
- Existing Partner
- Provider
- Business
- Civic or Tax Organization
- Potential Donor
- Potential Partner
- Other

#### Modified Category — `51061200865421`
- I have a question about donations
- I am having a technical issue
- Something else

---

## SurveyJS JSON Schema

Use this schema to initialize the SurveyJS `Model`:

```json
{
  "title": "Step Further Support Request",
  "description": "Our engagement center is currently closed. Please submit your question or issue below and our team will follow up with you.",
  "showQuestionNumbers": "off",
  "completeText": "Submit Ticket",
  "completedHtml": "<h3>Thank you for reaching out!</h3><p>Your ticket has been received and our team will review it as soon as possible.</p>",
  "pages": [
    {
      "name": "support_ticket_page",
      "elements": [
        {
          "type": "dropdown",
          "name": "persona",
          "title": "What is your role as it relates to this question or issue?",
          "isRequired": true,
          "placeholder": "Select your role...",
          "choices": [
            "Parent / Guardian",
            "Private School or Network",
            "Public School, Charter School or District",
            "Existing Donor",
            "Existing Partner",
            "Provider",
            "Business",
            "Civic or Tax Organization",
            "Potential Donor",
            "Potential Partner",
            "Other"
          ]
        },
        {
          "type": "radiogroup",
          "name": "category",
          "title": "Which category best describes your type of issue or question?",
          "isRequired": true,
          "choices": [
            "I have a question about donations",
            "I am having a technical issue",
            "Something else"
          ]
        },
        {
          "type": "text",
          "name": "email",
          "title": "Email Address",
          "inputType": "email",
          "isRequired": true,
          "autocomplete": "email",
          "validators": [
            {
              "type": "email",
              "text": "Please enter a valid email address."
            }
          ]
        },
        {
          "type": "text",
          "name": "name",
          "title": "Name",
          "isRequired": true,
          "autocomplete": "name"
        },
        {
          "type": "text",
          "name": "phone",
          "title": "Phone Number",
          "inputType": "tel",
          "isRequired": false,
          "autocomplete": "tel"
        },
        {
          "type": "comment",
          "name": "issue_detail",
          "title": "Issue / Question Detail",
          "isRequired": true,
          "rows": 5,
          "autoGrow": true,
          "placeholder": "Please describe your question or issue in detail..."
        }
      ]
    }
  ]
}
```

---

## Zendesk Payload Mapping Reference

When handling `survey.onComplete`, map the form data (`sender.data`) to Zendesk custom fields using the IDs below:

```json
{
  "zendeskFieldMap": {
    "persona": 50421928844685,
    "category": 51061200865421,
    "email": 18756752389389,
    "name": 37766346577037,
    "phone": 16514966016781,
    "issue_detail": "description"
  }
}
```