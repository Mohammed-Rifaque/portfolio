"use client";

import { useEffect, useRef, useState } from "react";
import { ColorPalette } from "@carbon/icons-react";

/** Accent choices: [id, name, light-mode colour, dark-mode colour]. "" keeps the site's own (CMS) accent. */
export const ACCENTS = [
  ["", "Gold", "#7b1e2b", "#d9bc82"],
  ["rose", "Rose", "#9f2f45", "#e07a8a"],
  ["orange", "Orange", "#c2410c", "#ff7a3d"],
  ["lime", "Lime", "#4d7c0f", "#c8f03c"],
  ["teal", "Teal", "#0f766e", "#5ec8b4"],
  ["blue", "Blue", "#1d4ed8", "#8ab4f8"],
  ["mono", "Mono", "#1c1714", "#ece6da"],
] as const;

/** Lets visitors pick the accent colour; saved in localStorage and set as data-accent on <html>. */
export function AccentPicker({ label = "Accent colour" }: { label?: string }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function pick(id: string) {
    if (id) document.documentElement.setAttribute("data-accent", id);
    else document.documentElement.removeAttribute("data-accent");
    try {
      if (id) localStorage.setItem("accent", id);
      else localStorage.removeItem("accent");
    } catch {}
    setCurrent(id);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setCurrent(document.documentElement.getAttribute("data-accent") ?? "");
          setOpen((o) => !o);
        }}
        aria-label={label}
        aria-expanded={open}
        className="press grid h-11 w-11 place-items-center rounded-full border border-line text-accent transition hover:border-accent sm:h-9 sm:w-9"
      >
        <ColorPalette aria-hidden="true" className="h-4 w-4" />
      </button>
      {open && (
        <div
          role="radiogroup"
          aria-label={label}
          className="absolute end-0 top-full z-50 mt-2 grid w-max grid-cols-7 gap-2 rounded-2xl border border-line bg-surface p-3 shadow-2xl max-sm:fixed max-sm:inset-x-4 max-sm:top-[4.25rem] max-sm:mt-0 max-sm:w-auto max-sm:justify-items-center"
        >
          {ACCENTS.map(([id, name, light, dark]) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={current === id}
              aria-label={name}
              title={name}
              onClick={() => pick(id)}
              style={{ "--sw-l": light, "--sw-d": dark } as React.CSSProperties}
              className="h-7 w-7 rounded-full bg-[var(--sw-l)] ring-offset-2 ring-offset-surface transition hover:scale-110 aria-checked:ring-2 aria-checked:ring-text dark:bg-[var(--sw-d)]"
            />
          ))}
        </div>
      )}
    </div>
  );
}
