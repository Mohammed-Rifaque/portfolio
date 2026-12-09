import { AuthShell } from "@/components/admin/AuthShell";
import Link from "next/link";
import { audit, db } from "@/lib/db";
import { sendPlainMail } from "@/lib/mail";
import { hashToken } from "@/lib/password";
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
  if (sql && token && token.length < 100) {
    const rows = await sql`
      UPDATE access_requests SET verified_at = now(), token_hash = NULL, token_expires = NULL
      WHERE token_hash = ${hashToken(token)} AND token_expires > now()
      RETURNING email, name`;
    if (rows[0]) {
      ok = true;
      const { email, name } = rows[0] as { email: string; name: string };
      await audit(email, "signup.verified");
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
      if (to)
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
        ok
          ? "Thanks. The owner will review your request, and you'll get an email when you can sign in."
          : "This link has expired or was already used. Request access again to get a new one."
      }
    >
      <Link
        href={ok ? "/admin/login" : "/admin/signup"}
        className="mt-6 inline-block text-sm text-accent underline-offset-4 hover:underline"
      >
        {ok ? "Go to sign in" : "Request access"}
      </Link>
    </AuthShell>
  );
}
