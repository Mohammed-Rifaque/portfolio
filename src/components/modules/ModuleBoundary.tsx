"use client";

import { Component, type ReactNode } from "react";

/**
 * Wraps each page-builder module: if one module throws while rendering, only that module is
 * hidden (with a small notice in development) and the rest of the page keeps working.
 */
export class ModuleBoundary extends Component<
  { type: string; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(
      `[page builder] module "${this.props.type}" failed to render:`,
      error,
    );
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (process.env.NODE_ENV === "production") return null;
    return (
      <div
        role="alert"
        className="my-6 rounded-xl border border-dashed border-red-400 p-4 text-sm text-red-500"
      >
        Module “{this.props.type}” failed to render. Check its fields in
        Contentful.
      </div>
    );
  }
}
