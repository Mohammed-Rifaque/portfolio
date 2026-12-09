import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { redirect } from "next/navigation";
import { audit, db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { can, isRole, type Permission, type Role } from "@/lib/rbac";

/**
 * Google sign-in for /admin, plus email + password for users who have set one (Account page). Only emails listed in the `users` table may sign in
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

// Failed password attempts per email and per IP: 5 in 15 minutes, then wait.
const FAILS = 5, FAIL_WINDOW = 15 * 60 * 1000;
const fails = new Map<string, number[]>();
const recentFails = (k: string) => (fails.get(k) ?? []).filter((t) => Date.now() - t < FAIL_WINDOW);
const noteFail = (k: string) => {
  fails.set(k, [...recentFails(k), Date.now()]);
  if (fails.size > 5000) fails.clear();
};

const password = Credentials({
  id: "password",
  name: "Email and password",
  credentials: { email: {}, password: {} },
  async authorize(input, req) {
    const email = String(input?.email ?? "").trim().toLowerCase().slice(0, 200);
    const pw = String(input?.password ?? "").slice(0, 200);
    if (!email || !pw) return null;
    const ip = req?.headers?.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (recentFails(email).length >= FAILS || recentFails(ip).length >= FAILS * 4) {
      await audit(email, "login.locked", undefined, { method: "password" });
      return null;
    }
    const sql = await db();
    const rows = sql ? await sql`SELECT name, image, role, password_hash FROM users WHERE email = ${email}` : [];
    const ok = await verifyPassword(pw, rows[0]?.password_hash as string | undefined);
    if (!ok || !isRole(rows[0]?.role)) {
      noteFail(email);
      noteFail(ip);
      await audit(email, "login.denied", undefined, { method: "password" });
      return null;
    }
    fails.delete(email);
    return { email, name: (rows[0].name as string) ?? null, image: (rows[0].image as string) ?? null };
  },
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 }, // 8-hour sessions
  pages: { signIn: "/admin/login", error: "/admin/login" },
  providers: [Google({ authorization: { params: { prompt: "select_account" } } }), password],
  callbacks: {
    async signIn({ account, user, profile }) {
      if (account?.provider === "password") {
        // authorize() already checked the password and role.
        const email = user.email!.toLowerCase();
        const sql = await db();
        if (sql) await sql`UPDATE users SET last_login = now() WHERE email = ${email}`;
        await audit(email, "login", undefined, { method: "password" });
        return true;
      }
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
