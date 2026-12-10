"use client";

import { Renew, TrashCan } from "@carbon/icons-react";
import { useCallback, useEffect, useState } from "react";

type Builtin = { id: string; label: string; hint: string; on: boolean };
type Connector = { id: string; name: string; url: string; hasToken: boolean; enabled: boolean; allowActions: boolean; tools: { name: string; description: string; readOnly: boolean }[] };
const json = { "content-type": "application/json" };

const WHY: Record<string, string> = {
  bad_url: "Use a public https:// address of an MCP server.",
  unreachable: "Couldn't connect to that server.",
  limit: "You can have up to 10 connectors.",
  owner_only: "Only the owner can add connectors for now.",
  no_secret: "The server can't store tokens safely yet (AUTH_SECRET is missing).",
};

function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-accent" : "bg-line"}`}>
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-surface shadow transition-all ${on ? "start-[1.125rem]" : "start-0.5"}`} />
    </button>
  );
}

/** Built-in plugins and the user's MCP connectors (remote servers whose tools Rifaq.ai can call). */
export function AiConnectors({ onNote }: { onNote: (s: string) => void }) {
  const [builtins, setBuiltins] = useState<Builtin[]>([]);
  const [connectors, setConnectors] = useState<Connector[]>([]);
  const [canAdd, setCanAdd] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", url: "", token: "" });
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const j = await fetch("/api/ai/connectors", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    if (j) {
      setBuiltins(j.builtins);
      setConnectors(j.connectors);
      setCanAdd(j.canAdd);
    } else onNote("Couldn't load your connectors.");
    setLoaded(true);
  }, [onNote]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads once when the tab opens
    load();
  }, [load]);

  async function call(url: string, method: string, body?: unknown) {
    setBusy(true);
    const r = await fetch(url, { method, headers: json, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    onNote(r?.ok ? "Saved." : `${WHY[j.error] ?? "That didn't work. Try again."}${j.detail ? ` ${j.detail}` : ""}`);
    return r?.ok ? j : null;
  }

  async function setPlugin(id: string, on: boolean) {
    const next = builtins.map((b) => (b.id === id ? { ...b, on } : b));
    setBuiltins(next);
    if (!(await call("/api/ai/connectors", "PUT", { plugins: next.filter((b) => b.on).map((b) => b.id) }))) load();
  }

  return (
    <>
      <p className="text-xs text-muted">Plugins and connectors give Rifaq.ai tools it can use while answering. When any are on, each message takes one extra quick step to decide whether a tool is needed.</p>
      <section className="grid gap-2">
        <h3 className="font-medium">Built-in plugins</h3>
        {!loaded && <p className="text-muted">Loading…</p>}
        {builtins.map((b) => (
          <div key={b.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{b.label}</p>
              <p className="text-xs text-muted">{b.hint}</p>
            </div>
            <Toggle on={b.on} label={b.label} onChange={(v) => setPlugin(b.id, v)} />
          </div>
        ))}
      </section>
      <section className="grid gap-2">
        <h3 className="font-medium">MCP connectors</h3>
        <p className="text-xs text-muted">Connect a remote MCP server by its address. Tools that only read run on their own; anything else asks you to approve it in the chat first, unless you allow that connector&apos;s actions.</p>
        {connectors.map((c) => (
          <div key={c.id} className="rounded-xl border border-line p-3">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{c.name}</p>
                <p className="truncate text-xs text-muted">
                  {c.url} · {c.tools.length} {c.tools.length === 1 ? "tool" : "tools"}
                  {c.hasToken ? " · token saved" : ""}
                </p>
              </div>
              <button type="button" className="ai-icon-btn" aria-label={`Re-read ${c.name}'s tools`} title="Re-read tools" disabled={busy} onClick={async () => (await call(`/api/ai/connectors/${c.id}`, "PATCH", { refresh: true })) && load()}>
                <Renew className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="ai-icon-btn"
                aria-label={`Remove ${c.name}`}
                title="Remove connector"
                disabled={busy}
                onClick={async () => {
                  if (!confirm(`Remove the connector "${c.name}"?`)) return;
                  if (await call(`/api/ai/connectors/${c.id}`, "DELETE")) load();
                }}
              >
                <TrashCan className="h-4 w-4" aria-hidden="true" />
              </button>
              <Toggle on={c.enabled} label={`Use ${c.name}`} onChange={async (v) => (await call(`/api/ai/connectors/${c.id}`, "PATCH", { enabled: v })) && load()} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={c.allowActions} disabled={busy} onChange={async (e) => (await call(`/api/ai/connectors/${c.id}`, "PATCH", { allowActions: e.target.checked })) && load()} />
                Run its actions without asking
              </label>
              <button type="button" className="underline" onClick={() => setOpen(open === c.id ? null : c.id)}>
                {open === c.id ? "Hide tools" : "Show tools"}
              </button>
            </div>
            {open === c.id && (
              <ul className="mt-2 grid gap-1 text-xs">
                {c.tools.map((t) => (
                  <li key={t.name} className="truncate" title={t.description}>
                    <code>{t.name}</code> <span className="text-muted">{t.readOnly ? "reads only" : "asks first"}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
        {loaded && !connectors.length && <p className="py-2 text-center text-muted">No connectors yet.</p>}
        {canAdd ? (
          <form
            className="grid gap-2 rounded-xl border border-line p-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!form.url.trim()) return;
              onNote("Connecting…");
              if (await call("/api/ai/connectors", "POST", form)) {
                setForm({ name: "", url: "", token: "" });
                load();
              }
            }}
          >
            <input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} maxLength={500} type="url" required placeholder="https://example.com/mcp" aria-label="MCP server address" className="rounded-lg border border-line bg-bg px-3 py-2 outline-none focus:border-accent" />
            <div className="flex flex-wrap gap-2">
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={60} placeholder="Name (optional)" aria-label="Connector name" className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2 outline-none focus:border-accent" />
              <input value={form.token} onChange={(e) => setForm({ ...form, token: e.target.value })} maxLength={4000} type="password" autoComplete="off" placeholder="Access token (optional)" aria-label="Access token" className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2 outline-none focus:border-accent" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted">The token is stored encrypted and never shown again.</span>
              <button type="submit" disabled={busy} className="rounded-full bg-accent px-4 py-1.5 font-medium text-bg disabled:opacity-60">
                {busy ? "Connecting…" : "Add connector"}
              </button>
            </div>
          </form>
        ) : (
          loaded && <p className="text-xs text-muted">Only the owner can add connectors for now.</p>
        )}
      </section>
    </>
  );
}
