import { readFile } from "node:fs/promises";
import contentful from "contentful-management";
const { CONTENTFUL_SPACE_ID: spaceId, CONTENTFUL_MANAGEMENT_TOKEN: accessToken } = process.env;
const cma = contentful.createClient({ accessToken }, { type: "plain", defaults: { spaceId, environmentId: "master" } });
const L = "en-US";
const [projectTitle, ...files] = process.argv.slice(2);
const links = [];
for (const f of files) {
  const [path, title] = f.split("::");
  let a = await cma.asset.createFromFiles({}, { fields: { title: { [L]: title },
    file: { [L]: { contentType: "image/jpeg", fileName: path.split("/").pop(), file: await readFile(path) } } } });
  a = await cma.asset.processForAllLocales({}, a);
  for (let i = 0; i < 15 && !a.fields.file[L].url; i++) { await new Promise((r) => setTimeout(r, 1000)); a = await cma.asset.get({ assetId: a.sys.id }); }
  a = await cma.asset.publish({ assetId: a.sys.id }, a);
  links.push({ sys: { type: "Link", linkType: "Asset", id: a.sys.id } });
}
const [p] = (await cma.entry.getMany({ query: { content_type: "project", "fields.title": projectTitle } })).items;
p.fields.gallery = { [L]: [...(p.fields.gallery?.[L] ?? []), ...links] };
const u = await cma.entry.update({ entryId: p.sys.id }, p);
await cma.entry.publish({ entryId: u.sys.id }, u);
console.log(`✓ ${projectTitle}: gallery now ${p.fields.gallery[L].length} images`);
