import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";

export const metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  AccessDenied: "This Google account doesn't have access. Ask the owner to invite you.",
  Configuration: "Sign-in isn't configured yet (missing Google keys).",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await auth();
  if ((session?.user as { role?: string } | undefined)?.role) redirect("/admin");
  const { error } = await searchParams;

  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-8 text-center shadow-sm">
        <svg viewBox="0 0 32 32" className="mx-auto h-12 w-12" aria-hidden="true">
          <rect width="32" height="32" rx="9" className="fill-accent" />
          <path d="M11 23.5V8.5h6.2a4.6 4.6 0 0 1 0 9.2H11m6.1 0 5.4 5.8" fill="none" className="stroke-bg" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <h1 className="font-display mt-5 text-2xl font-semibold">Portfolio dashboard</h1>
        <p className="mt-2 text-sm text-muted">Sign in with an approved Google account.</p>
        {error && (
          <p role="alert" className="mt-5 rounded-lg bg-accent-soft px-3 py-2 text-sm text-text">
            {ERRORS[error] ?? "Sign-in failed. Please try again."}
          </p>
        )}
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/admin" });
          }}
        >
          <button
            type="submit"
            className="mt-6 inline-flex w-full items-center justify-center gap-3 rounded-full border border-line bg-bg px-5 py-3 font-medium transition hover:border-accent"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" />
              <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.8-3.8h-4v3.1A12 12 0 0 0 12 24z" />
              <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
              <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z" />
            </svg>
            Continue with Google
          </button>
        </form>
      </div>
    </main>
  );
}
