"use client";

import Image from "next/image";
import { Watermark } from "@/components/Watermark";
import { useEffect, useRef, useState } from "react";

/**
 * Cover + gallery images for a project card. Crossfades every 4s, pauses on hover/focus
 * and while off-screen, offers dot buttons, and never auto-plays for reduced-motion users.
 */
export function ProjectSlider({ images, title, slideLabel }: { images: string[]; title: string; slideLabel: string }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const many = images.length > 1;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!many || paused || !onScreen) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % images.length), 4000);
    return () => clearInterval(t);
  }, [many, paused, onScreen, images.length]);

  return (
    <div
      ref={ref}
      className="relative aspect-[1420/650] overflow-hidden border-b border-line bg-surface"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-roledescription={many ? "carousel" : undefined}
    >
      {images.map((src, n) => (
        <Image
          key={src}
          src={src}
          alt={n === 0 ? `${title} screenshot` : ""}
          fill
          sizes="(min-width: 768px) 50vw, 100vw"
          className={`object-contain transition-[opacity,transform] duration-700 group-hover:scale-[1.02] ${
            n === i ? "opacity-100" : "opacity-0"
          }`}
          priority={false}
        />
      ))}
      <Watermark />
      {many && (
        <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1.5 backdrop-blur-sm" dir="ltr">
          {images.map((src, n) => (
            <button
              key={src}
              type="button"
              aria-label={`${slideLabel} ${n + 1} / ${images.length}`}
              aria-current={n === i}
              onClick={(e) => {
                e.preventDefault(); // cards can be links; don't navigate when picking a slide
                e.stopPropagation();
                setI(n);
              }}
              className={`h-2 rounded-full transition-all ${n === i ? "w-6 bg-white" : "w-2 bg-white/50 hover:bg-white/80"}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
