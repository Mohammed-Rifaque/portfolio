import Link from "next/link";
import { BarList, Funnel } from "@/components/admin/BarList";
import { TrendChart } from "@/components/admin/Charts";
import { RANGES, type Overview, type RangeKey } from "@/lib/analytics";

const SPACE = process.env.CONTENTFUL_SPACE_ID;
const cms = (path: string) => `https://app.contentful.com/spaces/${SPACE}/${path}`;

function Delta({ now, prev }: { now: number; prev: number }) {
  if (!prev) return <span className="text-xs text-muted">no earlier data</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  const up = pct >= 0;
  return (
    <span className="text-xs text-muted">
      <span aria-hidden="true">{up ? "▲" : "▼"}</span> {up ? "+" : ""}
      {pct}% vs previous period
    </span>
  );
}

function Tile({ label, value, children }: { label: string; value: number; children?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <p className="truncate text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">{value.toLocaleString("en")}</p>
      <div className="mt-1 min-h-4">{children}</div>
    </div>
  );
}

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-xl border border-line bg-surface p-4 sm:p-5 ${className}`}>
      <h2 className="mb-4 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

const EVENT_LABEL: Record<string, string> = {
  page_view: "Viewed",
  resume_open: "Opened resume",
  resume_switch: "Switched resume",
  resume_download: "Downloaded resume",
  language_switch: "Switched language",
  cta_click: "Clicked button",
  contact_click: "Contact click",
  project_click: "Opened project",
  project_preview: "Previewed project",
  share: "Shared page",
  chat_open: "Opened the assistant",
  chat_message: "Asked the assistant",
  chat_voice: "Used voice in chat",
  contact_submit: "Sent the contact form",
};

/** The overview UI, separate from data loading so it can be rendered with any Overview data. */
export function OverviewView({ o, range, denied, canManage }: { o: Overview; range: RangeKey; denied: boolean; canManage: boolean }) {
  const k = o.kpis;

  return (
    <div className="space-y-6">
      {denied && (
        <p role="alert" className="rounded-lg bg-accent-soft px-4 py-2 text-sm">
          Your role doesn&apos;t have access to that page.
        </p>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Overview</h1>
          <p className="mt-1 text-sm text-muted">Visits and actions on your portfolio. Times in UTC; bots are excluded.</p>
        </div>
        <div role="group" aria-label="Date range" className="flex w-full gap-1 rounded-full border border-line bg-surface p-1 sm:w-auto">
          {(Object.keys(RANGES) as RangeKey[]).map((r) => (
            <Link
              key={r}
              href={`/admin?range=${r}`}
              aria-current={r === range ? "true" : undefined}
              className={`inline-flex min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full px-3 text-sm transition sm:min-h-8 sm:flex-none ${r === range ? "bg-accent text-bg" : "text-muted hover:text-text"}`}
            >
              {RANGES[r]} days
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        <Tile label="Page views" value={k.views}>
          <Delta now={k.views} prev={k.viewsPrev} />
        </Tile>
        <Tile label="Unique visitors" value={k.visitors}>
          <Delta now={k.visitors} prev={k.visitorsPrev} />
        </Tile>
        <Tile label="Resume opens" value={k.resumeOpens} />
        <Tile label="Resume downloads" value={k.downloads} />
        <Tile label="Contact clicks" value={k.contacts} />
        <Tile label="Shares" value={k.shares} />
        <Tile label="Contact forms sent" value={k.formSubmits} />
        <Tile label="Chat questions" value={k.chats} />
      </div>

      <Card title="Views and visitors per day">
        <TrendChart data={o.daily} empty="No visits in this period yet." />
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Actions per day" className="lg:col-span-2">
          <TrendChart
            data={o.engagement}
            series={[
              { key: "chats", label: "Chat questions", color: "var(--series-1)" },
              { key: "resumes", label: "Resume opens", color: "var(--series-2)" },
              { key: "contacts", label: "Contact clicks + forms", color: "var(--series-3)" },
            ]}
            empty="No chat questions, resume opens or contacts in this period yet."
          />
        </Card>
        <Card title="From visit to contact">
          <Funnel steps={o.funnel} />
          <p className="mt-4 text-xs text-muted">Unique visitors per step (a visitor is counted once per day).</p>
        </Card>
      </div>


      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card title="Countries">
          <BarList items={o.countries} />
        </Card>
        <Card title="Cities">
          <BarList items={o.cities} />
        </Card>
        <Card title="Where visitors came from">
          <BarList items={o.referrers} />
        </Card>
        <Card title="Pages">
          <BarList items={o.pages} />
        </Card>
        <Card title="Language">
          <BarList items={o.languages} />
        </Card>
        <Card title="Devices">
          <BarList items={o.devices} />
        </Card>
        <Card title="Browsers">
          <BarList items={o.browsers} />
        </Card>
        <Card title="Projects opened">
          <BarList items={o.projects} empty="No project clicks yet" />
        </Card>
        <Card title="Resume downloads by format">
          <BarList items={o.downloadsByFormat} empty="No downloads yet" />
        </Card>
        <Card title="Contact method">
          <BarList items={o.contactMethods} empty="No contact clicks yet" />
        </Card>
        <Card title="Assistant usage">
          <BarList
            items={[
              { label: "Chat opened", value: k.chatOpens },
              { label: "Questions asked", value: k.chats },
              { label: "Voice used (mic or read-aloud)", value: k.chatVoice },
            ]}
            empty="Nobody has used the assistant in this period yet"
          />
        </Card>
        <Card title="Views by weekday (UTC)">
          <BarList items={o.weekdays} empty="No visits yet" />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Latest activity" className="lg:col-span-2">
          {o.recent.length ? (
            <ul className="divide-y divide-line text-sm">
              {o.recent.map((e, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
                  <span className="min-w-0 break-words">
                    <span className="font-medium">{EVENT_LABEL[e.type] ?? e.type}</span>
                    <span className="text-muted">
                      {" "}
                      {e.meta.project || e.meta.resume || e.meta.method || e.meta.format || e.path || ""}
                    </span>
                  </span>
                  <span className="text-xs text-muted">
                    {[e.city, e.country, e.device].filter(Boolean).join(" · ")} · {new Date(e.ts).toLocaleString("en-GB", { timeZone: "UTC" })}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-muted">No visits recorded yet.</p>
          )}
        </Card>
        {canManage && SPACE && (
          <Card title="Edit content">
            <ul className="space-y-2 text-sm">
              {[
                ["Profile, active theme & GTM ID", cms("entries?contentTypeId=profile")],
                ["Resumes (PDF + Word)", cms("entries?contentTypeId=resume")],
                ["Colour themes", cms("entries?contentTypeId=theme")],
                ["Projects", cms("entries?contentTypeId=project")],
                ["Experience", cms("entries?contentTypeId=experience")],
                ["Skills", cms("entries?contentTypeId=skillGroup")],
              ].map(([label, href]) => (
                <li key={label}>
                  <a href={href} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-between rounded-lg border border-line px-3 transition hover:border-accent hover:text-accent">
                    {label} <span aria-hidden="true">↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
