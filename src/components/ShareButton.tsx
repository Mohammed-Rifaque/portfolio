"use client";

import { Checkmark, Share } from "@carbon/icons-react";
import { useState } from "react";
import { track } from "@/lib/track";

/**
 * Share the current page: the phone/OS share sheet where available, otherwise copy the link.
 * Each share is recorded (method: native / copy) for the dashboard and GTM.
 */
export function ShareButton({ title, label, copied }: { title: string; label: string; copied: string }) {
  const [done, setDone] = useState(false);
  async function share() {
    const url = location.href.split("#")[0];
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        track("share", { method: "native", page: location.pathname });
        return;
      }
      await navigator.clipboard.writeText(url);
      track("share", { method: "copy_link", page: location.pathname });
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      /* user cancelled the share sheet */
    }
  }
  return (
    <button
      type="button"
      onClick={share}
      className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-medium transition hover:border-accent hover:text-accent"
    >
      {done ? <Checkmark aria-hidden="true" className="h-4 w-4" /> : <Share aria-hidden="true" className="h-4 w-4" />}
      <span aria-live="polite">{done ? copied : label}</span>
    </button>
  );
}
