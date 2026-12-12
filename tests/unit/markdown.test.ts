import { browserUrls, countArtifacts, normalizeArtifacts, splitArtifacts } from "@/components/ai/AiMarkdown";
import { BROWSER_HOME, toAddress } from "@/components/ai/BrowserPanel";

describe("artifacts", () => {
  const md = 'Here:\n```artifact html "Counter"\n<!doctype html><p>hi</p>\n```\nDone.';
  it("splits a finished artifact out of the reply", () => {
    const r = splitArtifacts(md, "m1");
    expect(r.artifacts).toEqual([{ key: "m1:0", type: "html", title: "Counter", code: "<!doctype html><p>hi</p>", done: true }]);
    expect(r.md).toContain("artifact-ref");
    expect(r.md).not.toContain("<p>hi</p>");
  });
  it("marks a still-streaming artifact as not done", () => {
    const r = splitArtifacts('```artifact svg "Logo"\n<svg>', "m2");
    expect(r.artifacts[0]).toMatchObject({ type: "svg", title: "Logo", done: false });
  });
  it("gives default titles", () => {
    expect(splitArtifacts("```artifact react\nexport default 1\n```", "m").artifacts[0].title).toBe("React component");
  });
  it("treats a whole HTML document in a plain block as an artifact", () => {
    const n = normalizeArtifacts("```html\n<!doctype html><html><head><title>My page</title></head></html>\n```");
    expect(n).toContain('```artifact html "My page"');
    expect(normalizeArtifacts("```html\n<div>snippet</div>\n```")).not.toContain("artifact");
  });
  it("counts artifacts", () => {
    expect(countArtifacts(md + "\n" + md)).toBe(2);
    expect(countArtifacts("no blocks")).toBe(0);
  });
});

describe("browser blocks", () => {
  it("finds finished browser blocks only", () => {
    expect(browserUrls("Opening.\n```browser\nhttps://en.wikipedia.org\n```")).toEqual(["https://en.wikipedia.org"]);
    expect(browserUrls("```browser\nhttps://a.example\n```\ntext\n```browser\nhttps://b.example\n```")).toEqual(["https://a.example", "https://b.example"]);
    expect(browserUrls("```browser\nhttps://en.wiki")).toEqual([]);
    expect(browserUrls("```js\nconst browser = 1\n```")).toEqual([]);
  });
});

describe("toAddress", () => {
  it("keeps full addresses and upgrades http", () => {
    expect(toAddress("https://react.dev/learn")).toBe("https://react.dev/learn");
    expect(toAddress("http://example.com")).toBe("https://example.com");
  });
  it("adds https to a bare domain", () => {
    expect(toAddress(" wikipedia.org ")).toBe("https://wikipedia.org");
    expect(toAddress("react.dev/learn")).toBe("https://react.dev/learn");
  });
  it("turns anything else into a search", () => {
    expect(toAddress("react hooks")).toBe("https://duckduckgo.com/html/?q=react%20hooks");
    expect(toAddress("what is 2+2?")).toContain("duckduckgo.com/html/?q=");
  });
  it("returns nothing for an empty box", () => {
    expect(toAddress("   ")).toBe("");
    expect(BROWSER_HOME).toBe("rifaq:home");
  });
});
