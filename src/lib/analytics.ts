import "server-only";
import { isLocale, LOCALE_INFO } from "@/lib/i18n";
import { requireDb } from "@/lib/db";

export const RANGES = { "7d": 7, "30d": 30, "90d": 90 } as const;
export type RangeKey = keyof typeof RANGES;
export const isRange = (v: unknown): v is RangeKey => typeof v === "string" && v in RANGES;

type Row = Record<string, unknown>;
const n = (v: unknown) => Number(v ?? 0);

export type Breakdown = { label: string; value: number }[];
export type Overview = {
  kpis: {
    views: number;
    visitors: number;
    resumeOpens: number;
    downloads: number;
    contacts: number;
    shares: number;
    chats: number;
    viewsPrev: number;
    visitorsPrev: number;
  };
  daily: { day: string; views: number; visitors: number }[];
  pages: Breakdown;
  languages: Breakdown;
  devices: Breakdown;
  browsers: Breakdown;
  countries: Breakdown;
  cities: Breakdown;
  referrers: Breakdown;
  projects: Breakdown;
  downloadsByFormat: Breakdown;
  contactMethods: Breakdown;
  recent: { ts: string; type: string; path: string | null; country: string | null; city: string | null; device: string | null; meta: Record<string, string> }[];
};

/** Everything the overview page needs, in a handful of parallel queries. */
export async function getOverview(range: RangeKey): Promise<Overview> {
  const sql = await requireDb();
  const days = RANGES[range];
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const prev = new Date(Date.now() - 2 * days * 864e5).toISOString();

  const breakdown = async (column: "path" | "locale" | "device" | "browser" | "country" | "referrer" | "city", type = "page_view") => {
    // Cities read better with their country ("Doha, QA").
    const expr = column === "city" ? "city || COALESCE(', ' || country, '')" : column;
    const rows = (await sql.query(
      `SELECT COALESCE(${expr}, '(none)') AS label, COUNT(*) AS value
         FROM events WHERE type = $1 AND ts >= $2
        GROUP BY 1 ORDER BY 2 DESC LIMIT 8`,
      [type, since],
    )) as Row[];
    return rows.map((r) => ({ label: String(r.label), value: n(r.value) }));
  };
  const metaBreakdown = async (type: string, key: string) => {
    const rows = (await sql`
      SELECT COALESCE(meta->>${key}, '(unknown)') AS label, COUNT(*) AS value
        FROM events WHERE type = ${type} AND ts >= ${since}
       GROUP BY 1 ORDER BY 2 DESC LIMIT 8`) as Row[];
    return rows.map((r) => ({ label: String(r.label), value: n(r.value) }));
  };

  const [kpiRows, prevRows, dailyRows, pages, languages, devices, browsers, countries, cities, referrers, projects, formats, contacts, recentRows] =
    await Promise.all([
      sql`SELECT
            COUNT(*) FILTER (WHERE type = 'page_view')                       AS views,
            COUNT(DISTINCT visitor) FILTER (WHERE type = 'page_view')        AS visitors,
            COUNT(*) FILTER (WHERE type = 'resume_open')                     AS resume_opens,
            COUNT(*) FILTER (WHERE type = 'resume_download')                 AS downloads,
            COUNT(*) FILTER (WHERE type = 'contact_click')                   AS contacts,
            COUNT(*) FILTER (WHERE type = 'share')                           AS shares,
            COUNT(*) FILTER (WHERE type = 'chat_message')                    AS chats
          FROM events WHERE ts >= ${since}`,
      sql`SELECT COUNT(*) AS views, COUNT(DISTINCT visitor) AS visitors
            FROM events WHERE type = 'page_view' AND ts >= ${prev} AND ts < ${since}`,
      sql`SELECT to_char(d, 'YYYY-MM-DD') AS day,
                 COUNT(e.id) AS views, COUNT(DISTINCT e.visitor) AS visitors
            FROM generate_series(date_trunc('day', ${since}::timestamptz), date_trunc('day', now()), interval '1 day') AS d
            LEFT JOIN events e ON e.type = 'page_view' AND date_trunc('day', e.ts) = d
           GROUP BY d ORDER BY d`,
      breakdown("path"),
      breakdown("locale"),
      breakdown("device"),
      breakdown("browser"),
      breakdown("country"),
      breakdown("city"),
      breakdown("referrer"),
      metaBreakdown("project_click", "project"),
      metaBreakdown("resume_download", "format"),
      metaBreakdown("contact_click", "method"),
      sql`SELECT ts, type, path, country, city, device, meta FROM events ORDER BY ts DESC LIMIT 15`,
    ]);

  const k = (kpiRows as Row[])[0] ?? {};
  const p = (prevRows as Row[])[0] ?? {};
  return {
    kpis: {
      views: n(k.views),
      visitors: n(k.visitors),
      resumeOpens: n(k.resume_opens),
      downloads: n(k.downloads),
      contacts: n(k.contacts),
      shares: n(k.shares),
      chats: n(k.chats),
      viewsPrev: n(p.views),
      visitorsPrev: n(p.visitors),
    },
    daily: (dailyRows as Row[]).map((r) => ({ day: String(r.day), views: n(r.views), visitors: n(r.visitors) })),
    pages,
    languages: languages.map((l) => ({ ...l, label: isLocale(l.label) ? LOCALE_INFO[l.label].english : l.label })),
    devices,
    browsers,
    countries,
    cities,
    referrers: referrers.map((r) => (r.label === "(none)" ? { ...r, label: "Direct / none" } : r)),
    projects,
    downloadsByFormat: formats,
    contactMethods: contacts,
    recent: (recentRows as Row[]).map((r) => ({
      ts: new Date(String(r.ts)).toISOString(),
      type: String(r.type),
      path: (r.path as string) ?? null,
      country: (r.country as string) ?? null,
      city: (r.city as string) ?? null,
      device: (r.device as string) ?? null,
      meta: (r.meta as Record<string, string>) ?? {},
    })),
  };
}
