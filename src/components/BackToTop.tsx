"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "@carbon/icons-react";

/** Small "back to top" button that appears after scrolling past the first screen. Sits beside the chat button. */
export function BackToTop({ label }: { label: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        setShow(window.scrollY > window.innerHeight * 1.2);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        document.getElementById("main")?.focus({ preventScroll: true });
      }}
      data-show={show || undefined}
      className="to-top press fixed bottom-7 end-24 z-40 grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-muted shadow-md transition hover:border-accent hover:text-accent print:hidden"
    >
      <ArrowUp aria-hidden="true" className="h-4 w-4" />
    </button>
  );
}
