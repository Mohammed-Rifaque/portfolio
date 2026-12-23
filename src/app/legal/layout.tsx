import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";
import { Monogram } from "@/components/Logo";
import "../globals.css";

const body = Inter({ variable: "--font-latin-body", subsets: ["latin"] });
const display = Fraunces({ variable: "--font-latin-display", subsets: ["latin"], axes: ["opsz", "SOFT"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"] });

export const metadata: Metadata = { title: { default: "Legal", template: "%s · Mohammed Rifaque" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

const themeScript = `(function(){document.documentElement.classList.add("js");try{var t=localStorage.getItem("theme");if(!t){t="dark"}document.documentElement.dataset.theme=t;var a=localStorage.getItem("accent");if(a)document.documentElement.dataset.accent=a}catch(e){document.documentElement.dataset.theme="dark"}})()`;

/** Own root layout for the privacy policy and terms: plain reading pages shared by the portfolio and Rifaq.ai. */
export default function LegalLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${body.variable} ${display.variable} ${mono.variable} bg-bg font-sans text-text antialiased`}>
        <header className="border-b border-line">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <Link href="/" aria-label="Back to the portfolio" className="group inline-flex items-center">
              <Monogram className="h-8 w-10" />
            </Link>
            <nav aria-label="Legal" className="flex gap-4 text-sm text-muted">
              <Link className="transition hover:text-accent" href="/legal/privacy">
                Privacy
              </Link>
              <Link className="transition hover:text-accent" href="/legal/terms">
                Terms
              </Link>
              <Link className="transition hover:text-accent" href="/ai">
                Rifaq.ai
              </Link>
            </nav>
          </div>
        </header>
        <main className="legal mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">{children}</main>
        <footer className="border-t border-line">
          <p className="mx-auto max-w-3xl px-4 py-6 text-xs text-muted sm:px-6">
            © {new Date().getFullYear()} Mohammed Rifaque C ·{" "}
            <Link className="underline underline-offset-2 hover:text-accent" href="/">
              Portfolio
            </Link>
          </p>
        </footer>
      </body>
    </html>
  );
}
