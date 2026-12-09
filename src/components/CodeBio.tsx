"use client";

import { useEffect, useRef, useState } from "react";

/**
 * "Profile as code": a small editor window that types out a TypeScript object describing me when it
 * scrolls into view. All values come from the CMS (role, location, current job, stack, clients).
 * The finished code is laid out invisibly underneath first, so typing never shifts the page; screen
 * readers get the whole text at once. Reduced motion shows it fully typed.
 */

type Tok = { t: string; c?: "kw" | "key" | "str" | "num" | "punc" | "com" };
export type CodeBioField = { key: string; value: string | number | string[] };

function tokens(name: string, fields: CodeBioField[], comment: string): Tok[] {
  const out: Tok[] = [
    { t: "// ", c: "com" },
    { t: comment, c: "com" },
    { t: "\n" },
    { t: "const ", c: "kw" },
    { t: name },
    { t: " = {", c: "punc" },
    { t: "\n" },
  ];
  for (const f of fields) {
    out.push({ t: "  " }, { t: f.key, c: "key" }, { t: ": ", c: "punc" });
    if (Array.isArray(f.value)) {
      // Lists go one item per line, like a formatter would, so nothing runs off the card.
      const list = f.value;
      out.push({ t: "[", c: "punc" }, { t: "\n" });
      list.forEach((v) => {
        out.push({ t: "    " }, { t: JSON.stringify(v), c: "str" }, { t: ",", c: "punc" }, { t: "\n" });
      });
      out.push({ t: "  " }, { t: "]", c: "punc" });
    } else if (typeof f.value === "number") {
      out.push({ t: String(f.value), c: "num" });
    } else {
      out.push({ t: JSON.stringify(f.value), c: "str" });
    }
    out.push({ t: ",", c: "punc" }, { t: "\n" });
  }
  out.push({ t: "};", c: "punc" }, { t: "\n\n" }, { t: "export default ", c: "kw" }, { t: name }, { t: ";", c: "punc" });
  return out;
}

const COLOR: Record<NonNullable<Tok["c"]>, string> = {
  kw: "text-accent",
  key: "text-muted",
  str: "text-text",
  num: "text-accent",
  punc: "text-muted",
  com: "text-muted/70 italic",
};

function Code({ toks, upto }: { toks: Tok[]; upto: number }) {
  // Where each token starts in the full text, so each one shows only its typed part.
  const starts = toks.reduce<number[]>((acc, k, i) => [...acc, i ? acc[i - 1] + toks[i - 1].t.length : 0], []);
  return (
    <>
      {toks.map((k, i) => {
        const room = upto - starts[i];
        if (room <= 0) return null;
        const s = k.t.slice(0, room);
        return (
          <span key={i} className={k.c ? COLOR[k.c] : "text-text"}>
            {s}
          </span>
        );
      })}
    </>
  );
}

export function CodeBio({ name, file, comment, fields }: { name: string; file: string; comment: string; fields: CodeBioField[] }) {
  const toks = tokens(name, fields, comment);
  const full = toks.map((k) => k.t).join("");
  const box = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        // About 1.8 s whatever the length, typed in small bursts like a fast typist.
        const t0 = performance.now();
        const dur = reduce ? 0 : 1800;
        const tick = (now: number) => {
          const p = dur ? Math.min(1, (now - t0) / dur) : 1;
          setN(Math.round(p * full.length));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [full.length]);

  const done = n >= full.length;
  return (
    <div ref={box} dir="ltr" className="code-bio mt-10 overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_24px_60px_-30px_color-mix(in_oklab,var(--accent)_35%,transparent)]">
      <div className="flex items-center gap-3 border-b border-line bg-bg/40 px-4 py-3">
        <span aria-hidden="true" className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-accent/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-accent/40" />
          <span className="h-2.5 w-2.5 rounded-full bg-accent/20" />
        </span>
        <span className="font-mono text-xs text-muted">{file}</span>
        <span className={`ms-auto font-mono text-[11px] transition-opacity duration-500 ${done ? "text-accent opacity-100" : "opacity-0"}`}>✓ compiled</span>
      </div>
      <div className="relative overflow-x-auto p-5 sm:p-6">
        {/* The finished code, invisible, holds the box at its final size. */}
        <pre aria-label={full} className="invisible whitespace-pre-wrap break-words font-mono text-[13px] leading-6 sm:whitespace-pre sm:text-sm">
          {full}
        </pre>
        <pre aria-hidden="true" className="absolute inset-5 whitespace-pre-wrap break-words font-mono text-[13px] leading-6 sm:inset-6 sm:whitespace-pre sm:text-sm">
          <Code toks={toks} upto={n} />
          <span className={`code-caret ${done ? "is-done" : ""}`} />
        </pre>
      </div>
    </div>
  );
}
