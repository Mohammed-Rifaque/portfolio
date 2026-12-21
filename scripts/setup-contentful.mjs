// One-time setup: creates the portfolio content model in your Contentful space
// and fills it with the sample content from src/content/seed.json.
//
//   npm run cms:setup
//
// Needs CONTENTFUL_SPACE_ID and CONTENTFUL_MANAGEMENT_TOKEN in .env.local.
// Safe to re-run: existing content types are kept, and entries are only
// created for a type that has none yet.
import { readFile } from "node:fs/promises";
import contentful from "contentful-management";

const { CONTENTFUL_SPACE_ID, CONTENTFUL_MANAGEMENT_TOKEN, CONTENTFUL_ENVIRONMENT = "master" } = process.env;
if (!CONTENTFUL_SPACE_ID || !CONTENTFUL_MANAGEMENT_TOKEN) {
  console.error("Set CONTENTFUL_SPACE_ID and CONTENTFUL_MANAGEMENT_TOKEN in .env.local first.");
  process.exit(1);
}

const seed = JSON.parse(await readFile(new URL("../src/content/seed.json", import.meta.url), "utf8"));
const cma = contentful.createClient(
  { accessToken: CONTENTFUL_MANAGEMENT_TOKEN },
  { type: "plain", defaults: { spaceId: CONTENTFUL_SPACE_ID, environmentId: CONTENTFUL_ENVIRONMENT } },
);

const text = (id, name, opts = {}) => ({ id, name, type: "Symbol", ...opts });
const longText = (id, name, opts = {}) => ({ id, name, type: "Text", ...opts });
const strings = (id, name) => ({ id, name, type: "Array", items: { type: "Symbol" } });
const int = (id, name) => ({ id, name, type: "Integer" });
const asset = (id, name, mime) => ({
  id,
  name,
  type: "Link",
  linkType: "Asset",
  validations: mime ? [{ linkMimetypeGroup: [mime] }] : [],
});
const required = { required: true };

const hex = { validations: [{ regexp: { pattern: "^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$" }, message: "Use a hex colour like #c2410c" }] };
const color = (id, name) => text(id, name, hex);

const contentTypes = [
  {
    id: "theme",
    name: "Theme",
    displayField: "lightAccent",
    description: "Site colours. Keep exactly one entry. Muted text, borders and soft accents are derived automatically.",
    fields: [
      color("lightBackground", "Light · Background"),
      color("lightSurface", "Light · Card surface"),
      color("lightText", "Light · Text"),
      color("lightAccent", "Light · Accent"),
      color("darkBackground", "Dark · Background"),
      color("darkSurface", "Dark · Card surface"),
      color("darkText", "Dark · Text"),
      color("darkAccent", "Dark · Accent"),
    ],
  },
  {
    id: "profile",
    name: "Profile",
    displayField: "name",
    description: "Your details. Keep exactly one entry.",
    fields: [
      text("name", "Name", required),
      text("title", "Title", required),
      longText("tagline", "Tagline"),
      longText("about", "About"),
      text("location", "Location"),
      text("hometown", "Home town"),
      text("email", "Email"),
      text("linkedin", "LinkedIn URL"),
      text("github", "GitHub URL"),
      text("phone", "Phone"),
      text("phone2", "Alternate phone"),
      text("instagram", "Instagram URL"),
      asset("photo", "Photo", "image"),
      asset("resume", "Resume PDF", "pdfdocument"),
    ],
  },
  {
    id: "skillGroup",
    name: "Skill group",
    displayField: "name",
    fields: [text("name", "Name", required), strings("skills", "Skills"), int("order", "Order")],
  },
  {
    id: "experience",
    name: "Experience",
    displayField: "company",
    fields: [
      text("role", "Role", required),
      text("company", "Company", required),
      text("location", "Location"),
      text("period", "Period (e.g. Feb 2025 – Present)"),
      strings("highlights", "Highlights"),
      int("order", "Order (1 = most recent)"),
      { id: "projects", name: "Projects", type: "Array", items: { type: "Link", linkType: "Entry", validations: [{ linkContentType: ["project"] }] } },
    ],
  },
  {
    id: "project",
    name: "Project",
    displayField: "title",
    fields: [
      text("title", "Title", required),
      text("client", "Client / company"),
      longText("summary", "Summary"),
      strings("tags", "Tech tags"),
      text("url", "Live URL"),
      asset("image", "Cover image", "image"),
      int("order", "Order"),
    ],
  },
];

const locales = await cma.locale.getMany({});
const locale = locales.items.find((l) => l.default)?.code ?? "en-US";

for (const { id, ...body } of contentTypes) {
  let ct;
  try {
    ct = await cma.contentType.get({ contentTypeId: id });
    console.log(`• content type "${id}" already exists`);
  } catch {
    ct = await cma.contentType.createWithId({ contentTypeId: id }, body);
    console.log(`✓ created content type "${id}"`);
  }
  if (!ct.sys.publishedVersion) {
    await cma.contentType.publish({ contentTypeId: id }, ct);
    console.log(`✓ published content type "${id}"`);
  }
}

const localize = (fields) =>
  Object.fromEntries(
    Object.entries(fields)
      .filter(([, v]) => v !== "" && v !== undefined)
      .map(([k, v]) => [k, { [locale]: v }]),
  );

async function seedType(contentTypeId, rows) {
  const existing = await cma.entry.getMany({ query: { content_type: contentTypeId, limit: 1 } });
  if (existing.total > 0) {
    console.log(`• "${contentTypeId}" already has entries, skipping`);
    return;
  }
  for (const row of rows) {
    const entry = await cma.entry.create({ contentTypeId }, { fields: localize(row) });
    await cma.entry.publish({ entryId: entry.sys.id }, entry);
  }
  console.log(`✓ added ${rows.length} "${contentTypeId}" entr${rows.length === 1 ? "y" : "ies"}`);
}

// photoUrl / resumeUrl / imageUrl are filled by uploading assets in Contentful, not seeded.
await seedType("theme", [seed.theme]);
const profile = { ...seed.profile };
delete profile.photoUrl;
delete profile.resumeUrl;
await seedType("profile", [profile]);
await seedType("skillGroup", seed.skillGroups);
// projectSlugs is the app-side view of the "projects" links; links are set in Contentful, not seeded.
await seedType("experience", seed.experiences.map((x) => { const row = { ...x }; delete row.projectSlugs; return row; }));
await seedType(
  "project",
  seed.projects.map((p) => {
    const { imageUrl, ...rest } = p; // eslint-disable-line @typescript-eslint/no-unused-vars
    return rest;
  }),
);

console.log("\nDone. Open Contentful → Content to edit, and upload your photo and resume PDF on the Profile entry.");
