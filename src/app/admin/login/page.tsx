import { AuthShell } from "@/components/admin/AuthShell";
import { AuthError } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { OAuthButtons } from "@/components/admin/OAuthButtons";
import { openSignup } from "@/lib/rbac";

export const metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  AccessDenied:
    "That account can't sign in here. If you signed up another way (Google, GitHub, Microsoft or email), use that one; otherwise sign-up may be closed.",
  Configuration: "Sign-in isn't configured yet (missing provider keys).",
  CredentialsSignin:
    "That email and password didn't work. After 5 tries, wait 15 minutes.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string; out?: string }>;
}) {
  const { error, next: nextParam, out } = await searchParams;
  // Where to go after signing in: a same-site path only (e.g. /ai), never another site.
  const next = nextParam && /^\/(?!\/)[\w\-/?=&.%]*$/.test(nextParam) ? nextParam : "/admin";
  const session = await auth();
  if ((session?.user as { role?: string } | undefined)?.role) redirect(next);

  const open = openSignup();

  return (
    <AuthShell
      title={next === "/ai" ? "Sign in to Rifaq.ai" : "Portfolio dashboard"}
      lead={open ? "Sign in or create a free account. New accounts can use Rifaq.ai straight away." : "Sign in with an approved Google account, or your email and password."}
    >
      {out && !error && (
        <p role="status" className="mt-5 rounded-lg bg-accent-soft px-3 py-2 text-sm text-text">
          You&apos;re signed out. See you soon.
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mt-5 rounded-lg bg-accent-soft px-3 py-2 text-sm text-text"
        >
          {ERRORS[error] ?? "Sign-in failed. Please try again."}
        </p>
      )}
      <OAuthButtons next={next} />
      <div className="my-6 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> or{" "}
        <span className="h-px flex-1 bg-line" />
      </div>
      <form
        className="grid gap-3 text-start"
        action={async (form: FormData) => {
          "use server";
          try {
            await signIn("password", {
              email: String(form.get("email") || ""),
              password: String(form.get("password") || ""),
              redirectTo: next,
            });
          } catch (err) {
            // A wrong password comes back as an AuthError; the success redirect must pass through.
            if (err instanceof AuthError)
              redirect(`/admin/login?error=CredentialsSignin${next !== "/admin" ? `&next=${encodeURIComponent(next)}` : ""}`);
            throw err;
          }
        }}
      >
        <label className="text-sm">
          <span className="mb-1 block text-muted">Email</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="username"
            className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 outline-none focus:border-accent"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-muted">Password</span>
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 outline-none focus:border-accent"
          />
        </label>
        <button
          type="submit"
          className="mt-1 min-h-11 rounded-full bg-accent px-5 font-medium text-bg transition hover:opacity-90"
        >
          Sign in
        </button>
      </form>
      <p className="mt-6 text-sm text-muted">
        New here?{" "}
        <Link
          href="/admin/signup"
          className="text-accent underline-offset-4 hover:underline"
        >
          {open ? "Create an account with email" : "Request access"}
        </Link>
      </p>
    </AuthShell>
  );
}
