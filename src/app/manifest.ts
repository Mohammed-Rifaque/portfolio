import type { MetadataRoute } from "next";

/** Web app manifest: lets visitors "install" the portfolio and supports the offline mode. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mohammed Rifaque — Frontend Developer",
    short_name: "Rifaq",
    description: "Portfolio of Mohammed Rifaque, frontend engineer (React, Next.js, Vue).",
    start_url: "/en",
    scope: "/",
    display: "standalone",
    background_color: "#0c0f15",
    theme_color: "#3b5bdb",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
