"use client";

/* eslint-disable @next/next/no-img-element -- small Contentful avatar, already resized by the image API */
import { Close, Microphone, MicrophoneFilled, Renew, Send, VolumeMute, VolumeUp } from "@carbon/icons-react";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/lib/i18n";
import { track } from "@/lib/track";

type Msg = { role: "user" | "assistant"; text: string };

const T = {
  en: {
    open: "Chat with my AI assistant",
    title: "Ask me anything",
    subtitle: "AI version of me · answers from this portfolio",
    hello: (n: string) => `Hi, I'm ${n}'s AI assistant 👋 Ask me about my projects, skills or experience.`,
    placeholder: "Ask about my work…",
    send: "Send",
    reset: "Start over",
    close: "Close chat",
    thinking: "Typing…",
    note: "AI can make mistakes. For anything important, email me.",
    errors: {
      unavailable: "The chat isn't switched on yet. Please email me instead.",
      rate_limited: "That's a lot of questions! Please wait a few minutes and try again.",
      generic: "Something went wrong. Please try again.",
    },
    suggestions: ["What projects have you built?", "What's your tech stack?", "Tell me about your experience", "How can I contact you?"],
    mic: "Ask by voice",
    listening: "Listening… tap to stop",
    voiceOn: "Read replies aloud",
    voiceOff: "Stop reading replies aloud",
    micDenied: "Microphone access was blocked. You can type instead.",
  },
  ar: {
    open: "تحدّث مع مساعدي الذكي",
    title: "اسألني أي شيء",
    subtitle: "نسختي بالذكاء الاصطناعي · إجابات من هذا الموقع",
    hello: (n: string) => `مرحبًا، أنا المساعد الذكي لـ${n} 👋 اسألني عن مشاريعي أو مهاراتي أو خبراتي.`,
    placeholder: "اسأل عن أعمالي…",
    send: "إرسال",
    reset: "محادثة جديدة",
    close: "إغلاق المحادثة",
    thinking: "يكتب…",
    note: "قد يخطئ الذكاء الاصطناعي. للأمور المهمة راسلني عبر البريد.",
    errors: {
      unavailable: "المحادثة غير مفعّلة بعد. يرجى مراسلتي عبر البريد.",
      rate_limited: "أسئلة كثيرة! يرجى الانتظار بضع دقائق ثم المحاولة مجددًا.",
      generic: "حدث خطأ ما. يرجى المحاولة مرة أخرى.",
    },
    suggestions: ["ما المشاريع التي عملت عليها؟", "ما التقنيات التي تستخدمها؟", "حدّثني عن خبراتك", "كيف يمكنني التواصل معك؟"],
    mic: "اسأل بالصوت",
    listening: "أستمع… اضغط للإيقاف",
    voiceOn: "قراءة الردود بصوت عالٍ",
    voiceOff: "إيقاف قراءة الردود",
    micDenied: "تم حظر الوصول إلى الميكروفون. يمكنك الكتابة بدلًا من ذلك.",
  },
} as const;

// ── Voice: the browser's free built-in speech recognition (STT) and speech synthesis (TTS) ──
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
};
type RecognitionCtor = new () => Recognition;
const getRecognition = () =>
  typeof window === "undefined"
    ? undefined
    : ((window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: RecognitionCtor }).webkitSpeechRecognition);
const noop = () => () => {};
/** True only in the browser, when the feature exists (false during server render, so no hydration mismatch). */
const useSupported = (check: () => boolean) => useSyncExternalStore(noop, check, () => false);
const speechLang = (l: Locale) => (l === "ar" ? "ar-SA" : "en-US");

