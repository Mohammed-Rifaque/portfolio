import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";
import { Monogram } from "@/components/Logo";
import "../globals.css";

const body = Inter({ variable: "--font-latin-body", subsets: ["latin"] });
const display = Fraunces({ variable: "--font-latin-display", subsets: ["latin"], axes: ["opsz", "SOFT"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Free resume builder for developers",
  description: "Fill in your details, pick a template and export a clean, ATS-friendly PDF. Free, no sign-up, and your data stays in your browser.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

const themeScript = `(function(){document.documentElement.classList.add("js");try{var t=localStorage.getItem("theme");if(!t){t="dark"}document.documentElement.dataset.theme=t;var a=localStorage.getItem("accent");if(a)document.documentElement.dataset.accent=a}catch(e){document.documentElement.dataset.theme="dark"}})()`;

/** Own root layout: a standalone tool, open to everyone, outside the portfolio's locales. */
export default function ResumeBuilderLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${body.variable} ${display.variable} ${mono.variable} bg-bg font-sans text-text antialiased`}>
        <header className="rb-chrome border-b border-line">
          <div className="mx-auto flex max-w-[92rem] items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link href="/" aria-label="Back to the portfolio" className="group inline-flex items-center gap-3">
              <Monogram className="h-8 w-10" />
              <span className="font-display text-lg font-semibold">Resume builder</span>
            </Link>
            <nav aria-label="Site" className="flex gap-4 text-sm text-muted">
              <Link className="transition hover:text-accent" href="/">
                Portfolio
              </Link>
              <Link className="transition hover:text-accent" href="/ai">
                Rifaq.ai
              </Link>
              <Link className="transition hover:text-accent" href="/legal/privacy">
                Privacy
              </Link>
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
