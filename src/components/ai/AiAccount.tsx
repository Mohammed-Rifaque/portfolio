"use client";

import { useEffect, useState } from "react";

const json = { "content-type": "application/json" };
const field = "min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2 outline-none focus:border-accent";

/** The user's own Gemini API key (their usage runs on it) and their sign-in password. */
export function AiAccount({ onNote, onKey }: { onNote: (s: string) => void; onKey?: () => void }) {
  const [info, setInfo] = useState<{ hasKey: boolean; needsKey: boolean; hasPassword: boolean } | null>(null);
  const [key, setKey] = useState("");
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/api/ai/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => live && (j ? setInfo(j) : onNote("Couldn't load your account.")))
      .catch(() => live && onNote("Couldn't load your account."));
    return () => {
      live = false;
    };
  }, [onNote]);

  async function saveKey(remove = false) {
    setBusy(true);
    onNote(remove ? "" : "Checking the key with Google…");
    const r = await fetch("/api/ai/key", { method: remove ? "DELETE" : "PUT", headers: json, body: remove ? undefined : JSON.stringify({ key }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (r?.ok) {
      setKey("");
      setInfo((i) => i && { ...i, hasKey: !remove });
      onNote(remove ? "Key removed." : "Key saved.");
      onKey?.();
    } else onNote(j.error === "bad_key" ? "Google didn't accept that key. Copy it again from AI Studio." : j.error === "no_secret" ? "The server can't store keys safely yet." : "That didn't save. Try again.");
  }

  async function savePassword() {
    if (pw.next !== pw.confirm) return onNote("The two new passwords don't match.");
    setBusy(true);
    const r = await fetch("/api/ai/password", { method: "POST", headers: json, body: JSON.stringify({ current: pw.current, password: pw.next }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (r?.ok) {
      setPw({ current: "", next: "", confirm: "" });
      setInfo((i) => i && { ...i, hasPassword: true });
      onNote("Password saved.");
    } else onNote(j.message ?? "That didn't save. Try again.");
  }

  return (
    <>
      <section className="grid gap-2">
        <h3 className="font-medium">Your Gemini API key</h3>
        <p className="text-xs text-muted">
          {info?.needsKey ? "Rifaq.ai runs on your own free Google Gemini key, so your usage is yours alone. " : "Optional: with your own key, your messages use your quota instead of the site's. "}
          Create one at{" "}
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="text-accent underline">
            aistudio.google.com/apikey
          </a>
          , then paste it here. It is stored encrypted and never shown again.
        </p>
        <p className="text-xs" aria-live="polite">
          {info ? (info.hasKey ? "A key is saved for your account." : info.needsKey ? "No key yet: add one to start chatting." : "No key saved: you're using the site's key.") : "Loading…"}
        </p>
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (key.trim()) saveKey();
          }}
        >
          <input value={key} onChange={(e) => setKey(e.target.value)} type="password" autoComplete="off" maxLength={200} placeholder={info?.hasKey ? "Paste a new key to replace it" : "Paste your Gemini API key"} aria-label="Gemini API key" className={field} />
          <button type="submit" disabled={busy || !key.trim()} className="rounded-full bg-accent px-4 py-1.5 font-medium text-bg disabled:opacity-60">
            Save key
          </button>
          {info?.hasKey && (
            <button type="button" className="ai-chip" disabled={busy} onClick={() => confirm("Remove your saved key?") && saveKey(true)}>
              Remove
            </button>
          )}
        </form>
      </section>
      <section className="grid gap-2">
        <h3 className="font-medium">{info?.hasPassword ? "Change password" : "Set a password"}</h3>
        <p className="text-xs text-muted">{info?.hasPassword ? "For signing in with your email and password." : "Optional: lets you sign in with your email and a password as well."}</p>
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            savePassword();
          }}
        >
          {info?.hasPassword && <input value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} type="password" autoComplete="current-password" placeholder="Current password" aria-label="Current password" className={field} />}
          <div className="flex flex-wrap gap-2">
            <input value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} type="password" autoComplete="new-password" minLength={12} maxLength={200} placeholder="New password (12+ characters)" aria-label="New password" className={field} />
            <input value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} type="password" autoComplete="new-password" maxLength={200} placeholder="Repeat it" aria-label="Repeat new password" className={field} />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={busy || !pw.next} className="rounded-full bg-accent px-4 py-1.5 font-medium text-bg disabled:opacity-60">
              Save password
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
