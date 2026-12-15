import { SearchLocate } from "@carbon/icons-react";
import Link from "next/link";

/** 404 for unknown pages and project slugs (bilingual, since the locale isn't passed here). */
export default function NotFound() {
  return (
    <main id="main" className="grid min-h-[80dvh] place-items-center px-4">
      {/* not-found.tsx cannot export metadata; React 19 hoists this <title> into <head>. */}
      <title>Page not found — Mohammed Rifaque C</title>
      <div className="max-w-md text-center">
        <SearchLocate aria-hidden="true" className="mx-auto h-10 w-10 text-accent" />
        <p className="font-display mt-4 text-6xl font-bold text-accent">404</p>
        <h1 className="font-display mt-2 text-2xl font-semibold">This page doesn&apos;t exist</h1>
        <p lang="ar" dir="rtl" className="mt-1 text-muted">
          هذه الصفحة غير موجودة
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/en" className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-bg hover:opacity-90">
            Home
          </Link>
          <Link href="/ar" lang="ar" className="rounded-full border border-line px-5 py-2.5 text-sm font-medium hover:border-accent hover:text-accent">
            الرئيسية
          </Link>
        </div>
      </div>
    </main>
  );
}
