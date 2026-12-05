import {
  siBootstrap, siChartdotjs, siContentful, siCss, siD3, siDocker, siHtml5, siI18next, siJavascript, siJest,
  siLit, siMui, siNextdotjs, siNuxt, siPinia, siRadixui, siReact, siRedis, siRedux, siSass, siShadcnui,
  siSocketdotio, siTailwindcss, siTestinglibrary, siTypescript, siVuedotjs, siWebrtc,
  type SimpleIcon,
} from "simple-icons";

/** Maps a skill/tag label (as written in Contentful) to its logo. First matching keyword wins. */
const MATCHERS: [RegExp, SimpleIcon][] = [
  [/next\.?js|next-intl/i, siNextdotjs],
  [/nuxt/i, siNuxt],
  [/vue/i, siVuedotjs],
  [/react testing|testing library/i, siTestinglibrary],
  [/react/i, siReact],
  [/typescript/i, siTypescript],
  [/javascript/i, siJavascript],
  [/html/i, siHtml5],
  [/scss|sass/i, siSass],
  [/css3|^css/i, siCss],
  [/redux/i, siRedux],
  [/pinia/i, siPinia],
  [/tailwind/i, siTailwindcss],
  [/shadcn/i, siShadcnui],
  [/radix/i, siRadixui],
  [/bootstrap/i, siBootstrap],
  [/material ui|mui/i, siMui],
  [/webrtc/i, siWebrtc],
  [/websocket|socket/i, siSocketdotio],
  [/contentful/i, siContentful],
  [/redis/i, siRedis],
  [/docker/i, siDocker],
  [/jest/i, siJest],
  [/d3/i, siD3],
  [/chart\.?js/i, siChartdotjs],
  [/i18next|i18n/i, siI18next],
  [/^lit/i, siLit],
];

/** Brand colours that are too close to black or white get the text colour instead, so they show in both themes. */
function readable(hex: string) {
  const n = parseInt(hex, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.06 && lum < 0.75;
}

export function TechIcon({ name, className = "h-3.5 w-3.5" }: { name: string; className?: string }) {
  const icon = MATCHERS.find(([re]) => re.test(name))?.[1];
  if (!icon) return null;
  return (
    <svg
      role="img"
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`${className} shrink-0`}
      fill={readable(icon.hex) ? `#${icon.hex}` : "currentColor"}
    >
      <path d={icon.path} />
    </svg>
  );
}
