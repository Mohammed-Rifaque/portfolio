"use client";

import { useRef, useState } from "react";
import { ResumeIcon } from "@/components/icons";

type Labels = { resume: string; close: string; download: string; title: string };

/**
 * Resume button that opens the PDF in an in-page viewer on desktop.
 * Phones get the PDF in a new tab instead, because mobile browsers
 * don't render PDFs properly inside a page.
 */
export function ResumeViewer({ url, labels }: { url: string; labels: Labels }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [loaded, setLoaded] = useState(false);

  function open(e: React.MouseEvent) {
    if (window.matchMedia("(max-width: 767px), (pointer: coarse)").matches) return; // follow the link normally
    e.preventDefault();
    dialog.current?.showModal();
  }

  return (
    <>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        onClick={open}
        className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-bg transition hover:opacity-90"
      >
        <ResumeIcon />
        {labels.resume}
      </a>

      <dialog
        ref={dialog}
        aria-label={labels.title}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="resume-dialog m-auto h-[min(92vh,1100px)] w-[min(94vw,900px)] overflow-hidden rounded-2xl border border-line bg-surface p-0 text-text shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="font-display font-semibold">{labels.title}</p>
            <div className="flex items-center gap-2">
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                download
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-bg transition hover:opacity-90"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 20h14" />
                </svg>
                {labels.download}
              </a>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label={labels.close}
                className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-accent hover:text-accent"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
          </div>
          <div className="relative flex-1 bg-bg">
            {!loaded && (
              <div className="absolute inset-0 grid place-items-center text-sm text-muted">
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-accent" />
              </div>
            )}
            <iframe
              src={`${url}#view=FitH&toolbar=0`}
              title={labels.title}
              loading="lazy"
              onLoad={() => setLoaded(true)}
              className="relative h-full w-full"
            />
          </div>
        </div>
      </dialog>
    </>
  );
}
