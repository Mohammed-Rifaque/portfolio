import { requireUser } from "@/auth";
import { requireDb } from "@/lib/db";

export const metadata = { title: "Activity log" };

const LABEL: Record<string, string> = {
  login: "Signed in",
  "login.denied": "Sign-in refused (no access)",
  "user.invite": "Gave access",
  "user.role_change": "Changed role",
  "user.remove": "Removed access",
  "message.read": "Marked a message read",
  "message.new": "Marked a message unread",
  "message.archived": "Archived a message",
  "message.delete": "Deleted a message",
};

type Row = { ts: string; actor: string; action: string; target: string | null; details: Record<string, string> };

export default async function ActivityPage() {
  await requireUser("activity:view");
  const sql = await requireDb();
  const rows = (await sql`SELECT ts, actor, action, target, details FROM audit_log ORDER BY ts DESC LIMIT 200`) as Row[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Activity log</h1>
        <p className="mt-1 text-sm text-muted">Sign-ins and access changes, newest first (last 200). Times in UTC.</p>
      </div>
      <section className="overflow-hidden rounded-xl border border-line bg-surface">
        {rows.length ? (
          <ul className="divide-y divide-line text-sm">
            {rows.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <span className="min-w-0 break-words">
                  <span className="break-all font-medium">{r.actor}</span> <span className="text-muted">{LABEL[r.action] ?? r.action}</span>
                  {r.target && <span className="font-medium"> {r.target}</span>}
                  {r.details?.role && <span className="text-muted"> as {r.details.role}</span>}
                  {r.details?.to && (
                    <span className="text-muted">
                      {" "}
                      ({r.details.from} → {r.details.to})
                    </span>
                  )}
                </span>
                <time className="text-xs text-muted">{new Date(r.ts).toLocaleString("en-GB", { timeZone: "UTC" })}</time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-8 text-center text-sm text-muted">Nothing logged yet.</p>
        )}
      </section>
    </div>
  );
}
