/**
 * Records an event in two places:
 *  1. Google Tag Manager's dataLayer (forwarded to GA4 by a GTM "Custom Event" trigger).
 *  2. The site's own /api/track endpoint, which powers the admin dashboard charts.
 * Safe to call anywhere on the client; failures are ignored so tracking never breaks the page.
 */
type DL = { dataLayer?: Record<string, unknown>[] };

export function track(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  const w = window as unknown as DL;
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ event, ...params });

  try {
    const body = JSON.stringify({
      type: event,
      path: location.pathname,
      locale: document.documentElement.lang,
      referrer: document.referrer,
      meta: params,
    });
    const blob = new Blob([body], { type: "application/json" });
    if (!navigator.sendBeacon?.("/api/track", blob)) {
      fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
    }
  } catch {}
}
