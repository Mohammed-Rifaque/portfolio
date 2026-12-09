"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Cube } from "@carbon/icons-react";
import type { SceneLabels } from "@/components/ParticleHero";

// Loaded only in the browser, after the page is interactive, so it never delays the LCP text.
const ParticleHero = dynamic(() => import("@/components/ParticleHero"), { ssr: false });

/** Mounts the particle scene once the browser is idle. The box is sized by CSS, so there's no layout shift. */
export function HeroScene({ labels }: { labels?: SceneLabels }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setReady(true), { timeout: 1500 });
      return () => (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(id);
    }
    const t = setTimeout(() => setReady(true), 300);
    return () => clearTimeout(t);
  }, []);
  return ready ? <ParticleHero labels={labels} /> : null;
}

/** Phone-only button that opens the particle scene full screen (the scene listens for this event). */
export function SceneExploreButton({ label }: { label: string }) {
  // Wrapped: .icon-btn sets its own display, which would override md:hidden on the button itself.
  return (
    <span className="contents md:hidden">
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event("scene:explore"))}
      data-track="cta_click"
      data-track-label="scene_explore"
      title={label}
      aria-label={label}
      className="icon-btn"
    >
      <Cube aria-hidden="true" className="h-5 w-5" />
    </button>
    </span>
  );
}
