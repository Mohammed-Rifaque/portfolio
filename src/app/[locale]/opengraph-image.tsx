import { ImageResponse } from "next/og";
import { getContent } from "@/lib/content";
import { LOCALES } from "@/lib/i18n";

/**
 * The card shown when the site is shared (LinkedIn, WhatsApp, X, Slack…).
 * Always drawn in English: the built-in font only covers Latin script, and recruiters
 * share the link in English anyway. Colours follow the dark theme.
 */
export const alt = "Mohammed Rifaque — Frontend Developer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

const INK = "#0c0f15";
const PAPER = "#e6e9ef";
const MUTED = "#9aa3b2";
const ACCENT = "#2fb8a6";

export default async function Image() {
  const { profile } = await getContent("en");
  // The headline stack, not the first six skills from the CMS (those start with HTML/CSS).
  const skills = ["React", "Next.js", "TypeScript", "Vue", "Redux", "Tailwind CSS"];
  const photo = profile.photoUrl ? `${profile.photoUrl.startsWith("//") ? "https:" : ""}${profile.photoUrl}?w=440&h=440&fit=thumb&f=face` : "";

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: INK, color: PAPER, padding: 72, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 34, fontWeight: 700, letterSpacing: -1 }}>
            <span style={{ color: ACCENT }}>C</span><span>MR</span>
            <span style={{ marginLeft: 18, fontSize: 26, color: MUTED, fontWeight: 400 }}>mohammed-rifaque.vercel.app</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>{profile.name || "Mohammed Rifaque"}</div>
            <div style={{ fontSize: 36, color: ACCENT, marginTop: 18 }}>{profile.title || "Frontend Developer"}</div>
            <div style={{ fontSize: 26, color: MUTED, marginTop: 14 }}>{`5+ years · ${profile.location || "Chennai, India"}`}</div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {skills.map((s) => (
              <div key={s} style={{ display: "flex", fontSize: 22, padding: "8px 18px", borderRadius: 999, border: `2px solid #2a3140`, color: PAPER }}>
                {s}
              </div>
            ))}
          </div>
        </div>
        {photo && (
          <div style={{ display: "flex", alignItems: "center", marginLeft: 48 }}>
            <img src={photo} width={300} height={300} alt="" style={{ borderRadius: 999, border: `6px solid ${ACCENT}`, objectFit: "cover" }} />
          </div>
        )}
      </div>
    ),
    size,
  );
}
