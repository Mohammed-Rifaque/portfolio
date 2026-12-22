"use client";

import { ChevronLeft, ChevronRight, Maximize } from "@carbon/icons-react";
import { ShimmerImage } from "@/components/ShimmerImage";
import { useEffect, useRef, useState } from "react";
import { Lightbox, type LightboxHandle, type LightboxLabels } from "@/components/Lightbox";
import { Watermark } from "@/components/Watermark";
import { DeviceTilt } from "@/components/DeviceTilt";

/** The 3D browser frame when `device` is set, otherwise nothing around the image. */
function Frame({ device, children }: { device?: string; children: React.ReactNode }) {
  return device === undefined ? <>{children}</> : <DeviceTilt host={device || undefined}>{children}</DeviceTilt>;
}

/**
 * Project screenshots as a carousel: large image with arrows, auto-advance every 5s
 * (paused on hover/focus, off for reduced motion), a thumbnail strip, and click-to-zoom
 * into the full-screen viewer. Keyboard: ←/→ on the carousel, Enter on the image.
 */
export function ProjectGallery({
  images,
  title,
  labels,
  device,
}: {
  images: string[];
  title: string;
  labels: LightboxLabels & { open: string };
  /** Show the main image in a 3D browser frame; the value is the domain for its address bar ("" for none). */
  device?: string;
}) {
  const box = useRef<LightboxHandle>(null);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const many = images.length > 1;
  const go = (d: number) => setI((n) => (n + d + images.length) % images.length);

  useEffect(() => {
    if (!many || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % images.length), 5000);
    return () => clearInterval(t);
  }, [many, paused, images.length]);

  if (!images.length) return null;
  const alt = (n: number) => `${title} — ${n + 1} ${labels.of} ${images.length}`;

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={title}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={(e) => {
        const rtl = document.documentElement.dir === "rtl";
        if (e.key === "ArrowRight") go(rtl ? -1 : 1);
        if (e.key === "ArrowLeft") go(rtl ? 1 : -1);
      }}
    >
      <Frame device={device}>
      <div className={`group relative aspect-[1420/650] overflow-hidden bg-surface ${device === undefined ? "rounded-2xl border border-line" : "rounded-lg"}`}>
        {images.map((src, n) => (
          <ShimmerImage
            key={src}
            src={src}
            alt={n === i ? alt(n) : ""}
            fill
            priority={n === 0}
            sizes="(min-width: 1024px) 1024px, 100vw"
            visible={n === i}
            className="object-contain transition-opacity duration-700"
          />
        ))}
        <button
          type="button"
          onClick={(e) => box.current?.open(i, e.currentTarget)}
          aria-label={`${labels.open}: ${alt(i)}`}
          className="absolute inset-0 z-[4] cursor-zoom-in"
        />
        <span aria-hidden="true" className="pointer-events-none absolute end-3 top-3 z-[5] grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
          <Maximize className="h-4 w-4" />
        </span>
        <Watermark />
        {many && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label={labels.prev}
              className="absolute start-3 top-1/2 z-[6] grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white backdrop-blur-sm transition hover:bg-black/70"
            >
              <ChevronLeft aria-hidden="true" className="h-5 w-5 rtl:-scale-x-100" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label={labels.next}
              className="absolute end-3 top-1/2 z-[6] grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white backdrop-blur-sm transition hover:bg-black/70"
            >
              <ChevronRight aria-hidden="true" className="h-5 w-5 rtl:-scale-x-100" />
            </button>
            <p aria-live="polite" className="absolute bottom-3 start-3 z-[5] rounded-full bg-black/45 px-2.5 py-1 text-xs text-white/90 backdrop-blur-sm">
              {i + 1} {labels.of} {images.length}
            </p>
          </>
        )}
      </div>
      </Frame>

      {many && (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {images.map((src, n) => (
            <li key={src} className="shrink-0">
              <button
                type="button"
                onClick={() => setI(n)}
                aria-label={alt(n)}
                aria-current={n === i}
                className={`relative block h-16 w-28 overflow-hidden rounded-lg border-2 transition sm:h-20 sm:w-36 ${
                  n === i ? "border-accent" : "border-transparent opacity-60 hover:opacity-100"
                }`}
              >
                <ShimmerImage src={src} alt="" fill sizes="144px" className="object-cover object-top" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Lightbox ref={box} images={images} title={title} labels={labels} />
    </div>
  );
}
