import Link from "next/link";
import { requireUser } from "@/auth";
import { requireDb } from "@/lib/db";
import { can } from "@/lib/rbac";
import { deleteMessage, setStatus } from "./actions";
import { ConfirmSubmit } from "@/components/admin/ConfirmSubmit";

export const metadata = { title: "Messages" };

type Row = {
  id: number;
  ts: string;
  name: string;
  email: string;
  message: string;
  form_id: string | null;
  data: { key: string; label: string; value: string }[];
  locale: string | null;
  page: string | null;
  referrer: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  ip: string | null;
  device: string | null;
  browser: string | null;
  score: number | null;
  status: "new" | "read" | "archived";
};

const FILTERS = [
  { key: "inbox", label: "Inbox" },
  { key: "new", label: "Unread" },
  { key: "archived", label: "Archived" },
  { key: "all", label: "All" },
] as const;

/** Country code → flag emoji (e.g. QA → 🇶🇦). */
const flag = (cc: string | null) =>
  cc && /^[A-Z]{2}$/.test(cc)
    ? String.fromCodePoint(...[...cc].map((c) => 0x1f1a5 + c.charCodeAt(0)))
    : "";

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ f?: string }>;
}) {
  const me = await requireUser("analytics:view");
  const canManage = can(me.role, "content:manage");
  const { f = "inbox" } = await searchParams;
  const sql = await requireDb();
  const rows = (await (f === "new"
    ? sql`SELECT * FROM messages WHERE status = 'new' ORDER BY ts DESC LIMIT 200`
    : f === "archived"
      ? sql`SELECT * FROM messages WHERE status = 'archived' ORDER BY ts DESC LIMIT 200`
      : f === "all"
        ? sql`SELECT * FROM messages ORDER BY ts DESC LIMIT 200`
        : sql`SELECT * FROM messages WHERE status <> 'archived' ORDER BY ts DESC LIMIT 200`)) as Row[];
  const [counts] =
    (await sql`SELECT COUNT(*) FILTER (WHERE status = 'new')::int AS unread, COUNT(*)::int AS total FROM messages`) as {
      unread: number;
      total: number;
    }[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Messages</h1>
          <p className="mt-1 text-sm text-muted">
            From the contact form · {counts?.unread ?? 0} unread of{" "}
            {counts?.total ?? 0}. Times in UTC.
          </p>
        </div>
        <nav aria-label="Filter messages" className="flex w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 text-sm sm:w-auto">
          {FILTERS.map((x) => (
            <Link
              key={x.key}
              href={`/admin/messages${x.key === "inbox" ? "" : `?f=${x.key}`}`}
              aria-current={f === x.key ? "page" : undefined}
              className={`inline-flex min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full px-3 sm:min-h-8 sm:flex-none ${f === x.key ? "bg-accent text-bg" : "text-muted hover:text-text"}`}
            >
              {x.label}
            </Link>
          ))}
        </nav>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-10 text-center text-sm text-muted">
          No messages here yet.
        </p>
      ) : (
        <ul className="space-y-4">
          {rows.map((m) => {
            const answers =
              Array.isArray(m.data) && m.data.length
                ? m.data
                : [{ key: "message", label: "Message", value: m.message }];
            const place = [m.city, m.region, m.country]
              .filter(Boolean)
              .join(", ");
            return (
              <li
                key={m.id}
                className={`min-w-0 rounded-xl border bg-surface p-4 sm:p-5 ${m.status === "new" ? "border-accent" : "border-line"}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-medium">
                      {m.status === "new" && (
                        <span
                          className="me-2 inline-block h-2 w-2 rounded-full bg-accent align-middle"
                          aria-label="Unread"
                        />
                      )}
                      {m.name || "(no name)"}{" "}
                      {m.email && (
                        <a
                          href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your message")}`}
                          className="break-all text-accent underline-offset-2 hover:underline"
                        >
                          {m.email}
                        </a>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {new Date(m.ts).toLocaleString("en-GB", {
                        timeZone: "UTC",
                      })}{" "}
                      · form “{m.form_id || "contact"}”
                      {m.status === "archived" && " · archived"}
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex flex-wrap gap-2 text-xs">
                      {m.status !== "read" && (
                        <form action={setStatus}>
                          <input type="hidden" name="id" value={m.id} />
                          <input type="hidden" name="status" value="read" />
                          <button className="min-h-11 rounded-full border border-line px-3 hover:border-accent hover:text-accent sm:min-h-8">
                            Mark read
                          </button>
                        </form>
                      )}
                      {m.status !== "new" && (
                        <form action={setStatus}>
                          <input type="hidden" name="id" value={m.id} />
                          <input type="hidden" name="status" value="new" />
                          <button className="min-h-11 rounded-full border border-line px-3 hover:border-accent hover:text-accent sm:min-h-8">
                            Mark unread
                          </button>
                        </form>
                      )}
                      {m.status !== "archived" && (
                        <form action={setStatus}>
                          <input type="hidden" name="id" value={m.id} />
                          <input type="hidden" name="status" value="archived" />
                          <button className="min-h-11 rounded-full border border-line px-3 hover:border-accent hover:text-accent sm:min-h-8">
                            Archive
                          </button>
                        </form>
                      )}
                      <form action={deleteMessage}>
                        <input type="hidden" name="id" value={m.id} />
                        <ConfirmSubmit
                          message={`Delete this message from ${m.name || m.email || "this sender"} permanently? This can't be undone.`}
                          className="min-h-11 rounded-full border border-line px-3 text-red-600 hover:border-red-600 dark:text-red-400 sm:min-h-8"
                        >
                          Delete
                        </ConfirmSubmit>
                      </form>
                    </div>
                  )}
                </div>

                <dl className="mt-4 space-y-3">
                  {answers
                    .filter(
                      (a) => a.value && a.key !== "email" && a.key !== "name",
                    )
                    .map((a) => (
                      <div key={a.key}>
                        <dt className="text-xs font-medium uppercase tracking-wider text-muted">
                          {a.label}
                        </dt>
                        <dd
                          dir="auto"
                          className="mt-1 whitespace-pre-wrap break-words"
                        >
                          {a.value}
                        </dd>
                      </div>
                    ))}
                </dl>

                <dl className="mt-4 grid gap-x-6 gap-y-1 border-t border-line pt-3 text-xs text-muted sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <dt className="inline">Location: </dt>
                    <dd className="inline text-text">
                      {flag(m.country)} {place || "unknown"}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline">IP: </dt>
                    <dd className="inline font-mono text-text">
                      {m.ip || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline">Device: </dt>
                    <dd className="inline text-text">
                      {[m.device, m.browser].filter(Boolean).join(" · ") || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline">Page: </dt>
                    <dd className="inline break-all text-text">{m.page || "—"}</dd>
                  </div>
                  <div>
                    <dt className="inline">Came from: </dt>
                    <dd className="inline break-all text-text">
                      {m.referrer || "direct"}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline">Spam score: </dt>
                    <dd className="inline text-text">
                      {m.score == null
                        ? "not checked"
                        : `${m.score.toFixed(1)} (1.0 = human)`}
                    </dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
