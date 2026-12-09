import { requireUser, signOut } from "@/auth";
import { AdminShell } from "@/components/admin/AdminShell";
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
    { href: "/admin/translations", label: "Translations", show: can(user.role, "content:manage") },
    { href: "/admin/users", label: "Users & roles", show: can(user.role, "users:manage") },
    { href: "/admin/account", label: "Account", show: true },
  ].filter((l) => l.show);

  return (
    <AdminShell
      user={{ email: user.email, name: user.name, image: user.image, roleLabel: ROLE_INFO[user.role].label }}
      links={links}
      signOut={
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/admin/login" });
          }}
        >
          <button type="submit" className="min-h-11 rounded-full border border-line px-3 text-sm text-muted transition hover:border-accent hover:text-accent sm:min-h-9">
            Sign out
          </button>
        </form>
      }
    >
      {children}
    </AdminShell>
  );
}
