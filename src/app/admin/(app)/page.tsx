import { requireUser } from "@/auth";
import { OverviewView } from "@/components/admin/OverviewView";
import { getOverview, isRange, type RangeKey } from "@/lib/analytics";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";

export const metadata = { title: "Overview" };

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ range?: string; denied?: string }> }) {
  const user = await requireUser("analytics:view");
  const sp = await searchParams;
  const range: RangeKey = isRange(sp.range) ? sp.range : "30d";

  if (!(await db())) {
    return (
      <div className="rounded-xl border border-line bg-surface p-6 sm:p-8">
        <h1 className="font-display text-2xl font-semibold">Database not connected yet</h1>
        <p className="mt-2 max-w-xl text-muted">
          Connect Neon Postgres in Vercel (Storage → Neon), then run <code>npm run db:migrate</code>. Visitor numbers start
          appearing as soon as the site can record them.
        </p>
      </div>
    );
  }

  const o = await getOverview(range);
  return <OverviewView o={o} range={range} denied={Boolean(sp.denied)} canManage={can(user.role, "content:manage")} />;
}
