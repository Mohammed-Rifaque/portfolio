"use client";

import Image, { type ImageProps } from "next/image";
import { useCallback, useState } from "react";

/**
 * next/image with a shimmer skeleton behind it until the picture has loaded, then a soft fade-in.
 * Use exactly like <Image fill … /> inside a positioned parent.
 */
export function ShimmerImage({
  className = "",
  onLoad,
  alt,
  visible = true,
  ...props
}: ImageProps & { /** For sliders: only the active slide is shown (and shimmers while loading). */ visible?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  // Images already in the browser cache can finish before React attaches onLoad.
  const ref = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth) setLoaded(true);
  }, []);
  return (
    <>
      {!loaded && visible && <span aria-hidden="true" className="skeleton absolute inset-0" />}
      <Image
        {...props}
        alt={alt}
        ref={ref}
        onLoad={(e) => {
          setLoaded(true);
          onLoad?.(e);
        }}
        className={`${className} ${className.includes("transition") ? "" : "transition-opacity duration-500"} ${
          loaded && visible ? "opacity-100" : "opacity-0"
        }`}
      />
    </>
  );
}
