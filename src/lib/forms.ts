import "server-only";
import { createClient, type Entry, type EntrySkeletonType } from "contentful";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { getLanguageSettings } from "@/lib/content";
import {
  builtInForm,
  isFieldType,
  type FormDef,
  type FormField,
} from "@/lib/form-schema";
import { cmsLocale, isMachineTranslated, ui, type Locale } from "@/lib/i18n";
import { translateStrings } from "@/lib/translate";

const { CONTENTFUL_SPACE_ID, CONTENTFUL_ACCESS_TOKEN, CONTENTFUL_ENVIRONMENT } =
  process.env;
type Fields = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const int = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

function toField(e: Entry<EntrySkeletonType>): FormField | null {
  const x = e?.fields as Fields | undefined;
  if (!x || !str(x.key) || !str(x.label)) return null;
  const type = isFieldType(x.type) ? x.type : "text";
  return {
    key: str(x.key),
    label: str(x.label),
    type,
    required: x.required === true,
    placeholder: str(x.placeholder),
    options: str(x.options)
      .split("\n")
      .map((o) => o.trim())
      .filter(Boolean),
    optionLabels: [],
    minLength: int(x.minLength),
    maxLength: int(x.maxLength),
    width: x.width === "half" ? "half" : "full",
  };
}

/**
 * A form from Contentful by its Form ID (e.g. "contact"). Falls back to the built-in contact
 * form if the CMS form is missing or unreachable, so the site always has a working form.
 */
export const getForm = cache(
  async (formId: string, locale: Locale = "en"): Promise<FormDef> => {
    const fallback = builtInForm(ui[locale].form);
    if (
      !CONTENTFUL_SPACE_ID ||
      !CONTENTFUL_ACCESS_TOKEN ||
      !/^[a-z0-9-]{1,40}$/.test(formId)
    )
      return fallback;
    try {
      const client = createClient({ timeout: 8000, retryLimit: 1,
        space: CONTENTFUL_SPACE_ID,
        environment: CONTENTFUL_ENVIRONMENT || "master",
        accessToken: CONTENTFUL_ACCESS_TOKEN,
      });
      const { items } = await client.getEntries({
        content_type: "form",
        "fields.formId": formId,
        include: 2,
        limit: 1,
        locale: cmsLocale(locale),
      });
      const x = items[0]?.fields as Fields | undefined;
      if (!x) return formId === "contact" ? fallback : { ...fallback, formId };
      const fields = (Array.isArray(x.fields) ? x.fields : [])
        .map(toField)
        .filter((f): f is FormField => f !== null)
        .map((f) => ({ ...f, optionLabels: f.options }));
      // Duplicate keys would overwrite each other's answers: keep the first.
      const seen = new Set<string>();
      const unique = fields.filter((f) =>
        seen.has(f.key) ? false : (seen.add(f.key), true),
      );
      let def: FormDef = {
        formId,
        title: str(x.title),
        submitLabel: str(x.submitLabel) || fallback.submitLabel,
        successMessage: str(x.successMessage) || fallback.successMessage,
        fields: unique.length ? unique : fallback.fields,
      };
      // The site's own form strings (messages/*.json) are the default translation for CMS text that
      // matches English: the built-in form, and the contact topic and its chips.
      const builtIn: Record<string, string> = {};
      if (locale !== "en") {
        for (const [k, en] of Object.entries(ui.en.form)) {
          const local = (ui[locale].form as Record<string, unknown>)[k];
          if (typeof en === "string" && typeof local === "string" && local.trim()) builtIn[en] = local;
        }
      }
      // Arabic comes from the CMS's own Arabic text, but a field with no Arabic yet falls back to English.
      if (locale === "ar") {
        const b = (s: string) => builtIn[s] || s;
        def = {
          ...def,
          fields: def.fields.map((f) => ({
            ...f,
            label: b(f.label),
            placeholder: b(f.placeholder),
            optionLabels: f.options.map(b),
          })),
        };
      }
      if (isMachineTranslated(locale)) {
        const { overrides } = await getLanguageSettings();
        const strings = [
          def.title,
          def.submitLabel,
          def.successMessage,
          ...def.fields.flatMap((f) => [f.label, f.placeholder, ...f.options]),
        ];
        const map = await translateStrings(strings, locale, { ...builtIn, ...overrides[locale] });
        const t = (s: string) => (s && map.get(s)) || s;
        // Option values stay as-is so submitted values always match the definition; only the labels shown change.
        def = {
          ...def,
          title: t(def.title),
          submitLabel: t(def.submitLabel),
          successMessage: t(def.successMessage),
          fields: def.fields.map((f) => ({
            ...f,
            label: t(f.label),
            placeholder: t(f.placeholder),
            optionLabels: f.options.map(t),
          })),
        };
      }
      return def;
    } catch (err) {
      unstable_rethrow(err);
      console.error(
        "[forms] could not load form",
        formId,
        err instanceof Error ? err.message : err,
      );
      return fallback;
    }
  },
);
