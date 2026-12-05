import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

// Contentful "Open preview" target:
//   /api/draft?secret=<CONTENTFUL_PREVIEW_SECRET>
// Turns on Next.js draft mode so the site shows unpublished (draft) content.
export async function GET(req: NextRequest) {
  const secret = process.env.CONTENTFUL_PREVIEW_SECRET;
  const params = req.nextUrl.searchParams;

  if (!secret || params.get("secret") !== secret) {
    return new Response("Invalid preview secret", { status: 401 });
  }
  if (!process.env.CONTENTFUL_PREVIEW_TOKEN) {
    return new Response("CONTENTFUL_PREVIEW_TOKEN is not set", { status: 500 });
  }

  (await draftMode()).enable();

  // Only allow same-site paths, so the link can't be used as an open redirect.
  const to = params.get("redirect") ?? "/";
  redirect(to.startsWith("/") && !to.startsWith("//") ? to : "/");
}
