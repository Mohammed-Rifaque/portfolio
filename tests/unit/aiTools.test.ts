/** @jest-environment node */
import { calculate, publicUrl, seal, unseal, canStoreTokens } from "@/lib/aiTools";

describe("calculate", () => {
  it.each([
    ["1+2*3", 7],
    ["(1+2)*3", 9],
    ["2^3^2", 512],
    ["2**10", 1024],
    ["-4+10", 6],
    ["10%4", 2],
    ["1,000 × 3", 3000],
    ["9 ÷ 3", 3],
    ["sqrt(16)+abs(-2)", 6],
    ["round(2.6)", 3],
    ["1e3", 1000],
  ])("%s = %s", (input, want) => {
    expect(calculate(input)).toBeCloseTo(want);
  });
  it("knows pi and e", () => {
    expect(calculate("pi")).toBeCloseTo(Math.PI);
    expect(calculate("ln(e)")).toBeCloseTo(1);
  });
  it.each(["", "2+", "(1+2", "1/0", "process.exit()", "alert(1)", "a".repeat(301)])("rejects %p", (input) => {
    expect(() => calculate(input)).toThrow();
  });
});

describe("publicUrl", () => {
  it.each(["not a url", "ftp://example.com", "https://user:pw@example.com", "https://10.0.0.1", "https://192.168.1.1/x", "https://169.254.169.254/latest", "https://[::1]/", "https://172.16.0.1", "https://100.64.0.1"])(
    "refuses %s",
    async (u) => {
      expect(await publicUrl(u)).toBeNull();
    },
  );
  it("refuses plain http to a public address", async () => {
    expect(await publicUrl("http://8.8.8.8")).toBeNull();
  });
  it("allows a public https address", async () => {
    expect((await publicUrl("https://8.8.8.8/x"))?.href).toBe("https://8.8.8.8/x");
  });
});

describe("seal / unseal", () => {
  const old = process.env.AUTH_SECRET;
  beforeAll(() => {
    process.env.AUTH_SECRET = "unit-test-secret-not-a-real-one";
  });
  afterAll(() => {
    process.env.AUTH_SECRET = old;
  });
  it("round-trips a value without storing it in the clear", () => {
    expect(canStoreTokens()).toBe(true);
    const sealed = seal("token-value");
    expect(sealed).not.toContain("token-value");
    expect(unseal(sealed)).toBe("token-value");
  });
  it("returns an empty string for tampered or empty input", () => {
    expect(unseal("")).toBe("");
    expect(unseal("a.b.c")).toBe("");
  });
});
