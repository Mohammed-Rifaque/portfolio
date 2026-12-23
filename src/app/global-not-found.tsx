import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import NotFound from "./[locale]/not-found";

const body = Inter({ variable: "--font-latin-body", subsets: ["latin"] });

export const metadata: Metadata = { title: "Page not found · 404", robots: { index: false } };

const themeScript = `(function(){try{var t=localStorage.getItem("theme");if(!t){t="dark"}document.documentElement.dataset.theme=t;var a=localStorage.getItem("accent");if(a)document.documentElement.dataset.accent=a}catch(e){}})()`;

/** Site-wide 404 for any URL that doesn't match a page (the site has two root layouts). */
export default function GlobalNotFound() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${body.variable} bg-bg font-sans text-text antialiased`}>
        <NotFound />
      </body>
    </html>
  );
}
