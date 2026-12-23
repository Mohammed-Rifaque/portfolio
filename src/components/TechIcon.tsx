import {
  Accessibility, Bot, UserRole, Wallet, Webhook, Calendar, Chat, ChartLineData, Code, DataStructured, Devices, Flash, Http,
  IbmCloudContinuousDelivery, Locked, Microphone, Repeat, Search, Template, Translate, UserAvatar,
  type CarbonIconType,
} from "@carbon/icons-react";
import {
  siBitbucket, siBootstrap, siChartdotjs, siClickup, siFigma, siClaude, siContentful, siCss, siD3, siDocker, siGit, siGithub, siGithubcopilot,
  siGooglegemini, siGoogletagmanager, siHtml5, siI18next, siJavascript, siJest, siJira, siLit, siMui, siNextdotjs,
  siNuxt, siPinia, siPostman, siRadixui, siReact, siReacthookform, siRedis, siRedux, siSass, siShadcnui,
  siSocketdotio, siSonarqubeserver, siTailwindcss, siTestinglibrary, siTypescript, siVuedotjs, siWebcomponentsdotorg,
  siWebrtc, siZod, siNpm, siVercel, siPwa, siJsonwebtokens,
  type SimpleIcon,
} from "simple-icons";

/** Official brand logos, matched by keyword. Order matters: first match wins. */
export const BRANDS: [RegExp, SimpleIcon][] = [
  [/next\.?js|next-intl/i, siNextdotjs],
  [/nuxt/i, siNuxt],
  [/vue/i, siVuedotjs],
  [/react testing|testing library/i, siTestinglibrary],
  [/react hook form/i, siReacthookform],
  [/react/i, siReact],
  [/typescript/i, siTypescript],
  [/javascript/i, siJavascript],
  [/html/i, siHtml5],
  [/scss|sass/i, siSass],
  [/css3|^css/i, siCss],
  [/redux/i, siRedux],
  [/pinia/i, siPinia],
  [/zod/i, siZod],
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
  [/i18next/i, siI18next],
  [/web components/i, siWebcomponentsdotorg],
  [/^lit/i, siLit],
  [/github/i, siGithub],
  [/npm/i, siNpm],
  [/vercel/i, siVercel],
  [/\bpwa\b/i, siPwa],
  [/jwt/i, siJsonwebtokens],
  [/^git$/i, siGit],
  [/jira/i, siJira],
  [/bitbucket/i, siBitbucket],
  [/clickup/i, siClickup],
  [/figma/i, siFigma],
  [/postman/i, siPostman],
  [/sonar/i, siSonarqubeserver],
  [/tag manager|gtm/i, siGoogletagmanager],
  [/claude/i, siClaude],
  [/gemini/i, siGooglegemini],
  [/copilot/i, siGithubcopilot],
];

/** Sprite URL, versioned by the logo count so a deploy that adds logos skips the browser's cached copy. */
export const SPRITE = `/tech-icons.svg?v=${BRANDS.length}`;

/** No official logo exists for these, so a fitting Carbon icon stands in. */
const GENERIC: [RegExp, CarbonIconType][] = [
  [/payment|apple pay|google pay/i, Wallet],
  [/rbac|role/i, UserRole],
  [/webhook/i, Webhook],
  [/context api|zustand|state/i, DataStructured],
  [/stream|sse/i, Flash],
  [/stt|tts|voice|speech/i, Microphone],
  [/avatar/i, UserAvatar],
  [/rest|api/i, Http],
  [/devops|ci\/cd|pipeline/i, IbmCloudContinuousDelivery],
  [/key vault|auth|secur/i, Locked],
  [/headless|cms/i, Template],
  [/calendar/i, Calendar],
  [/chart|analytics/i, ChartLineData],
  [/arabic|rtl|i18n|intl/i, Translate],
  [/seo/i, Search],
  [/responsive/i, Devices],
  [/wcag|accessib/i, Accessibility],
  [/agile|scrum/i, Repeat],
  [/chatgpt|gpt/i, Chat],
  [/kiro|cursor|ai/i, Bot],
];

/** Brand colours too close to black or white use the text colour instead, so logos show in both themes. */
function readable(hex: string) {
  const n = parseInt(hex, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.06 && lum < 0.75;
}

/** The brand behind a skill name ("React Hooks" → React), or undefined if it has no logo. */
export function brandOf(name: string) {
  return BRANDS.find(([re]) => re.test(name))?.[1].title;
}

/** Every skill gets an icon: its brand logo if one exists, else a matching Carbon icon, else a code icon. */
export function TechIcon({ name, className = "h-3.5 w-3.5" }: { name: string; className?: string }) {
  const brand = BRANDS.find(([re]) => re.test(name))?.[1];
  if (brand) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className={`${className} shrink-0`}
        fill={readable(brand.hex) ? `#${brand.hex}` : "currentColor"}
      >
        {/* One cached sprite (/tech-icons.svg) instead of the full path on every use: the same logos
            repeat dozens of times on the home page, which had made its HTML ~300 KB heavier. */}
        <use href={`${SPRITE}#${brand.slug}`} />
      </svg>
    );
  }
  const Generic = GENERIC.find(([re]) => re.test(name))?.[1] ?? Code;
  return <Generic aria-hidden="true" className={`${className} shrink-0 text-accent`} />;
}
