import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

// Contentful webhook target: POST /api/revalidate with header "x-revalidate-secret".
export async function POST(req: NextRequest) {
  const secret = process.env.CONTENTFUL_REVALIDATE_SECRET;
  if (!secret || req.headers.get("x-revalidate-secret") !== secret) {
    return NextResponse.json({ ok: false, message: "Invalid secret" }, { status: 401 });
  }
  revalidatePath("/[locale]", "layout");
  return NextResponse.json({ ok: true, revalidatedAt: Date.now() });
}
