"use client";

import { ChevronLeft, ChevronRight, Close, Copy, Download, Launch, Maximize, Minimize, Renew } from "@carbon/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Artifact } from "./AiMarkdown";

/** The page the preview frame runs. Sandboxed without same-origin, so it can't touch this site. */
export function artifactDoc(type: Artifact["type"], code: string) {
  if (type === "svg")
    return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%}body{display:grid;place-items:center;background:#fff}svg{max-width:100%;max-height:100vh;height:auto}</style></head><body>${code}</body></html>`;
  if (type === "react") {
    // JSX/TSX: compiled in the frame with Babel, React and any other imported packages come from esm.sh.
    const src = JSON.stringify(code).replace(/<\/script/gi, "<\\/script");
    return String.raw`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://cdn.tailwindcss.com"></script>
<script src="https://unpkg.com/@babel/standalone@7/babel.min.js"></script>
<style>body{margin:0;font-family:system-ui,sans-serif;background:#fff;color:#111}#err{display:none;margin:0;padding:14px;white-space:pre-wrap;font:13px/1.5 ui-monospace,Menlo,monospace;color:#b42318;background:#fff5f4}</style>
</head><body><div id="root"></div><pre id="err"></pre>
<script type="module">
const show = (m) => { const e = document.getElementById("err"); e.style.display = "block"; e.textContent = String(m && m.stack || m); };
window.addEventListener("error", (e) => show(e.error || e.message));
window.addEventListener("unhandledrejection", (e) => show(e.reason));
try {
  const R = "https://esm.sh/react@19", D = "https://esm.sh/react-dom@19";
  const pin = { react: R, "react/jsx-runtime": R + "/jsx-runtime", "react-dom": D, "react-dom/client": D + "/client" };
  let out = Babel.transform(${src}, { filename: "App.tsx", presets: [["react", { runtime: "automatic" }], "typescript"] }).code;
  // Bare imports (react, lucide-react, framer-motion…) load from esm.sh, all sharing one React.
  out = out.replace(/(from\s*|import\s*\(?\s*)(["'])([^"'./][^"']*)\2/g, (m, pre, q, name) =>
    name.startsWith("http") ? m : pre + q + (pin[name] || "https://esm.sh/" + name + "?deps=react@19,react-dom@19") + q);
  const selfRenders = /createRoot\s*\(|ReactDOM\.render\s*\(/.test(out);
  const mod = await import(URL.createObjectURL(new Blob([out], { type: "text/javascript" })));
  if (!selfRenders) {
    const C = mod.default || mod.App || Object.values(mod).find((v) => typeof v === "function");
    if (!C) throw new Error("No component found. Export one, e.g. export default function App() { ... }");
    const React = await import(R);
    const { createRoot } = await import(pin["react-dom/client"]);
    createRoot(document.getElementById("root")).render(React.createElement(C));
  }
} catch (e) { show(e); }
</script></body></html>`;
  }
  if (type === "js")
    return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:13px/1.5 ui-monospace,Menlo,monospace;background:#0f1012;color:#edeae4}pre{margin:0;padding:14px;white-space:pre-wrap}.e{color:#ff8a80}</style></head><body><pre id="o"></pre><script>
var o=document.getElementById("o");function w(c,a){var s=document.createElement("div");if(c)s.className=c;s.textContent=[].map.call(a,function(x){try{return typeof x==="object"?JSON.stringify(x,null,2):String(x)}catch(e){return String(x)}}).join(" ");o.appendChild(s)}
console.log=console.info=function(){w("",arguments)};console.warn=console.error=function(){w("e",arguments)};window.onerror=function(m){w("e",["Error: "+m])};
</script><script>${code.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
  return /<html[\s>]/i.test(code) ? code : `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${code}</body></html>`;
}

/** Forwards the preview's console output and errors to the panel's Console tab. */
const BRIDGE = `<script>(function(){var p=function(l,a){try{parent.postMessage({rifaqLog:l,text:[].map.call(a,function(x){try{return typeof x==="object"&&x!==null?(x.stack||JSON.stringify(x,null,2)):String(x)}catch(e){return String(x)}}).join(" ").slice(0,4000)},"*")}catch(e){}};["log","info","warn","error","debug"].forEach(function(k){var o=console[k];console[k]=function(){p(k,arguments);o&&o.apply(console,arguments)}});addEventListener("error",function(e){p("error",[e.message+(e.lineno?" (line "+e.lineno+")":"")])});addEventListener("unhandledrejection",function(e){p("error",["Unhandled promise rejection: "+(e.reason&&e.reason.message||e.reason)])})})()<\/script>`;
const withBridge = (doc: string) => (/<head[^>]*>/i.test(doc) ? doc.replace(/<head[^>]*>/i, (h) => h + BRIDGE) : BRIDGE + doc);

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "artifact";

export function ArtifactPanel({
  artifact,
  versions,
  onSelect,
  onClose,
}: {
  artifact: Artifact;
  versions: Artifact[];
  onSelect: (a: Artifact) => void;
  onClose: () => void;
}) {
  // Remounted per artifact (key), so all of this starts fresh for each one.
  const [userTab, setTab] = useState<"preview" | "code" | "console" | null>(null);
  const [logs, setLogs] = useState<{ level: string; text: string }[]>([]);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [edits, setEdits] = useState<string | null>(null); // null = not edited: follow the model's code
  const [liveEdit, setLiveEdit] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const [reload, setReload] = useState(0);
  const codeRef = useRef<HTMLTextAreaElement>(null);

  const edited = edits !== null;
  const code = edits ?? artifact.code;
  // While it's still being written, show the code; once finished, run it (unless the user picked a tab).
  const tab = userTab ?? (artifact.done ? "preview" : "code");
  const setCode = (v: string) => setEdits(v);

  // While streaming, keep the code view scrolled to the newest line.
  useEffect(() => {
    if (!artifact.done && codeRef.current) codeRef.current.scrollTop = codeRef.current.scrollHeight;
  }, [artifact.code, artifact.done]);

  // Edits re-run the preview after a short pause.
  useEffect(() => {
    if (edits === null) return;
    const t = setTimeout(() => setLiveEdit(edits), 450);
    return () => clearTimeout(t);
  }, [edits]);

  const live = edited ? (liveEdit ?? artifact.code) : artifact.code;
  const doc = useMemo(() => (artifact.type === "svg" ? artifactDoc(artifact.type, live) : withBridge(artifactDoc(artifact.type, live))), [artifact.type, live]);
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { rifaqLog?: string; text?: string } | null;
      if (e.source !== frameRef.current?.contentWindow || !d || typeof d.rifaqLog !== "string") return;
      setLogs((l) => [...l.slice(-199), { level: d.rifaqLog!, text: String(d.text ?? "") }]);
    };
    addEventListener("message", onMsg);
    return () => removeEventListener("message", onMsg);
  }, []);
  const errors = logs.filter((l) => l.level === "error").length;
  const n = versions.findIndex((v) => v.key === artifact.key);

  return (
    <section
      aria-label={`Artifact: ${artifact.title}`}
      className={`ai-panel ${full ? "is-full" : ""}`}
    >
      <header className="flex items-center gap-2 border-b border-line px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{artifact.title}</p>
          <p className="text-[11px] text-muted">
            {artifact.type.toUpperCase()}
            {versions.length > 1 && ` · version ${n + 1} of ${versions.length}`}
            {edited && " · edited"}
            {!artifact.done && " · building…"}
          </p>
        </div>
        {versions.length > 1 && (
          <span className="flex">
            <button type="button" className="ai-icon-btn" aria-label="Previous version" disabled={n <= 0} onClick={() => onSelect(versions[n - 1])}>
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button type="button" className="ai-icon-btn" aria-label="Next version" disabled={n >= versions.length - 1} onClick={() => onSelect(versions[n + 1])}>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </span>
        )}
        <div role="tablist" className="flex rounded-full border border-line p-0.5 text-xs">
          {(artifact.type === "svg" ? (["preview", "code"] as const) : (["preview", "code", "console"] as const)).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-full px-3 py-1 capitalize ${tab === t ? "bg-accent text-bg" : "text-muted hover:text-text"}`}
            >
              {t}
              {t === "console" && errors > 0 && <span className="ms-1 rounded-full bg-red-500 px-1.5 text-[10px] text-white">{errors}</span>}
            </button>
          ))}
        </div>
        <button type="button" className="ai-icon-btn" aria-label={full ? "Exit full screen" : "Full screen"} onClick={() => setFull((f) => !f)}>
          {full ? <Minimize className="h-4 w-4" aria-hidden="true" /> : <Maximize className="h-4 w-4" aria-hidden="true" />}
        </button>
        <button type="button" className="ai-icon-btn" aria-label="Close artifact" onClick={onClose}>
          <Close className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>

      <div className="relative min-h-0 flex-1">
        <iframe
          ref={frameRef}
          key={reload}
          title={artifact.title}
          srcDoc={doc}
          sandbox="allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads"
          allow="fullscreen; clipboard-write"
          className={`h-full w-full border-0 bg-white ${tab === "preview" ? "" : "hidden"}`}
        />
        {tab === "preview" ? null : tab === "console" ? (
          <div className="ai-editor overflow-y-auto" dir="ltr" role="log" aria-label="Console output">
            {!logs.length && <p className="text-muted">No console output yet. Anything the code logs, and any errors, appear here.</p>}
            {logs.map((l, k) => (
              <p key={k} className={`whitespace-pre-wrap border-b border-line/40 py-1 ${l.level === "error" ? "text-red-500" : l.level === "warn" ? "text-amber-500" : ""}`}>
                {l.text}
              </p>
            ))}
          </div>
        ) : (
          <textarea
            ref={codeRef}
            value={code}
            spellCheck={false}
            dir="ltr"
            aria-label="Code (editable)"
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Tab" && !e.shiftKey) {
                e.preventDefault();
                const el = e.currentTarget;
                const { selectionStart: s, selectionEnd: en } = el;
                const v = el.value.slice(0, s) + "  " + el.value.slice(en);
                setCode(v);
                requestAnimationFrame(() => el.setSelectionRange(s + 2, s + 2));
              }
            }}
            className="ai-editor"
          />
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-1.5 border-t border-line px-3 py-2 text-xs">
        <button type="button" className="ai-chip" onClick={() => (setLogs([]), setReload((r) => r + 1))}>
          <Renew className="h-3 w-3" aria-hidden="true" /> Re-run
        </button>
        <button type="button" className="ai-chip" onClick={() => navigator.clipboard?.writeText(code)}>
          <Copy className="h-3 w-3" aria-hidden="true" /> Copy code
        </button>
        <button
          type="button"
          className="ai-chip"
          onClick={() => {
            const svg = artifact.type === "svg";
            const blob = new Blob([svg ? code : artifactDoc(artifact.type, code)], { type: svg ? "image/svg+xml" : "text/html" });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = `${slug(artifact.title)}.${svg ? "svg" : "html"}`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          }}
        >
          <Download className="h-3 w-3" aria-hidden="true" /> Download
        </button>
        {artifact.type !== "svg" && (
          <button
            type="button"
            className="ai-chip"
            title="Open the running preview in its own browser tab"
            onClick={() => {
              const id = Math.random().toString(36).slice(2);
              try {
                localStorage.setItem(`rifaq-ai-run:${id}`, JSON.stringify({ title: artifact.title, doc: artifactDoc(artifact.type, code) }));
              } catch {
                return;
              }
              window.open(`/ai/run#${id}`, "_blank", "noopener");
            }}
          >
            <Launch className="h-3 w-3" aria-hidden="true" /> New tab
          </button>
        )}
        {edited && (
          <button
            type="button"
            className="ai-chip"
            onClick={() => {
              setEdits(null);
              setLiveEdit(null);
            }}
          >
            Reset edits
          </button>
        )}
        <span className="ms-auto text-muted">Edit the code: the preview updates as you type.</span>
      </footer>
    </section>
  );
}
