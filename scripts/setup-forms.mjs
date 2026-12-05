// CMS form builder: "Form" and "Form field" content types, a form link on the Contact module,
// and the default "contact" form (name, email, message). Safe to run again.
// Usage: node scripts/setup-forms.mjs
import { readFileSync } from "node:fs";
import contentful from "contentful-management";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [
      l.slice(0, l.indexOf("=")),
      l.slice(l.indexOf("=") + 1).trim(),
    ]),
);
const c = contentful.createClient({
  accessToken: env.CONTENTFUL_MANAGEMENT_TOKEN,
});
const e = await (
  await c.getSpace(env.CONTENTFUL_SPACE_ID)
).getEnvironment(env.CONTENTFUL_ENVIRONMENT || "master");

const L = { localized: true };
const TYPES = {
  formField: {
    name: "Form field",
    displayField: "label",
    description:
      "One field of a form. The key is what you'll see in the dashboard (e.g. name, email, company).",
    fields: [
      { id: "label", name: "Label", type: "Symbol", required: true, ...L },
      {
        id: "key",
        name: "Key",
        type: "Symbol",
        required: true,
        validations: [
          {
            regexp: { pattern: "^[a-z][a-z0-9_]{0,39}$" },
            message: "lowercase letters, numbers and _ (e.g. company_name)",
          },
        ],
      },
      {
        id: "type",
        name: "Type",
        type: "Symbol",
        required: true,
        validations: [
          {
            in: [
              "text",
              "email",
              "phone",
              "textarea",
              "select",
              "checkbox",
              "url",
            ],
          },
        ],
        defaultValue: { "en-US": "text" },
      },
      {
        id: "required",
        name: "Required",
        type: "Boolean",
        defaultValue: { "en-US": false },
      },
      { id: "placeholder", name: "Placeholder", type: "Symbol", ...L },
      {
        id: "options",
        name: "Options (dropdown: one per line)",
        type: "Text",
        ...L,
      },
      { id: "minLength", name: "Minimum length", type: "Integer" },
      { id: "maxLength", name: "Maximum length", type: "Integer" },
      {
        id: "width",
        name: "Width",
        type: "Symbol",
        validations: [{ in: ["half", "full"] }],
        defaultValue: { "en-US": "full" },
      },
    ],
  },
  form: {
    name: "Form",
    displayField: "internalName",
    description:
      'A form built from fields. The site uses the form with ID "contact" on the home page; any Contact module can pick another.',
    fields: [
      {
        id: "internalName",
        name: "Internal name",
        type: "Symbol",
        required: true,
      },
      {
        id: "formId",
        name: "Form ID",
        type: "Symbol",
        required: true,
        validations: [
          { unique: true },
          { regexp: { pattern: "^[a-z0-9-]{1,40}$" } },
        ],
      },
      { id: "title", name: "Title", type: "Symbol", ...L },
      { id: "submitLabel", name: "Button text", type: "Symbol", ...L },
      { id: "successMessage", name: "Success message", type: "Text", ...L },
      {
        id: "fields",
        name: "Fields",
        type: "Array",
        items: {
          type: "Link",
          linkType: "Entry",
          validations: [{ linkContentType: ["formField"] }],
        },
      },
    ],
  },
};

for (const id of ["formField", "form"]) {
  const def = TYPES[id];
  const body = {
    name: def.name,
    description: def.description,
    displayField: def.displayField,
    fields: def.fields.map((f) => ({
      localized: false,
      required: false,
      ...f,
    })),
  };
  let ct;
  try {
    ct = await e.getContentType(id);
    Object.assign(ct, body);
    ct = await ct.update();
  } catch {
    ct = await e.createContentTypeWithId(id, body);
  }
  await ct.publish();
  console.log("✓", id);
}

// Contact module: optional form + on/off switch.
{
  let ct = await e.getContentType("moduleContact");
  const ids = ct.fields.map((f) => f.id);
  if (!ids.includes("showForm"))
    ct.fields.push({
      id: "showForm",
      name: "Show contact form",
      type: "Boolean",
      localized: false,
      required: false,
      defaultValue: { "en-US": true },
    });
  if (!ids.includes("form"))
    ct.fields.push({
      id: "form",
      name: 'Form (empty = the "contact" form)',
      type: "Link",
      linkType: "Entry",
      localized: false,
      required: false,
      validations: [{ linkContentType: ["form"] }],
    });
  ct = await ct.update();
  await ct.publish();
  console.log("✓ moduleContact: showForm + form");
}

// Default contact form.
const { items: existing } = await e.getEntries({
  content_type: "form",
  "fields.formId": "contact",
});
if (!existing.length) {
  const v = (en, ar) =>
    ar === undefined ? { "en-US": en } : { "en-US": en, ar };
  const fields = [
    {
      label: v("Your name", "اسمك"),
      key: v("name"),
      type: v("text"),
      required: v(true),
      maxLength: v(100),
      width: v("half"),
    },
    {
      label: v("Your email", "بريدك الإلكتروني"),
      key: v("email"),
      type: v("email"),
      required: v(true),
      maxLength: v(254),
      width: v("half"),
    },
    {
      label: v("Message", "الرسالة"),
      key: v("message"),
      type: v("textarea"),
      required: v(true),
      placeholder: v(
        "What would you like to talk about?",
        "ما الذي تودّ التحدث عنه؟",
      ),
      minLength: v(10),
      maxLength: v(4000),
      width: v("full"),
    },
  ];
  const links = [];
  for (const f of fields) {
    let entry = await e.createEntry("formField", { fields: f });
    entry = await entry.publish();
    links.push({ sys: { type: "Link", linkType: "Entry", id: entry.sys.id } });
  }
  let form = await e.createEntry("form", {
    fields: {
      internalName: v("Contact form"),
      formId: v("contact"),
      title: v("Send me a message", "أرسل لي رسالة"),
      submitLabel: v("Send message", "إرسال الرسالة"),
      successMessage: v(
        "Thanks! Your message has been sent. I'll reply by email soon.",
        "شكرًا! تم إرسال رسالتك وسأرد عليك عبر البريد قريبًا.",
      ),
      fields: v(links),
    },
  });
  form = await form.publish();
  console.log("✓ default contact form", form.sys.id);
} else console.log("• contact form already exists");
