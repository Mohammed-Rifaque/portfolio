"use client";

import { AddComment, ApplicationWeb, ArrowUp, Branch, Copy, Download, Earth, Folder, FolderMoveTo, FolderOff, Home, Logout, Microscope, Pin, Renew, Share, SidePanelClose, SidePanelOpen, TrashCan, Unlink, VolumeUp, Asleep, Attachment, Headset, Search, Settings, Close, Document, DocumentPdf, Edit,  Image as ImageIcon, Light,  Microphone, MicrophoneFilled, OverflowMenuHorizontal, Plug, PinFilled, StopFilledAlt } from "@carbon/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import { AiMark } from "@/components/Logo";
import { AiMarkdown, browserUrls, countArtifacts, splitArtifacts, type Artifact } from "./AiMarkdown";
import { BROWSER_HOME, BrowserPanel, toAddress } from "./BrowserPanel";
import { ArtifactPanel } from "./ArtifactPanel";
import { AiSettings, type Project } from "./AiSettings";
import { folderContext, folderSupported, openFolder, saveToFolder, type CodeFolder } from "@/lib/aiFolder";
import { AI_LANGS, aiT, isAiLang, type AiKey, type AiLang } from "@/lib/aiI18n";
import { pickVoice, speakFresh, stopSpeaking } from "@/lib/speech";

type StoredFile = { name: string; type: string; size: number; text?: string; data?: string };
type PendingFile = StoredFile & { data?: string; preview?: string };
type Msg = { key: string; id?: string; role: "user" | "assistant"; content: string; attachments: StoredFile[]; status?: string; pending?: boolean; model?: string; tools?: ToolView[] };
type ToolView = { label: string; tool: string; args: Record<string, unknown>; ok: boolean; pending?: boolean };
type ChatRow = { id: string; title: string; pinned: boolean; updated_at: string; project_id?: string | null; share_id?: string | null };
const stripMemory = (s: string) => s.replace(/\n?\[\[remember:[^\]\n]*(\]\])?/gi, "");
type ModelOpt = { key: string; label: string; hint: string; group: string; vision: boolean; web: boolean };

const END = "\u001E";
const STYLES = [
  { key: "normal", label: "sNormal" },
  { key: "concise", label: "sConcise" },
  { key: "explanatory", label: "sExplanatory" },
  { key: "formal", label: "sFormal" },
  { key: "creative", label: "sCreative" },
] as const;
const IDEAS = [1, 2, 3, 4, 5, 6].map((n) => ({ t: `i${n}` as AiKey, p: `p${n}` as AiKey }));
const GROUPS: Record<string, AiKey> = { Pinned: "pinned", Today: "today", "Previous 7 days": "prev7", "Previous 30 days": "prev30", Older: "older" };
const TEXT_EXT = /\.(txt|md|csv|tsv|json|js|jsx|ts|tsx|css|scss|html|xml|yml|yaml|py|java|kt|go|rs|rb|php|c|h|cpp|cs|swift|sql|sh|env\.example|log)$/i;
const MAX_IMG = 3 * 1024 * 1024;
const MAX_INLINE_TOTAL = 4_000_000; // base64 characters per message, under the server limit
const uid = () => Math.random().toString(36).slice(2, 10);

function greeting(name: string, t: (k: AiKey) => string, h: number) {
  const part = t(h < 5 ? "late" : h < 12 ? "morning" : h < 17 ? "afternoon" : "evening");
  return `${part}, ${name.split(" ")[0]}`;
}

function groupOf(iso: string) {
  const d = new Date(iso);
  const days = (Date.now() - d.getTime()) / 864e5;
  if (new Date().toDateString() === d.toDateString()) return "Today";
  if (days < 7) return "Previous 7 days";
  if (days < 30) return "Previous 30 days";
  return "Older";
}

const plain = (md: string) =>
  md
    .replace(/```[\s\S]*?(```|$)/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_>|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

async function readFile(f: File): Promise<PendingFile | string> {
  const isText = f.type.startsWith("text/") || /json|xml|javascript|typescript/.test(f.type) || TEXT_EXT.test(f.name);
  if (isText) {
    if (f.size > 400_000) return `${f.name} is too large (max 400 KB for text files).`;
    return { name: f.name, type: f.type || "text/plain", size: f.size, text: await f.text() };
  }
  if (/^image\/|^application\/pdf$/.test(f.type)) {
    if (f.size > MAX_IMG) return `${f.name} is too large (max 3 MB for images and PDFs).`;
    const data = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result).split(",")[1] ?? "");
      r.onerror = rej;
      r.readAsDataURL(f);
    });
    return { name: f.name, type: f.type, size: f.size, data, preview: f.type.startsWith("image/") ? URL.createObjectURL(f) : undefined };
  }
  return `${f.name}: only images, PDFs and text/code files are supported.`;
}

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

