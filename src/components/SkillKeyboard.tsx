"use client";

import { useMemo, useState } from "react";
import { BRANDS, SPRITE } from "@/components/TechIcon";

type Group = { name: string; icon: string; skills: string[] };

/** Readable keycap legends for skills without a brand logo, matched on the skill's name. */
const LEGENDS: [RegExp, string][] = [
  [/headless cms/i, "CMS"],
  [/azure/i, "AZURE"],
  [/ci\/cd/i, "CI/CD"],
  [/webhook/i, "HOOKS"],
  [/rest api/i, "REST"],
  [/streaming|sse/i, "SSE"],
  [/stt|tts/i, "VOICE"],
  [/avatar/i, "AVATAR"],
  [/rbac/i, "RBAC"],
  [/payment/i, "PAY"],
  [/agile|scrum/i, "AGILE"],
  [/zustand/i, "ZUSTAND"],
  [/context api/i, "CONTEXT"],
  [/responsive/i, "RESP"],
  [/wcag|accessib/i, "A11Y"],
  [/arabic|rtl/i, "RTL"],
  [/apexcharts/i, "APEX"],
  [/fullcalendar/i, "CAL"],
  [/\bseo\b/i, "SEO"],
  [/chatgpt/i, "GPT"],
  [/kiro/i, "KIRO"],
  [/auth/i, "AUTH"],
];

/** Short keycap legend for skills without a brand logo: a readable label, else the first letters. */
function legend(name: string) {
  const known = LEGENDS.find(([re]) => re.test(name));
  if (known) return known[1];
  const words = name.replace(/\(.*?\)/g, "").trim().split(/[\s/-]+/).filter(Boolean);
  if (words.length > 1) return words.slice(0, 3).map((w) => w[0]).join("").toUpperCase();
  return words[0]?.slice(0, 4).toUpperCase() ?? "?";
}

/** Light keycaps get dark legends and the other way round. */
function isLight(hex: string) {
  const n = parseInt(hex, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

/**
 * Skills as a mechanical keyboard: one keycap per skill, in its brand colour with its logo, on a
 * tilted board. Hover lifts a key and shows its name; pressing pushes it down. Keys for skills used
 * at the current job carry a small accent light. The skills are also listed as text elsewhere.
 */
export function SkillKeyboard({ groups, now, label }: { groups: Group[]; now: string[]; label: string }) {
  const keys = useMemo(() => {
    const seen = new Set<string>();
    const nowSet = new Set(now.map((n) => n.toLowerCase()));
    return groups
      .flatMap((g) => g.skills)
      .filter((s) => (seen.has(s.toLowerCase()) ? false : (seen.add(s.toLowerCase()), true)))
      .map((name) => {
        const brand = BRANDS.find(([re]) => re.test(name))?.[1];
        return { name, brand, live: nowSet.has(name.toLowerCase()) };
      });
  }, [groups, now]);
  const [hover, setHover] = useState<string | null>(null);
  const cols = Math.min(10, Math.max(6, Math.ceil(Math.sqrt(keys.length * 1.6))));

  return (
    <figure className="kb-stage" aria-label={label}>
      <div className="kb-board" style={{ "--cols": cols } as React.CSSProperties}>
        <ul className="kb-grid" role="list">
          {keys.map(({ name, brand, live }, i) => {
            const bg = brand ? `#${brand.hex}` : undefined;
            const ink = brand ? (isLight(brand.hex) ? "#141414" : "#ffffff") : undefined;
            return (
              <li key={name} style={{ "--k": i } as React.CSSProperties}>
                <span
                  className={`kb-key${brand ? "" : " kb-key-plain"}${live ? " is-live" : ""}`}
                  style={{ "--key": bg, "--ink": ink } as React.CSSProperties}
                  tabIndex={0}
                  title={name}
                  onPointerEnter={() => setHover(name)}
                  onPointerLeave={() => setHover((h) => (h === name ? null : h))}
                  onFocus={() => setHover(name)}
                  onBlur={() => setHover((h) => (h === name ? null : h))}
                >
                  {brand ? (
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="kb-logo" fill="var(--ink)">
                      <use href={`${SPRITE}#${brand.slug}`} />
                    </svg>
                  ) : (
                    <span aria-hidden="true" className="kb-legend" style={{ "--len": legend(name).length } as React.CSSProperties}>
                      {legend(name)}
                    </span>
                  )}
                  <span className="sr-only">{name}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <figcaption className="kb-caption" aria-live="polite">
        {hover ?? `${keys.length} keys`}
      </figcaption>
    </figure>
  );
}
