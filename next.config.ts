import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // One 404 page for every unmatched URL (the site has separate root layouts for /en|/ar and /admin).
  experimental: { globalNotFound: true },
  // English is the default language; others live at /ar, /hi, /ur, /ta, /ml, /kn.
  async redirects() {
    return [{ source: "/", destination: "/en", permanent: false }];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.ctfassets.net" },
      { protocol: "https", hostname: "assets.ctfassets.net" },
    ],
  },
};

export default nextConfig;
