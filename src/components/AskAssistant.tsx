"use client";

/** Opens the chat assistant (ChatWidget listens for this event). */
export function AskAssistant({ label, className = "" }: { label: string; className?: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event("rifaq:open-chat"))} className={className}>
      {label}
    </button>
  );
}
