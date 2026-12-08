"use client";

import { useEffect, useRef, useState } from "react";
import { Close, Download } from "@carbon/icons-react";
import { ResumeIcon } from "@/components/icons";
import { track } from "@/lib/track";

type Resume = { title: string; pdfUrl: string; docxUrl: string };
type Labels = { resume: string; close: string; pdf: string; word: string; title: string };

const DownloadIcon = () => <Download aria-hidden="true" className="h-4 w-4" />;

/**
 * Resume button that opens the PDF in an in-page viewer on desktop, with tabs when
 * there are several resumes and downloads for PDF and Word. Phones get the PDF in a
 * new tab instead, because mobile browsers don't render PDFs properly inside a page.
 */
export function ResumeViewer({ resumes, labels }: { resumes: Resume[]; labels: Labels }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(0);
  const [loaded, setLoaded] = useState<Record<number, boolean>>({});
  const current = resumes[active] ?? resumes[0];

  // The installed app's "Resume" shortcut opens /en?resume=1.
  useEffect(() => {
    if (!new URLSearchParams(location.search).has("resume") || !resumes[0]) return;
    if (window.matchMedia("(max-width: 767px), (pointer: coarse)").matches) location.assign(resumes[0].pdfUrl);
    else dialog.current?.showModal();
  }, [resumes]);

  if (!current) return null;
  const name = (r: Resume) => r.title || labels.resume;

  function open(e: React.MouseEvent) {
    track("resume_open", { resume: name(current) });
    if (window.matchMedia("(max-width: 767px), (pointer: coarse)").matches) return; // follow the link normally
    e.preventDefault();
    dialog.current?.showModal();
  }

  const btn =
    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition";

  return (
    <>
      <a
        href={resumes[0].pdfUrl}
        target="_blank"
        rel="noreferrer"
        onClick={open}
        aria-label={labels.resume}
        className={`${btn} press h-11 justify-center bg-accent text-bg hover:opacity-90 max-sm:w-11 max-sm:px-0 sm:h-9`}
      >
        <ResumeIcon />
        <span className="max-sm:sr-only">{labels.resume}</span>
      </a>

      <dialog
        ref={dialog}
        aria-label={labels.title}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="resume-dialog m-auto h-[min(92vh,1100px)] w-[min(94vw,920px)] overflow-hidden rounded-2xl border border-line bg-surface p-0 text-text shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        <div className="flex h-full flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            {resumes.length > 1 ? (
              <div role="tablist" aria-label={labels.title} className="flex flex-wrap gap-1 rounded-full bg-bg p-1">
                {resumes.map((r, i) => (
                  <button
                    key={r.pdfUrl}
                    role="tab"
                    aria-selected={i === active}
                    onClick={() => {
                      setActive(i);
                      track("resume_switch", { resume: name(r) });
                    }}
                    className={`rounded-full px-3 py-1 text-sm transition ${
                      i === active ? "bg-surface font-medium text-text shadow-sm" : "text-muted hover:text-text"
                    }`}
                  >
                    {name(r)}
                  </button>
                ))}
              </div>
            ) : (
              <p className="font-display font-semibold">{current.title || labels.title}</p>
            )}
            <div className="flex items-center gap-2">
              <a
                href={current.pdfUrl}
                target="_blank"
                rel="noreferrer"
                download
                onClick={() => track("resume_download", { resume: name(current), format: "pdf" })}
                className={`${btn} bg-accent text-bg hover:opacity-90`}
              >
                <DownloadIcon />
                {labels.pdf}
              </a>
              {current.docxUrl && (
                <a
                  href={current.docxUrl}
                  download
                  onClick={() => track("resume_download", { resume: name(current), format: "docx" })}
                  className={`${btn} border border-line hover:border-accent hover:text-accent`}
                >
                  <DownloadIcon />
                  {labels.word}
                </a>
              )}
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label={labels.close}
                className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-accent hover:text-accent"
              >
                <Close aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="relative flex-1 bg-bg">
            {!loaded[active] && (
              <div className="absolute inset-0 grid place-items-center">
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-accent" />
              </div>
            )}
            <iframe
              key={current.pdfUrl}
              src={`${current.pdfUrl}#view=FitH&toolbar=0`}
              title={name(current)}
              loading="lazy"
              onLoad={() => setLoaded((l) => ({ ...l, [active]: true }))}
              className="relative h-full w-full"
            />
          </div>
        </div>
      </dialog>
    </>
  );
}
