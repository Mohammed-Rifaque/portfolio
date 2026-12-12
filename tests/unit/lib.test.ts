/** @jest-environment node */
import { dailyLimit, isModel, isStyle, titleFrom, aiSystemPrompt } from "@/lib/ai";
import { validateForm, defaultMax, isFieldType, type FormDef } from "@/lib/form-schema";
import { LOCALES, dir, isLocale, cmsLocale, isMachineTranslated, formatMonth, formatDuration, ui } from "@/lib/i18n";
import { hashPassword, verifyPassword, passwordProblem, hashToken } from "@/lib/password";
import { can, isRole } from "@/lib/rbac";

describe("rbac", () => {
  it("grants by role", () => {
    expect(can("owner", "users:manage")).toBe(true);
    expect(can("admin", "users:manage")).toBe(false);
    expect(can("viewer", "analytics:view")).toBe(true);
    expect(can("viewer", "activity:view")).toBe(false);
    expect(can("member", "analytics:view")).toBe(false);
    expect(can(null, "analytics:view")).toBe(false);
  });
  it("recognises roles", () => {
    expect(isRole("owner")).toBe(true);
    expect(isRole("root")).toBe(false);
    expect(isRole(1)).toBe(false);
  });
});

describe("password", () => {
  it("explains weak passwords", () => {
    expect(passwordProblem("short", "a@b.co")).toMatch(/12/);
    expect(passwordProblem("x".repeat(201), "a@b.co")).toMatch(/long/);
    expect(passwordProblem("janedoe-is-my-name", "JaneDoe@example.com")).toMatch(/email/);
    expect(passwordProblem("aaaaaaaaaaaaaaa", "z@b.co")).toMatch(/repetitive/);
    expect(passwordProblem("correct horse battery", "z@b.co")).toBeNull();
  });
  it("hashes with a salt and verifies", async () => {
    const a = await hashPassword("correct horse battery");
    const b = await hashPassword("correct horse battery");
    expect(a).not.toBe(b);
    expect(a).not.toContain("correct horse");
    expect(await verifyPassword("correct horse battery", a)).toBe(true);
    expect(await verifyPassword("wrong horse battery", a)).toBe(false);
    expect(await verifyPassword("anything", null)).toBe(false);
    expect(await verifyPassword("anything", "garbage")).toBe(false);
  });
  it("hashes tokens one way", () => {
    expect(hashToken("abc")).toHaveLength(64);
    expect(hashToken("abc")).toBe(hashToken("abc"));
    expect(hashToken("abc")).not.toBe(hashToken("abd"));
  });
});

describe("i18n", () => {
  it("has seven locales with matching UI strings", () => {
    expect(LOCALES).toHaveLength(7);
    const keys = Object.keys(ui.en).sort();
    for (const l of LOCALES) expect(Object.keys(ui[l]).sort()).toEqual(keys);
  });
  it("knows direction and CMS locale", () => {
    expect(dir("ar")).toBe("rtl");
    expect(dir("ur")).toBe("rtl");
    expect(dir("en")).toBe("ltr");
    expect(cmsLocale("ar")).toBe("ar");
    expect(cmsLocale("ta")).toBe("en-US");
    expect(isMachineTranslated("en")).toBe(false);
    expect(isMachineTranslated("hi")).toBe(true);
    expect(isLocale("ml")).toBe(true);
    expect(isLocale("fr")).toBe(false);
  });
  it("formats months and durations", () => {
    expect(formatMonth("2025-02-01", "en")).toBe("Feb 2025");
    expect(formatMonth("", "en")).toBe("");
    expect(formatDuration("2022-01-01", "2024-02-01", "en")).toMatch(/^2 \S+ 1 \S+$/);
    expect(formatDuration("2024-01-01", "2024-01-15", "en")).toMatch(/^1 /);
    expect(formatDuration("2022-01-01", "2024-02-01", "ar")).not.toBe("");
    expect(formatDuration("", "", "en")).toBe("");
  });
});

describe("form validation", () => {
  const def: FormDef = {
    formId: "t",
    title: "T",
    submitLabel: "Send",
    successMessage: "ok",
    fields: [
      { key: "name", label: "Name", type: "text", required: true, minLength: 2 },
      { key: "email", label: "Email", type: "email", required: true },
      { key: "phone", label: "Phone", type: "phone" },
      { key: "site", label: "Site", type: "url" },
      { key: "topic", label: "Topic", type: "select", options: ["a", "b"] },
      { key: "ok", label: "Ok", type: "checkbox" },
    ] as unknown as FormDef["fields"],
  };
  it("accepts a good submission and cleans it", () => {
    const r = validateForm(def, { name: "  Jane\u0000 ", email: "jane@example.com", phone: "+91 98765 43210", site: "https://example.com", topic: "a", ok: "on" });
    expect(r.errors).toEqual({});
    expect(r.values.name).toBe("Jane");
    expect(r.values.ok).toBe("yes");
  });
  it("reports each kind of problem", () => {
    const r = validateForm(def, { name: "J", email: "nope", phone: "abc", site: "example", topic: "z" });
    expect(r.errors).toEqual({ name: "too_short", email: "email", phone: "phone", site: "url", topic: "option" });
  });
  it("requires required fields and ignores non-strings", () => {
    const r = validateForm(def, { name: 5, email: "" });
    expect(r.errors).toMatchObject({ name: "required", email: "required" });
  });
  it("trims to the maximum length", () => {
    const r = validateForm(def, { name: "x".repeat(999), email: "a@b.co" });
    expect(r.values.name).toHaveLength(defaultMax("text"));
  });
  it("knows field types", () => {
    expect(isFieldType("email")).toBe(true);
    expect(isFieldType("file")).toBe(false);
  });
});

describe("ai helpers", () => {
  it("titles a chat from its first line", () => {
    expect(titleFrom("")).toBe("New chat");
    expect(titleFrom("  Hello   there ")).toBe("Hello there");
    expect(titleFrom("```js\ncode\n``` explain this")).toBe("explain this");
    const long = titleFrom("word ".repeat(40));
    expect(long.length).toBeLessThanOrEqual(52);
    expect(long.endsWith("…")).toBe(true);
  });
  it("sets daily limits by role", () => {
    expect(dailyLimit("owner")).toBeGreaterThanOrEqual(300);
    expect(dailyLimit("member")).toBeLessThan(dailyLimit("admin"));
    expect(dailyLimit("member", true)).toBeGreaterThanOrEqual(300);
  });
  it("checks model and style keys", () => {
    expect(isModel("fast")).toBe(true);
    expect(isModel("gpt")).toBe(false);
    expect(isStyle("concise")).toBe(true);
    expect(isStyle("rude")).toBe(false);
  });
  it("builds a system prompt with the browser rule and the user's context", () => {
    const p = aiSystemPrompt({ email: "a@b.co", name: "Jane", role: "member" }, "concise", "Tamil", { memory: "Likes tea", project: { name: "Site", instructions: "Be brief" } });
    expect(p).toContain("Jane");
    expect(p).toContain("```browser");
    expect(p).toContain("Tamil");
    expect(p).toContain("Likes tea");
    expect(p).toContain('project "Site"');
    expect(p).toContain("Style: concise");
  });
});
