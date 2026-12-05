"use client";

import { ChevronLeft, ChevronRight, Close } from "@carbon/icons-react";
import { Watermark } from "@/components/Watermark";
import { ShimmerImage } from "@/components/ShimmerImage";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

export type LightboxLabels = { close: string; prev: string; next: string; of: string };
export type LightboxHandle = { open: (index: number, opener?: HTMLElement | null) => void };

/**
 * Full-screen image viewer on a native <dialog> (focus is trapped and announced).
 * ←/→ move between images (mirrored in RTL), Esc closes, focus returns to the opener.
 */
export const Lightbox = forwardRef<LightboxHandle, { images: string[]; title: string; labels: LightboxLabels }>(
  function Lightbox({ images, title, labels }, ref) {
    const dialog = useRef<HTMLDialogElement>(null);
    const opener = useRef<HTMLElement | null>(null);
    const [i, setI] = useState(0);
    const go = useCallback((d: number) => setI((n) => (n + d + images.length) % images.length), [images.length]);

    useImperativeHandle(ref, () => ({
      open(index, el) {
        opener.current = el ?? null;
        setI(index);
        dialog.current?.showModal();
      },
    }));

    useEffect(() => {
      const el = dialog.current;
      if (!el) return;
      const onKey = (e: KeyboardEvent) => {
        const rtl = document.documentElement.dir === "rtl";
        if (e.key === "ArrowRight") go(rtl ? -1 : 1);
        if (e.key === "ArrowLeft") go(rtl ? 1 : -1);
      };
      const onClose = () => opener.current?.focus();
      el.addEventListener("keydown", onKey);
      el.addEventListener("close", onClose);
      return () => {
        el.removeEventListener("keydown", onKey);
        el.removeEventListener("close", onClose);
      };
    }, [go]);

    if (!images.length) return null;
    return (
      <dialog
        ref={dialog}
        aria-label={title}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="resume-dialog m-auto h-[min(92vh,1000px)] w-[min(96vw,1400px)] overflow-hidden rounded-2xl border border-line bg-surface p-0 text-text backdrop:bg-black/80 backdrop:backdrop-blur-sm"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="truncate text-sm">
              <span className="font-medium">{title}</span>
              <span aria-live="polite" className="ms-2 text-muted">
                {i + 1} {labels.of} {images.length}
              </span>
            </p>
            <button
              type="button"
              autoFocus
              onClick={() => dialog.current?.close()}
              aria-label={labels.close}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted hover:border-accent hover:text-accent"
            >
              <Close aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
          <div className="relative flex-1 bg-bg">
            <ShimmerImage key={images[i]} src={images[i]} alt={`${title} — ${i + 1} ${labels.of} ${images.length}`} fill sizes="96vw" className="object-contain" />
            <Watermark size="lg" />
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label={labels.prev}
                  className="absolute start-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface/90 shadow hover:border-accent hover:text-accent"
                >
                  <ChevronLeft aria-hidden="true" className="h-5 w-5 rtl:-scale-x-100" />
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label={labels.next}
                  className="absolute end-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface/90 shadow hover:border-accent hover:text-accent"
                >
                  <ChevronRight aria-hidden="true" className="h-5 w-5 rtl:-scale-x-100" />
                </button>
              </>
            )}
          </div>
        </div>
      </dialog>
    );
  },
);
