import { requireUser } from "@/auth";
import { requireDb } from "@/lib/db";
import { ConfirmSubmit } from "@/components/admin/ConfirmSubmit";
import { PasswordForm } from "./PasswordForm";
import { removePassword } from "./actions";

export const metadata = { title: "Account" };

export default async function AccountPage() {
  const me = await requireUser();
  const sql = await requireDb();
  const [row] = await sql`SELECT password_hash IS NOT NULL AS has FROM users WHERE email = ${me.email.toLowerCase()}`;
  const hasPassword = Boolean(row?.has);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Account</h1>
        <p className="mt-1 text-sm text-muted">{me.email}</p>
      </div>
      <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
        <h2 className="font-semibold">Sign in with email and password</h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          {hasPassword
            ? "Password sign-in is on. Google sign-in keeps working too."
            : "Optional. Set a password to sign in without Google. Only you can set it, from here."}
        </p>
        <PasswordForm email={me.email} hasPassword={hasPassword} />
        {hasPassword && (
          <form action={removePassword} className="mt-5 border-t border-line pt-4">
            <ConfirmSubmit
              message="Turn off password sign-in? You'll sign in with Google only."
              className="text-sm text-muted underline underline-offset-4 hover:text-accent"
            >
              Turn off password sign-in
            </ConfirmSubmit>
          </form>
        )}
      </section>
    </div>
  );
}
