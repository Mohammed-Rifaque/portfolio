"use client";

import { useState } from "react";
import { AiMark } from "@/components/Logo";
import { AiMarkdown, type Artifact } from "./AiMarkdown";
import { ArtifactPanel } from "./ArtifactPanel";

type Shared = { id: string; role: "user" | "assistant"; content: string; model: string; files: { name: string; type: string; data?: string }[] };

/** Read-only conversation for a public share link. Artifacts still open and run. */
export function SharedMessages({ messages }: { messages: Shared[] }) {
  const [open, setOpen] = useState<Artifact | null>(null);
  return (
    <>
      <div className="grid gap-6">
        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="flex flex-col items-end gap-1">
              {m.content && <div className="ai-user-bubble">{m.content}</div>}
              {m.files.map((f) => (
                <span key={f.name} className="ai-chip">
                  {f.name}
                </span>
              ))}
            </div>
          ) : (
            <div key={m.id} className="flex gap-3">
              <AiMark className="mt-0.5 h-6 w-[1.6rem] shrink-0" />
              <div className="min-w-0 flex-1">
                {m.files.map((f) =>
                  f.data && f.type.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={f.name} src={`data:${f.type};base64,${f.data}`} alt="Generated image" className="mb-2 max-h-[28rem] rounded-xl border border-line" />
                  ) : null,
                )}
                <AiMarkdown text={m.content} msgKey={`s${m.id}`} activeKey={open?.key} onOpenArtifact={setOpen} />
                {m.model && <p className="mt-1 text-[11px] text-muted">{m.model}</p>}
              </div>
            </div>
          ),
        )}
      </div>
      {open && (
        <div className="fixed inset-0 z-40 flex bg-black/40">
          <button type="button" aria-label="Close preview" className="hidden flex-1 md:block" onClick={() => setOpen(null)} />
          <ArtifactPanel key={open.key} artifact={open} versions={[open]} onSelect={() => {}} onClose={() => setOpen(null)} />
        </div>
      )}
    </>
  );
}
