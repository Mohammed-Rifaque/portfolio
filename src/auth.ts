import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { redirect } from "next/navigation";
import { audit, db } from "@/lib/db";
import { can, isRole, type Permission, type Role } from "@/lib/rbac";

/**
 * Google sign-in for /admin. Only emails listed in the `users` table may sign in
 * (OWNER_EMAIL is always allowed, so the owner can never be locked out).
 * The role is read from the database on every request, so role changes and
 * removals take effect immediately rather than at the next sign-in.
 */
const owner = () => (process.env.OWNER_EMAIL || "").toLowerCase();

async function roleFor(email?: string | null): Promise<Role | null> {
  if (!email) return null;
  const e = email.toLowerCase();
  const sql = await db();
  if (sql) {
    const rows = await sql`SELECT role FROM users WHERE email = ${e}`;
    if (rows[0] && isRole(rows[0].role)) return rows[0].role;
  }
  return e === owner() ? "owner" : null;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 }, // 8-hour sessions
  pages: { signIn: "/admin/login", error: "/admin/login" },
  providers: [Google({ authorization: { params: { prompt: "select_account" } } })],
  callbacks: {
    async signIn({ profile }) {
      const email = profile?.email?.toLowerCase();
      if (!email || profile?.email_verified === false) return false;
      const role = await roleFor(email);
      if (!role) {
        await audit(email, "login.denied");
        return false;
      }
      const sql = await db();
      if (sql) {
        await sql`
          INSERT INTO users (email, name, image, role, last_login)
          VALUES (${email}, ${profile?.name ?? null}, ${(profile?.picture as string) ?? null}, ${role}, now())
          ON CONFLICT (email) DO UPDATE
            SET name = EXCLUDED.name, image = EXCLUDED.image, last_login = now()`;
      }
      await audit(email, "login");
      return true;
    },
    async session({ session }) {
      const role = await roleFor(session.user?.email);
      return { ...session, user: { ...session.user, role } };
    },
  },
});

export type AdminUser = { email: string; name?: string | null; image?: string | null; role: Role };

/** Server-side guard for admin pages and actions. Redirects instead of throwing. */
export async function requireUser(permission?: Permission): Promise<AdminUser> {
  const session = await auth();
  const user = session?.user as (AdminUser & { role: Role | null }) | undefined;
  if (!user?.email || !user.role) redirect("/admin/login");
  if (permission && !can(user.role, permission)) redirect("/admin?denied=1");
  return user as AdminUser;
}
