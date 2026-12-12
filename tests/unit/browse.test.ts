/** @jest-environment node */
import { frameable, outline } from "@/lib/browse";

describe("frameable", () => {
  it("allows a page with no framing rules", () => {
    expect(frameable(new Headers())).toBe(true);
  });
  it("refuses X-Frame-Options", () => {
    expect(frameable(new Headers({ "x-frame-options": "DENY" }))).toBe(false);
    expect(frameable(new Headers({ "x-frame-options": "SAMEORIGIN" }))).toBe(false);
  });
  it("refuses a restrictive frame-ancestors and allows a wildcard", () => {
    expect(frameable(new Headers({ "content-security-policy": "default-src 'self'; frame-ancestors 'none'" }))).toBe(false);
    expect(frameable(new Headers({ "content-security-policy": "frame-ancestors 'self' https://a.example" }))).toBe(false);
    expect(frameable(new Headers({ "content-security-policy": "frame-ancestors *" }))).toBe(true);
    expect(frameable(new Headers({ "content-security-policy": "default-src 'self'" }))).toBe(true);
  });
});

describe("outline", () => {
  const base = new URL("https://example.com/docs/");
  const html = `<!doctype html><html><head><title> Hello &amp; welcome </title>
    <meta name="description" content="A &quot;short&quot; page"></head>
    <body><script>alert("x")</script><style>p{color:red}</style>
    <h1>Main heading</h1><p>First <b>paragraph</b>.</p>
    <ul><li>One</li><li>Two</li></ul>
    <a href="/about">About us</a> <a href="page.html">Next</a> <a href="#top">Top</a>
    <a href="javascript:alert(1)">Bad</a> <a href="mailto:a@b.c">Mail</a> <a href="/about">About again</a>
    </body></html>`;
  const o = outline(html, base);

  it("reads the title and description, decoding entities", () => {
    expect(o.title).toBe("Hello & welcome");
    expect(o.description).toBe('A "short" page');
  });
  it("keeps headings, paragraphs and list items as plain text", () => {
    expect(o.blocks).toEqual(expect.arrayContaining([{ k: "h", t: "Main heading" }, { k: "p", t: "First paragraph." }, { k: "li", t: "One" }, { k: "li", t: "Two" }]));
  });
  it("drops scripts and styles", () => {
    const all = o.blocks.map((b) => b.t).join(" ");
    expect(all).not.toMatch(/alert|color:red/);
  });
  it("resolves links, skips anchors and unsafe schemes, and removes duplicates", () => {
    expect(o.links).toEqual([
      { t: "About us", u: "https://example.com/about" },
      { t: "Next", u: "https://example.com/docs/page.html" },
    ]);
  });
  it("never returns markup", () => {
    const big = outline(`<body><p>${"<i>x</i> ".repeat(50)}</p><img src=x onerror=alert(1)></body>`, base);
    expect(JSON.stringify(big)).not.toMatch(/<|onerror/);
  });
  it("caps the number of blocks", () => {
    const many = outline(`<body>${Array.from({ length: 900 }, (_, i) => `<p>Line ${i}</p>`).join("")}</body>`, base);
    expect(many.blocks.length).toBeLessThanOrEqual(400);
  });
});
