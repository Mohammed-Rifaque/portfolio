/**
 * Sends a custom event to Google Tag Manager's dataLayer.
 * In GTM, create a "Custom Event" trigger with the same event name to forward it to GA4.
 * Safe to call when GTM isn't configured: the event is simply queued and ignored.
 */
type DL = { dataLayer?: Record<string, unknown>[] };

export function track(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  const w = window as unknown as DL;
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ event, ...params });
}
