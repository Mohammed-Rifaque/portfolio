"use client";

import { Close, TrashCan } from "@carbon/icons-react";
import { useEffect, useState } from "react";
import { AiAccount } from "./AiAccount";
import { AiConnectors } from "./AiConnectors";

export type Project = { id: string; name: string; instructions: string };
const json = { "content-type": "application/json" };

/** Personalisation (standing instructions, memory) and projects, in one dialog. */
type Tab = "you" | "projects" | "connectors" | "account";
const TABS: Record<Tab, string> = { you: "Personalise", projects: "Projects", connectors: "Connectors", account: "Account" };

export function AiSettings({ projects, onProjects, onClose, start = "you", onKey }: { projects: Project[]; onProjects: () => void; onClose: () => void; start?: Tab; onKey?: () => void }) {
  const [tab, setTab] = useState<Tab>(start);
  const [instructions, setInstructions] = useState("");
  const [memory, setMemory] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  const [edit, setEdit] = useState<Project | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/ai/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!live) return;
        if (j) {
          setInstructions(j.instructions);
          setMemory(j.memory);
        } else setNote("Couldn't load your settings.");
        setLoaded(true);
      })
      .catch(() => live && (setNote("Couldn't load your settings."), setLoaded(true)));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", onKey);
    return () => {
      live = false;
      removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  async function call(url: string, method: string, body?: unknown) {
    const r = await fetch(url, { method, headers: json, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
    setNote(r?.ok ? "Saved." : "That didn't save. Try again.");
    return Boolean(r?.ok);
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="flex max-h-[90dvh] w-full max-w-xl flex-col rounded-2xl border border-line bg-surface shadow-2xl">
        <header className="flex items-center gap-2 border-b border-line px-4 py-3">
          <div className="flex gap-1 overflow-x-auto rounded-full border border-line p-0.5 text-sm">
            {(Object.keys(TABS) as Tab[]).map((k) => (
              <button key={k} type="button" onClick={() => (setTab(k), setNote(""))} className={`rounded-full px-3 py-1 ${tab === k ? "bg-accent text-bg" : "text-muted"}`}>
                {TABS[k]}
              </button>
            ))}
          </div>
          <span className="flex-1 text-end text-xs text-muted" aria-live="polite">
            {note}
          </span>
          <button type="button" className="ai-icon-btn" aria-label="Close settings" onClick={onClose}>
            <Close className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>
        <div className="grid gap-4 overflow-y-auto p-4 text-sm">
          {tab === "you" ? (
            <>
              <label className="grid gap-1.5">
                <span className="font-medium">Custom instructions</span>
                <span className="text-xs text-muted">How Rifaq.ai should answer you in every chat: tone, format, your role, things to avoid.</span>
                <textarea value={instructions} disabled={!loaded} onChange={(e) => setInstructions(e.target.value)} maxLength={4000} rows={5} className="rounded-xl border border-line bg-bg p-3 outline-none focus:border-accent" placeholder="e.g. I'm a frontend developer. Keep answers short and show TypeScript examples." />
              </label>
              <label className="grid gap-1.5">
                <span className="font-medium">Memory</span>
                <span className="text-xs text-muted">Facts Rifaq.ai keeps between chats. Say “remember that…” in a chat to add one, or edit the list here. One per line.</span>
                <textarea value={memory} disabled={!loaded} onChange={(e) => setMemory(e.target.value)} maxLength={6000} rows={7} className="rounded-xl border border-line bg-bg p-3 outline-none focus:border-accent" placeholder="Nothing remembered yet." />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" className="ai-chip" disabled={!loaded} onClick={() => setMemory("")}>
                  Clear memory
                </button>
                <button type="button" className="rounded-full bg-accent px-4 py-1.5 font-medium text-bg" disabled={!loaded} onClick={() => call("/api/ai/profile", "PUT", { instructions, memory })}>
                  Save
                </button>
              </div>
            </>
          ) : tab === "connectors" ? (
            <AiConnectors onNote={setNote} />
          ) : tab === "account" ? (
            <AiAccount onNote={setNote} onKey={onKey} />
          ) : (
            <>
              <p className="text-xs text-muted">A project is a folder of chats with its own instructions, for example one per client, course or codebase. Pick a project in the sidebar and new chats start inside it.</p>
              <form
                className="flex gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!name.trim()) return;
                  if (await call("/api/ai/projects", "POST", { name })) {
                    setName("");
                    onProjects();
                  }
                }}
              >
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="New project name" className="min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 py-2 outline-none focus:border-accent" />
                <button type="submit" className="rounded-full bg-accent px-4 py-1.5 font-medium text-bg">
                  Create
                </button>
              </form>
              {!projects.length && <p className="py-4 text-center text-muted">No projects yet.</p>}
              {projects.map((p) => (
                <div key={p.id} className="rounded-xl border border-line p-3">
                  {edit?.id === p.id ? (
                    <div className="grid gap-2">
                      <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} maxLength={60} className="rounded-lg border border-line bg-bg px-3 py-1.5 outline-none focus:border-accent" aria-label="Project name" />
                      <textarea value={edit.instructions} onChange={(e) => setEdit({ ...edit, instructions: e.target.value })} maxLength={6000} rows={5} className="rounded-lg border border-line bg-bg p-3 outline-none focus:border-accent" placeholder="Instructions and background for every chat in this project." aria-label="Project instructions" />
                      <div className="flex justify-end gap-2">
                        <button type="button" className="ai-chip" onClick={() => setEdit(null)}>
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="rounded-full bg-accent px-4 py-1.5 font-medium text-bg"
                          onClick={async () => {
                            if (await call(`/api/ai/projects/${p.id}`, "PATCH", { name: edit.name, instructions: edit.instructions })) {
                              setEdit(null);
                              onProjects();
                            }
                          }}
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{p.name}</p>
                        <p className="truncate text-xs text-muted">{p.instructions || "No instructions yet"}</p>
                      </div>
                      <button type="button" className="ai-chip" onClick={() => setEdit(p)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="ai-icon-btn"
                        aria-label={`Delete project ${p.name}`}
                        title="Delete project (its chats are kept)"
                        onClick={async () => {
                          if (!confirm(`Delete the project "${p.name}"? Its chats are kept.`)) return;
                          if (await call(`/api/ai/projects/${p.id}`, "DELETE")) onProjects();
                        }}
                      >
                        <TrashCan className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
