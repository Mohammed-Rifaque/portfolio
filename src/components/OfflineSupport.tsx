"use client";

import { CloudOffline } from "@carbon/icons-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ui, type Locale } from "@/lib/i18n";


const subscribe = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const DISMISS_KEY = "rifaq-install-dismissed";

/**
 * PWA glue: registers the service worker (production only), announces connection changes, offers
 * a quiet "Install app" card (or the iOS Add-to-Home-Screen hint) to returning visitors once they have scrolled a
 * bit, and shows a "new version" bar when an updated service worker is waiting.
 */
export function OfflineSupport({ locale }: { locale: Locale }) {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const [justBack, setJustBack] = useState(false);
  const [install, setInstall] = useState<InstallEvent | "ios" | null>(null);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const t = ui[locale].offline;
  const p = ui[locale].pwa;

  useEffect(() => {
    try {
      localStorage.setItem("rifaq-locale", locale); // lets the offline page answer in this language
    } catch {}
  }, [locale]);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          const watch = (sw: ServiceWorker | null) => {
            sw?.addEventListener("statechange", () => {
              if (sw.state === "installed" && navigator.serviceWorker.controller) setWaiting(sw);
            });
          };
          if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
          reg.addEventListener("updatefound", () => watch(reg.installing));
        })
        .catch(() => {});
      // Reload only when a new version replaces an old one. On a first visit the worker also takes
      // control (there was none before), and reloading then would interrupt someone already reading.
      const hadController = Boolean(navigator.serviceWorker.controller);
      let reloaded = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloaded || !hadController) return;
        reloaded = true;
        location.reload();
      });
    }

    // Only offered to returning visitors (second visit onwards): a first-time recruiter should just read.
    let dismissed = false;
    let returning = false;
    try {
      dismissed = Boolean(localStorage.getItem(DISMISS_KEY));
      if (!sessionStorage.getItem("rifaq-visit")) {
        sessionStorage.setItem("rifaq-visit", "1");
        localStorage.setItem("rifaq-visits", String(Number(localStorage.getItem("rifaq-visits") || 0) + 1));
      }
      returning = Number(localStorage.getItem("rifaq-visits") || 0) >= 2;
    } catch {}
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    // The offer only appears once the visitor has read a little (scrolled past the first screen
    // and a half), so it never covers the hero. iOS Safari has no prompt: it gets the manual hint.
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && /safari/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
    let deferred: InstallEvent | null = null;
    let engaged = false;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const offer = () => {
      if (!engaged || dismissed || standalone || !returning || hideTimer) return;
      if (deferred) setInstall(deferred);
      else if (ios) setInstall("ios");
      else return;
      // Hides itself after a while (without counting as "Not now", so it may come back next visit).
      hideTimer = setTimeout(() => setInstall(null), 15_000);
    };
    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred = e as InstallEvent;
      offer();
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const onScroll = () => {
      if (window.scrollY > window.innerHeight * 1.5) {
        window.removeEventListener("scroll", onScroll);
        engaged = true;
        offer();
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    let timer: ReturnType<typeof setTimeout>;
    const back = () => {
      setJustBack(true);
      timer = setTimeout(() => setJustBack(false), 3000);
    };
    window.addEventListener("online", back);
    return () => {
      clearTimeout(timer);
      clearTimeout(hideTimer);
      window.removeEventListener("online", back);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const dismiss = () => {
    setInstall(null);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
  };

  const show = !online || justBack;
  return (
    <>
      <div
        role="status"
        aria-live="polite"
        className={
          show
            ? "fixed inset-x-0 bottom-4 z-50 mx-auto flex w-fit max-w-[92vw] items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm shadow-lg"
            : "sr-only"
        }
      >
        {!online && <CloudOffline aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />}
        {show ? (online ? t.back : t.off) : ""}
      </div>

      {waiting && (
        <div role="status" className="toast fixed inset-x-0 top-4 z-[70] mx-auto flex w-fit max-w-[92vw] items-center gap-3 rounded-md border border-line bg-surface px-4 py-2 text-sm shadow-lg">
          <span>{p.update}</span>
          <button
            type="button"
            onClick={() => waiting.postMessage("SKIP_WAITING")}
            className="press min-h-11 shrink-0 rounded-md px-3 font-medium text-accent hover:bg-bg sm:min-h-8"
          >
            {p.reload}
          </button>
        </div>
      )}

      {install && !show && (
        <aside
          aria-label={p.install}
          className="toast fixed bottom-24 start-4 z-40 w-[min(20rem,calc(100vw-2rem))] rounded-md border border-line bg-surface p-4 text-sm shadow-lg print:hidden"
        >
          <p className="font-medium">{p.install}</p>
          <p className={`mt-1 text-muted ${install === "ios" ? "" : "hidden sm:block"}`}>{install === "ios" ? p.iosHint : p.installText}</p>
          <div className="mt-3 flex gap-2">
            {install !== "ios" && (
              <button
                type="button"
                onClick={async () => {
                  await install.prompt();
                  await install.userChoice.catch(() => null);
                  setInstall(null);
                }}
                className="press min-h-11 rounded-md bg-text px-4 font-medium text-bg hover:bg-accent sm:min-h-9"
              >
                {p.install}
              </button>
            )}
            <button type="button" onClick={dismiss} className="press min-h-11 rounded-md px-3 text-muted hover:text-text sm:min-h-9">
              {p.dismiss}
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
