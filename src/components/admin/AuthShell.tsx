import Link from "next/link";
import { Monogram } from "@/components/Logo";

/**
 * Shared frame for the sign-in, sign-up and email-confirm pages: a slow drifting glow and dot field
 * behind a card whose edge light travels round it, with the CMR monogram drawing itself in. Pure CSS
 * (see .auth-* in globals.css); everything stands still with reduced motion.
 */
export function AuthShell({ title, lead, children }: { title: string; lead?: string; children: React.ReactNode }) {
  return (
    <main className="auth-stage relative grid min-h-dvh place-items-center overflow-hidden bg-bg px-4 py-10">
      <div aria-hidden="true" className="auth-dots pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="auth-glow auth-glow-a pointer-events-none absolute" />
      <div aria-hidden="true" className="auth-glow auth-glow-b pointer-events-none absolute" />
      <div aria-hidden="true" className="auth-orbit pointer-events-none absolute left-1/2 top-1/2">
        <span />
        <span />
        <span />
      </div>
      <div className="auth-card relative w-full max-w-sm rounded-2xl">
        <div className="relative rounded-[calc(1rem-1px)] bg-surface/90 p-8 text-center backdrop-blur-xl">
          <Monogram className="auth-logo mx-auto h-14 w-[4.4rem]" />
          <h1 className="auth-in font-display mt-5 text-2xl font-semibold" style={{ "--d": 1 } as React.CSSProperties}>
            {title}
          </h1>
          {lead && (
            <p className="auth-in mt-2 text-sm text-muted" style={{ "--d": 2 } as React.CSSProperties}>
              {lead}
            </p>
          )}
          <div className="auth-in" style={{ "--d": 3 } as React.CSSProperties}>
            {children}
          </div>
          <p className="auth-in mt-6 text-xs text-muted" style={{ "--d": 4 } as React.CSSProperties}>
            By continuing you agree to the{" "}
            <Link className="underline underline-offset-2 hover:text-accent" href="/legal/terms">
              Terms
            </Link>{" "}
            and{" "}
            <Link className="underline underline-offset-2 hover:text-accent" href="/legal/privacy">
              Privacy policy
            </Link>
            .
          </p>
        </div>
      </div>
    </main>
  );
}
