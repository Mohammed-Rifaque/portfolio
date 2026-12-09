"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth";
import { audit, requireDb } from "@/lib/db";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/password";

export type PasswordState = { ok: boolean; message: string } | null;

/** Set or change your own sign-in password. You're already signed in (Google or password). */
export async function setPassword(_: PasswordState, form: FormData): Promise<PasswordState> {
  const me = await requireUser();
  const email = me.email.toLowerCase();
  const current = String(form.get("current") || "");
  const next = String(form.get("password") || "");
  const confirm = String(form.get("confirm") || "");
  const sql = await requireDb();
  const [row] = await sql`SELECT password_hash FROM users WHERE email = ${email}`;
  const existing = (row?.password_hash as string | null) ?? null;
  if (existing && !(await verifyPassword(current, existing))) {
    await audit(email, "password.change_denied");
    return { ok: false, message: "Your current password isn't right." };
  }
  const problem = passwordProblem(next, email);
  if (problem) return { ok: false, message: problem };
  if (next !== confirm) return { ok: false, message: "The two new passwords don't match." };
  await sql`UPDATE users SET password_hash = ${await hashPassword(next)} WHERE email = ${email}`;
  await audit(email, existing ? "password.change" : "password.set");
  revalidatePath("/admin/account");
  return { ok: true, message: existing ? "Password changed." : "Password set. You can now sign in with your email and password." };
}

/** Turn off password sign-in for your account (Google still works). */
export async function removePassword() {
  const me = await requireUser();
  const sql = await requireDb();
  await sql`UPDATE users SET password_hash = NULL WHERE email = ${me.email.toLowerCase()}`;
  await audit(me.email, "password.remove");
  revalidatePath("/admin/account");
}