export function AiApp({ user, limit, models, themes = [], needsKey = false }: { user: { name: string; email: string }; limit: number; models: ModelOpt[]; themes?: { name: string; css: string }[]; needsKey?: boolean }) {
  const router = useRouter();
  const [lang, setLang] = useState<AiLang>("en");
  const [themeName, setThemeName] = useState("");
  const [dark, setDark] = useState(false);
  const [leaving, setLeaving] = useState<false | "ask" | "busy">(false);
  // The visitor's local hour, read after hydration: the server's clock is in another time zone.
  const [hour, setHour] = useState<number | null>(null);
  const t = useMemo(() => aiT(lang), [lang]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [settings, setSettings] = useState<false | "you" | "account">(false);
  const [needKey, setNeedKey] = useState(needsKey);
  const [mode, setMode] = useState<"chat" | "research" | "image">("chat");
  const [voiceMode, setVoiceMode] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [folder, setFolder] = useState<CodeFolder | null>(null);
  const [canFolder, setCanFolder] = useState(false);
  const onSaveFile = useCallback((path: string, code: string) => (folder ? saveToFolder(folder, path, code) : Promise.resolve("Open the folder again first.")), [folder]);
  const [compare, setCompare] = useState<{ key: string; model: string; text: string; busy: boolean } | null>(null);
  const voiceRef = useRef(false);
  const loadProjects = useCallback(async () => {
    const r = await fetch("/api/ai/projects", { cache: "no-store" }).catch(() => null);
    if (r?.ok) setProjects((await r.json()).projects);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load from the server
    loadProjects();
  }, [loadProjects]);
  useEffect(() => {
    voiceRef.current = voiceMode;
  }, [voiceMode]);
  const themeCss = themes.find((x) => x.name === themeName)?.css ?? "";
  const [chats, setChats] = useState<ChatRow[]>([]);
  const [usage, setUsage] = useState({ used: 0, limit });
  const [chatId, setChatId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [model, setModel] = useState("rifaq:balanced");
  const [style, setStyle] = useState("normal");
  const [web, setWeb] = useState(false);
  const [side, setSide] = useState(false);
  const [collapsed, setCollapsed] = useState(false); // desktop: sidebar hidden
  const toggleSide = () => {
    if (matchMedia("(min-width: 768px)").matches) {
      setCollapsed((c) => {
        try {
          localStorage.setItem("rifaq-ai-side", c ? "open" : "closed");
        } catch {}
        return !c;
      });
    } else setSide((v) => !v);
  };
  const [q, setQ] = useState("");
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [runArtifact, setRunArtifact] = useState<Artifact | null>(null);
  // The browser panel: what it was last asked to open (n changes on every request).
  const [browser, setBrowser] = useState<{ url: string; n: number } | null>(null);
  const openBrowser = (url = "") => {
    setActiveKey(null);
    setRunArtifact(null);
    setBrowser((b) => ({ url: toAddress(url) || BROWSER_HOME, n: (b?.n ?? 0) + 1 }));
  };
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<Recognition | null>(null);
  const stick = useRef(true);

  /* eslint-disable react-hooks/set-state-in-effect -- mount-time reads of localStorage and the URL */
  // Preferences (read once from localStorage, an external store, after hydration).
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem("rifaq-ai-prefs") || "{}");
      if (p.model && models.some((m) => m.key === p.model)) setModel(p.model);
      if (p.style) setStyle(p.style);
      if (typeof p.web === "boolean") setWeb(p.web);
      const l = localStorage.getItem("rifaq-ai-lang");
      if (isAiLang(l)) setLang(l);
      setThemeName(localStorage.getItem("rifaq-ai-theme") || "");
    } catch {}
    // If React had to rebuild the page, the theme attribute set before hydration is gone: put it back.
    const root = document.documentElement;
    if (!root.dataset.theme) {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem("theme");
      } catch {}
      root.dataset.theme = saved === "dark" || saved === "light" ? saved : "dark";
      root.classList.add("js");
    }
    setDark(root.dataset.theme === "dark");
    setHour(new Date().getHours());
  }, [models]);
  useEffect(() => {
    try {
      localStorage.setItem("rifaq-ai-prefs", JSON.stringify({ model, style, web }));
    } catch {}
  }, [model, style, web]);

  const loadChats = useCallback(async (query = "") => {
    const r = await fetch(`/api/ai/chats${query ? `?q=${encodeURIComponent(query)}` : ""}`, { cache: "no-store" }).catch(() => null);
    if (!r) return setError("You're offline or the server can't be reached. Your chats will load when you reconnect.");
    if (r.status === 401) return router.push("/admin/login?next=/ai");
    if (!r.ok) return;
    const j = await r.json();
    setChats(j.chats);
    setUsage(j.usage);
  }, [router]);

  const openChat = useCallback(async (id: string) => {
    abortRef.current?.abort();
    setLoadingChat(true);
    setError(null);
    setEditing(null);
    setActiveKey(null);
    setRunArtifact(null);
    setSide(false);
    try {
      const r = await fetch(`/api/ai/chats/${id}`, { cache: "no-store" }).catch(() => null);
      if (!r || !r.ok) {
        setError(r?.status === 404 ? "That chat doesn't exist anymore." : "That chat couldn't be opened. Check your connection and try again.");
        if (r?.status === 404) history.replaceState(null, "", "/ai");
        return;
      }
      const j = await r.json();
      setChatId(id);
      setMsgs(j.messages.map((m: { id: string; role: Msg["role"]; content: string; attachments: StoredFile[]; model?: string | null; tools?: ToolView[] | null }) => ({ key: `m${m.id}`, id: m.id, role: m.role, content: m.content, attachments: m.attachments ?? [], model: m.model ?? undefined, tools: m.tools ?? undefined })));
      history.replaceState(null, "", `/ai?c=${id}`);
      stick.current = true;
    } finally {
      setLoadingChat(false);
    }
  }, []);

  useEffect(() => {
    loadChats();
    const c = new URLSearchParams(location.search).get("c");
    if (c) openChat(c);
  }, [loadChats, openChat]);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = AI_LANGS.find((l) => l.code === lang && "rtl" in l) ? "rtl" : "ltr";
  }, [lang]);
  const voiceLang = AI_LANGS.find((l) => l.code === lang)?.voice ?? "en-US";

  // Search (debounced).
  useEffect(() => {
    const t = setTimeout(() => loadChats(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q, loadChats]);

  // Follow the newest text unless the user scrolled up.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    setChatId(null);
    setMsgs([]);
    setError(null);
    setEditing(null);
    setActiveKey(null);
    setRunArtifact(null);
    setSide(false);
    history.replaceState(null, "", "/ai");
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  // Shortcuts: ⌘/Ctrl+Shift+O new chat, ⌘/Ctrl+K search, Esc stops an answer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.shiftKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        newChat();
      } else if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSide(true);
        requestAnimationFrame(() => searchRef.current?.focus());
      } else if (e.key === "Escape" && abortRef.current) abortRef.current.abort();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [newChat]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser capability, known only after mount
    setCanFolder(folderSupported());
    try {
      setCollapsed(localStorage.getItem("rifaq-ai-side") === "closed");
    } catch {}
  }, []);

  // Inside the Rifaq.ai browser extension's side panel: a page or selection it sends arrives as an
  // attachment the user can see and remove before sending.
  useEffect(() => {
    if (window.parent === window) return;
    const onMsg = (e: MessageEvent) => {
      if (e.source !== window.parent || !e.origin.startsWith("chrome-extension://")) return;
      const p = (e.data as { rifaqPage?: { title?: unknown; url?: unknown; text?: unknown } } | null)?.rifaqPage;
      if (!p || typeof p.text !== "string" || !p.text.trim()) return;
      const title = String(p.title ?? "Page").slice(0, 80);
      const text = `${title}\n${String(p.url ?? "").slice(0, 500)}\n\n${p.text}`.slice(0, 150_000);
      setFiles((f) => (f.length >= 5 ? f : [...f, { name: `${title.replace(/[\\/:*?"<>|]/g, " ").trim() || "page"}.txt`, type: "text/plain", size: text.length, text }]));
      inputRef.current?.focus();
    };
    addEventListener("message", onMsg);
    window.parent.postMessage({ rifaqReady: true }, "*");
    return () => removeEventListener("message", onMsg);
  }, []);

  // Every artifact in the conversation (latest last), and the one open in the panel.
  const artifacts = useMemo(() => msgs.filter((m) => m.role === "assistant").flatMap((m) => splitArtifacts(m.content, m.key).artifacts), [msgs]);
  const active = (activeKey && artifacts.find((a) => a.key === activeKey)) || runArtifact;
  const versions = active ? artifacts.filter((a) => a.title === active.title && a.type === active.type) : [];

  async function send(opts: { text: string; files: PendingFile[]; editFrom?: string; regenerate?: boolean; approve?: number }) {
    if (busy) return;
    setCompare(null);
    setNotice(null);
    if (mode === "image" && !opts.regenerate && !opts.editFrom && opts.text) return makeImage(opts.text);
    if (usage.used >= usage.limit) {
      setError(`You've used today's ${usage.limit} messages. The limit resets at midnight UTC.`);
      return;
    }
    setError(null);
    setEditing(null);
    stick.current = true;
    const aKey = `a${uid()}`;
    const uKey = `u${uid()}`;
    setMsgs((prev) => {
      let base = prev;
      if (opts.editFrom) {
        const i = prev.findIndex((m) => m.id === opts.editFrom);
        if (i >= 0) base = prev.slice(0, i);
      }
      if (opts.regenerate) {
        let i = base.length;
        while (i > 0 && base[i - 1].role === "assistant") i--;
        base = base.slice(0, i);
      } else {
        base = [...base, { key: uKey, role: "user", content: opts.text, attachments: opts.files.map(({ name, type, size, text, preview }) => ({ name, type, size, text, preview }) as StoredFile) }];
      }
      return [...base, { key: aKey, role: "assistant", content: "", attachments: [], pending: true }];
    });
    const update = (fn: (m: Msg) => Msg) => setMsgs((prev) => prev.map((m) => (m.key === aKey ? fn(m) : m)));

    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let followed = 0;
    let browsed = 0;
    try {
      const r = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chatId,
          text: opts.text,
          attachments: opts.files.map(({ name, type, size, text, data }) => ({ name, type, size, ...(text != null ? { text } : { data }) })),
          model,
          lang,
          style,
          web: webOn,
          research: mode === "research",
          projectId: projectId || undefined,
          editFrom: opts.editFrom,
          regenerate: opts.regenerate,
          approve: opts.approve,
        }),
        signal: ctrl.signal,
      });
      const newId = r.headers.get("x-chat-id");
      if (!r.ok || !r.body) {
        const j = r.status === 413 ? { error: "too_large" } : await r.json().catch(() => ({ error: r.status >= 500 ? "server" : "" }));
        if (j.chatId && !chatId) {
          setChatId(j.chatId);
          history.replaceState(null, "", `/ai?c=${j.chatId}`);
          loadChats();
        }
        const why: Record<string, string> = {
          limit: `You've used today's ${j.limit ?? usage.limit} messages. The limit resets at midnight UTC.`,
          busy: "Rifaq.ai is very busy right now. Try again in a moment.",
          unavailable: "Couldn't reach the model. Try again, or switch model.",
          not_configured: "Rifaq.ai isn't switched on yet (no Gemini key on the server).",
          no_database: "Rifaq.ai needs the database connected to save chats.",
          too_long: "That message is too long (max 20,000 characters).",
          bad_files: "One of the files couldn't be sent (type or size).",
          too_large: "Those attachments are too large to send together. Try fewer or smaller files.",
          unauthorized: "Your sign-in expired. Please sign in again.",
          server: "Something went wrong on the server. Your message may not have been saved; try again.",
          not_found: "This chat no longer exists. Start a new one.",
          need_key: "Add your own free Gemini API key first: Settings → Account.",
        };
        update((m) => ({ ...m, pending: false, status: "error", content: "" }));
        setError(why[j.error] ?? "Something went wrong. Please try again.");
        if (r.status === 401) router.push("/admin/login?next=/ai");
        if (j.error === "need_key") {
          setNeedKey(true);
          setSettings("account");
        }
        return;
      }
      const userId = r.headers.get("x-user-message-id") || undefined;
      const usedModel = decodeURIComponent(r.headers.get("x-model") || "");
      update((m) => ({ ...m, model: usedModel || undefined }));
      if (r.headers.get("x-model-switched") === "1")
        setError(`${current?.label ?? "That model"} is out of quota or busy, so ${usedModel} answered instead, with the same chat context.`);
      if (newId && newId !== chatId) {
        setChatId(newId);
        history.replaceState(null, "", `/ai?c=${newId}`);
      }
      if (userId) setMsgs((prev) => prev.map((m) => (m.key === uKey ? { ...m, id: userId } : m)));
      setUsage((u) => ({ ...u, used: u.used + 1 }));

      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let all = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        all += dec.decode(value, { stream: true });
        const [text] = all.split(END);
        update((m) => ({ ...m, content: stripMemory(text), pending: false }));
        // Open an artifact in the panel as soon as one starts streaming.
        // Count openings, not parsed blocks: the title line may not have finished arriving yet.
        const opened = countArtifacts(text);
        if (opened > followed) {
          followed = opened;
          setRunArtifact(null);
          setBrowser(null);
          setActiveKey(`${aKey}:${opened - 1}`);
        }
        // A finished ```browser block opens that address in the browser panel.
        const urls = browserUrls(text);
        if (urls.length > browsed) {
          browsed = urls.length;
          openBrowser(urls[urls.length - 1]);
        }
      }
      const [text, trailer] = all.split(END);
      let meta: { status?: string; assistantId?: string; saved?: boolean; remembered?: number; webOff?: boolean; tools?: ToolView[]; toolsOff?: boolean } = {};
      try {
        meta = trailer ? JSON.parse(trailer) : {};
      } catch {}
      update((m) => ({ ...m, content: stripMemory(text), pending: false, id: meta.assistantId || undefined, status: meta.status, tools: meta.tools?.length ? meta.tools : undefined }));
      if (meta.toolsOff) setNotice("Your plugins and connectors couldn't be used for this answer (the tool step was busy), so it came without them.");
      if (meta.webOff) setNotice("Web search is out of free quota right now, so this answer came from the model's own knowledge.");
      if (meta.remembered) setNotice("Saved to memory. You can review it in Settings.");
      // Voice mode: read the answer aloud, then listen again.
      if (voiceRef.current && meta.status === "ok") speak({ key: aKey, role: "assistant", content: stripMemory(text), attachments: [] }, () => voiceRef.current && toggleMic(true));
      if (meta.status === "blocked") setError("That request was blocked by the safety filter. Try rephrasing it.");
      else if (meta.status === "empty") setError("No answer came back. Try regenerating or another model.");
      else if (meta.saved === false) setError("The answer couldn't be saved to this chat. Copy anything you need.");
      else if (!trailer && !ctrl.signal.aborted) {
        update((m) => ({ ...m, status: "interrupted" }));
        setError("The connection dropped before the answer finished.");
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") update((m) => ({ ...m, pending: false, status: "stopped" }));
      else {
        update((m) => ({ ...m, pending: false, status: "error" }));
        setError("The connection dropped. Try again.");
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
      loadChats(q.trim());
    }
  }

  async function makeImage(prompt: string) {
    if (busy) return;
    setError(null);
    const aKey = `a${uid()}`;
    const uKey = `u${uid()}`;
    setMsgs((prev) => [...prev, { key: uKey, role: "user", content: prompt, attachments: [] }, { key: aKey, role: "assistant", content: "", attachments: [], pending: true }]);
    setBusy(true);
    stick.current = true;
    try {
      const r = await fetch("/api/ai/image", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt, chatId, projectId: projectId || undefined }) }).catch(() => null);
      const j = r ? await r.json().catch(() => ({})) : {};
      if (!r?.ok) {
        const why: Record<string, string> = {
          limit: `You've used today's ${usage.limit} messages. The limit resets at midnight UTC.`,
          no_image_model: "Image generation isn't available on this Gemini key.",
          image_quota: "The free image quota is used up for now. Try again later.",
          image_failed: "The image couldn't be made. Try a different description.",
          unauthorized: "Your sign-in expired. Please sign in again.",
        };
        setMsgs((prev) => prev.map((m) => (m.key === aKey ? { ...m, pending: false, status: "error" } : m)));
        return setError(why[j.error] ?? "The image couldn't be made. Try again.");
      }
      setMsgs((prev) => prev.map((m) => (m.key === aKey ? { ...m, pending: false, id: j.assistantId, content: j.text || "", attachments: [j.file], model: "Rifaq Image", status: "ok" } : m.key === uKey ? { ...m, id: j.userMessageId } : m)));
      if (j.chatId !== chatId) {
        setChatId(j.chatId);
        history.replaceState(null, "", `/ai?c=${j.chatId}`);
      }
      setUsage((u) => ({ ...u, used: u.used + 1 }));
    } finally {
      setBusy(false);
      loadChats(q.trim());
    }
  }

  /** Answer the last question again with another model, shown beside the saved answer (not saved). */
  async function runCompare(key: string, withModel: string) {
    if (!chatId || busy) return;
    const label = models.find((m) => m.key === withModel)?.label ?? withModel;
    setCompare({ key, model: label, text: "", busy: true });
    try {
      const r = await fetch("/api/ai/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chatId, text: "", model: withModel, lang, style, compare: true }) });
      if (!r.ok || !r.body) return setCompare({ key, model: label, text: "This model couldn't answer right now.", busy: false });
      const used = decodeURIComponent(r.headers.get("x-model") || "") || label;
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let all = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        all += dec.decode(value, { stream: true });
        setCompare({ key, model: used, text: stripMemory(all.split(END)[0]), busy: true });
      }
      setCompare({ key, model: used, text: stripMemory(all.split(END)[0]) || "No answer came back.", busy: false });
      setUsage((u) => ({ ...u, used: u.used + 1 }));
    } catch {
      setCompare({ key, model: label, text: "The connection dropped.", busy: false });
    }
  }

  async function shareChat(c: ChatRow) {
    if (c.share_id) {
      await fetch(`/api/ai/chats/${c.id}/share`, { method: "DELETE" }).catch(() => null);
      setNotice("Sharing is off. The old link no longer works.");
    } else {
      const r = await fetch(`/api/ai/chats/${c.id}/share`, { method: "POST" }).catch(() => null);
      if (!r?.ok) return setError("Couldn't create a share link. Try again.");
      const url = `${location.origin}/ai/share/${(await r.json()).shareId}`;
      const copied = await navigator.clipboard?.writeText(url).then(() => true, () => false);
      setNotice(copied ? `Public link copied: ${url}` : `Public link: ${url}`);
    }
    loadChats(q.trim());
  }

  async function exportChat(c: ChatRow) {
    const r = await fetch(`/api/ai/chats/${c.id}`, { cache: "no-store" }).catch(() => null);
    if (!r?.ok) return setError("Couldn't export that chat. Try again.");
    const j = (await r.json()) as { messages: { role: string; content: string; model?: string | null }[] };
    const md = `# ${c.title}\n\n` + j.messages.map((m) => `## ${m.role === "user" ? "You" : m.model || "Rifaq.ai"}\n\n${m.content || "_(attachment)_"}`).join("\n\n") + "\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    a.download = `${c.title.replace(/[^\w\- ]+/g, "").trim().slice(0, 60) || "chat"}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  async function pickFolder() {
    if (folder) return setFolder(null);
    const f = await openFolder();
    if (!f) return;
    setFolder(f);
    setNotice(`Folder "${f.name}" is open: ${f.files.length} text files${f.skipped ? `, ${f.skipped} left out (binary, large or secret files)` : ""}. The files most relevant to each question are attached to it; .env and key files are never read.`);
  }

  async function submit() {
    const text = input.trim();
    if ((!text && !files.length) || busy) return;
    let all = files;
    // With a code folder open, the file list and the most relevant files go along as one attachment.
    if (folder && mode !== "image" && text && files.length < 5) {
      const ctx = await folderContext(folder, text).catch(() => null);
      if (ctx) all = [...files, { name: `${folder.name} (${ctx.picked.length} files).txt`, type: "text/plain", size: ctx.text.length, text: ctx.text }];
    }
    send({ text, files: all });
    setInput("");
    setFiles([]);
    if (inputRef.current) inputRef.current.style.height = "";
  }

  async function addFiles(list: FileList | File[]) {
    const room = 5 - files.length;
    const picked = [...list].slice(0, Math.max(0, room));
    const results = await Promise.all(picked.map((f) => readFile(f).catch(() => `${f.name} couldn't be read.`)));
    const bad = results.filter((x): x is string => typeof x === "string");
    let inline = files.reduce((n, f) => n + (f.data?.length ?? 0), 0);
    const ok = results.filter((x): x is PendingFile => {
      if (typeof x === "string") return false;
      inline += x.data?.length ?? 0;
      if (inline > MAX_INLINE_TOTAL) {
        bad.push(`${x.name} skipped: images and PDFs in one message must total under 3 MB.`);
        return false;
      }
      return true;
    });
    if (list.length > room) bad.push("Up to 5 files per message.");
    setFiles((f) => [...f, ...ok]);
    setError(bad.length ? bad.join(" ") : null);
  }

  async function fork(messageId?: string) {
    if (!chatId || !messageId) return;
    const r = await fetch(`/api/ai/chats/${chatId}/fork`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messageId }) }).catch(() => null);
    if (!r?.ok) return setError("Couldn't fork this chat. Try again.");
    const { id } = await r.json();
    await loadChats();
    await openChat(id);
  }

  async function patchChat(id: string, body: Record<string, unknown>) {
    const r = await fetch(`/api/ai/chats/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (!r?.ok) setError("Couldn't update that chat. Try again.");
    loadChats(q.trim());
  }

  async function deleteChat(id: string) {
    const r = await fetch(`/api/ai/chats/${id}`, { method: "DELETE" }).catch(() => null);
    setConfirmDel(null);
    if (!r?.ok) return setError("Couldn't delete that chat. Try again.");
    if (id === chatId) newChat();
    loadChats(q.trim());
  }

  function toggleMic(auto = false) {
    if (listening) return recRef.current?.stop();
    const W = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) return setError("Voice input isn't supported in this browser. Try Chrome or Edge.");
    const rec = new Ctor();
    rec.lang = lang === "en" ? navigator.language || "en-US" : voiceLang;
    rec.interimResults = true;
    rec.continuous = !auto;
    const base = auto ? "" : input ? `${input.trimEnd()} ` : "";
    let finals = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finals += res[0].transcript;
        else interim += res[0].transcript;
      }
      setInput(base + finals + interim);
    };
    rec.onerror = (e) => {
      if (e.error !== "aborted" && e.error !== "no-speech") setError(e.error === "not-allowed" ? "Microphone access was blocked." : "Voice input stopped.");
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      // Voice mode: what was heard is sent straight away.
      if (auto && voiceRef.current && finals.trim()) {
        setInput("");
        send({ text: finals.trim(), files: [] });
      } else inputRef.current?.focus();
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      recRef.current = null;
      setError("Couldn't start voice input. Check microphone permission.");
    }
  }

  function speak(m: Msg, onDone?: () => void) {
    if (!("speechSynthesis" in window)) return onDone?.();
    if (speakingKey === m.key && !onDone) {
      stopSpeaking();
      setSpeakingKey(null);
      return;
    }
    const parts = (plain(splitArtifacts(m.content, m.key).md).match(/[^.!?\n]+[.!?]*/g) ?? []).map((p) => p.trim()).filter(Boolean);
    if (!parts.length) return onDone?.();
    speakFresh((voices) => {
      // The browser's default voice is often a robotic one: choose the most natural one installed.
      const v = pickVoice(voices, voiceLang);
      parts.forEach((p, i) => {
        const u = new SpeechSynthesisUtterance(p);
        u.rate = 1;
        u.lang = v?.lang ?? voiceLang;
        if (v) u.voice = v;
        if (i === parts.length - 1) {
          u.onend = () => (setSpeakingKey(null), onDone?.());
          u.onerror = () => setSpeakingKey(null);
        }
        speechSynthesis.speak(u);
      });
    });
    setSpeakingKey(m.key);
  }

  const current = models.find((m) => m.key === model) ?? models[0];
  const webOn = web && Boolean(current?.web);
  const modelGroups = useMemo(() => {
    const g = new Map<string, ModelOpt[]>();
    for (const m of models) g.set(m.group, [...(g.get(m.group) ?? []), m]);
    return [...g];
  }, [models]);
  const lastAssistant = [...msgs].reverse().find((m) => m.role === "assistant");
  const empty = !msgs.length && !loadingChat;
  const groups = useMemo(() => {
    const g = new Map<string, ChatRow[]>();
    for (const c of chats) {
      if (projectId && c.project_id !== projectId) continue;
      const k = c.pinned ? "Pinned" : groupOf(c.updated_at);
      g.set(k, [...(g.get(k) ?? []), c]);
    }
    const order = ["Pinned", "Today", "Previous 7 days", "Previous 30 days", "Older"];
    return [...g].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  }, [chats, projectId]);
  const title = chats.find((c) => c.id === chatId)?.title;

  return (
    <div
      className="ai-app flex h-dvh"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDrag(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDrag(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
      }}
    >
      {themeCss && <style>{themeCss}</style>}
      {settings && <AiSettings start={settings} projects={projects} onProjects={loadProjects} onClose={() => setSettings(false)} onKey={() => (setNeedKey(false), setError(null), router.refresh())} />}
      {leaving && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-leave-title"
          onClick={(e) => e.target === e.currentTarget && leaving === "ask" && setLeaving(false)}
          onKeyDown={(e) => e.key === "Escape" && leaving === "ask" && setLeaving(false)}
        >
          <div className="ai-dialog">
            <span className="ai-dialog-icon" aria-hidden="true">
              <Logout className="h-5 w-5" />
            </span>
            <h2 id="ai-leave-title" className="font-display text-lg font-semibold">
              {t("signOut")}?
            </h2>
            <p className="mt-1 text-sm text-muted">
              Your chats stay saved for <span className="[overflow-wrap:anywhere]">{user.email}</span>. Sign in again any time.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" className="ai-btn" autoFocus disabled={leaving === "busy"} onClick={() => setLeaving(false)}>
                {t("cancel")}
              </button>
              <button
                type="button"
                className="ai-btn ai-btn-primary"
                disabled={leaving === "busy"}
                onClick={() => {
                  setLeaving("busy");
                  signOut({ redirectTo: "/admin/login?next=/ai&out=1" }).catch(() => setLeaving("ask"));
                }}
              >
                {leaving === "busy" ? "Signing out…" : t("signOut")}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ── Sidebar: saved chats ─────────────────────────────── */}
      {side && <button type="button" aria-label="Close sidebar" className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setSide(false)} />}
      <aside className={`ai-side ${side ? "is-open" : ""} ${collapsed ? "is-collapsed" : ""}`} aria-label="Chats">
        <div className="flex items-center justify-between gap-2 px-3 pt-3">
          <button type="button" onClick={newChat} className="flex items-center gap-2 font-display text-lg font-semibold">
            <AiMark className="h-7 w-[1.9rem]" />
            Rifaq<span className="text-accent">.ai</span>
            <span className="ai-beta">Beta</span>
          </button>
          <button type="button" className="ai-icon-btn" aria-label="Hide sidebar" title="Hide sidebar" onClick={toggleSide}>
            <SidePanelClose aria-hidden="true" />
          </button>
        </div>
        <div className="grid gap-2 p-3">
          <button type="button" onClick={newChat} className="ai-new">
            <AddComment className="h-4 w-4" aria-hidden="true" /> {t("newChat")}
            <kbd className="ms-auto">⇧⌘O</kbd>
          </button>
          <label className="relative block">
            <span className="sr-only">{t("search")}</span>
            <Search className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className="ai-search" />
            <kbd className="pointer-events-none absolute end-2 top-1/2 -translate-y-1/2">⌘K</kbd>
          </label>
          <div className="flex gap-2">
            <select aria-label="Project" title="Project" className="ai-select min-w-0 flex-1" value={projectId} onChange={(e) => (setProjectId(e.target.value), newChat())}>
              <option value="">All chats</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button type="button" className="ai-icon-btn border border-line" aria-label="Settings, memory and projects" title="Settings, memory and projects" onClick={() => setSettings("you")}>
              <Settings aria-hidden="true" />
            </button>
          </div>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {!chats.length && <p className="px-3 py-6 text-center text-sm text-muted">{q ? t("noMatch") : t("empty")}</p>}
          {groups.map(([g, list]) => (
            <div key={g} className="mt-3">
              <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted">{GROUPS[g] ? t(GROUPS[g]) : g}</p>
              <ul>
                {list.map((c) => (
                  <li key={c.id} className={`ai-row ${c.id === chatId ? "is-active" : ""}`}>
                    {renaming?.id === c.id ? (
                      <form
                        className="flex-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          patchChat(c.id, { title: renaming.title });
                          setRenaming(null);
                        }}
                      >
                        <input
                          autoFocus
                          value={renaming.title}
                          onChange={(e) => setRenaming({ id: c.id, title: e.target.value })}
                          onBlur={() => setRenaming(null)}
                          onKeyDown={(e) => e.key === "Escape" && setRenaming(null)}
                          className="w-full rounded-md border border-accent bg-bg px-2 py-1 text-sm outline-none"
                          aria-label="Chat title"
                        />
                      </form>
                    ) : confirmDel === c.id ? (
                      <span className="flex flex-1 items-center gap-2 px-2 py-1.5 text-sm">
                        Delete?
                        <button type="button" className="ai-chip ai-chip-danger" onClick={() => deleteChat(c.id)}>
                          {t("del")}
                        </button>
                        <button type="button" className="ai-chip" onClick={() => setConfirmDel(null)}>
                          {t("cancel")}
                        </button>
                      </span>
                    ) : (
                      <>
                        <button type="button" className="min-w-0 flex-1 truncate px-3 py-2 text-start text-sm" onClick={() => openChat(c.id)} title={c.title}>
                          {c.pinned && <PinFilled className="me-1 inline h-3 w-3 text-accent" aria-label="Pinned" />}
                          {c.title}
                        </button>
                        <span className="relative">
                          <button type="button" className="ai-row-more" aria-label={`Options for ${c.title}`} aria-expanded={menuFor === c.id} onClick={() => setMenuFor(menuFor === c.id ? null : c.id)}>
                            <OverflowMenuHorizontal className="h-4 w-4" aria-hidden="true" />
                          </button>
                          {menuFor === c.id && (
                            <span role="menu" className="ai-menu" onMouseLeave={() => setMenuFor(null)}>
                              <button role="menuitem" type="button" onClick={() => (setMenuFor(null), setRenaming({ id: c.id, title: c.title }))}>
                                <Edit aria-hidden="true" /> {t("rename")}
                              </button>
                              <button role="menuitem" type="button" onClick={() => (setMenuFor(null), patchChat(c.id, { pinned: !c.pinned }))}>
                                <Pin aria-hidden="true" /> {c.pinned ? t("unpin") : t("pin")}
                              </button>
                              <button role="menuitem" type="button" onClick={() => (setMenuFor(null), shareChat(c))}>
                                {c.share_id ? <Unlink aria-hidden="true" /> : <Share aria-hidden="true" />} {c.share_id ? "Stop sharing" : "Share link"}
                              </button>
                              <button role="menuitem" type="button" onClick={() => (setMenuFor(null), exportChat(c))}>
                                <Download aria-hidden="true" /> Export
                              </button>
                              {projects
                                .filter((p) => p.id !== c.project_id)
                                .slice(0, 6)
                                .map((p) => (
                                  <button key={p.id} role="menuitem" type="button" onClick={() => (setMenuFor(null), patchChat(c.id, { projectId: p.id }))}>
                                    <FolderMoveTo aria-hidden="true" /> <span className="truncate">Move to {p.name}</span>
                                  </button>
                                ))}
                              {c.project_id && (
                                <button role="menuitem" type="button" onClick={() => (setMenuFor(null), patchChat(c.id, { projectId: null }))}>
                                  <FolderOff aria-hidden="true" /> Remove from project
                                </button>
                              )}
                              <button role="menuitem" type="button" className="text-red-500" onClick={() => (setMenuFor(null), setConfirmDel(c.id))}>
                                <TrashCan aria-hidden="true" /> {t("del")}
                              </button>
                            </span>
                          )}
                        </span>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="border-t border-line p-3 text-xs text-muted">
          <div className="mb-2 h-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.min(100, (usage.used / usage.limit) * 100)}%` }} />
          </div>
          <p className="flex items-center justify-between">
            <span>
              {t("usage", { used: usage.used, limit: usage.limit })}
            </span>
