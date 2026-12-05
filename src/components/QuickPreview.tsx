"use client";

import { View } from "@carbon/icons-react";
import { useRef } from "react";
import { Lightbox, type LightboxHandle, type LightboxLabels } from "@/components/Lightbox";
import { track } from "@/lib/track";

/** Eye button on a project card: previews its screenshots without leaving the page. */
export function QuickPreview({ images, title, label, labels }: { images: string[]; title: string; label: string; labels: LightboxLabels }) {
  const box = useRef<LightboxHandle>(null);
  if (!images.length) return null;
  return (
    <>
      <button
        type="button"
        aria-label={`${label}: ${title}`}
        title={label}
        onClick={(e) => {
          track("project_preview", { project: title });
          box.current?.open(0, e.currentTarget);
        }}
        className="absolute end-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:scale-105 hover:bg-black/70"
      >
        <View aria-hidden="true" className="h-5 w-5" />
      </button>
      <Lightbox ref={box} images={images} title={title} labels={labels} />
    </>
  );
}
