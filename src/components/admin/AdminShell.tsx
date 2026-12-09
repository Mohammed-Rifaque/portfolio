/* eslint-disable @next/next/no-img-element -- Google profile photos are tiny and come from varying hosts */
import { Monogram } from "@/components/Logo";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AdminNav } from "@/components/admin/AdminNav";

type ShellUser = { email: string; name?: string | null; image?: string | null; roleLabel: string };

/**
 * Dashboard frame. Desktop: one bar with logo, tabs and account. Phones: logo + account on the
 * first row, the tabs on a second row that scrolls sideways, so nothing overflows at 320 px.
 */
export function AdminShell({
  user,
  links,
  signOut,
  children,
}: {
  user: ShellUser;
  links: { href: string; label: string }[];
  /** Sign-out form (a server action lives in the layout). */
  signOut: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 px-4 sm:px-6 xl:h-16 xl:flex-nowrap">
          <Link href="/admin" className="group flex h-14 items-center gap-2.5 xl:h-auto">
            <Monogram className="h-8 w-10" />
            <span className="font-display font-semibold max-[379px]:sr-only">Dashboard</span>
          </Link>
          <div className="order-last -mx-4 w-[calc(100%+2rem)] border-t border-line px-4 sm:-mx-6 sm:w-[calc(100%+3rem)] sm:px-6 xl:order-none xl:mx-0 xl:w-auto xl:min-w-0 xl:border-0 xl:px-0">
            <AdminNav links={links} />
          </div>
          <div className="ms-auto flex items-center gap-2">
            <a href="/en" target="_blank" rel="noreferrer" className="hidden rounded-full px-3 py-1.5 text-sm text-muted hover:text-text lg:block xl:hidden">
              View site ↗
            </a>
            <ThemeToggle />
            <div className="flex items-center gap-2 rounded-full border border-line p-1 sm:pe-3" title={`${user.name || user.email} · ${user.roleLabel}`}>
              {user.image ? (
                <img src={user.image} alt="" className="h-8 w-8 rounded-full sm:h-7 sm:w-7" referrerPolicy="no-referrer" />
              ) : (
                <span className="grid h-8 w-8 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent sm:h-7 sm:w-7">
                  {user.email[0]?.toUpperCase()}
                </span>
              )}
              <span className="hidden text-xs leading-tight sm:block xl:hidden">
                <span className="block max-w-40 truncate font-medium">{user.name || user.email}</span>
                <span className="text-muted">{user.roleLabel}</span>
              </span>
            </div>
            {signOut}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
