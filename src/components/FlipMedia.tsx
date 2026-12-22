"use client";

import { Renew } from "@carbon/icons-react";
import { useId, useState, type ReactNode } from "react";

/**
 * A project card's screenshot area that flips over in 3D, like a playing card, to show
 * what I built there (`back`). A round button in the corner flips it either way.
 * The hidden face is `inert`, so keyboard and screen readers only reach the side on show.
 * With reduced motion it crossfades instead of turning.
 */
export function FlipMedia({ front, back, openLabel, closeLabel }: { front: ReactNode; back: ReactNode; openLabel: string; closeLabel: string }) {
  const [flipped, setFlipped] = useState(false);
  const backId = useId();
  return (
    <div className={`media-flip ${flipped ? "is-flipped" : ""}`}>
      <div className="media-flip-inner">
        <div className="media-flip-face" inert={flipped}>
          {front}
        </div>
        <div id={backId} className="media-flip-face media-flip-back" inert={!flipped}>
          {back}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        aria-expanded={flipped}
        aria-controls={backId}
        data-track="cta_click"
        data-track-label={flipped ? "card_flip_back" : "card_flip"}
        className="absolute start-3 top-3 z-[8] inline-flex h-9 items-center gap-1.5 rounded-full bg-black/55 px-3 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-black/75"
      >
        <Renew aria-hidden="true" className={`h-3.5 w-3.5 transition-transform duration-500 ${flipped ? "rotate-180" : ""}`} />
        {flipped ? closeLabel : openLabel}
      </button>
    </div>
  );
}
