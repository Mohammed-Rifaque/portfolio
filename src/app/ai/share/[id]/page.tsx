import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AiMark } from "@/components/Logo";
import { SharedMessages } from "@/components/ai/SharedMessages";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  if (!/^[a-f0-9]{32}$/.test(id)) return null;
  const sql = await db();
  if (!sql) return null;
  const chat = await sql`SELECT id, title FROM ai_chats WHERE share_id = ${id}`;
  if (!chat[0]) return null;
  const messages = await sql`SELECT id, role, content, attachments, model FROM ai_messages WHERE chat_id = ${chat[0].id} ORDER BY id`;
  return { title: String(chat[0].title), messages };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await load((await params).id);
  return { title: c ? c.title : "Shared chat", robots: { index: false, follow: false } };
}

/** A public, read-only copy of a chat its owner chose to share. */
export default async function SharedChat({ params }: Props) {
  const c = await load((await params).id);
  if (!c) notFound();
  return (
    <div className="h-dvh overflow-y-auto">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur">
        <Link href="/ai" className="flex items-center gap-2 font-display text-lg font-semibold">
          <AiMark className="h-7 w-[1.9rem]" />
          Rifaq<span className="text-accent">.ai</span>
          <span className="ai-beta">Beta</span>
        </Link>
        <p className="min-w-0 flex-1 truncate text-sm text-muted">{c.title}</p>
        <Link href="/ai" className="ai-chip">
          Open Rifaq.ai
        </Link>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">
        <SharedMessages
          messages={c.messages.map((m) => ({
            id: String(m.id),
            role: m.role as "user" | "assistant",
            content: String(m.content),
            model: m.model ? String(m.model) : "",
            files: ((m.attachments ?? []) as { name: string; type: string; data?: string }[]).map((f) => ({ name: f.name, type: f.type, data: m.role === "assistant" ? f.data : undefined })),
          }))}
        />
        <p className="mt-10 text-center text-xs text-muted">Shared from Rifaq.ai. Answers are AI-generated and can contain mistakes.</p>
      </main>
    </div>
  );
}
