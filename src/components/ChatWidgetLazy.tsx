"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { ChatWidget as Widget } from "./ChatWidget";

/**
 * The assistant is a large component that no one needs before the page is up. Loading it as its own
 * chunk, after the page has hydrated, keeps it off the critical path; the button appears a moment later.
 */
const Chat = dynamic(() => import("./ChatWidget").then((m) => m.ChatWidget), { ssr: false });

export function ChatWidgetLazy(props: ComponentProps<typeof Widget>) {
  return <Chat {...props} />;
}