<button
              type="button"
              className="ai-icon-btn"
              aria-label={t("mode")}
              title={t("mode")}
              onClick={() => {
                const next = !dark;
                document.documentElement.dataset.theme = next ? "dark" : "light";
                setDark(next);
                try {
                  localStorage.setItem("theme", next ? "dark" : "light");
                } catch {}
              }}
            >
              {dark ? <Light className="h-4 w-4" aria-hidden="true" /> : <Asleep className="h-4 w-4" aria-hidden="true" />}
            </button>
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <select
              aria-label={t("language")}
              title={t("language")}
              className="ai-select w-full"
              value={lang}
              onChange={(e) => {
                const l = e.target.value as AiLang;
                setLang(l);
                try {
                  localStorage.setItem("rifaq-ai-lang", l);
                } catch {}
              }}
            >
              {AI_LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
            <select
              aria-label={t("theme")}
              title={t("theme")}
              className="ai-select w-full"
              value={themeName}
              onChange={(e) => {
                setThemeName(e.target.value);
                try {
                  localStorage.setItem("rifaq-ai-theme", e.target.value);
                } catch {}
              }}
            >
              <option value="">
                {t("theme")}: {t("siteDefault")}
              </option>
              {themes.map((x) => (
                <option key={x.name} value={x.name}>
                  {x.name}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="ai-avatar" aria-hidden="true">
              {(user.name || user.email).trim().charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[13px] font-medium text-text">{user.name}</span>
              <span className="block truncate text-[11px]">{user.email}</span>
            </span>
            <Link className="ai-icon-btn" href="/" aria-label={t("portfolio")} title={t("portfolio")}>
              <Home aria-hidden="true" />
            </Link>
            <button type="button" className="ai-icon-btn" aria-label={t("signOut")} title={t("signOut")} onClick={() => setLeaving("ask")}>
              <Logout aria-hidden="true" />
            </button>
          </div>
          <p className="mt-2 flex justify-center gap-3 text-[11px]">
            <Link className="hover:text-accent" href="/legal/privacy" target="_blank">
              Privacy
            </Link>
            <Link className="hover:text-accent" href="/legal/terms" target="_blank">
              Terms
            </Link>
          </p>
        </div>
      </aside>

      {/* ── Conversation ─────────────────────────────────────── */}
      <main className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line/60 px-3">
          <button type="button" className={`ai-icon-btn ${collapsed ? "" : "ai-md-hide"}`} aria-label="Show sidebar" title="Show sidebar" onClick={toggleSide}>
            <SidePanelOpen aria-hidden="true" />
          </button>
          <p className="min-w-0 flex-1 truncate text-sm font-medium">{title ?? (msgs.length ? t("newChat") : "")}</p>
          <label className="sr-only" htmlFor="ai-model">
            {t("model")}
          </label>
          <select id="ai-model" value={model} onChange={(e) => setModel(e.target.value)} className="ai-select max-w-[11rem] sm:max-w-[16rem]" title={current?.hint}>
            {modelGroups.map(([g, list]) => (
              <optgroup key={g} label={g}>
                {list.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <button type="button" className="ai-icon-btn" aria-label={t("newChat")} title={t("newChat")} onClick={newChat}>
            <AddComment aria-hidden="true" />
          </button>
        </header>

        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="min-h-0 flex-1 overflow-y-auto"
        >
          {empty ? (
            <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center px-4 py-10">
              <AiMark className="ai-hero-mark h-14 w-[3.7rem]" />
              <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">{hour === null ? "\u00A0" : greeting(user.name, t, hour)}</h1>
              <p className="mt-2 text-muted">{t("sub")}</p>
              <div className="mt-8 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {IDEAS.map((i, n) => (
                  <button
                    key={i.t}
                    type="button"
                    style={{ "--i": n } as React.CSSProperties}
                    className="ai-idea"
                    onClick={() => {
                      setInput(t(i.p));
                      requestAnimationFrame(() => inputRef.current?.focus());
                    }}
                  >
                    <span className="font-medium text-text">{t(i.t)}</span>
                    <span className="mt-1 line-clamp-2 text-xs text-muted">{t(i.p)}</span>
                  </button>
                ))}
              </div>
              <p className="mt-6 text-xs text-muted">
                {t("tip")}{" "}
                <button
                  type="button"
                  className="text-accent underline underline-offset-2"
                  onClick={() =>
                    setRunArtifact({
                      key: `play:${uid()}`,
                      title: "Playground",
                      type: "html",
                      done: true,
                      code: `<!doctype html>\n<html>\n<head>\n  <style>\n    body { font-family: system-ui; display: grid; place-items: center; height: 100vh; margin: 0; background: #0f1012; color: #edeae4; }\n    button { font-size: 1.2rem; padding: .6em 1.2em; border-radius: 999px; border: 0; background: #d9bc82; color: #0f1012; cursor: pointer; }\n  </style>\n</head>\n<body>\n  <button onclick="this.textContent = 'Clicked ' + (++n) + '×'">Click me</button>\n  <script>let n = 0;</script>\n</body>\n</html>`,
                    })
                  }
                >
                  {t("tipLink")}
                </button>
                .
              </p>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl px-4 pb-6 pt-4">
              {loadingChat && <p className="py-10 text-center text-sm text-muted">{t("opening")}</p>}
              {msgs.map((m, idx) => {
                const isLast = m.key === lastAssistant?.key;
                if (m.role === "user")
                  return (
                    <div key={m.key} className="group mt-6 flex flex-col items-end">
                      {editing?.id && editing.id === m.id ? (
                        <form
                          className="w-full max-w-[85%]"
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (editing.text.trim()) send({ text: editing.text.trim(), files: [], editFrom: m.id });
                          }}
                        >
                          <textarea
                            autoFocus
                            value={editing.text}
                            onChange={(e) => setEditing({ id: editing.id, text: e.target.value })}
                            rows={Math.min(10, editing.text.split("\n").length + 1)}
                            className="w-full rounded-2xl border border-accent bg-surface p-3 text-[0.95rem] outline-none"
                          />
                          <span className="mt-1 flex justify-end gap-1.5">
                            <button type="button" className="ai-chip" onClick={() => setEditing(null)}>
                              {t("cancel")}
                            </button>
                            <button type="submit" className="ai-chip ai-chip-accent" disabled={busy}>
                              Save & send
                            </button>
                          </span>
                        </form>
                      ) : (
                        <>
                          {m.attachments.length > 0 && (
                            <div className="mb-1.5 flex max-w-[85%] flex-wrap justify-end gap-1.5">
                              {m.attachments.map((f, i) =>
                                (f as PendingFile).preview ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img key={i} src={(f as PendingFile).preview} alt={f.name} className="h-24 rounded-xl border border-line object-cover" />
                                ) : (
                                  <span key={i} className="ai-file">
                                    {f.type.startsWith("image/") ? <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" /> : f.type === "application/pdf" ? <DocumentPdf className="h-3.5 w-3.5" aria-hidden="true" /> : <Document className="h-3.5 w-3.5" aria-hidden="true" />} {f.name}
                                  </span>
                                ),
                              )}
                            </div>
                          )}
                          {m.content && <div className="ai-user-bubble">{m.content}</div>}
                          <div className="ai-actions">
                            <button type="button" onClick={() => navigator.clipboard?.writeText(m.content)}>
                              <Copy aria-hidden="true" /> {t("copy")}
                            </button>
                            {m.id && !busy && (
                              <button type="button" onClick={() => setEditing({ id: m.id!, text: m.content })}>
                                <Edit aria-hidden="true" /> {t("edit")}
                              </button>
                            )}
                            {m.id && !busy && (
                              <button type="button" onClick={() => fork(m.id)} title="Start a new chat from this point">
                                <Branch aria-hidden="true" /> {t("fork")}
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                return (
                  <div key={m.key} className="group mt-5 flex gap-3">
                    <AiMark className={`mt-0.5 h-6 w-[1.6rem] shrink-0 ${m.pending || (busy && isLast) ? "ai-think" : ""}`} />
                    <div className="min-w-0 flex-1">
                      {m.pending ? (
                        <p className="ai-thinking-text">{webOn ? t("searching") : t("thinking")}</p>
                      ) : (
                        <>
                        {m.attachments.map((f, i) =>
                          f.data && f.type.startsWith("image/") ? (
                            <a key={i} href={`data:${f.type};base64,${f.data}`} download={f.name} title="Download image">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={`data:${f.type};base64,${f.data}`} alt="Generated image" className="mb-2 max-h-[28rem] rounded-xl border border-line" />
                            </a>
                          ) : null,
                        )}
                        {m.tools?.length ? (
                          <div className="mb-2 flex flex-wrap gap-1.5">
                            {m.tools.map((c, i) =>
                              c.pending ? (
                                <div key={i} className="w-full rounded-xl border border-line bg-surface p-3 text-sm">
                                  <p className="font-medium">
                                    {c.label} wants to run <code>{c.tool}</code>
                                  </p>
                                  <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap text-xs text-muted">{JSON.stringify(c.args, null, 2)}</pre>
                                  {isLast && !busy && m.id && (
                                    <button type="button" className="mt-2 rounded-full bg-accent px-3 py-1 text-xs font-medium text-bg" onClick={() => send({ text: "", files: [], regenerate: true, approve: i })}>
                                      Approve and run
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <span key={i} className="ai-chip" title={JSON.stringify(c.args)}>
                                  <Plug className="h-3.5 w-3.5" aria-hidden="true" />
                                  {c.label} · {c.tool}
                                  {c.ok ? "" : " (failed)"}
                                </span>
                              ),
                            )}
                          </div>
                        ) : null}
                        <AiMarkdown
                          text={m.content}
                          msgKey={m.key}
                          activeKey={active?.key}
                          onSaveFile={folder ? onSaveFile : undefined}
                          onOpenUrl={openBrowser}
                          onOpenArtifact={(a) => {
                            setBrowser(null);
                            if (a.key.startsWith("run:")) {
                              setActiveKey(null);
                              setRunArtifact({ ...a, key: `run:${uid()}` });
                            } else {
                              setRunArtifact(null);
                              setActiveKey(a.key);
                            }
                          }}
                        />
                        {compare?.key === m.key && (
                          <div className="mt-3 rounded-xl border border-line bg-surface p-3">
                            <p className="mb-1 flex items-center gap-2 text-xs font-medium text-accent">
                              {compare.model}
                              {compare.busy && <span className="text-muted">{t("thinking")}</span>}
                              <button type="button" className="ms-auto text-muted hover:text-text" aria-label="Close comparison" onClick={() => setCompare(null)}>
                                <Close className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </p>
                            <AiMarkdown text={compare.text} msgKey={`cmp${m.key}`} onOpenArtifact={(a) => (setActiveKey(null), setRunArtifact({ ...a, key: `run:${uid()}` }))} />
                          </div>
                        )}
                        </>
                      )}
                      {m.status === "stopped" && <p className="mt-1 text-xs text-muted">{t("stopped")}</p>}
                      {m.status === "interrupted" && <p className="mt-1 text-xs text-muted">{t("interrupted")}</p>}
                      {m.status === "cut" && <p className="mt-1 text-xs text-muted">{t("cut")}</p>}
                      {!m.pending && !(busy && isLast) && (m.content || m.attachments.length > 0 || m.status === "error") && (
                        <div className="ai-actions justify-start">
                          {m.content && (
                            <button type="button" onClick={() => navigator.clipboard?.writeText(m.content)}>
                              <Copy aria-hidden="true" /> {t("copy")}
                            </button>
                          )}
                          {m.content && (
                            <button type="button" onClick={() => speak(m)}>
                              {speakingKey === m.key ? <StopFilledAlt aria-hidden="true" /> : <VolumeUp aria-hidden="true" />} {speakingKey === m.key ? t("stopReading") : t("readAloud")}
                            </button>
                          )}
                          {isLast && chatId && (
                            <button type="button" onClick={() => send({ text: "", files: [], regenerate: true })}>
                              <Renew aria-hidden="true" /> {t("regenerate")}
                            </button>
                          )}
                          {m.id && (
                            <button type="button" onClick={() => fork(m.id)} title="Start a new chat from this answer">
                              <Branch aria-hidden="true" /> {t("forkHere")}
                            </button>
                          )}
                          {isLast && chatId && m.id && models.length > 1 && (
                            <select
                              aria-label="Compare with another model"
                              className="ai-compare"
                              value=""
                              onChange={(e) => e.target.value && runCompare(m.key, e.target.value)}
                            >
                              <option value="">Compare with…</option>
                              {models
                                .filter((x) => x.key !== model)
                                .map((x) => (
                                  <option key={x.key} value={x.key}>
                                    {x.label}
                                  </option>
                                ))}
                            </select>
                          )}
                          {idx === msgs.length - 1 && m.status === "error" && <span className="text-xs text-muted">{t("noAnswer")}</span>}
                          {m.model && <span className="ms-auto self-center px-1 text-[11px] text-muted">{m.model}</span>}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Composer ─────────────────────────────────────── */}
        <div className="shrink-0 px-3 pb-3 sm:px-4">
          <div className="mx-auto max-w-3xl">
            {needKey && (
              <div className="mb-2 flex items-center gap-3 rounded-xl border border-accent bg-surface px-3 py-2 text-sm" role="status">
                <span className="flex-1">Rifaq.ai runs on your own free Gemini API key. Add it once and you can start chatting.</span>
                <button type="button" className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-bg" onClick={() => setSettings("account")}>
                  Add key
                </button>
              </div>
            )}
            {notice && (
              <p role="status" className="mb-2 flex items-start gap-2 rounded-xl border border-accent/40 bg-surface px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 break-words">{notice}</span>
                <button type="button" className="text-muted hover:text-text" aria-label="Dismiss" onClick={() => setNotice(null)}>
                  <Close className="h-4 w-4" aria-hidden="true" />
                </button>
              </p>
            )}
            {error && (
              <p role="alert" className="mb-2 flex items-start gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm">
                <span className="flex-1">{error}</span>
                <button type="button" className="text-muted hover:text-text" aria-label="Dismiss" onClick={() => setError(null)}>
                  <Close className="h-4 w-4" aria-hidden="true" />
                </button>
              </p>
            )}
            <form
              className={`ai-composer ${drag ? "is-drag" : ""}`}
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              {files.length > 0 && (
                <div className="flex flex-wrap gap-1.5 px-3 pt-3">
                  {files.map((f, i) => (
                    <span key={i} className="ai-file">
                      {f.preview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={f.preview} alt="" className="h-6 w-6 rounded object-cover" />
                      ) : (
                        <span className="inline-flex">{f.type.startsWith("image/") ? <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" /> : f.type === "application/pdf" ? <DocumentPdf className="h-3.5 w-3.5" aria-hidden="true" /> : <Document className="h-3.5 w-3.5" aria-hidden="true" />}</span>
                      )}
                      <span className="max-w-40 truncate">{f.name}</span>
                      <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((x) => x.filter((_, k) => k !== i))}>
                        <Close className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <label htmlFor="ai-input" className="sr-only">
                {t("placeholder")}
              </label>
              <textarea
                id="ai-input"
                ref={inputRef}
                value={input}
                rows={1}
                placeholder={listening ? t("listening") : mode === "image" ? "Describe the image to create" : mode === "research" ? "What should I research?" : t("placeholder")}
                onChange={(e) => {
                  setInput(e.target.value);
                  const el = e.currentTarget;
                  el.style.height = "auto";
                  el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    submit();
                  }
                }}
                onPaste={(e) => {
                  const imgs = [...e.clipboardData.files];
                  if (imgs.length) {
                    e.preventDefault();
                    addFiles(imgs);
                  }
                }}
                className="ai-input"
              />
              <div className="ai-tools flex items-center gap-1 px-2 pb-2">
                <input ref={fileRef} type="file" multiple hidden accept="image/*,application/pdf,text/*,.md,.csv,.json,.js,.jsx,.ts,.tsx,.css,.html,.py,.java,.go,.rs,.sql,.yml,.yaml,.sh" onChange={(e) => e.target.files && (addFiles(e.target.files), (e.target.value = ""))} />
                <button type="button" className="ai-icon-btn" aria-label={t("attach")} title="Attach images, PDFs or code files" onClick={() => fileRef.current?.click()}>
                  <Attachment className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`ai-icon-btn ${webOn ? "is-on" : ""}`}
                  aria-pressed={webOn}
                  disabled={!current?.web}
                  title={current?.web ? "Search the web for up-to-date answers" : "Web search works with Gemini models"}
                  onClick={() => setWeb((w) => !w)}
                >
                  <Earth className="h-4 w-4" aria-hidden="true" /><span className="ai-tl ms-1 text-xs">{t("web")}</span>
                </button>
                {canFolder && (
                  <button type="button" className={`ai-icon-btn ${folder ? "is-on" : ""}`} aria-pressed={Boolean(folder)} title={folder ? `Close the folder "${folder.name}"` : "Open a code folder from your computer and ask about it"} onClick={pickFolder}>
                    <Folder className="h-4 w-4" aria-hidden="true" /><span className="ai-tl ms-1 max-w-24 truncate text-xs">{folder ? folder.name : "Folder"}</span>
                  </button>
                )}
                <button type="button" className={`ai-icon-btn ${browser ? "is-on" : ""}`} aria-pressed={Boolean(browser)} title="Open the Rifaq.ai browser beside the chat" onClick={() => (browser ? setBrowser(null) : openBrowser())}>
                  <ApplicationWeb className="h-4 w-4" aria-hidden="true" /><span className="ai-tl ms-1 text-xs">Browser</span>
                </button>
                <button type="button" className={`ai-icon-btn ${mode === "research" ? "is-on" : ""}`} aria-pressed={mode === "research"} disabled={!current?.web} title="Deep research: searches the web from several angles and writes a report" onClick={() => setMode((m) => (m === "research" ? "chat" : "research"))}>
                  <Microscope className="h-4 w-4" aria-hidden="true" /><span className="ai-tl ms-1 text-xs">Research</span>
                </button>
                <button type="button" className={`ai-icon-btn ${mode === "image" ? "is-on" : ""}`} aria-pressed={mode === "image"} title="Create an image from your description" onClick={() => setMode((m) => (m === "image" ? "chat" : "image"))}>
                  <ImageIcon className="h-4 w-4" aria-hidden="true" /><span className="ai-tl ms-1 text-xs">Image</span>
                </button>
                <label className="sr-only" htmlFor="ai-style">
                  {t("style")}
                </label>
                <select id="ai-style" value={style} onChange={(e) => setStyle(e.target.value)} className="ai-select" title={t("style")}>
                  {STYLES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {t(s.label)}
                    </option>
                  ))}
                </select>
                <span className="flex-1" />
                <button
                  type="button"
                  className={`ai-icon-btn ${voiceMode ? "is-on" : ""}`}
                  aria-pressed={voiceMode}
                  aria-label="Voice conversation"
                  title="Voice conversation: speak, hear the answer, then speak again"
                  onClick={() => {
                    const on = !voiceMode;
                    setVoiceMode(on);
                    voiceRef.current = on;
                    if (on) toggleMic(true);
                    else {
                      recRef.current?.stop();
                      if ("speechSynthesis" in window) stopSpeaking();
                      setSpeakingKey(null);
                    }
                  }}
                >
                  <Headset className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" className={`ai-icon-btn ${listening ? "is-on ai-rec" : ""}`} aria-pressed={listening} aria-label={listening ? t("stopVoice") : t("voice")} onClick={() => toggleMic()}>
                  {listening ? <MicrophoneFilled className="h-4 w-4" aria-hidden="true" /> : <Microphone className="h-4 w-4" aria-hidden="true" />}
                </button>
                {busy ? (
                  <button type="button" className="ai-send" aria-label={t("stop")} onClick={() => abortRef.current?.abort()}>
                    <StopFilledAlt className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button type="submit" className="ai-send" aria-label={t("send")} disabled={!input.trim() && !files.length}>
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </form>
            <p className="mt-1.5 text-center text-[11px] text-muted">{t("disclaimer")}</p>
          </div>
        </div>
      </main>

      {/* ── Artifact panel ───────────────────────────────────── */}
      {browser && !active && (
        <BrowserPanel
          request={browser}
          onClose={() => setBrowser(null)}
          onAsk={(prompt, page) => {
            const text = `${page.title}\n${page.url}\n\n${[page.description, ...page.blocks.map((b) => (b.k === "h" ? `\n## ${b.t}` : b.k === "li" ? `- ${b.t}` : b.t))].filter(Boolean).join("\n")}`.slice(0, 150_000);
            const file = { name: `${page.title.replace(/[\\/:*?"<>|]/g, " ").trim().slice(0, 60) || "page"}.txt`, type: "text/plain", size: text.length, text };
            if (prompt && !busy) send({ text: prompt, files: [file] });
            else {
              setFiles((f) => (f.length >= 5 ? f : [...f, file]));
              if (prompt) setInput(prompt);
              inputRef.current?.focus();
            }
          }}
        />
      )}
      {active && (
        <ArtifactPanel
          key={active.key}
          artifact={active}
          versions={versions.length ? versions : [active]}
          onSelect={(a) => setActiveKey(a.key)}
          onClose={() => {
            setActiveKey(null);
            setRunArtifact(null);
          }}
        />
      )}
    </div>
  );
}
