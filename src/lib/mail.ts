import "server-only";
import nodemailer from "nodemailer";

/**
 * New-message emails through Gmail (free). Needs GMAIL_USER (the Gmail address) and
 * GMAIL_APP_PASSWORD (a Google "App password", not the account password). CONTACT_TO overrides the
 * recipient (defaults to GMAIL_USER). Without them nothing is sent; messages still reach the
 * dashboard inbox.
 */

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
// Header values must stay on one line.
const line = (s: string, max = 120) => s.replace(/[\r\n]+/g, " ").trim().slice(0, max);

export type MailMessage = {
  name: string;
  email: string;
  answers: { label: string; value: unknown }[];
  page?: string | null;
  place?: string | null;
  device?: string;
  adminUrl?: string;
};

export function mailConfigured() {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

export async function sendContactMail(m: MailMessage) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");
  if (!user || !pass) {
    console.warn(`[mail] not sent: GMAIL_USER ${user ? "set" : "missing"}, GMAIL_APP_PASSWORD ${pass ? "set" : "missing"}`);
    return false;
  }
  const to = process.env.CONTACT_TO || user;
  const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });

  const rows = m.answers
    .filter((a) => a.value !== undefined && a.value !== "")
    .map((a) => [line(a.label, 80), Array.isArray(a.value) ? a.value.join(", ") : String(a.value)] as const);
  const meta = [m.place, m.device, m.page].filter(Boolean).join(" · ");
  const text = [
    ...rows.map(([k, v]) => `${k}:\n${v}\n`),
    meta && `— ${meta}`,
    m.adminUrl && `Inbox: ${m.adminUrl}`,
  ]
    .filter(Boolean)
    .join("\n");
  const html = `<div style="font:15px/1.55 system-ui,sans-serif;color:#111;max-width:560px">
${rows
  .map(
    ([k, v]) =>
      `<p style="margin:0 0 14px"><span style="color:#666;font-size:12px;text-transform:uppercase;letter-spacing:.04em">${esc(k)}</span><br>${esc(v).replace(/\n/g, "<br>")}</p>`,
  )
  .join("\n")}
${meta ? `<p style="color:#888;font-size:12px;margin:18px 0 0">${esc(meta)}</p>` : ""}
${m.adminUrl ? `<p style="font-size:13px"><a href="${esc(m.adminUrl)}">Open in the dashboard inbox</a></p>` : ""}
</div>`;

  const info = await transport.sendMail({
    from: { name: "Portfolio contact form", address: user },
    to,
    replyTo: m.email ? { name: line(m.name, 80) || m.email, address: line(m.email, 200) } : undefined,
    subject: line(`New message from ${m.name || m.email || "your portfolio"}`),
    text,
    html,
  });
  console.info(`[mail] contact email sent (${info.accepted.length} accepted, ${info.rejected.length} rejected)`);
  return true;
}

/** A short plain email (sign-up confirmation, access request, approval). Returns false if mail isn't set up. */
export async function sendPlainMail(to: string, subject: string, paragraphs: string[], link?: { href: string; label: string }) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");
  if (!user || !pass) {
    console.warn("[mail] not sent: Gmail settings missing");
    return false;
  }
  const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  const text = [...paragraphs, link && `${link.label}: ${link.href}`].filter(Boolean).join("\n\n");
  const html = `<div style="font:15px/1.55 system-ui,sans-serif;color:#111;max-width:560px">
${paragraphs.map((p) => `<p style="margin:0 0 14px">${esc(p)}</p>`).join("\n")}
${link ? `<p><a href="${esc(link.href)}" style="display:inline-block;background:#7b1e2b;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">${esc(link.label)}</a></p>` : ""}
</div>`;
  await transport.sendMail({ from: { name: "Portfolio dashboard", address: user }, to: line(to, 1000), subject: line(subject), text, html });
  console.info(`[mail] sent: ${line(subject, 60)}`);
  return true;
}
