"use client";

import { Send } from "@carbon/icons-react";
import { useEffect, useState } from "react";
import { toast } from "@/components/Toaster";
import {
  validateForm,
  type FieldError,
  type FormDef,
  type FormField,
} from "@/lib/form-schema";
import type { Locale } from "@/lib/i18n";
import { track } from "@/lib/track";

/**
 * A form built in Contentful (Form → Form fields): renders whatever fields the editor added,
 * validates them in the browser with the same rules the server uses, and sends to /api/contact.
 */

type Labels = {
  sending: string;
  privacy?: string;
  recaptcha: string;
  choose: string;
  errors: Record<
    | "email"
    | "rate_limited"
    | "captcha"
    | "offline"
    | "generic"
    | "required"
    | "phone"
    | "url"
    | "too_short"
    | "option",
    string
  >;
};

const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "";
type Grecaptcha = {
  ready: (cb: () => void) => void;
  execute: (key: string, o: { action: string }) => Promise<string>;
};

/** Loads Google reCAPTCHA v3 once: shortly after the page settles, or sooner if someone starts the form. */
let loading: Promise<Grecaptcha | null> | null = null;
function loadRecaptcha(lang: string): Promise<Grecaptcha | null> {
  if (!SITE_KEY) return Promise.resolve(null);
  loading ??= new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(SITE_KEY)}&hl=${lang}`;
    s.async = true;
    s.onload = () => {
      const g = (window as unknown as { grecaptcha?: Grecaptcha }).grecaptcha;
      if (g) g.ready(() => resolve(g));
      else resolve(null);
    };
    s.onerror = () => {
      loading = null;
      resolve(null);
    };
    document.head.appendChild(s);
  });
  return loading;
}

const INPUT_TYPE: Record<FormField["type"], string> = {
  text: "text",
  email: "email",
  phone: "tel",
  url: "url",
  textarea: "",
  select: "",
  checkbox: "checkbox",
};
const AUTOCOMPLETE: Record<string, string> = {
  name: "name",
  email: "email",
  phone: "tel",
  company: "organization",
};

export function ContactForm({
  locale,
  form,
  labels: t,
}: {
  locale: Locale;
  form: FormDef;
  labels: Labels;
}) {
  const empty = () =>
    Object.fromEntries(
      form.fields.map((f) => [f.key, f.type === "checkbox" ? false : ""]),
    ) as Record<string, string | boolean>;
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState<Record<string, FieldError>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [startedAt, setStartedAt] = useState(0);
  const uid = `f-${form.formId}`;

  const message = (f: FormField, e: FieldError) =>
    e === "too_short"
      ? t.errors.too_short.replace("{n}", String(f.minLength))
      : e === "too_long"
        ? t.errors.generic
        : t.errors[e];

  function begin() {
    setStartedAt((s) => s || Date.now());
    void loadRecaptcha(locale);
  }

  // Load reCAPTCHA once the page has settled, so its badge is on show without slowing the first paint.
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const go = () => void loadRecaptcha(locale);
    const t = setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(go, { timeout: 4000 }) : go()), 2500);
    return () => clearTimeout(t);
  }, [locale]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // React clears e.currentTarget once we await, so read the honeypot now.
    const website =
      (e.currentTarget.elements.namedItem("website") as HTMLInputElement | null)
        ?.value ?? "";
    if (busy) return;
    const { errors: found } = validateForm(form, values);
    setErrors(found);
    const first = form.fields.find((f) => found[f.key]);
    if (first) {
      document.getElementById(`${uid}-${first.key}`)?.focus();
      return;
    }
    if (!navigator.onLine) {
      toast.error(t.errors.offline);
      return;
    }
    setBusy(true);
    try {
      let token = "";
      const g = await loadRecaptcha(locale);
      if (g)
        token = await g
          .execute(SITE_KEY, { action: "contact" })
          .catch(() => "");
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          formId: form.formId,
          values,
          website,
          token,
          locale,
          page: location.pathname,
          referrer: document.referrer,
          startedAt: startedAt || Date.now(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setDone(true);
        setValues(empty());
        setErrors({});
        toast.success(form.successMessage);
        track("contact_submit", { form: form.formId, page: location.pathname });
        return;
      }
      if (
        data.error === "invalid" &&
        data.errors &&
        typeof data.errors === "object"
      ) {
        setErrors(data.errors as Record<string, FieldError>);
        const bad = form.fields.find((f) => data.errors[f.key]);
        if (bad) document.getElementById(`${uid}-${bad.key}`)?.focus();
        return;
      }
      const key =
        (["rate_limited", "captcha"] as const).find((k) => k === data.error) ??
        "generic";
      toast.error(t.errors[key]);
    } catch {
      toast.error(navigator.onLine ? t.errors.generic : t.errors.offline);
    } finally {
      setBusy(false);
    }
  }

  function update(f: FormField, v: string | boolean) {
    const next = { ...values, [f.key]: v };
    setValues(next);
    setDone(false);
    if (errors[f.key]) {
      const again = validateForm(form, next).errors[f.key];
      setErrors((old) => {
        const copy = { ...old };
        if (again) copy[f.key] = again;
        else delete copy[f.key];
        return copy;
      });
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="contact-card p-6 text-start sm:p-8"
    >
      {form.title && (
        <h3 className="font-display text-2xl font-medium tracking-tight">{form.title}</h3>
      )}
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        {form.fields.map((f) => {
          const id = `${uid}-${f.key}`;
          const err = errors[f.key];
          const common = {
            id,
            name: f.key,
            required: f.required,
            "aria-invalid": err ? true : undefined,
            "aria-describedby": err ? `${id}-error` : undefined,
            onFocus: begin,
          };
          const box = "field";
          const label = (
            <>
              {f.label}
              {f.required && (
                <span aria-hidden="true" className="text-accent">
                  {" "}
                  *
                </span>
              )}
            </>
          );
          return (
            <div
              key={f.key}
              className={f.width === "half" ? "" : "sm:col-span-2"}
            >
              {f.type === "select" && f.options.length > 0 && f.options.length <= 6 ? (
                // A short dropdown reads better as a row of chips (one tap, every choice visible).
                <fieldset
                  aria-invalid={err ? true : undefined}
                  aria-describedby={err ? `${id}-error` : undefined}
                >
                  <legend className="mb-2 block text-sm font-medium text-muted">{label}</legend>
                  <div role="radiogroup" className="flex flex-wrap gap-2">
                    {f.options.map((o, k) => (
                      <label key={o} className="form-chip">
                        <input
                          type="radio"
                          id={k === 0 ? id : undefined}
                          name={f.key}
                          value={o}
                          required={f.required}
                          checked={values[f.key] === o}
                          onFocus={begin}
                          onChange={() => update(f, o)}
                          className="sr-only"
                        />
                        <span>{f.optionLabels[k] || o}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : f.type === "checkbox" ? (
                <label
                  htmlFor={id}
                  className="flex cursor-pointer items-start gap-3 text-sm"
                >
                  <input
                    {...common}
                    type="checkbox"
                    checked={values[f.key] === true}
                    onChange={(ev) => update(f, ev.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>{label}</span>
                </label>
              ) : (
                <>
                  <label
                    htmlFor={id}
                    className="mb-2 block text-sm font-medium text-muted"
                  >
                    {label}
                  </label>
                  {f.type === "textarea" ? (
                    <textarea
                      {...common}
                      rows={5}
                      maxLength={f.maxLength || 4000}
                      placeholder={f.placeholder}
                      value={String(values[f.key] ?? "")}
                      onChange={(ev) => update(f, ev.target.value)}
                      className={`${box} min-h-36 resize-y`}
                    />
                  ) : f.type === "select" ? (
                    <select
                      {...common}
                      value={String(values[f.key] ?? "")}
                      onChange={(ev) => update(f, ev.target.value)}
                      className={box}
                    >
                      <option value="">{f.placeholder || t.choose}</option>
                      {f.options.map((o, k) => (
                        <option key={o} value={o}>
                          {f.optionLabels[k] || o}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      {...common}
                      type={INPUT_TYPE[f.type]}
                      inputMode={
                        f.type === "email"
                          ? "email"
                          : f.type === "phone"
                            ? "tel"
                            : f.type === "url"
                              ? "url"
                              : undefined
                      }
                      dir={
                        f.type === "email" ||
                        f.type === "url" ||
                        f.type === "phone"
                          ? "ltr"
                          : undefined
                      }
                      autoComplete={
                        AUTOCOMPLETE[f.key] ??
                        (f.type === "email"
                          ? "email"
                          : f.type === "phone"
                            ? "tel"
                            : "on")
                      }
                      maxLength={f.maxLength || undefined}
                      placeholder={f.placeholder}
                      value={String(values[f.key] ?? "")}
                      onChange={(ev) => update(f, ev.target.value)}
                      className={box}
                    />
                  )}
                </>
              )}
              {err && (
                <p id={`${id}-error`} className="mt-2 text-sm text-red-500">
                  {message(f, err)}
                </p>
              )}
            </div>
          );
        })}
      </div>
      {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
      <div
        aria-hidden="true"
        className="absolute -start-[9999px] top-0 h-px w-px overflow-hidden"
      >
        <label htmlFor={`${uid}-website`}>Website</label>
        <input
          id={`${uid}-website`}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
      <button
        type="submit"
        disabled={busy}
        className="btn btn-primary mt-7 w-full justify-center sm:w-auto"
      >
        {busy ? <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-e-transparent" /> : <Send aria-hidden="true" className="h-4 w-4 rtl:-scale-x-100" />}
        {busy ? t.sending : form.submitLabel}
      </button>
      <p
        role="status"
        aria-live="polite"
        className={
          done
            ? "mt-4 text-sm text-emerald-600 dark:text-emerald-400"
            : "sr-only"
        }
      >
        {done ? form.successMessage : ""}
      </p>
      {SITE_KEY && <p className="mt-4 text-xs text-muted">{t.recaptcha}</p>}
    </form>
  );
}
