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

/** Registers the offline service worker (production only) and announces connection changes. */
export function OfflineSupport({ locale }: { locale: Locale }) {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const [justBack, setJustBack] = useState(false);
  const t = ui[locale].offline;

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    let timer: ReturnType<typeof setTimeout>;
    const back = () => {
      setJustBack(true);
      timer = setTimeout(() => setJustBack(false), 3000);
    };
    window.addEventListener("online", back);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", back);
    };
  }, []);

  const show = !online || justBack;
  return (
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
  );
}
