import type { MetadataRoute } from "next";

/** Web app manifest: makes the portfolio installable (works offline through public/sw.js). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/en",
    name: "Mohammed Rifaque — Frontend Developer",
    short_name: "Rifaq",
    description: "Portfolio of Mohammed Rifaque, frontend engineer (React, Next.js, Vue): projects, experience, resume and an assistant that answers questions about his work.",
    start_url: "/en?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0f1012",
    theme_color: "#0f1012",
    categories: ["portfolio", "business", "productivity"],
    lang: "en",
    dir: "auto",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    screenshots: [
      { src: "/screenshots/wide.png", sizes: "1280x800", type: "image/png", form_factor: "wide", label: "Portfolio home page" },
      { src: "/screenshots/narrow.png", sizes: "390x844", type: "image/png", form_factor: "narrow", label: "Portfolio on a phone" },
    ],
    shortcuts: [
      { name: "Resume", url: "/en?resume=1", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Projects", url: "/en#work", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Contact", url: "/en#contact", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Ask the assistant", short_name: "Chat", url: "/en?chat=1", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
