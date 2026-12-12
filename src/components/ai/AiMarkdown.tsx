"use client";

import { Application, Checkmark, Code, Copy, Earth, Image as ImageIcon, PlayFilledAlt, Save } from "@carbon/icons-react";
import { memo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export type Artifact = { key: string; title: string; type: "html" | "svg" | "js" | "react"; code: string; done: boolean };

/**
 * Pulls ```artifact html "Title"``` blocks out of a reply (also while one is still streaming) and
 * leaves a small placeholder block the renderer turns into a card.
 */
/** Rewrites the looser forms models sometimes use into the canonical artifact fence. */
export function normalizeArtifacts(md: string) {
  return md
    // Models sometimes put the label on its own line before a normal fence: artifact html "Title" + ```html
    .replace(/(^|\n)[ \t]*[`*_]*artifact[ \t]+(html|svg|react)[ \t]*("[^"\n]*")?[`*_]*[ \t]*\n+```[\w-]*[ \t]*\n/gi, (_m, pre, type, title) => `${pre}\`\`\`artifact ${type.toLowerCase()} ${title ?? ""}\n`)
    // A whole HTML document in a plain html block is an artifact too, titled from its <title>.
    .replace(/(^|\n)```html[ \t]*\n(?=[ \t]*(<!doctype html|<html))/gi, (_m, pre, _d, off: number, all: string) => {
      const title = /<title>([^<]{1,60})<\/title>/i.exec(all.slice(off, off + 3000))?.[1]?.trim().replace(/"/g, "'") ?? "Web page";
      return `${pre}\`\`\`artifact html "${title}"\n`;
    });
}

/** How many artifacts have started in a (possibly still streaming) reply. */
export const countArtifacts = (md: string) => (normalizeArtifacts(md).match(/```artifact[ \t]+(html|svg|react)/g) ?? []).length;

export function splitArtifacts(md: string, msgKey: string): { md: string; artifacts: Artifact[] } {
  const artifacts: Artifact[] = [];
  md = normalizeArtifacts(md);
  const re = /```artifact[ \t]+(html|svg|react)[ \t]*(?:"([^"\n]*)")?[^\n]*\n([\s\S]*?)(\n```[ \t]*(?=\n|$)|$)/g;
  const out = md.replace(re, (_m, type: "html" | "svg" | "react", title: string | undefined, code: string, close: string) => {
    const i = artifacts.length;
    artifacts.push({ key: `${msgKey}:${i}`, type, title: (title || (type === "svg" ? "Drawing" : type === "react" ? "React component" : "Web page")).trim(), code, done: Boolean(close) });
    return `\n\`\`\`artifact-ref\n${i}\n\`\`\`\n`;
  });
  return { md: out, artifacts };
}

