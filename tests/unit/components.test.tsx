import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BrowserPanel } from "@/components/ai/BrowserPanel";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { BrowsePage } from "@/lib/browse";

describe("ThemeToggle", () => {
  it("switches the theme and remembers it", () => {
    document.documentElement.dataset.theme = "dark";
    render(<ThemeToggle />);
    fireEvent.click(screen.getByRole("button", { name: "Toggle colour theme" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem("theme")).toBe("light");
    fireEvent.click(screen.getByRole("button", { name: "Toggle colour theme" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});

describe("BrowserPanel", () => {
  const page = (over: Partial<BrowsePage> = {}): BrowsePage => ({
    url: "https://example.com/",
    title: "Example Domain",
    description: "An example",
    frameable: false,
    blocks: [{ k: "h", t: "Heading" }, { k: "p", t: "Some text." }],
    links: [{ t: "More", u: "https://example.com/more" }],
    ...over,
  });
  let fetchMock: jest.Mock;
  beforeEach(() => {
    localStorage.clear();
    fetchMock = jest.fn(async (_u: string, init: RequestInit) => {
      const { url } = JSON.parse(String(init.body));
      return { ok: true, json: async () => page({ url, frameable: url.includes("framed") }) } as Response;
    });
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  const open = (url: string, onAsk = jest.fn(), onClose = jest.fn()) => {
    const r = render(<BrowserPanel request={{ url, n: 1 }} onAsk={onAsk} onClose={onClose} />);
    return { ...r, onAsk, onClose };
  };

  it("shows the new-tab page with quick links", () => {
    open("rifaq:home");
    expect(screen.getByRole("heading", { name: "Rifaq.ai browser" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Wikipedia" })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the reader view for a site that forbids framing", async () => {
    open("https://example.com/");
    expect(await screen.findByRole("heading", { name: "Example Domain" })).toBeInTheDocument();
    expect(screen.getByText(/doesn’t allow being shown inside other sites/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Live page" })).toBeDisabled();
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("frames a site that allows it, sandboxed", async () => {
    open("https://framed.example/");
    await waitFor(() => expect(document.querySelector("iframe")).not.toBeNull());
    const frame = document.querySelector("iframe")!;
    expect(frame.getAttribute("src")).toBe("https://framed.example/");
    expect(frame.getAttribute("sandbox")).toContain("allow-scripts");
    expect(frame.getAttribute("sandbox")).not.toContain("allow-top-navigation");
  });

  it("navigates from the address bar and goes back", async () => {
    open("https://example.com/");
    await screen.findByRole("heading", { name: "Example Domain" });
    const bar = screen.getByRole("textbox", { name: "Address or search" });
    fireEvent.change(bar, { target: { value: "react hooks" } });
    fireEvent.submit(bar.closest("form")!);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).url).toBe("https://duckduckgo.com/html/?q=react%20hooks");
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(bar).toHaveValue("https://example.com/");
    expect(screen.getByRole("button", { name: "Forward" })).toBeEnabled();
  });

  it("opens page links inside the panel", async () => {
    open("https://example.com/");
    fireEvent.click(await screen.findByRole("link", { name: "More" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Address or search" })).toHaveValue("https://example.com/more"));
  });

  it("adds and closes tabs", async () => {
    const { onClose } = open("https://example.com/");
    await screen.findByRole("heading", { name: "Example Domain" });
    fireEvent.click(screen.getByRole("button", { name: "New tab" }));
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Close tab: New tab" }));
    expect(screen.getAllByRole("tab")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /^Close tab:/ }));
    expect(onClose).toHaveBeenCalled();
  });

  it("bookmarks a page and remembers it", async () => {
    open("https://example.com/");
    await screen.findByRole("heading", { name: "Example Domain" });
    fireEvent.click(screen.getByRole("button", { name: "Bookmark this page" }));
    expect(screen.getByRole("navigation", { name: "Bookmarks" })).toHaveTextContent("Example Domain");
    expect(JSON.parse(localStorage.getItem("rifaq-ai-bmarks")!)).toEqual([{ t: "Example Domain", u: "https://example.com/" }]);
    fireEvent.click(screen.getByRole("button", { name: "Remove bookmark" }));
    expect(screen.queryByRole("navigation", { name: "Bookmarks" })).toBeNull();
  });

  it("records history", async () => {
    open("https://example.com/");
    await screen.findByRole("heading", { name: "Example Domain" });
    await waitFor(() => expect(JSON.parse(localStorage.getItem("rifaq-ai-bhist") ?? "[]")).toHaveLength(1));
  });

  it("hands the page to the chat from an add-on and from Ask AI", async () => {
    const { onAsk } = open("https://example.com/");
    await screen.findByRole("heading", { name: "Example Domain" });
    fireEvent.click(screen.getByRole("button", { name: "Add-ons" }));
    fireEvent.click(screen.getByRole("button", { name: "Key points" }));
    expect(onAsk).toHaveBeenLastCalledWith(expect.stringMatching(/key points/i), expect.objectContaining({ title: "Example Domain" }));
    fireEvent.click(screen.getByRole("button", { name: "Ask AI about this page" }));
    expect(onAsk).toHaveBeenLastCalledWith("", expect.objectContaining({ url: "https://example.com/" }));
  });

  it("lets the user create and delete their own add-on", async () => {
    open("https://example.com/");
    await screen.findByRole("heading", { name: "Example Domain" });
    fireEvent.click(screen.getByRole("button", { name: "Add-ons" }));
    fireEvent.change(screen.getByLabelText("New add-on name"), { target: { value: "Pros and cons" } });
    fireEvent.change(screen.getByLabelText("What it should do with the page"), { target: { value: "List pros and cons." } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByRole("button", { name: "Pros and cons" })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("rifaq-ai-addons")!)).toEqual([{ name: "Pros and cons", prompt: "List pros and cons." }]);
    fireEvent.click(screen.getByRole("button", { name: "Delete add-on: Pros and cons" }));
    expect(screen.queryByRole("button", { name: "Pros and cons" })).toBeNull();
  });

  it("explains a page that could not be opened", async () => {
    fetchMock.mockImplementationOnce(async () => ({ ok: false, json: async () => ({ error: "blocked" }) }) as Response);
    open("https://10.0.0.1/");
    expect(await screen.findByText(/isn't allowed/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Open in a new browser tab/ })[0]).toHaveAttribute("href", "https://10.0.0.1/");
  });

  it("opens a new request from the chat in a new tab", async () => {
    const { rerender } = open("https://example.com/");
    await screen.findByRole("heading", { name: "Example Domain" });
    await act(async () => {
      rerender(<BrowserPanel request={{ url: "https://second.example/", n: 2 }} onAsk={jest.fn()} onClose={jest.fn()} />);
    });
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(screen.getByRole("textbox", { name: "Address or search" })).toHaveValue("https://second.example/");
  });
});
