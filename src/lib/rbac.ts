export const ROLES = ["owner", "admin", "viewer", "member"] as const;
export type Role = (typeof ROLES)[number];

export type Permission =
  | "analytics:view" //  dashboard charts and numbers
  | "activity:view" //   audit log
  | "content:manage" //  shortcuts to edit resumes, themes and content in Contentful
  | "users:manage"; //   invite users, change roles, remove access

const GRANTS: Record<Role, readonly Permission[]> = {
  owner: ["analytics:view", "activity:view", "content:manage", "users:manage"],
  admin: ["analytics:view", "activity:view", "content:manage"],
  viewer: ["analytics:view"],
  member: [], // Rifaq.ai only: no dashboard access
};

export const can = (role: Role | undefined | null, p: Permission) => Boolean(role && GRANTS[role].includes(p));
export const isRole = (v: unknown): v is Role => typeof v === "string" && (ROLES as readonly string[]).includes(v);

export const ROLE_INFO: Record<Role, { label: string; description: string }> = {
  owner: { label: "Owner", description: "Everything, including managing users and roles" },
  admin: { label: "Admin", description: "Analytics, activity log and content shortcuts" },
  viewer: { label: "Viewer", description: "Read-only analytics" },
  member: { label: "Member", description: "Rifaq.ai only (self sign-up); no dashboard access" },
};

/** Open sign-up for Rifaq.ai: anyone may create a member account unless AI_OPEN_SIGNUP=off. */
export const openSignup = () => process.env.AI_OPEN_SIGNUP !== "off";
export const maxMembers = () => Number(process.env.AI_MAX_MEMBERS) || 500;
