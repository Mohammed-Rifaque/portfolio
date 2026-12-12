"use client";

import { Add, ArrowLeft, ArrowRight, Close, Document, Earth, Launch, Locked, Maximize, Minimize, Plug, Renew, Star, StarFilled, TextScale, TrashCan } from "@carbon/icons-react";
import { useEffect, useRef, useState } from "react";
import type { BrowsePage } from "@/app/api/ai/browse/route";

export const BROWSER_HOME = "rifaq:home";

type Tab = { id: number; stack: string[]; idx: number; view?: "page" | "reader"; run: number };
type Loaded = BrowsePage | { error: string };

const QUICK = [
  { t: "Wikipedia", u: "https://en.wikipedia.org" },
  { t: "MDN Web Docs", u: "https://developer.mozilla.org" },
  { t: "Hacker News", u: "https://news.ycombinator.com" },
  { t: "GitHub", u: "https://github.com" },
  { t: "React", u: "https://react.dev" },
  { t: "Next.js", u: "https://nextjs.org" },
];

const ERRORS: Record<string, string> = {
  bad_url: "That doesn't look like a web address.",
  blocked: "That address isn't allowed (private or non-HTTPS addresses can't be opened here).",
  unreachable: "The site didn't answer. Check the address, or try it in a new tab.",
  unauthorized: "Sign in again to use the browser.",
};

/** What the user typed becomes an address: a URL as-is, a bare domain with https://, anything else a web search. */
export function toAddress(input: string) {
  const v = input.trim();
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v.replace(/^http:/i, "https:");
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/.test(v)) return `https://${v}`;
  return `https://duckduckgo.com/html/?q=${encodeURIComponent(v)}`;
}

/** Search-result links go through a redirect page: jump straight to where they point. */
function unwrap(u: string) {
  try {
    const url = new URL(u);
    if (url.hostname.endsWith("duckduckgo.com") && url.pathname === "/l/") return url.searchParams.get("uddg") || u;
  } catch {}
  return u;
}

const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u === BROWSER_HOME ? "New tab" : u;
  }
};

type Mark = { t: string; u: string };
type Addon = { name: string; prompt: string };

/** Add-ons act on the open page by handing its text to the assistant with an instruction. */
const ADDONS: Addon[] = [
  { name: "Summarise this page", prompt: "Summarise the attached page in a few short paragraphs." },
  { name: "Key points", prompt: "List the key points of the attached page as short bullets." },
  { name: "Explain simply", prompt: "Explain the attached page in simple words, as if to a beginner." },
  { name: "Translate to English", prompt: "Translate the attached page into clear English." },
  { name: "Find action items", prompt: "From the attached page, list anything I should do, decide or follow up on." },
];
const SIZES = [0.85, 0.95, 1.1, 1.25];

function stored<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null");
    return Array.isArray(v) ? (v as T) : fallback;
  } catch {
    return fallback;
  }
}
function store(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {}
}

let nextId = 1;
const newTab = (url: string): Tab => ({ id: nextId++, stack: [url], idx: 0, run: 0 });

/**
 * A small browser beside the chat. Sites that allow it are shown live in a sandboxed frame; sites
 * that forbid framing (most large ones) are shown as readable text with their links, and can always
 * be opened in a real browser tab.
 */
