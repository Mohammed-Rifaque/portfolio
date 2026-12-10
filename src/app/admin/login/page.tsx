import { AuthShell } from "@/components/admin/AuthShell";
import { AuthError } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";

export const metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  AccessDenied:
    "This Google account doesn't have access. Ask the owner to invite you.",
  Configuration: "Sign-in isn't configured yet (missing Google keys).",
  CredentialsSignin:
    "That email and password didn't work. After 5 tries, wait 15 minutes.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next: nextParam } = await searchParams;
  // Where to go after signing in: a same-site path only (e.g. /ai), never another site.
  const next = nextParam && /^\/(?!\/)[\w\-/?=&.%]*$/.test(nextParam) ? nextParam : "/admin";
  const session = await auth();
  if ((session?.user as { role?: string } | undefined)?.role) redirect(next);

  return (
    <AuthShell
      title={next === "/ai" ? "Sign in to Rifaq.ai" : "Portfolio dashboard"}
      lead="Sign in with an approved Google account, or your email and password."
    >
      {error && (
        <p
          role="alert"
          className="mt-5 rounded-lg bg-accent-soft px-3 py-2 text-sm text-text"
        >
          {ERRORS[error] ?? "Sign-in failed. Please try again."}
        </p>
      )}
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: next });
        }}
      >
        <button
          type="submit"
          className="mt-6 inline-flex w-full items-center justify-center gap-3 rounded-full border border-line bg-bg px-5 py-3 font-medium transition hover:border-accent"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.8-3.8h-4v3.1A12 12 0 0 0 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z"
            />
            <path
              fill="#EA4335"
              d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z"
            />
          </svg>
          Continue with Google
        </button>
      </form>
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
          Request access
        </Link>
      </p>
    </AuthShell>
  );
}
