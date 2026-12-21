"use client";

import { QrCode, Renew } from "@carbon/icons-react";
import { useEffect, useState } from "react";
import Image from "next/image";
import { track } from "@/lib/track";

/**
 * Business card that flips: details and photo on the front, a contact QR code on the back.
 * The card itself and the button under it both flip it; with reduced motion it cross-fades instead.
 */
export function FlipCard({
  name,
  title,
  company,
  location,
  photoUrl,
  monogram,
  qrSvg,
  labels,
}: {
  name: string;
  title: string;
  company: string;
  location: string;
  photoUrl: string;
  monogram: string;
  qrSvg: string;
  labels: { showQr: string; showCard: string; hint: string; scan: string; card: string };
}) {
  const [flipped, setFlipped] = useState(false);
  const flip = () => {
    setFlipped((f) => !f);
    track("card_flip", { side: flipped ? "front" : "back" });
  };
  return (
    <div className="mx-auto w-full max-w-[30rem] lg:mx-0">
      <button
        type="button"
        onClick={flip}
        aria-pressed={flipped}
        aria-label={`${labels.card}: ${flipped ? labels.showCard : labels.showQr}`}
        className="flip-card block w-full text-start focus-visible:outline-offset-4"
        data-flipped={flipped}
      >
        <span className="flip-inner relative block aspect-[1.6/1] w-full">
          {/* Front */}
          <span aria-hidden={flipped} className="flip-face card-face-front absolute inset-0 flex overflow-hidden rounded-2xl border border-line p-5 sm:p-7">
            <span className="flex min-w-0 flex-1 flex-col justify-between">
              <span className="font-display block text-2xl font-medium leading-tight sm:text-3xl">{name}</span>
              <span className="block">
                <span className="block text-sm font-medium sm:text-base">{title}</span>
                <span className="mt-1 block text-xs text-muted sm:text-sm">
                  <span dir="ltr">{company}</span>
                  {location && ` · ${location}`}
                </span>
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end justify-between gap-3 ps-4">
              {photoUrl ? (
                <span className="relative block h-24 w-20 overflow-hidden rounded-xl ring-1 ring-line sm:h-32 sm:w-28">
                  <Image src={photoUrl} alt="" fill sizes="112px" className="object-cover" />
                </span>
              ) : (
                <span />
              )}
              <span className="grid h-9 w-9 place-items-center rounded-full bg-accent text-xs font-semibold text-bg">{monogram}</span>
            </span>
          </span>
          {/* Back */}
          <span aria-hidden={!flipped} className="flip-face flip-back card-face-back absolute inset-0 flex items-center justify-center gap-5 overflow-hidden rounded-2xl border border-line p-5 sm:gap-8 sm:p-7">
            <span
              className="block aspect-square h-full max-h-56 overflow-hidden rounded-xl bg-white p-1 [&>svg]:h-full [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <span className="min-w-0 max-w-[12rem]">
              <span className="font-display block text-lg font-medium leading-tight sm:text-xl">{name}</span>
              <span className="mt-2 block text-xs leading-snug text-muted sm:text-sm">{labels.scan}</span>
            </span>
          </span>
        </span>
      </button>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={flip} className="btn btn-outline btn-sm">
          {flipped ? <Renew aria-hidden="true" className="h-4 w-4" /> : <QrCode aria-hidden="true" className="h-4 w-4" />}
          {flipped ? labels.showCard : labels.showQr}
        </button>
        <span className="text-xs text-muted">{labels.hint}</span>
      </div>
    </div>
  );
}

/** Live clock for the person's time zone (Chennai), so visitors know when a call is reasonable. */
export function LocalTime({ locale, timeZone, suffix }: { locale: string; timeZone: string; suffix: string }) {
  const [now, setNow] = useState<string>("");
  // Set on mount and every 30 s; empty during SSR so the cached HTML never shows a stale time.
  useEffect(() => {
    const tick = () => setNow(new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone }).format(new Date()));
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [locale, timeZone]);
  return (
    <span>
      <span className="tabular-nums" dir="ltr">{now || "--:--"}</span> <span className="text-muted">{suffix}</span>
    </span>
  );
}
