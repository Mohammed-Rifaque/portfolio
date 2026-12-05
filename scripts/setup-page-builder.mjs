// Creates the page-builder content types in Contentful (safe to run again: existing types are updated).
// Usage: node scripts/setup-page-builder.mjs   (reads CONTENTFUL_MANAGEMENT_TOKEN etc. from .env.local)
import { readFileSync } from "node:fs";
import contentful from "contentful-management";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [
      l.slice(0, l.indexOf("=")),
      l.slice(l.indexOf("=") + 1).trim(),
    ]),
);

const MODULES = [
  "moduleHero",
  "moduleText",
  "moduleGallery",
  "moduleProjects",
  "moduleSkills",
  "moduleExperience",
  "moduleStats",
  "moduleFaq",
  "moduleCta",
  "moduleVideo",
  "moduleMap",
  "moduleContact",
];

// Field helpers. L = translatable (Arabic in Contentful; other languages auto-translated).
const name = {
  id: "internalName",
  name: "Internal name (editors only)",
  type: "Symbol",
  required: true,
};
const sym = (id, label, o = {}) => ({ id, name: label, type: "Symbol", ...o });
const text = (id, label, o = {}) => ({ id, name: label, type: "Text", ...o });
const L = { localized: true };
const asset = (id, label, o = {}) => ({
  id,
  name: label,
  type: "Link",
  linkType: "Asset",
  ...o,
});
const assets = (id, label) => ({
  id,
  name: label,
  type: "Array",
  items: { type: "Link", linkType: "Asset" },
});
const choice = (id, label, values, dflt) => ({
  id,
  name: label,
  type: "Symbol",
  validations: [{ in: values }],
  defaultValue: { "en-US": dflt },
});
const heading = sym("heading", "Heading", L);

const TYPES = {
  page: {
    name: "Page",
    displayField: "title",
    description:
      "A page built from modules. URL: /<language>/<slug>. Add modules in the order they should appear.",
    fields: [
      sym("title", "Title", { required: true, ...L }),
      sym("slug", "Slug (URL)", {
        required: true,
        validations: [
          { unique: true },
          {
            regexp: { pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
            message: "lowercase-words-with-dashes",
          },
        ],
      }),
      sym("seoTitle", "SEO title", L),
      text("seoDescription", "SEO description", L),
      asset("seoImage", "Share image (optional)"),
      {
        id: "showInMenu",
        name: "Show in menu",
        type: "Boolean",
        defaultValue: { "en-US": false },
      },
      sym("menuLabel", "Menu label (optional)", L),
      { id: "menuOrder", name: "Menu order", type: "Integer" },
      {
        id: "modules",
        name: "Modules",
        type: "Array",
        items: {
          type: "Link",
          linkType: "Entry",
          validations: [{ linkContentType: MODULES }],
        },
      },
    ],
  },
  moduleHero: {
    name: "Module · Hero",
    description: "Big heading with optional image and up to two buttons.",
    fields: [
      name,
      sym("eyebrow", "Small text above heading", L),
      sym("heading", "Heading", { required: true, ...L }),
      text("subheading", "Subheading", L),
      asset("image", "Image"),
      sym("primaryLabel", "Main button label", L),
      sym("primaryUrl", "Main button link"),
      sym("secondaryLabel", "Second button label", L),
      sym("secondaryUrl", "Second button link"),
      choice("align", "Alignment", ["left", "center"], "left"),
    ],
  },
  moduleText: {
    name: "Module · Text",
    description:
      'Text block. Start a line with "## " for a heading, "- " for a bullet; blank line = new paragraph.',
    fields: [
      name,
      heading,
      text("body", "Text", { required: true, ...L }),
      choice("width", "Width", ["narrow", "wide"], "narrow"),
    ],
  },
  moduleGallery: {
    name: "Module · Image gallery",
    fields: [
      name,
      heading,
      assets("images", "Images"),
      choice("layout", "Layout", ["grid", "carousel"], "grid"),
    ],
  },
  moduleProjects: {
    name: "Module · Projects",
    description: "Project cards. Leave Projects empty to show all.",
    fields: [
      name,
      heading,
      text("intro", "Intro", L),
      {
        id: "projects",
        name: "Projects (empty = all)",
        type: "Array",
        items: {
          type: "Link",
          linkType: "Entry",
          validations: [{ linkContentType: ["project"] }],
        },
      },
      { id: "limit", name: "Max number", type: "Integer" },
    ],
  },
  moduleSkills: {
    name: "Module · Skills",
    description: "Your skill groups from the CMS.",
    fields: [name, heading, text("intro", "Intro", L)],
  },
  moduleExperience: {
    name: "Module · Experience",
    description: "Your experience timeline from the CMS.",
    fields: [name, heading, text("intro", "Intro", L)],
  },
  moduleStats: {
    name: "Module · Stats",
    description:
      'Numbers with labels. One per line: "value | label", e.g. "5+ | Years of experience".',
    fields: [name, heading, text("items", "Stats", { required: true, ...L })],
  },
  moduleFaq: {
    name: "Module · FAQ",
    description:
      "Questions and answers. First line of each block is the question, the following lines the answer; separate blocks with a blank line.",
    fields: [
      name,
      heading,
      text("items", "Questions and answers", { required: true, ...L }),
    ],
  },
  moduleCta: {
    name: "Module · Call to action",
    fields: [
      name,
      sym("heading", "Heading", { required: true, ...L }),
      text("text", "Text", L),
      sym("buttonLabel", "Button label", L),
      sym("buttonUrl", "Button link"),
      choice("style", "Style", ["accent", "subtle"], "accent"),
    ],
  },
  moduleVideo: {
    name: "Module · Video",
    description: "YouTube or Vimeo link, or a direct .mp4 link.",
    fields: [
      name,
      heading,
      sym("url", "Video link", { required: true }),
      sym("caption", "Caption", L),
    ],
  },
  moduleMap: {
    name: "Module · Map",
    description: "Google Map. Pick a point on the map, or type an address.",
    fields: [
      name,
      heading,
      { id: "location", name: "Location", type: "Location" },
      sym("address", "Address / place name", L),
      {
        id: "zoom",
        name: "Zoom (3–18)",
        type: "Integer",
        defaultValue: { "en-US": 12 },
      },
    ],
  },
  moduleContact: {
    name: "Module · Contact",
    description: "Your email, LinkedIn and GitHub from the Profile.",
    fields: [name, heading, text("text", "Text", L)],
  },
};

const client = contentful.createClient({
  accessToken: env.CONTENTFUL_MANAGEMENT_TOKEN,
});
const space = await client.getSpace(env.CONTENTFUL_SPACE_ID);
const environment = await space.getEnvironment(
  env.CONTENTFUL_ENVIRONMENT || "master",
);

// Modules first, so the Page's link validation can reference them.
for (const id of [...MODULES, "page"]) {
  const def = TYPES[id];
  const body = {
    name: def.name,
    description: def.description ?? "",
    displayField: def.displayField ?? "internalName",
    fields: def.fields.map((f) => ({
      localized: false,
      required: false,
      ...f,
    })),
  };
  let ct;
  try {
    ct = await environment.getContentType(id);
    Object.assign(ct, body);
    ct = await ct.update();
  } catch {
    ct = await environment.createContentTypeWithId(id, body);
  }
  await ct.publish();
  console.log("✓", id);
}
console.log("Page builder content types ready.");