export function BrowserPanel({
  request,
  onClose,
  onAsk,
}: {
  request: { url: string; n: number };
  onClose: () => void;
  /** Hands the open page to the chat with an instruction (an add-on, or "Ask AI"). */
  onAsk: (prompt: string, page: BrowsePage) => void;
}) {
  // Saved on this device only. The panel is created in the browser, so reading storage here is safe.
  const [marks, setMarks] = useState<Mark[]>(() => stored("rifaq-ai-bmarks", []));
  const [history, setHistory] = useState<Mark[]>(() => stored("rifaq-ai-bhist", []));
  const [addons, setAddons] = useState<Addon[]>(() => stored("rifaq-ai-addons", []));
  const [size, setSize] = useState(0.95);
  const [menu, setMenu] = useState(false);
  const [draft, setDraft] = useState<Addon>({ name: "", prompt: "" });
  const [tabs, setTabs] = useState<Tab[]>(() => [newTab(request.url || BROWSER_HOME)]);
  const [activeId, setActiveId] = useState(() => tabs[0].id);
  const [pages, setPages] = useState<Record<string, Loaded>>({});
  const [full, setFull] = useState(false);
  const [typed, setTyped] = useState<string | null>(null); // null = show the current address
  const barRef = useRef<HTMLInputElement>(null);

  // A new request from the chat opens in a new tab (or fills an empty one).
  const [seen, setSeen] = useState(request.n);
  if (request.n !== seen) {
    setSeen(request.n);
    setTyped(null);
    const cur = tabs.find((t) => t.id === activeId);
    if (cur && cur.stack[cur.idx] === BROWSER_HOME) setTabs(tabs.map((t) => (t.id === cur.id ? { ...t, stack: [request.url], idx: 0, view: undefined } : t)));
    else {
      const t = newTab(request.url || BROWSER_HOME);
      setTabs([...tabs, t]);
      setActiveId(t.id);
    }
  }

  const tab = tabs.find((t) => t.id === activeId) ?? tabs[0];
  const url = tab.stack[tab.idx];
  const home = url === BROWSER_HOME;
  const loaded = home ? undefined : pages[url];
  const page = loaded && !("error" in loaded) ? loaded : undefined;
  const error = loaded && "error" in loaded ? loaded.error : "";
  const loading = !home && !loaded;
  const view = tab.view ?? (page?.frameable ? "page" : "reader");

  useEffect(() => {
    if (home || pages[url]) return;
    const ctrl = new AbortController();
    fetch("/api/ai/browse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }), signal: ctrl.signal })
      .then(async (r) => {
        const j = (await r.json().catch(() => null)) as (BrowsePage & { error?: string }) | null;
        const ok = r.ok && j && !j.error;
        setPages((p) => ({ ...p, [url]: ok ? j : { error: j?.error || "unreachable" } }));
        if (ok)
          setHistory((h) => {
            const next = [{ t: j.title || host(url), u: url }, ...h.filter((x) => x.u !== url)].slice(0, 40);
            store("rifaq-ai-bhist", next);
            return next;
          });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setPages((p) => ({ ...p, [url]: { error: "unreachable" } }));
      });
    return () => ctrl.abort();
  }, [url, home, pages]);

  const patch = (fn: (t: Tab) => Tab) => setTabs((all) => all.map((t) => (t.id === tab.id ? fn(t) : t)));
  const go = (to: string) => {
    const dest = unwrap(to);
    if (!dest) return;
    setTyped(null);
    patch((t) => ({ ...t, stack: [...t.stack.slice(0, t.idx + 1), dest], idx: t.idx + 1, view: undefined }));
  };
  const step = (d: number) => (setTyped(null), patch((t) => ({ ...t, idx: Math.min(t.stack.length - 1, Math.max(0, t.idx + d)), view: undefined })));
  const reload = () => {
    setPages((p) => {
      const rest = { ...p };
      delete rest[url];
      return rest;
    });
    patch((t) => ({ ...t, run: t.run + 1 }));
  };
  const closeTab = (id: number) => {
    if (tabs.length === 1) return onClose();
    const i = tabs.findIndex((t) => t.id === id);
    const rest = tabs.filter((t) => t.id !== id);
    setTabs(rest);
    if (id === activeId) setActiveId(rest[Math.max(0, i - 1)].id);
    setTyped(null);
  };
  const marked = marks.some((m) => m.u === url);
  const toggleMark = () => {
    const next = marked ? marks.filter((m) => m.u !== url) : [...marks, { t: page?.title || host(url), u: url }].slice(-30);
    setMarks(next);
    store("rifaq-ai-bmarks", next);
  };
  const saveAddons = (next: Addon[]) => (setAddons(next), store("rifaq-ai-addons", next));
  const addTab = () => {
    const t = newTab(BROWSER_HOME);
    setTabs([...tabs, t]);
    setActiveId(t.id);
    setTyped("");
    requestAnimationFrame(() => barRef.current?.focus());
  };

  return (
    <section aria-label="Rifaq.ai browser" className={`ai-panel ${full ? "is-full" : ""}`}>
      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-line px-2 pt-2">
        <div role="tablist" aria-label="Browser tabs" className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {tabs.map((t) => {
            const u = t.stack[t.idx];
            const p = pages[u];
            const label = u === BROWSER_HOME ? "New tab" : (p && !("error" in p) && p.title) || host(u);
            const on = t.id === tab.id;
            return (
              <div key={t.id} className={`ai-btab ${on ? "is-on" : ""}`}>
                <button type="button" role="tab" aria-selected={on} title={label} className="flex min-w-0 flex-1 items-center gap-1.5 py-1.5 ps-2.5 text-start" onClick={() => (setActiveId(t.id), setTyped(null))}>
                  <Earth className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </button>
                <button type="button" aria-label={`Close tab: ${label}`} className="me-1 rounded p-0.5 hover:bg-line" onClick={() => closeTab(t.id)}>
                  <Close className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            );
          })}
          <button type="button" className="ai-icon-btn shrink-0" aria-label="New tab" onClick={addTab}>
            <Add className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <button type="button" className="ai-icon-btn" aria-label={full ? "Exit full screen" : "Full screen"} onClick={() => setFull((f) => !f)}>
          {full ? <Minimize className="h-4 w-4" aria-hidden="true" /> : <Maximize className="h-4 w-4" aria-hidden="true" />}
        </button>
        <button type="button" className="ai-icon-btn" aria-label="Close browser" onClick={onClose}>
          <Close className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Toolbar */}
      <form
        className="flex items-center gap-1 border-b border-line px-2 py-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          const to = toAddress(typed ?? "");
          if (to) go(to);
          barRef.current?.blur();
        }}
      >
        <button type="button" className="ai-icon-btn" aria-label="Back" disabled={tab.idx <= 0} onClick={() => step(-1)}>
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
        </button>
        <button type="button" className="ai-icon-btn" aria-label="Forward" disabled={tab.idx >= tab.stack.length - 1} onClick={() => step(1)}>
          <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
        </button>
        <button type="button" className="ai-icon-btn" aria-label="Reload" disabled={home} onClick={reload}>
          <Renew className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
        </button>
        <label className="ai-baddr">
          <Locked className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
          <span className="sr-only">Address or search</span>
          <input
            ref={barRef}
            dir="ltr"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="Search or type a web address"
            value={typed ?? (home ? "" : url)}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setTyped(e.target.value)}
          />
        </label>
        {!home && (
          <button type="button" className={`ai-icon-btn ${marked ? "is-on" : ""}`} aria-pressed={marked} aria-label={marked ? "Remove bookmark" : "Bookmark this page"} title={marked ? "Remove bookmark" : "Bookmark this page"} onClick={toggleMark}>
            {marked ? <StarFilled className="h-4 w-4" aria-hidden="true" /> : <Star className="h-4 w-4" aria-hidden="true" />}
          </button>
        )}
        <button type="button" className={`ai-icon-btn ${menu ? "is-on" : ""}`} aria-expanded={menu} aria-label="Add-ons" title="Add-ons" onClick={() => setMenu((m) => !m)}>
          <Plug className="h-4 w-4" aria-hidden="true" />
        </button>
        {!home && (
          <a className="ai-icon-btn" href={url} target="_blank" rel="noopener noreferrer" aria-label="Open in a new browser tab" title="Open in a new browser tab">
            <Launch className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </form>

      {/* Bookmarks bar */}
      {marks.length > 0 && (
        <nav aria-label="Bookmarks" className="flex gap-1 overflow-x-auto border-b border-line px-2 py-1 text-xs">
          {marks.map((m) => (
            <button key={m.u} type="button" title={m.u} className="flex max-w-40 shrink-0 items-center gap-1 rounded-md px-2 py-1 text-muted hover:bg-line hover:text-text" onClick={() => go(m.u)}>
              <StarFilled className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
              <span className="truncate">{m.t}</span>
            </button>
          ))}
        </nav>
      )}

      {/* Add-ons */}
      {menu && (
        <div className="ai-bmenu" role="region" aria-label="Add-ons">
          <p className="text-xs text-muted">Add-ons run on the page you have open: its text goes to the chat with the add-on’s instruction.</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[...ADDONS, ...addons].map((a, i) => (
              <span key={`${a.name}:${i}`} className="inline-flex items-center">
                <button
                  type="button"
                  className="ai-chip ai-chip-accent"
                  disabled={!page}
                  title={page ? a.prompt : "Open a page first"}
                  onClick={() => {
                    if (!page) return;
                    onAsk(a.prompt, page);
                    setMenu(false);
                  }}
                >
                  {a.name}
                </button>
                {i >= ADDONS.length && (
                  <button type="button" className="ms-0.5 rounded p-1 text-muted hover:text-text" aria-label={`Delete add-on: ${a.name}`} onClick={() => saveAddons(addons.filter((_, k) => k !== i - ADDONS.length))}>
                    <TrashCan className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </span>
            ))}
          </div>
          <form
            className="mt-3 flex flex-wrap items-end gap-2 border-t border-line pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              const name = draft.name.trim().slice(0, 40);
              const prompt = draft.prompt.trim().slice(0, 600);
              if (!name || !prompt || addons.length >= 20) return;
              saveAddons([...addons, { name, prompt }]);
              setDraft({ name: "", prompt: "" });
            }}
          >
            <label className="flex min-w-28 flex-1 flex-col gap-1 text-xs text-muted">
              New add-on name
              <input className="ai-binput" value={draft.name} maxLength={40} placeholder="Pros and cons" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <label className="flex min-w-44 flex-[2] flex-col gap-1 text-xs text-muted">
              What it should do with the page
              <input className="ai-binput" value={draft.prompt} maxLength={600} placeholder="List the pros and cons from the attached page." onChange={(e) => setDraft({ ...draft, prompt: e.target.value })} />
            </label>
            <button type="submit" className="ai-chip ai-chip-accent" disabled={!draft.name.trim() || !draft.prompt.trim()}>
              <Add className="h-3 w-3" aria-hidden="true" /> Add
            </button>
          </form>
        </div>
      )}

      {/* Page */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {home ? (
          <div className="h-full overflow-y-auto p-6 text-center">
            <Earth className="mx-auto mt-6 h-9 w-9 text-accent" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-semibold">Rifaq.ai browser</h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted">Type an address or a search above, or ask in the chat: “open wikipedia.org”.</p>
            <div className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-2 sm:grid-cols-3">
              {QUICK.map((q) => (
                <button key={q.u} type="button" className="ai-chip justify-center py-2" onClick={() => go(q.u)}>
                  {q.t}
                </button>
              ))}
            </div>
            {history.length > 0 && (
              <div className="mx-auto mt-8 max-w-md text-start">
                <p className="flex items-center text-xs font-medium text-muted">
                  Recently visited
                  <button type="button" className="ms-auto underline underline-offset-2 hover:text-text" onClick={() => (setHistory([]), store("rifaq-ai-bhist", []))}>
                    Clear
                  </button>
                </p>
                <ul className="mt-2 space-y-0.5 text-sm">
                  {history.slice(0, 12).map((h) => (
                    <li key={h.u}>
                      <button type="button" className="flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-start hover:bg-line" onClick={() => go(h.u)}>
                        <span className="truncate">{h.t}</span>
                        <span className="ms-auto shrink-0 text-xs text-muted">{host(h.u)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : loading ? (
          <p role="status" className="p-6 text-sm text-muted">
            Loading {host(url)}…
          </p>
        ) : error ? (
          <div className="p-6 text-sm">
            <p className="font-medium">This page couldn’t be opened here.</p>
            <p className="mt-1 text-muted">{ERRORS[error] ?? ERRORS.unreachable}</p>
            <a className="ai-chip ai-chip-accent mt-4" href={url} target="_blank" rel="noopener noreferrer">
              <Launch className="h-3 w-3" aria-hidden="true" /> Open in a new browser tab
            </a>
          </div>
        ) : view === "page" ? (
          <iframe
            key={`${tab.id}:${url}:${tab.run}`}
            title={page?.title || host(url)}
            src={url}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
            referrerPolicy="no-referrer"
            className="h-full w-full border-0 bg-white"
          />
        ) : (
          <article className="ai-breader" dir="auto" style={{ fontSize: `${size}rem` }}>
            {!page?.frameable && (
              <p className="ai-bnote">
                <Document className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{host(url)} doesn’t allow being shown inside other sites, so this is its text.</span>
                <a href={url} target="_blank" rel="noopener noreferrer" className="shrink-0 font-medium text-accent underline underline-offset-2">
                  Open the real page
                </a>
              </p>
            )}
            <h1>{page?.title}</h1>
            {page?.description && <p className="text-muted">{page.description}</p>}
            {page?.blocks.map((b, i) => (b.k === "h" ? <h2 key={i}>{b.t}</h2> : b.k === "li" ? <p key={i} className="ai-bli">{b.t}</p> : <p key={i}>{b.t}</p>))}
            {!page?.blocks.length && <p className="text-muted">No readable text was found on this page.</p>}
            {page && page.links.length > 0 && (
              <>
                <h2>Links on this page</h2>
                <ul className="ai-blinks">
                  {page.links.map((l) => (
                    <li key={l.u}>
                      <a
                        href={unwrap(l.u)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey) return; // let people open it in a real tab
                          e.preventDefault();
                          go(l.u);
                        }}
                      >
                        {l.t}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </article>
        )}
      </div>

      <footer className="flex items-center gap-1.5 border-t border-line px-3 py-2 text-xs">
        {page && (
          <div role="group" aria-label="View" className="flex rounded-full border border-line p-0.5">
            {(["page", "reader"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                disabled={v === "page" && !page.frameable}
                title={v === "page" && !page.frameable ? "This site doesn't allow being shown inside other sites" : undefined}
                onClick={() => patch((t) => ({ ...t, view: v }))}
                className={`rounded-full px-3 py-1 capitalize disabled:opacity-40 ${view === v ? "bg-accent text-bg" : "text-muted hover:text-text"}`}
              >
                {v === "page" ? "Live page" : "Reader"}
              </button>
            ))}
          </div>
        )}
        {page && (
          <button type="button" className="ai-chip ai-chip-accent" onClick={() => onAsk("", page)}>
            Ask AI about this page
          </button>
        )}
        {page && view === "reader" && (
          <button type="button" className="ai-chip" aria-label="Change text size" title="Text size" onClick={() => setSize((s) => SIZES[(SIZES.indexOf(s) + 1) % SIZES.length] ?? 1)}>
            <TextScale className="h-3 w-3" aria-hidden="true" /> Text size
          </button>
        )}
        <span className="ms-auto truncate text-muted">{home ? "Pages open in a sandbox, signed out." : host(url)}</span>
      </footer>
    </section>
  );
}
