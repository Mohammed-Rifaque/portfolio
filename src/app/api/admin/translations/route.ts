import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { getContent, getLanguageSettings } from "@/lib/content";
import { isLocale, isMachineTranslated } from "@/lib/i18n";
import { can, isRole } from "@/lib/rbac";
import { translationMap } from "@/lib/translate";

// Translating a whole language with Gemini can take a minute or two.
export const maxDuration = 300;

/**
 * GET /api/admin/translations?locale=hi — the full English → Hindi (etc.) text map the site uses,
 * so it can be saved into the Contentful "Translation" entry and edited there.
 * Owners/admins only (content:manage).
 */
export async function GET(req: NextRequest) {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (!role || !isRole(role) || !can(role, "content:manage")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const locale = req.nextUrl.searchParams.get("locale") || "";
  if (!isLocale(locale) || !isMachineTranslated(locale)) return NextResponse.json({ error: "bad_locale" }, { status: 400 });
  const [content, settings] = await Promise.all([getContent("en", false), getLanguageSettings()]);
  const result = await translationMap(content, locale, settings.overrides[locale]);
  return NextResponse.json({ locale, ...result }, { headers: { "cache-control": "no-store" } });
}
