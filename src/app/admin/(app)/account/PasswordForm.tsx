"use client";

import { useActionState } from "react";
import { setPassword, type PasswordState } from "./actions";

const field = "min-h-11 w-full rounded-lg border border-line bg-bg px-3 outline-none focus:border-accent";

export function PasswordForm({ email, hasPassword }: { email: string; hasPassword: boolean }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(setPassword, null);
  return (
    <form action={action} className="grid max-w-md gap-3">
      {/* Lets password managers save the login against the right account. */}
      <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
      {hasPassword && (
        <label className="text-sm">
          <span className="mb-1 block text-muted">Current password</span>
          <input name="current" type="password" required autoComplete="current-password" className={field} />
        </label>
      )}
      <label className="text-sm">
        <span className="mb-1 block text-muted">{hasPassword ? "New password" : "Password"}</span>
        <input name="password" type="password" required minLength={12} maxLength={200} autoComplete="new-password" className={field} />
        <span className="mt-1 block text-xs text-muted">At least 12 characters. A passphrase of a few random words works well.</span>
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-muted">Confirm</span>
        <input name="confirm" type="password" required minLength={12} maxLength={200} autoComplete="new-password" className={field} />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 w-fit rounded-full bg-accent px-5 text-sm font-medium text-bg transition hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Saving…" : hasPassword ? "Change password" : "Set password"}
      </button>
      {state && (
        <p role="status" className={`text-sm ${state.ok ? "text-text" : "text-accent"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
