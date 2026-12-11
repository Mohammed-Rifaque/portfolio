"use client";

import { useActionState } from "react";
import { requestAccess, type SignupState } from "./actions";

const field = "min-h-11 w-full rounded-lg border border-line bg-bg px-3 outline-none focus:border-accent";

export function SignupForm({ open = false }: { open?: boolean }) {
  const [state, action, pending] = useActionState<SignupState, FormData>(requestAccess, null);
  if (state?.ok)
    return (
      <p role="status" className="mt-6 rounded-lg bg-accent-soft px-3 py-3 text-sm text-text">
        {state.message}
      </p>
    );
  return (
    <form action={action} className="mt-6 grid gap-3 text-start">
      {/* Hidden from people; bots that fill every field are ignored. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <label className="text-sm">
        <span className="mb-1 block text-muted">Name</span>
        <input name="name" required minLength={2} maxLength={80} autoComplete="name" className={field} />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-muted">Email</span>
        <input name="email" type="email" required maxLength={200} autoComplete="username" className={field} />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-muted">Password</span>
        <input name="password" type="password" required minLength={12} maxLength={200} autoComplete="new-password" className={field} />
        <span className="mt-1 block text-xs text-muted">At least 12 characters. A few random words work well.</span>
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-muted">Confirm password</span>
        <input name="confirm" type="password" required minLength={12} maxLength={200} autoComplete="new-password" className={field} />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="mt-1 min-h-11 rounded-full bg-accent px-5 font-medium text-bg transition hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Sending…" : open ? "Create account" : "Request access"}
      </button>
      {state && !state.ok && (
        <p role="alert" className="text-sm text-accent">
          {state.message}
        </p>
      )}
    </form>
  );
}
