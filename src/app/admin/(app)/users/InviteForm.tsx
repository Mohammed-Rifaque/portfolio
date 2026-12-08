"use client";

import { useActionState } from "react";
import { inviteUser, type ActionState } from "./actions";
import { ROLE_INFO, ROLES } from "@/lib/rbac";

export function InviteForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(inviteUser, null);
  return (
    <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="flex-1 text-sm">
        <span className="mb-1 block text-muted">Google email</span>
        <input
          name="email"
          type="email"
          required
          placeholder="name@gmail.com"
          className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 outline-none focus:border-accent"
        />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-muted">Role</span>
        <select name="role" defaultValue="viewer" className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 outline-none focus:border-accent sm:w-auto">
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_INFO[r].label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 rounded-full bg-accent px-5 text-sm font-medium text-bg transition hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Adding…" : "Give access"}
      </button>
      {state && (
        <p role="status" className={`text-sm sm:basis-full ${state.ok ? "text-text" : "text-accent"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
