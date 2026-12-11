import { LogoGithub } from "@carbon/icons-react";
import { signIn, signInMethods } from "@/auth";

const btn = "inline-flex w-full items-center justify-center gap-3 rounded-full border border-line bg-bg px-5 py-3 font-medium transition hover:border-accent";

/** "Continue with …" buttons: Google always, GitHub and Microsoft once their keys are configured. */
export function OAuthButtons({ next }: { next: string }) {
  const { github, microsoft } = signInMethods();
  return (
    <div className="mt-6 grid gap-2.5">
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: next });
        }}
      >
        <button type="submit" className={btn}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" />
            <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.8-3.8h-4v3.1A12 12 0 0 0 12 24z" />
            <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
            <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z" />
          </svg>
          Continue with Google
        </button>
      </form>
      {github && (
        <form
          action={async () => {
            "use server";
            await signIn("github", { redirectTo: next });
          }}
        >
          <button type="submit" className={btn}>
            <LogoGithub className="h-5 w-5" aria-hidden="true" />
            Continue with GitHub
          </button>
        </form>
      )}
      {microsoft && (
        <form
          action={async () => {
            "use server";
            await signIn("microsoft-entra-id", { redirectTo: next });
          }}
        >
          <button type="submit" className={btn}>
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <path fill="#F25022" d="M2 2h9.5v9.5H2z" />
              <path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z" />
              <path fill="#00A4EF" d="M2 12.5h9.5V22H2z" />
              <path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z" />
            </svg>
            Continue with Microsoft
          </button>
        </form>
      )}
    </div>
  );
}
