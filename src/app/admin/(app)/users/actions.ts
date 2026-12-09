"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth";
import { audit, requireDb } from "@/lib/db";
import { sendPlainMail } from "@/lib/mail";
import { isRole } from "@/lib/rbac";
import { SITE_URL } from "@/lib/site";

export type ActionState = { ok: boolean; message: string } | null;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function ownerCount() {
  const sql = await requireDb();
  const rows = await sql`SELECT COUNT(*)::int AS n FROM users WHERE role = 'owner'`;
  return Number(rows[0]?.n ?? 0);
}

export async function inviteUser(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireUser("users:manage");
  const email = String(form.get("email") || "").trim().toLowerCase();
  const role = String(form.get("role") || "");
  if (!EMAIL.test(email)) return { ok: false, message: "Enter a valid email address." };
  if (!isRole(role)) return { ok: false, message: "Pick a role." };
  const sql = await requireDb();
  const existing = await sql`SELECT role FROM users WHERE email = ${email}`;
  if (existing.length) return { ok: false, message: `${email} already has access (${existing[0].role}).` };
  await sql`INSERT INTO users (email, role, invited_by) VALUES (${email}, ${role}, ${me.email})`;
  await audit(me.email, "user.invite", email, { role });
  revalidatePath("/admin/users");
  return { ok: true, message: `${email} can now sign in with Google as ${role}.` };
}

export async function changeRole(form: FormData) {
  const me = await requireUser("users:manage");
  const email = String(form.get("email") || "").toLowerCase();
  const role = String(form.get("role") || "");
  if (!isRole(role)) return;
  const sql = await requireDb();
  const [current] = await sql`SELECT role FROM users WHERE email = ${email}`;
  if (!current || current.role === role) return;
  // Never leave the dashboard without an owner.
  if (current.role === "owner" && role !== "owner" && (await ownerCount()) <= 1) return;
  await sql`UPDATE users SET role = ${role} WHERE email = ${email}`;
  await audit(me.email, "user.role_change", email, { from: current.role, to: role });
  revalidatePath("/admin/users");
}

export async function removeUser(form: FormData) {
  const me = await requireUser("users:manage");
  const email = String(form.get("email") || "").toLowerCase();
  if (email === me.email.toLowerCase()) return; // can't remove yourself
  const sql = await requireDb();
  const [current] = await sql`SELECT role FROM users WHERE email = ${email}`;
  if (!current) return;
  if (current.role === "owner" && (await ownerCount()) <= 1) return;
  await sql`DELETE FROM users WHERE email = ${email}`;
  await audit(me.email, "user.remove", email, { role: current.role });
  revalidatePath("/admin/users");
}

/** Approves a confirmed sign-up: the person gets the chosen role and can sign in with their password. */
export async function approveRequest(form: FormData) {
  const me = await requireUser("users:manage");
  const email = String(form.get("email") || "").toLowerCase();
  const role = String(form.get("role") || "");
  if (!isRole(role) || role === "owner") return; // owners are made from the list, on purpose
  const sql = await requireDb();
  const [req] = await sql`DELETE FROM access_requests WHERE email = ${email} AND verified_at IS NOT NULL RETURNING name, password_hash`;
  if (!req) return;
  await sql`INSERT INTO users (email, name, role, invited_by, password_hash)
            VALUES (${email}, ${req.name}, ${role}, ${me.email}, ${req.password_hash})
            ON CONFLICT (email) DO NOTHING`;
  await audit(me.email, "signup.approve", email, { role });
  await sendPlainMail(email, "Your dashboard access is approved", [`Hi ${req.name},`, `You can now sign in with your email and password as ${role}.`], {
    href: `${SITE_URL}/admin/login`,
    label: "Sign in",
  }).catch(() => {});
  revalidatePath("/admin/users");
}

export async function declineRequest(form: FormData) {
  const me = await requireUser("users:manage");
  const email = String(form.get("email") || "").toLowerCase();
  const sql = await requireDb();
  const rows = await sql`DELETE FROM access_requests WHERE email = ${email} RETURNING email`;
  if (rows.length) await audit(me.email, "signup.decline", email);
  revalidatePath("/admin/users");
}
