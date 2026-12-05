"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth";
import { audit, requireDb } from "@/lib/db";

const STATUSES = new Set(["new", "read", "archived"]);

/** Mark a message new / read / archived (owners and admins). */
export async function setStatus(form: FormData) {
  const me = await requireUser("content:manage");
  const id = Number(form.get("id"));
  const status = String(form.get("status") || "");
  if (!Number.isInteger(id) || !STATUSES.has(status)) return;
  const sql = await requireDb();
  await sql`UPDATE messages SET status = ${status} WHERE id = ${id}`;
  await audit(me.email, `message.${status}`, String(id));
  revalidatePath("/admin/messages");
  revalidatePath("/admin", "layout");
}

/** Permanently delete a message (owners and admins). */
export async function deleteMessage(form: FormData) {
  const me = await requireUser("content:manage");
  const id = Number(form.get("id"));
  if (!Number.isInteger(id)) return;
  const sql = await requireDb();
  await sql`DELETE FROM messages WHERE id = ${id}`;
  await audit(me.email, "message.delete", String(id));
  revalidatePath("/admin/messages");
  revalidatePath("/admin", "layout");
}
