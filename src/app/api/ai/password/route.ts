import { NextResponse, type NextRequest } from "next/server";
import { aiUser, safe } from "@/lib/ai";
import { audit, db } from "@/lib/db";
import { sameOrigin } from "@/lib/gemini";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

/** Set or change your own sign-in password from Rifaq.ai (members can't open the dashboard's Account page). */
export const POST = safe(async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { current?: unknown; password?: unknown };
  const current = typeof b.current === "string" ? b.current.slice(0, 200) : "";
  const next = typeof b.password === "string" ? b.password.slice(0, 200) : "";
  const [row] = await sql`SELECT password_hash FROM users WHERE email = ${user.email}`;
  const existing = (row?.password_hash as string | null) ?? null;
  if (existing && !(await verifyPassword(current, existing))) {
    await audit(user.email, "password.change_denied");
    return NextResponse.json({ error: "wrong", message: "Your current password isn't right." }, { status: 400 });
  }
  const problem = passwordProblem(next, user.email);
  if (problem) return NextResponse.json({ error: "weak", message: problem }, { status: 400 });
  await sql`UPDATE users SET password_hash = ${await hashPassword(next)} WHERE email = ${user.email}`;
  await audit(user.email, existing ? "password.change" : "password.set");
  return NextResponse.json({ ok: true });
});