/** Text for speaking: no links, emails or bullet marks. */
const forSpeech = (s: string) =>
  s
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "")
    .replace(/^[-*•]\s+/gm, "")
    .replace(/[*_#`]/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .trim();

/** Local avatar as-is; Contentful images get a square, face-centred thumbnail from its image API. */
const avatarSrc = (url: string, size: number) =>
  !url ? "" : url.startsWith("/") ? url : `${url}?w=${size}&h=${size}&fit=thumb&f=face&fm=webp`;

/** Plain text → paragraphs, "- " bullets and clickable links (no HTML from the model is ever rendered). */
function Rich({ text }: { text: string }) {
  const linkify = (line: string) =>
    line.split(/(https?:\/\/[^\s)]+|[\w.+-]+@[\w-]+\.[\w.]+)/g).map((part, i) => {
      if (/^https?:\/\//.test(part)) {
        const internal = typeof location !== "undefined" && part.startsWith(location.origin);
        return (
          <a key={i} href={part} className="break-all underline underline-offset-2" {...(internal ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
            {part.replace(/^https?:\/\/(www\.)?/, "")}
          </a>
        );
      }
      if (/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(part))
        return (
          <a key={i} href={`mailto:${part}`} className="underline underline-offset-2">
            {part}
          </a>
        );
      return <Fragment key={i}>{part.replace(/\*\*(.+?)\*\*/g, "$1")}</Fragment>;
    });
  const blocks: React.ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length)
      blocks.push(
        <ul key={blocks.length} className="list-disc space-y-1 ps-5">
          {bullets.map((b, i) => (
            <li key={i}>{linkify(b)}</li>
          ))}
        </ul>,
      );
    bullets = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const m = line.match(/^[-*•]\s+(.*)$/);
    if (m) bullets.push(m[1]);
    else {
      flush();
      if (line) blocks.push(<p key={blocks.length}>{linkify(line)}</p>);
    }
  }
  flush();
  return <div className="space-y-2">{blocks}</div>;
}

export function ChatWidget({ locale, name, photoUrl }: { locale: Locale; name: string; photoUrl: string }) {
  const t = T[locale];
  const first = name.split(" ")[0] || name;
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recRef = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [voice, setVoice] = useState(false);
  const canListen = useSupported(() => Boolean(getRecognition()));
  const canSpeak = useSupported(() => "speechSynthesis" in window);

  function speak(text: string) {
    if (!canSpeak) return;
    const clean = forSpeech(text);
    if (!clean) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = speechLang(locale);
    const v = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(locale));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }

  function stopVoice() {
    recRef.current?.stop();
    if (canSpeak) speechSynthesis.cancel();
  }

  function toggleListen() {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const Ctor = getRecognition();
    if (!Ctor) return;
    if (canSpeak) speechSynthesis.cancel();
    const rec = new Ctor();
    rec.lang = speechLang(locale);
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    rec.onresult = (e) => {
      let interim = "";
      finalText = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      setInput((finalText + interim).trim());
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setError(t.micDenied);
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      if (finalText.trim()) {
        track("chat_voice", { kind: "stt" });
        ask(finalText);
      }
    };
    recRef.current = rec;
    setError("");
    setListening(true);
    rec.start();
  }

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, busy]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        recRef.current?.stop();
        if ("speechSynthesis" in window) speechSynthesis.cancel();
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function toggle() {
    if (!open) track("chat_open", { page: location.pathname });
    else stopVoice();
    setOpen((o) => !o);
  }

  async function ask(question: string) {
    const q = question.trim().slice(0, 600);
    if (!q || busy) return;
    setError("");
    setInput("");
    const history: Msg[] = [...msgs, { role: "user", text: q }];
    setMsgs([...history, { role: "assistant", text: "" }]);
    setBusy(true);
    track("chat_message", { turn: history.filter((m) => m.role === "user").length });

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: history, locale }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const code = (await res.json().catch(() => ({})))?.error as keyof typeof t.errors | undefined;
        throw new Error(code && code in t.errors ? code : "generic");
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let text = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += dec.decode(value, { stream: true });
        setMsgs([...history, { role: "assistant", text }]);
      }
      if (!text.trim()) throw new Error("generic");
      if (voice) speak(text);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      const code = (e as Error).message as keyof typeof t.errors;
      setError(t.errors[code] ?? t.errors.generic);
      setMsgs(history.slice(0, -1)); // drop the question so it can be retried
      setInput(q);
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  function reset() {
    abortRef.current?.abort();
    stopVoice();
    setMsgs([]);
    setError("");
    setBusy(false);
    inputRef.current?.focus();
  }

  const avatar = (size: number, cls: string) =>
    photoUrl ? (
      <img src={avatarSrc(photoUrl, size * 2)} alt="" width={size} height={size} className={`rounded-full object-cover ${cls}`} />
    ) : (
      <span className={`grid place-items-center rounded-full bg-accent font-semibold text-white ${cls}`} style={{ width: size, height: size }}>
        {first[0]}
      </span>
    );

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="chat-panel"
        aria-label={open ? t.close : t.open}
        className="chat-fab fixed bottom-5 end-5 z-50 grid h-16 w-16 place-items-center rounded-full bg-surface shadow-lg ring-2 ring-accent transition hover:scale-105 focus-visible:outline-offset-4 print:hidden"
      >
        {open ? (
          <Close aria-hidden="true" className="h-6 w-6" />
        ) : (
          <>
            {avatar(56, "h-14 w-14")}
            <span aria-hidden="true" className="absolute -top-1 -end-1 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow">
              AI
            </span>
            <span aria-hidden="true" className="absolute bottom-1 end-1 h-3 w-3 rounded-full border-2 border-surface bg-emerald-500" />
          </>
        )}
      </button>

      {open && (
        <section
          id="chat-panel"
          role="dialog"
          aria-label={t.title}
          className="chat-panel fixed bottom-24 end-5 z-50 flex max-h-[min(640px,calc(100dvh-8rem))] w-[min(380px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl print:hidden"
        >
          <header className="flex items-center gap-3 border-b border-line px-4 py-3">
            {avatar(40, "h-10 w-10")}
            <div className="min-w-0 flex-1">
              <h2 className="font-display truncate font-semibold">{t.title}</h2>
              <p className="truncate text-xs text-muted">{t.subtitle}</p>
            </div>
            {canSpeak && (
              <button
                type="button"
                onClick={() => {
                  if (voice) speechSynthesis.cancel();
                  else track("chat_voice", { kind: "tts_on" });
                  setVoice(!voice);
                }}
                aria-pressed={voice}
                aria-label={voice ? t.voiceOff : t.voiceOn}
                title={voice ? t.voiceOff : t.voiceOn}
                className={`rounded-full p-2 hover:bg-bg hover:text-accent ${voice ? "text-accent" : "text-muted"}`}
              >
                {voice ? <VolumeUp aria-hidden="true" className="h-4 w-4" /> : <VolumeMute aria-hidden="true" className="h-4 w-4" />}
              </button>
            )}
            {msgs.length > 0 && (
              <button type="button" onClick={reset} aria-label={t.reset} title={t.reset} className="rounded-full p-2 text-muted hover:bg-bg hover:text-accent">
                <Renew aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                stopVoice();
                setOpen(false);
              }}
              aria-label={t.close} className="rounded-full p-2 text-muted hover:bg-bg hover:text-accent">
              <Close aria-hidden="true" className="h-5 w-5" />
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm" aria-live="polite" aria-busy={busy}>
            <div className="flex gap-2">
              {avatar(28, "mt-0.5 h-7 w-7 shrink-0")}
              <div className="rounded-2xl rounded-ss-sm bg-bg px-3 py-2">{t.hello(first)}</div>
            </div>
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-se-sm bg-accent px-3 py-2 text-white">{m.text}</div>
                </div>
              ) : (
                <div key={i} className="flex gap-2">
                  {avatar(28, "mt-0.5 h-7 w-7 shrink-0")}
                  <div className="max-w-[85%] rounded-2xl rounded-ss-sm bg-bg px-3 py-2">
                    {m.text ? (
                      <Rich text={m.text} />
                    ) : (
                      <span className="chat-typing inline-flex gap-1 py-1" role="status" aria-label={t.thinking}>
                        <i />
                        <i />
                        <i />
                      </span>
                    )}
                  </div>
                </div>
              ),
            )}
            {!msgs.length && (
              <div className="flex flex-wrap gap-2 pt-1">
                {t.suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => ask(s)}
                    className="rounded-full border border-line px-3 py-1.5 text-xs transition hover:border-accent hover:text-accent"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {error && (
              <p role="alert" className="rounded-lg border border-line bg-bg px-3 py-2 text-xs text-muted">
                {error}
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="border-t border-line p-3"
          >
            <div className="flex items-end gap-2">
              <label htmlFor="chat-input" className="sr-only">
                {t.placeholder}
              </label>
              <textarea
                id="chat-input"
                ref={inputRef}
                rows={1}
                maxLength={600}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    ask(input);
                  }
                }}
                placeholder={listening ? t.listening : t.placeholder}
                className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-accent"
              />
              {canListen && (
                <button
                  type="button"
                  onClick={toggleListen}
                  disabled={busy}
                  aria-pressed={listening}
                  aria-label={listening ? t.listening : t.mic}
                  title={listening ? t.listening : t.mic}
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border transition disabled:opacity-40 ${
                    listening ? "chat-listening border-accent bg-accent-soft text-accent" : "border-line text-muted hover:border-accent hover:text-accent"
                  }`}
                >
                  {listening ? <MicrophoneFilled aria-hidden="true" className="h-4 w-4" /> : <Microphone aria-hidden="true" className="h-4 w-4" />}
                </button>
              )}
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label={t.send}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-white transition disabled:opacity-40"
              >
                <Send aria-hidden="true" className="h-4 w-4 rtl:-scale-x-100" />
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted">{t.note}</p>
          </form>
        </section>
      )}
    </>
  );
}
