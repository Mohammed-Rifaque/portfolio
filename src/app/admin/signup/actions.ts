"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { audit, db } from "@/lib/db";
import { mailConfigured, sendPlainMail } from "@/lib/mail";
import { hashPassword, hashToken, passwordProblem } from "@/lib/password";
import { openSignup } from "@/lib/rbac";
import { SITE_URL } from "@/lib/site";

export type SignupState = { ok: boolean; message: string } | null;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Sign-up attempts per IP: 5 an hour (in-memory, per server instance).
const tries = new Map<string, number[]>();
const HOUR = 60 * 60 * 1000;
const done = () => (openSignup() ? "Check your inbox for a link to confirm your email. After that you can sign in and use Rifaq.ai." : "Check your inbox for a link to confirm your email. After that, the owner will review your request.");

/**
 * Asks for dashboard access. Nothing is granted here: the visitor confirms their email by a link,
 * then the owner approves (and picks a role) or declines on the Users page. The reply is the same
 * whether or not the email already has access, so the form can't be used to find out who does.
 */
export async function requestAccess(_: SignupState, form: FormData): Promise<SignupState> {
  if (String(form.get("website") || "")) return { ok: true, message: done() }; // bot trap
  const name = String(form.get("name") || "").replace(/\s+/g, " ").trim().slice(0, 80);
  const email = String(form.get("email") || "").trim().toLowerCase().slice(0, 200);
  const pw = String(form.get("password") || "");
  const confirm = String(form.get("confirm") || "");
  if (name.length < 2) return { ok: false, message: "Enter your name." };
  if (!EMAIL.test(email)) return { ok: false, message: "Enter a valid email address." };
  const problem = passwordProblem(pw, email);
  if (problem) return { ok: false, message: problem };
  if (pw !== confirm) return { ok: false, message: "The two passwords don't match." };

  const sql = await db();
  if (!sql || !mailConfigured()) return { ok: false, message: "Sign-up isn't available right now. Email the owner instead." };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const recent = (tries.get(ip) ?? []).filter((t) => Date.now() - t < HOUR);
  if (recent.length >= 5) return { ok: false, message: "Too many sign-up attempts. Try again in an hour." };
  tries.set(ip, [...recent, Date.now()]);
  if (tries.size > 5000) tries.clear();

  const [user] = await sql`SELECT 1 FROM users WHERE email = ${email}`;
  if (user) {
    await audit(email, "signup.existing");
    return { ok: true, message: done() };
  }
  const token = randomBytes(32).toString("base64url");
  await sql`
    INSERT INTO access_requests (email, name, password_hash, token_hash, token_expires, verified_at)
    VALUES (${email}, ${name}, ${await hashPassword(pw)}, ${hashToken(token)}, now() + interval '24 hours', NULL)
    ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash,
      token_hash = EXCLUDED.token_hash, token_expires = EXCLUDED.token_expires, verified_at = NULL, created_at = now()`;
  await audit(email, "signup.request");
  try {
    await sendPlainMail(
      email,
      openSignup() ? "Confirm your email for Rifaq.ai" : "Confirm your email for the portfolio dashboard",
      [`Hi ${name},`, openSignup() ? "Confirm your email to finish creating your Rifaq.ai account. The link works for 24 hours." : "Confirm your email to send your access request. The link works for 24 hours.", "If you didn't ask for this, ignore this email."],
      { href: `${SITE_URL}/admin/signup/verify?token=${token}`, label: "Confirm email" },
    );
  } catch {
    return { ok: false, message: "We couldn't send the confirmation email. Try again later." };
  }
  return { ok: true, message: done() };
}

