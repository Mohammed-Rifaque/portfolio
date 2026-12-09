import { NextResponse, type NextRequest } from "next/server";
import { getContent } from "@/lib/content";
import { recordEvent } from "@/lib/events";

/**
 * Resume downloads go through here instead of straight to Contentful, for two reasons:
 *  - browsers ignore the `download` attribute on another site's files, so the old buttons only
 *    opened the PDF in a tab; this sends it back as an attachment, so it really downloads;
 *  - the download is counted on the server, so it shows in the dashboard even with ad blockers.
 * GET /api/resume?i=<resume index>&format=pdf|docx&from=<where the button was>
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const format = q.get("format") === "docx" ? "docx" : "pdf";
  const i = Math.max(0, Math.min(20, Number(q.get("i")) || 0));
  const { resumes } = await getContent("en", false);
  const r = resumes[i] ?? resumes[0];
  const url = r ? (format === "docx" ? r.docxUrl : r.pdfUrl) : "";
  // Only ever fetch Contentful's own asset host.
  if (!url || !/^https:\/\/(assets|downloads)\.ctfassets\.net\//.test(url)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const file = await fetch(url, { signal: AbortSignal.timeout(10000) }).catch(() => null);
  if (!file?.ok || !file.body) return NextResponse.redirect(url); // fall back to opening it

  const name = decodeURIComponent(url.split("/").pop() || `resume.${format}`).replace(/[^\w.\-]+/g, "_");
  await recordEvent(req, {
    type: "resume_download",
    path: (q.get("from") || "").slice(0, 60) || null,
    referrer: req.headers.get("referer"),
    meta: { resume: (r.title || "Resume").slice(0, 120), format, from: (q.get("from") || "").slice(0, 40) },
  }).catch(() => {});

  return new NextResponse(file.body, {
    headers: {
      "content-type": file.headers.get("content-type") || (format === "pdf" ? "application/pdf" : "application/octet-stream"),
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "private, no-store",
    },
  });
}
