"use client";

import Image from "next/image";
import { useRef } from "react";
import { Lightbox, type LightboxHandle, type LightboxLabels } from "@/components/Lightbox";

/** Screenshot grid on the project page; each image opens the full-screen viewer. */
export function ProjectGallery({ images, title, labels }: { images: string[]; title: string; labels: LightboxLabels & { open: string } }) {
  const box = useRef<LightboxHandle>(null);
  if (!images.length) return null;
  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2">
        {images.map((src, n) => (
          <li key={src} className={n === 0 ? "sm:col-span-2" : ""}>
            <button
              type="button"
              aria-label={`${labels.open}: ${title} — ${n + 1} ${labels.of} ${images.length}`}
              onClick={(e) => box.current?.open(n, e.currentTarget)}
              className="group relative block aspect-[16/9] w-full overflow-hidden rounded-2xl border border-line bg-bg"
            >
              <Image
                src={src}
                alt=""
                fill
                sizes={n === 0 ? "(min-width: 1024px) 1024px, 100vw" : "(min-width: 640px) 50vw, 100vw"}
                priority={n === 0}
                className="object-cover object-top transition duration-500 group-hover:scale-[1.02]"
              />
            </button>
          </li>
        ))}
      </ul>
      <Lightbox ref={box} images={images} title={title} labels={labels} />
    </>
  );
}
