import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";
import "../globals.css";

const body = Inter({ variable: "--font-latin-body", subsets: ["latin"] });
const display = Fraunces({ variable: "--font-latin-display", subsets: ["latin"], axes: ["opsz", "SOFT"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Rifaq.ai", template: "%s · Rifaq.ai" },
  description: "Rifaq.ai, an AI assistant by Mohammed Rifaque.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, interactiveWidget: "resizes-content" };

const themeScript = `(function(){document.documentElement.classList.add("js");try{var t=localStorage.getItem("theme");if(!t){t="dark"}document.documentElement.dataset.theme=t;var a=localStorage.getItem("accent");if(a)document.documentElement.dataset.accent=a}catch(e){document.documentElement.dataset.theme="dark"}})()`;

/** Own root layout: a full-screen app, separate from the portfolio's locales and tracking. */
export default function AiLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${body.variable} ${display.variable} ${mono.variable} h-dvh overflow-hidden bg-bg font-sans text-text antialiased`}>
        {children}
      </body>
    </html>
  );
}
