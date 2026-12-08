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
    chatOpens: number;
    chatVoice: number;
    formSubmits: number;
    viewsPrev: number;
    visitorsPrev: number;
  };
  daily: { day: string; views: number; visitors: number }[];
  /** Actions per day: chat questions, resume opens, contact (clicks + form submissions). */
  engagement: { day: string; chats: number; resumes: number; contacts: number }[];
  /** Unique visitors reaching each step in the period. */
  funnel: { label: string; value: number }[];
  weekdays: Breakdown;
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

  const [engagementRows, funnelRows, weekdayRows] = await Promise.all([
    sql`SELECT to_char(d, 'YYYY-MM-DD') AS day,
               COUNT(e.id) FILTER (WHERE e.type = 'chat_message') AS chats,
               COUNT(e.id) FILTER (WHERE e.type = 'resume_open') AS resumes,
               COUNT(e.id) FILTER (WHERE e.type IN ('contact_click', 'contact_submit')) AS contacts
          FROM generate_series(date_trunc('day', ${since}::timestamptz), date_trunc('day', now()), interval '1 day') AS d
          LEFT JOIN events e ON date_trunc('day', e.ts) = d AND e.type IN ('chat_message', 'resume_open', 'contact_click', 'contact_submit')
         GROUP BY d ORDER BY d`,
    sql`SELECT
          COUNT(DISTINCT visitor) FILTER (WHERE type = 'page_view') AS visited,
          COUNT(DISTINCT visitor) FILTER (WHERE type IN ('project_click', 'project_preview', 'chat_open', 'cta_click')) AS explored,
          COUNT(DISTINCT visitor) FILTER (WHERE type IN ('resume_open', 'resume_download')) AS resume,
          COUNT(DISTINCT visitor) FILTER (WHERE type IN ('contact_click', 'contact_submit')) AS contacted
        FROM events WHERE ts >= ${since}`,
    sql`SELECT to_char(ts, 'ISODOW') AS dow, COUNT(*) AS value
          FROM events WHERE type = 'page_view' AND ts >= ${since}
         GROUP BY 1 ORDER BY 1`,
  ]);
  const [kpiRows, prevRows, dailyRows, pages, languages, devices, browsers, countries, cities, referrers, projects, formats, contacts, recentRows] =
    await Promise.all([
      sql`SELECT
            COUNT(*) FILTER (WHERE type = 'page_view')                       AS views,
            COUNT(DISTINCT visitor) FILTER (WHERE type = 'page_view')        AS visitors,
            COUNT(*) FILTER (WHERE type = 'resume_open')                     AS resume_opens,
            COUNT(*) FILTER (WHERE type = 'resume_download')                 AS downloads,
            COUNT(*) FILTER (WHERE type = 'contact_click')                   AS contacts,
            COUNT(*) FILTER (WHERE type = 'share')                           AS shares,
            COUNT(*) FILTER (WHERE type = 'chat_message')                    AS chats,
            COUNT(*) FILTER (WHERE type = 'chat_open')                       AS chat_opens,
            COUNT(*) FILTER (WHERE type = 'chat_voice')                      AS chat_voice,
            COUNT(*) FILTER (WHERE type = 'contact_submit')                  AS form_submits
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
      chatOpens: n(k.chat_opens),
      chatVoice: n(k.chat_voice),
      formSubmits: n(k.form_submits),
      viewsPrev: n(p.views),
      visitorsPrev: n(p.visitors),
    },
    daily: (dailyRows as Row[]).map((r) => ({ day: String(r.day), views: n(r.views), visitors: n(r.visitors) })),
    engagement: (engagementRows as Row[]).map((r) => ({ day: String(r.day), chats: n(r.chats), resumes: n(r.resumes), contacts: n(r.contacts) })),
    funnel: (() => {
      const f = (funnelRows as Row[])[0] ?? {};
      return [
        { label: "Visited", value: n(f.visited) },
        { label: "Explored (project, chat or button)", value: n(f.explored) },
        { label: "Opened the resume", value: n(f.resume) },
        { label: "Got in touch", value: n(f.contacted) },
      ];
    })(),
    weekdays: (() => {
      const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      const by = new Map((weekdayRows as Row[]).map((r) => [Number(r.dow), n(r.value)]));
      return names.map((label, i) => ({ label, value: by.get(i + 1) ?? 0 }));
    })(),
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
