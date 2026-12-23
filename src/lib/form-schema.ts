/**
 * Form definitions and validation, shared by the browser (instant feedback) and the server
 * (the real check). Forms are built in Contentful (Form → Form fields).
 */

export type FieldType =
  "text" | "email" | "phone" | "textarea" | "select" | "checkbox" | "url";
export type FormField = {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  placeholder: string;
  options: string[];
  /** What each option shows (translated); the submitted value is always the matching `options` entry. */
  optionLabels: string[];
  minLength: number;
  maxLength: number;
  width: "half" | "full";
};
export type FormDef = {
  formId: string;
  title: string;
  submitLabel: string;
  successMessage: string;
  fields: FormField[];
};
export type FieldError =
  "required" | "email" | "phone" | "url" | "too_short" | "too_long" | "option";

const TYPES: FieldType[] = [
  "text",
  "email",
  "phone",
  "textarea",
  "select",
  "checkbox",
  "url",
];
export const isFieldType = (v: unknown): v is FieldType =>
  TYPES.includes(v as FieldType);

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s().-]{6,20}$/;
const URL_RE = /^https?:\/\/[^\s.]+\.[^\s]{2,}$/i;

export const defaultMax = (t: FieldType) =>
  t === "textarea" ? 4000 : t === "email" ? 254 : t === "url" ? 500 : 200;

/** Checks every field; returns cleaned values and per-field errors (empty when valid). */
export function validateForm(def: FormDef, input: Record<string, unknown>) {
  const values: Record<string, string> = {};
  const errors: Record<string, FieldError> = {};
  for (const f of def.fields) {
    const raw = input[f.key];
    let v =
      f.type === "checkbox"
        ? raw === true || raw === "true" || raw === "on"
          ? "yes"
          : ""
        : typeof raw === "string"
          ? raw
              .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
              .trim()
          : "";
    const max = f.maxLength || defaultMax(f.type);
    if (v.length > max) v = v.slice(0, max);
    values[f.key] = v;
    if (!v) {
      if (f.required) errors[f.key] = "required";
      continue;
    }
    if (f.type === "email" && !EMAIL.test(v)) errors[f.key] = "email";
    else if (f.type === "phone" && !PHONE.test(v)) errors[f.key] = "phone";
    else if (f.type === "url" && !URL_RE.test(v)) errors[f.key] = "url";
    else if (f.type === "select" && f.options.length && !f.options.includes(v))
      errors[f.key] = "option";
    else if (f.minLength && v.length < f.minLength) errors[f.key] = "too_short";
  }
  return { values, errors };
}

/** Built-in fallback when the CMS form is missing (keeps the site's contact form working). */
export function builtInForm(t: {
  title: string;
  name: string;
  email: string;
  message: string;
  placeholder: string;
  send: string;
  sent: string;
}): FormDef {
  return {
    formId: "contact",
    title: t.title,
    submitLabel: t.send,
    successMessage: t.sent,
    fields: [
      {
        key: "name",
        label: t.name,
        type: "text",
        required: true,
        placeholder: "",
        options: [],
        optionLabels: [],
        minLength: 2,
        maxLength: 100,
        width: "half",
      },
      {
        key: "email",
        label: t.email,
        type: "email",
        required: true,
        placeholder: "",
        options: [],
        optionLabels: [],
        minLength: 0,
        maxLength: 254,
        width: "half",
      },
      {
        key: "message",
        label: t.message,
        type: "textarea",
        required: true,
        placeholder: t.placeholder,
        options: [],
        optionLabels: [],
        minLength: 10,
        maxLength: 4000,
        width: "full",
      },
    ],
  };
}
