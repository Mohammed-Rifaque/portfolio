/* eslint-disable @next/next/no-img-element -- small Google profile photos */
import { requireUser } from "@/auth";
import { requireDb } from "@/lib/db";
import { isRole, ROLE_INFO, ROLES, type Role } from "@/lib/rbac";
import { changeRole, removeUser } from "./actions";
import { InviteForm } from "./InviteForm";

export const metadata = { title: "Users & roles" };

type UserRow = { email: string; name: string | null; image: string | null; role: Role; invited_by: string | null; last_login: string | null };

export default async function UsersPage() {
  const me = await requireUser("users:manage");
  const sql = await requireDb();
  const rows = (await sql`SELECT email, name, image, role, invited_by, last_login FROM users ORDER BY
      CASE role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, email`) as UserRow[];
  const owners = rows.filter((r) => r.role === "owner").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Users &amp; roles</h1>
        <p className="mt-1 text-sm text-muted">Only people listed here can sign in. Changes apply on their next page load.</p>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-display mb-4 font-semibold">Give someone access</h2>
        <InviteForm />
        <dl className="mt-5 grid gap-2 text-sm sm:grid-cols-3">
          {ROLES.map((r) => (
            <div key={r} className="rounded-lg bg-bg px-3 py-2">
              <dt className="font-medium">{ROLE_INFO[r].label}</dt>
              <dd className="text-muted">{ROLE_INFO[r].description}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-bg text-muted">
            <tr>
              <th className="px-4 py-3 text-start font-medium">User</th>
              <th className="px-4 py-3 text-start font-medium">Role</th>
              <th className="hidden px-4 py-3 text-start font-medium md:table-cell">Last sign-in</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => {
              const isMe = u.email === me.email.toLowerCase();
              const lastOwner = u.role === "owner" && owners <= 1;
              return (
                <tr key={u.email} className="border-t border-line">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {u.image ? (
                        <img src={u.image} alt="" className="h-8 w-8 rounded-full" referrerPolicy="no-referrer" />
                      ) : (
                        <span className="grid h-8 w-8 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
                          {u.email[0]?.toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {u.name || u.email} {isMe && <span className="text-muted">(you)</span>}
                        </p>
                        {u.name && <p className="truncate text-xs text-muted">{u.email}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <form action={changeRole} className="flex items-center gap-2">
                      <input type="hidden" name="email" value={u.email} />
                      <select
                        name="role"
                        defaultValue={isRole(u.role) ? u.role : "viewer"}
                        disabled={lastOwner}
                        aria-label={`Role for ${u.email}`}
                        className="rounded-lg border border-line bg-bg px-2 py-1 disabled:opacity-60"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_INFO[r].label}
                          </option>
                        ))}
                      </select>
                      {!lastOwner && (
                        <button type="submit" className="rounded-full border border-line px-2.5 py-1 text-xs text-muted hover:border-accent hover:text-accent">
                          Save
                        </button>
                      )}
                    </form>
                  </td>
                  <td className="hidden px-4 py-3 text-muted md:table-cell">
                    {u.last_login ? new Date(u.last_login).toLocaleString("en-GB", { timeZone: "UTC" }) : "Never"}
                  </td>
                  <td className="px-4 py-3 text-end">
                    {!isMe && !lastOwner && (
                      <form action={removeUser}>
                        <input type="hidden" name="email" value={u.email} />
                        <button type="submit" className="rounded-full px-2.5 py-1 text-xs text-muted hover:text-accent">
                          Remove access
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
