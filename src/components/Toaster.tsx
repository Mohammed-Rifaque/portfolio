"use client";

import {
  CheckmarkFilled,
  Close,
  ErrorFilled,
  InformationFilled,
} from "@carbon/icons-react";
import { useSyncExternalStore } from "react";

/**
 * Tiny toast system: call toast.success("…") / toast.error("…") from any client component;
 * <Toaster /> (once, in the layout) shows them. Screen readers hear them via a live region.
 */
type Kind = "success" | "error" | "info";
type Item = { id: number; kind: Kind; text: string };

let items: Item[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function dismiss(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}
function push(kind: Kind, text: string, ms = 5000) {
  const id = ++seq;
  items = [...items.slice(-3), { id, kind, text }]; // at most 4 on screen
  emit();
  setTimeout(() => dismiss(id), ms);
}

export const toast = {
  success: (text: string) => push("success", text),
  error: (text: string) => push("error", text, 7000),
  info: (text: string) => push("info", text),
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const EMPTY: Item[] = [];

const ICON = {
  success: CheckmarkFilled,
  error: ErrorFilled,
  info: InformationFilled,
};
const TONE = {
  success: "text-emerald-500",
  error: "text-red-500",
  info: "text-accent",
};

export function Toaster({ closeLabel = "Close" }: { closeLabel?: string }) {
  const list = useSyncExternalStore(
    subscribe,
    () => items,
    () => EMPTY,
  );
  return (
    <div
      aria-live="polite"
      role="status"
      className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4 print:hidden"
    >
      {list.map((t) => {
        const Icon = ICON[t.kind];
        return (
          <div
            key={t.id}
            className="toast pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm shadow-xl"
          >
            <Icon
              aria-hidden="true"
              className={`mt-0.5 h-5 w-5 shrink-0 ${TONE[t.kind]}`}
            />
            <p className="flex-1">{t.text}</p>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label={closeLabel}
              className="rounded-full p-0.5 text-muted hover:text-text"
            >
              <Close aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