/** Addresses the reply asks the Rifaq.ai browser to open: finished ```browser blocks, in order. */
export function browserUrls(md: string) {
  return [...md.matchAll(/```browser[ \t]*\n?[ \t]*([^\s`]+)[ \t]*\n?```/g)].map((m) => m[1]);
}

function BrowserCard({ url, onOpen }: { url: string; onOpen?: (url: string) => void }) {
  let host = url;
  try {
    host = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {}
  return (
    <button type="button" onClick={() => onOpen?.(url)} className="ai-artifact-card">
      <span className="ai-artifact-icon" aria-hidden="true">
        <Earth className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1 text-start">
        <span className="block truncate font-medium text-text">{host}</span>
        <span className="block truncate text-xs text-muted">Open in the Rifaq.ai browser · {url}</span>
      </span>
    </button>
  );
}

const RUNNABLE: Record<string, Artifact["type"]> = { html: "html", htm: "html", svg: "svg", xml: "svg", js: "js", javascript: "js", mjs: "js", jsx: "react", tsx: "react", react: "react" };

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="ai-chip"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        });
      }}
    >
      {done ? <Checkmark className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
      {done ? "Copied" : label}
    </button>
  );
}

/** Asks before writing: "Save" becomes "Overwrite src/x.ts?" until confirmed. */
function SaveButton({ path, text, onSave }: { path: string; text: string; onSave: (path: string, code: string) => Promise<string> }) {
  const [state, setState] = useState<"idle" | "confirm" | "saving" | "saved" | string>("idle");
  return (
    <button
      type="button"
      className="ai-chip ai-chip-accent"
      title={`Write this block to ${path} in your open folder`}
      disabled={state === "saving"}
      onBlur={() => state === "confirm" && setState("idle")}
      onClick={async () => {
        if (state !== "confirm") return setState("confirm");
        setState("saving");
        const err = await onSave(path, text);
        setState(err || "saved");
        setTimeout(() => setState("idle"), err ? 5000 : 1800);
      }}
    >
      {state === "saved" ? <Checkmark className="h-3 w-3" aria-hidden="true" /> : <Save className="h-3 w-3" aria-hidden="true" />}
      {state === "idle" ? "Save to folder" : state === "confirm" ? `Write ${path}?` : state === "saving" ? "Saving…" : state === "saved" ? "Saved" : state}
    </button>
  );
}

function CodeBlock({ lang, text, path, onRun, onSave }: { lang: string; text: string; path?: string; onRun?: (a: Artifact) => void; onSave?: (path: string, code: string) => Promise<string> }) {
  // JSX in a block tagged js/ts still needs the React runner.
  const looksReact = /from\s+['"]react['"]|<\/?[A-Z][\w.]*[\s/>]|React\.createElement/.test(text);
  const base = RUNNABLE[lang.toLowerCase()] ?? (/^(ts|typescript)$/i.test(lang) && looksReact ? "react" : undefined);
  const run = base === "js" && looksReact ? "react" : base;
  return (
    <div className="ai-code">
      <div className="ai-code-bar">
        <span>{path ? `${path}` : lang || "code"}</span>
        <span className="flex gap-1">
          {run && onRun && (
            <button type="button" className="ai-chip ai-chip-accent" onClick={() => onRun({ key: `run:${text.length}:${text.slice(0, 40)}`, title: `Playground (${lang})`, type: run, code: text, done: true })}>
              <PlayFilledAlt className="h-3 w-3" aria-hidden="true" /> Run
            </button>
          )}
          {path && onSave && <SaveButton path={path} text={text} onSave={onSave} />}
          <CopyButton text={text} />
        </span>
      </div>
      <pre dir="ltr">
        <code>{text}</code>
      </pre>
    </div>
  );
}

function ArtifactCard({ a, onOpen, active }: { a: Artifact; onOpen: (a: Artifact) => void; active: boolean }) {
  const lines = a.code.split("\n").length;
  return (
    <button type="button" onClick={() => onOpen(a)} className={`ai-artifact-card ${active ? "is-active" : ""}`}>
      <span className="ai-artifact-icon" aria-hidden="true">
        {a.type === "svg" ? <ImageIcon className="h-5 w-5" /> : a.type === "react" ? <Application className="h-5 w-5" /> : <Code className="h-5 w-5" />}
      </span>
      <span className="min-w-0 flex-1 text-start">
        <span className="block truncate font-medium text-text">{a.title}</span>
        <span className="block text-xs text-muted">
          {a.done ? `${a.type.toUpperCase()} · ${lines} lines · Click to open` : `Building… ${lines} lines`}
        </span>
      </span>
      {!a.done && <span className="ai-dot-pulse" aria-hidden="true" />}
    </button>
  );
}

/** Safe Markdown: no raw HTML, links open in a new tab, code blocks get Copy (and Run for web code). */
export const AiMarkdown = memo(function AiMarkdown({
  text,
  msgKey,
  onOpenArtifact,
  activeKey,
  onSaveFile,
  onOpenUrl,
}: {
  onOpenUrl?: (url: string) => void;
  onSaveFile?: (path: string, code: string) => Promise<string>;
  text: string;
  msgKey: string;
  onOpenArtifact: (a: Artifact) => void;
  activeKey?: string;
}) {
  const { md, artifacts } = splitArtifacts(text, msgKey);
  return (
    <div className="ai-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children, node }) => {
            const raw = String(children ?? "");
            const lang = /language-([\w+#-]+)/.exec(className || "")?.[1] ?? "";
            if (!lang && !raw.includes("\n")) return <code className="ai-inline">{children}</code>;
            if (lang === "artifact-ref") {
              const a = artifacts[Number(raw.trim())];
              return a ? <ArtifactCard a={a} onOpen={onOpenArtifact} active={activeKey === a.key} /> : null;
            }
            if (lang === "browser") {
              const url = (raw.trim() || String((node?.data as { meta?: unknown } | undefined)?.meta ?? "")).split(/\s/)[0];
              return url ? <BrowserCard url={url} onOpen={onOpenUrl} /> : null;
            }
            // A block that names its file (```ts path=src/x.ts) can be saved into the open folder.
            const meta = String((node?.data as { meta?: unknown } | undefined)?.meta ?? "");
            const path = /(?:^|\s)path=["']?([^\s"']+)/.exec(meta)?.[1];
            return <CodeBlock lang={lang} path={path} text={raw.replace(/\n$/, "")} onRun={onOpenArtifact} onSave={onSaveFile} />;
          },
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="ai-table">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {md}
      </ReactMarkdown>
    </div>
  );
});
