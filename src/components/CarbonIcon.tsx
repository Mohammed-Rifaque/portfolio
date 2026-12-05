import {
  Ai, Api, Application, Bot, Chat, ChartLine, Cloud, Code, ColorPalette, Dashboard, DataStructured,
  Earth, Enterprise, Flash, Language, Microphone, Mobile, Security, TestTool, Tools, Translate,
} from "@carbon/icons-react";

/**
 * Carbon icons an editor can pick in Contentful (Skill group → Icon).
 * The same list is the field's dropdown in Contentful, so the two must stay in sync:
 * see CARBON_ICON_NAMES and scripts/setup-contentful.mjs.
 */
const ICONS = {
  Ai, Api, Application, Bot, Chat, ChartLine, Cloud, Code, ColorPalette, Dashboard, DataStructured,
  Earth, Enterprise, Flash, Language, Microphone, Mobile, Security, TestTool, Tools, Translate,
} as const;

export const CARBON_ICON_NAMES = Object.keys(ICONS) as (keyof typeof ICONS)[];

export function CarbonIcon({ name, className = "h-4 w-4" }: { name?: string; className?: string }) {
  const Icon = name ? ICONS[name as keyof typeof ICONS] : undefined;
  return Icon ? <Icon aria-hidden="true" className={`${className} shrink-0`} /> : null;
}
