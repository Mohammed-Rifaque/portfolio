import { AuthShell } from "@/components/admin/AuthShell";
import Link from "next/link";
import { audit, db } from "@/lib/db";
import { sendPlainMail } from "@/lib/mail";
import { hashToken } from "@/lib/password";
import { maxMembers, openSignup } from "@/lib/rbac";
import { SITE_URL } from "@/lib/site";

export const metadata = { title: "Confirm email" };

/** Confirms a sign-up email from the link we sent, then tells the owner a request is waiting. */
export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const sql = await db();
  let ok = false;
  let member = false;
  if (sql && token && token.length < 100) {
    const rows = await sql`
      UPDATE access_requests SET verified_at = now(), token_hash = NULL, token_expires = NULL
      WHERE token_hash = ${hashToken(token)} AND token_expires > now()
      RETURNING email, name`;
    if (rows[0]) {
      ok = true;
      const { email, name } = rows[0] as { email: string; name: string };
      await audit(email, "signup.verified");
      // Open sign-up: the confirmed email becomes a member account (Rifaq.ai only) right away.
      const count = openSignup() ? await sql`SELECT count(*)::int AS n FROM users WHERE role = 'member'` : [];
      if (openSignup() && Number(count[0]?.n ?? 0) < maxMembers()) {
        const made = await sql`
          WITH req AS (DELETE FROM access_requests WHERE email = ${email} AND verified_at IS NOT NULL RETURNING name, password_hash)
          INSERT INTO users (email, name, role, password_hash, provider, invited_by)
          SELECT ${email}, name, 'member', password_hash, 'password', 'signup' FROM req
          ON CONFLICT (email) DO NOTHING RETURNING email`;
        member = Boolean(made[0]);
        if (member) await audit(email, "signup.member", undefined, { method: "password" });
      }
      // Every owner (super admin) hears about it; the mailbox from the settings if there are none yet.
      const owners = (
        await sql`SELECT email FROM users WHERE role = 'owner'`
      ).map((r) => r.email as string);
      const fallback =
        process.env.OWNER_EMAIL ||
        process.env.CONTACT_TO ||
        process.env.GMAIL_USER;
      const to = (owners.length ? owners : fallback ? [fallback] : []).join(
        ", ",
      );
      if (to && !member)
        await sendPlainMail(
          to,
          `Access request from ${name}`,
          [
            `${name} (${email}) confirmed their email and is asking for dashboard access.`,
          ],
          {
            href: `${SITE_URL}/admin/users`,
            label: "Review the request",
          },
        ).catch(() => {});
    }
  }
  return (
    <AuthShell
      title={ok ? "Email confirmed" : "Link not valid"}
      lead={
        member
          ? "Your account is ready. Sign in with your email and password to start using Rifaq.ai."
          : ok
          ? "Thanks. The owner will review your request, and you'll get an email when you can sign in."
          : "This link has expired or was already used. Request access again to get a new one."
      }
    >
      <Link
        href={member ? "/admin/login?next=/ai" : ok ? "/admin/login" : "/admin/signup"}
        className="mt-6 inline-block text-sm text-accent underline-offset-4 hover:underline"
      >
        {ok ? "Go to sign in" : "Request access"}
      </Link>
    </AuthShell>
  );
}
