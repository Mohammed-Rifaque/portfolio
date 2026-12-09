import "server-only";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";

/** Salted scrypt password hashes (Node's built-in crypto, no extra dependency). */
const scrypt = (pw: string, salt: Buffer, len: number, opts: ScryptOptions) =>
  new Promise<Buffer>((res, rej) => scryptCb(pw, salt, len, opts, (err, key) => (err ? rej(err) : res(key))));

const N = 16384, R = 8, P = 1, LEN = 64;

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scrypt(pw.normalize("NFKC"), salt, LEN, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

// Verifying against this when the account has no password keeps the response time the same, so
// timing doesn't reveal which emails have one.
let dummy: Promise<string> | null = null;

export async function verifyPassword(pw: string, stored: string | null | undefined) {
  const hash = stored || (await (dummy ??= hashPassword(randomBytes(12).toString("hex"))));
  const [alg, n, r, p, salt, key] = hash.split("$");
  if (alg !== "scrypt" || !salt || !key) return false;
  const want = Buffer.from(key, "base64");
  const got = await scrypt(pw.normalize("NFKC"), Buffer.from(salt, "base64"), want.length, { N: +n, r: +r, p: +p });
  return Boolean(stored) && got.length === want.length && timingSafeEqual(got, want);
}

/** Why a new password isn't acceptable, or null. */
export function passwordProblem(pw: string, email: string) {
  if (pw.length < 12) return "Use at least 12 characters.";
  if (pw.length > 200) return "That's too long (200 characters max).";
  if (pw.toLowerCase().includes(email.split("@")[0].toLowerCase())) return "Don't include your email name in the password.";
  if (new Set(pw).size < 6) return "Use a less repetitive password.";
  return null;
}

/** One-way hash for emailed links, so the database never holds a usable token. */
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
