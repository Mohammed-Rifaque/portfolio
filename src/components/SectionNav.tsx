"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Close, Menu } from "@carbon/icons-react";

type Item = { href: string; label: string; section?: string };

/**
 * Header menu. Desktop: inline links with the section currently on screen highlighted.
 * Phones: a "Menu" button that opens the same links in a panel under the header
 * (Escape or picking a link closes it, focus returns to the button).
 * Highlighting only runs on the home page, where the sections exist.
 */
export function SectionNav({ items, menuLabel, closeLabel }: { items: Item[]; menuLabel: string; closeLabel: string }) {
  const [active, setActive] = useState("");
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  // One underline that slides from link to link as the active section changes.
  const [bar, setBar] = useState<{ x: number; w: number } | null>(null);

  // Scroll spy: the active section is the last one whose top has passed the upper third of the screen.
  useEffect(() => {
    const els = items
      .map((i) => (i.section ? document.getElementById(i.section) : null))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!els.length) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = window.innerHeight * 0.35;
      let current = "";
      for (const el of els) if (el.getBoundingClientRect().top <= line) current = el.id;
      // At the very bottom the last (short) section can't reach the line: still mark it.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = els.at(-1)!.id;
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [items]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !buttonRef.current?.contains(t)) setOpen(false);
    };
    const onWide = () => window.innerWidth >= 768 && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("resize", onWide);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", onWide);
    };
  }, [open]);

  const isActive = (i: Item) => Boolean(i.section) && i.section === active;

  useLayoutEffect(() => {
    const measure = () => {
      const a = listRef.current?.querySelector<HTMLElement>('a[aria-current]');
      setBar(a ? { x: a.offsetLeft, w: a.offsetWidth } : null);
    };
    measure();
    // Web fonts can change link widths after first paint.
    document.fonts?.ready.then(measure);
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active]);

  return (
    <>
      <ul ref={listRef} className="relative hidden items-center gap-0.5 md:flex">
        <li
          aria-hidden="true"
          className="nav-bar"
          style={{ transform: `translateX(${bar?.x ?? 0}px)`, width: bar?.w ?? 0, opacity: bar ? 1 : 0 }}
        />
        {items.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              aria-current={isActive(i) ? "location" : undefined}
              className="nav-link relative rounded-full px-3.5 py-2 text-sm text-muted transition-colors hover:text-text aria-[current]:text-accent"
            >
              {i.label}
            </Link>
          </li>
        ))}
      </ul>

      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? closeLabel : menuLabel}
        className="press order-last grid h-11 w-11 place-items-center rounded-full border border-line text-muted transition hover:border-accent hover:text-accent md:hidden"
      >
        {open ? <Close aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}
      </button>

      {open && (
        <div
          ref={panelRef}
          id="mobile-menu"
          className="mobile-menu absolute inset-x-0 top-full rounded-b-2xl border-b border-line bg-bg px-5 pb-6 pt-4 shadow-2xl md:hidden"
        >
          <ul className="grid gap-1.5">
            {items.map((i) => (
              <li key={i.href}>
                <Link
                  href={i.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(i) ? "location" : undefined}
                  className="mobile-menu-link flex min-h-12 items-center justify-between rounded-xl px-4 text-base text-muted transition-colors hover:bg-surface hover:text-text aria-[current]:bg-accent-soft aria-[current]:text-accent"
                >
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
