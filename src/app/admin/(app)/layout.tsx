/* eslint-disable @next/next/no-img-element -- Google profile photos are tiny and come from varying hosts */
import Link from "next/link";
import { requireUser, signOut } from "@/auth";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AdminNav } from "@/components/admin/AdminNav";
import { can, ROLE_INFO } from "@/lib/rbac";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminAppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Unread contact-form messages, shown as a badge on "Messages".
  let unread = 0;
  if (can(user.role, "analytics:view")) {
    try {
      const sql = await db();
      if (sql) unread = Number((await sql`SELECT COUNT(*)::int AS n FROM messages WHERE status = 'new'`)[0]?.n ?? 0);
    } catch {
      /* table not created yet */
    }
  }
  const links = [
    { href: "/admin", label: "Overview", show: can(user.role, "analytics:view") },
    { href: "/admin/messages", label: unread ? `Messages (${unread})` : "Messages", show: can(user.role, "analytics:view") },
    { href: "/admin/activity", label: "Activity log", show: can(user.role, "activity:view") },
    { href: "/admin/users", label: "Users & roles", show: can(user.role, "users:manage") },
  ].filter((l) => l.show);

  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link href="/admin" className="flex items-center gap-2.5">
            <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
              <rect width="32" height="32" rx="9" className="fill-accent" />
              <path d="M11 23.5V8.5h6.2a4.6 4.6 0 0 1 0 9.2H11m6.1 0 5.4 5.8" fill="none" className="stroke-bg" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="font-display font-semibold">Dashboard</span>
          </Link>
          <AdminNav links={links} />
          <div className="ms-auto flex items-center gap-2">
            <a href="/en" target="_blank" rel="noreferrer" className="hidden rounded-full px-3 py-1.5 text-sm text-muted hover:text-text sm:block">
              View site ↗
            </a>
            <ThemeToggle />
            <div className="flex items-center gap-2 rounded-full border border-line py-1 ps-1 pe-3">
              {user.image ? (
                <img src={user.image} alt="" className="h-7 w-7 rounded-full" referrerPolicy="no-referrer" />
              ) : (
                <span className="grid h-7 w-7 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
                  {user.email[0]?.toUpperCase()}
                </span>
              )}
              <span className="hidden text-xs leading-tight sm:block">
                <span className="block max-w-40 truncate font-medium">{user.name || user.email}</span>
                <span className="text-muted">{ROLE_INFO[user.role].label}</span>
              </span>
            </div>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/admin/login" });
              }}
            >
              <button type="submit" className="rounded-full border border-line px-3 py-1.5 text-sm text-muted transition hover:border-accent hover:text-accent">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
