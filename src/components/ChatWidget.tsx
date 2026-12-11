"use client";

/* eslint-disable @next/next/no-img-element -- small local avatar */
import {
  Close,
  Maximize,
  Microphone,
  Minimize,
  MicrophoneFilled,
  Renew,
  Send,
  StopFilledAlt,
  VolumeMute,
  VolumeUp,
  WifiOff,
} from "@carbon/icons-react";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { Locale } from "@/lib/i18n";
import { track } from "@/lib/track";

/**
 * Rifaq.ai — the portfolio's AI chat (Gemini via /api/chat).
 *
 * Edge cases handled:
 * - Offline / back online: banner, sending and mic disabled while offline, one-tap retry when back.
 * - Connection drops or stalls mid-reply: keeps the partial answer, marks it, offers Retry.
 * - Slow start: gives up after 30 s without a first word; 20 s silence between words.
 * - Server answers: rate limit, Gemini busy, not configured, blocked by safety filters,
 *   cut short (length), empty reply — each with its own message.
 * - Stop button while answering; closing the panel, leaving the page or starting over cancels
 *   the request (and the server stops Gemini too).
 * - Conversation survives page navigation, language switch and reloads (sessionStorage, per tab).
 * - Voice: no mic permission, no speech heard, no microphone, unsupported browsers; replies read
 *   in short chunks (Chrome stops long utterances), stops when the tab is hidden.
 */

type Status = "ok" | "interrupted" | "cut" | "blocked" | "error";
type Msg = { role: "user" | "assistant"; text: string; status?: Status };
type ErrCode =
  | "unavailable"
  | "rate_limited"
  | "busy"
  | "timeout"
  | "offline"
  | "network"
  | "blocked"
  | "empty"
  | "too_long"
  | "generic";

const STORE = "rifaq-ai-chat-v1";
const MAX_INPUT = 600;
const MAX_STORED = 30;
const FIRST_BYTE_MS = 30_000;
const STALL_MS = 20_000;
const SLOW_MS = 7_000;
const END = "\u001E";

const T = {
  en: {
    open: "Chat with Rifaq.ai, my AI assistant",
    title: "Rifaq.ai",
    subtitle: "My AI twin · powered by Gemini",
    hello: () =>
      `Hi, I'm Rifaq.ai 👋 the AI version of me. Ask about my projects, skills or experience.`,
    placeholder: "Ask about my work…",
    send: "Send",
    stop: "Stop answering",
    reset: "Start over",
    close: "Close chat",
    thinking: "Typing…",
    slow: "Still working on it, one moment…",
    retry: "Retry",
    note: "AI can make mistakes. For anything important, email me.",
    offline: "You're offline. I'll be ready as soon as you reconnect.",
    online: "Back online.",
    interrupted: "The connection dropped, so this answer is incomplete.",
    cut: "That answer was cut short. Ask me to continue.",
    stopped: "Stopped.",
    left: (n: number) => `${n} characters left`,
    errors: {
      unavailable:
        "The chat isn't switched on right now. Please email me instead.",
      rate_limited:
        "That's a lot of questions! Please wait a couple of minutes and try again.",
      busy: "The AI is very busy right now. Please try again in a moment.",
      timeout: "That took too long. Please try again.",
      offline: "You're offline. Reconnect and tap Retry.",
      network:
        "Couldn't reach the server. Check your connection and tap Retry.",
      blocked:
        "I can't answer that one. Try asking about my work, skills or projects.",
      empty: "I didn't get an answer that time. Please try again.",
      too_long: "That message is too long. Please shorten it.",
      generic: "Something went wrong. Please try again.",
    } satisfies Record<ErrCode, string>,
    suggestions: [
      "What projects have you built?",
      "What's your tech stack?",
      "Tell me about your experience",
      "How can I contact you?",
    ],
    mic: "Ask by voice",
    listening: "Listening… tap to stop",
    voiceOn: "Read replies aloud",
    voiceOff: "Stop reading replies aloud",
    speaking: "Speaking…",
    expand: "Full screen",
    collapse: "Exit full screen",
    noVoice: (lang: string) =>
      `Your device has no ${lang} voice for reading aloud. You can still read the answer, or install a ${lang} voice in your system settings.`,
    voiceLang: "Voice input language",
    listen: "Listen",
    stopListen: "Stop",
    mic_errors: {
      denied: "Microphone access was blocked. You can type instead.",
      "no-speech": "I didn't hear anything. Tap the mic and try again.",
      "audio-capture": "No microphone was found. You can type instead.",
      network: "Voice input needs an internet connection.",
      generic: "Voice input stopped. You can type instead.",
    },
  },
  ar: {
    open: "تحدّث مع Rifaq.ai، مساعدي الذكي",
    title: "Rifaq.ai",
    subtitle: "نسختي بالذكاء الاصطناعي · مدعوم بـ Gemini",
    hello: () =>
      `مرحبًا، أنا Rifaq.ai 👋 نسختي بالذكاء الاصطناعي. اسألني عن مشاريعي أو مهاراتي أو خبراتي.`,
    placeholder: "اسأل عن أعمالي…",
    send: "إرسال",
    stop: "إيقاف الإجابة",
    reset: "محادثة جديدة",
    close: "إغلاق المحادثة",
    thinking: "يكتب…",
    slow: "ما زلت أعمل على الإجابة، لحظة من فضلك…",
    retry: "إعادة المحاولة",
    note: "قد يخطئ الذكاء الاصطناعي. للأمور المهمة راسلني عبر البريد.",
    offline: "أنت غير متصل بالإنترنت. سأكون جاهزًا فور عودة الاتصال.",
    online: "عاد الاتصال.",
    interrupted: "انقطع الاتصال، لذا هذه الإجابة غير مكتملة.",
    cut: "توقفت الإجابة قبل اكتمالها. اطلب مني المتابعة.",
    stopped: "تم الإيقاف.",
    left: (n: number) => `تبقّى ${n} حرفًا`,
    errors: {
      unavailable: "المحادثة غير متاحة حاليًا. يرجى مراسلتي عبر البريد.",
      rate_limited: "أسئلة كثيرة! يرجى الانتظار دقيقتين ثم المحاولة مجددًا.",
      busy: "الذكاء الاصطناعي مشغول جدًا الآن. حاول مرة أخرى بعد لحظات.",
      timeout: "استغرق الأمر وقتًا طويلًا. حاول مرة أخرى.",
      offline: "أنت غير متصل. أعد الاتصال ثم اضغط إعادة المحاولة.",
      network: "تعذّر الوصول إلى الخادم. تحقّق من اتصالك ثم اضغط إعادة المحاولة.",
      blocked:
        "لا أستطيع الإجابة عن ذلك. اسألني عن أعمالي أو مهاراتي أو مشاريعي.",
      empty: "لم أحصل على إجابة هذه المرة. حاول مرة أخرى.",
      too_long: "الرسالة طويلة جدًا. يرجى اختصارها.",
      generic: "حدث خطأ ما. يرجى المحاولة مرة أخرى.",
    } satisfies Record<ErrCode, string>,
    suggestions: [
      "ما المشاريع التي عملت عليها؟",
      "ما التقنيات التي تستخدمها؟",
      "حدّثني عن خبراتك",
      "كيف يمكنني التواصل معك؟",
    ],
    mic: "اسأل بالصوت",
    listening: "أستمع… اضغط للإيقاف",
    voiceOn: "قراءة الردود بصوت عالٍ",
    voiceOff: "إيقاف قراءة الردود",
    speaking: "يتحدث…",
    expand: "ملء الشاشة",
    collapse: "الخروج من ملء الشاشة",
    noVoice: (lang: string) =>
      `لا يوجد صوت ${lang} على جهازك للقراءة بصوت عالٍ. يمكنك قراءة الإجابة، أو تثبيت صوت لهذه اللغة من إعدادات النظام.`,
    voiceLang: "لغة الإدخال الصوتي",
    listen: "استمع",
    stopListen: "إيقاف",
    mic_errors: {
      denied: "تم حظر الوصول إلى الميكروفون. يمكنك الكتابة بدلًا من ذلك.",
      "no-speech": "لم أسمع شيئًا. اضغط على الميكروفون وحاول مجددًا.",
      "audio-capture": "لم يتم العثور على ميكروفون. يمكنك الكتابة بدلًا من ذلك.",
      network: "الإدخال الصوتي يحتاج إلى اتصال بالإنترنت.",
      generic: "توقف الإدخال الصوتي. يمكنك الكتابة بدلًا من ذلك.",
    },
  },
} as const;

type Widen<V> = V extends string
  ? string
  : V extends (...a: infer A) => infer R
    ? (...a: A) => Widen<R>
    : V extends readonly (infer U)[]
      ? readonly Widen<U>[]
      : { [K in keyof V]: Widen<V[K]> };
type ChatText = Widen<typeof T.en>;

/** The main chat text in the other site languages; anything not listed falls back to English. */
const MORE: Record<"hi" | "ur" | "ta" | "ml" | "kn", Partial<ChatText>> = {
  hi: {
    interrupted: "कनेक्शन टूट गया, इसलिए यह जवाब अधूरा है।",
    cut: "जवाब बीच में कट गया। मुझसे आगे बताने को कहें।",
    stopped: "रोक दिया गया।",
    left: (n: number) => `${n} अक्षर बाकी`,
    errors: {"unavailable": "चैट अभी चालू नहीं है। कृपया मुझे ईमेल करें।", "rate_limited": "काफ़ी सवाल हो गए! कृपया कुछ मिनट रुककर फिर कोशिश करें।", "busy": "AI अभी बहुत व्यस्त है। थोड़ी देर में फिर कोशिश करें।", "timeout": "बहुत समय लग गया। कृपया फिर कोशिश करें।", "offline": "आप ऑफ़लाइन हैं। कनेक्ट होकर फिर से कोशिश करें पर टैप करें।", "network": "सर्वर तक नहीं पहुँच सके। कनेक्शन जाँचें और फिर से कोशिश करें।", "blocked": "मैं इसका जवाब नहीं दे सकता। मेरे काम, कौशल या प्रोजेक्ट्स के बारे में पूछें।", "empty": "इस बार जवाब नहीं मिला। कृपया फिर कोशिश करें।", "too_long": "संदेश बहुत लंबा है। कृपया छोटा करें।", "generic": "कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।"},
    mic_errors: {"denied": "माइक्रोफ़ोन की अनुमति नहीं मिली। आप टाइप कर सकते हैं।", "no-speech": "कुछ सुनाई नहीं दिया। माइक पर टैप करके फिर कोशिश करें।", "audio-capture": "कोई माइक्रोफ़ोन नहीं मिला। आप टाइप कर सकते हैं।", "network": "आवाज़ से पूछने के लिए इंटरनेट चाहिए।", "generic": "आवाज़ इनपुट रुक गया। आप टाइप कर सकते हैं।"},
    noVoice: (lang: string) =>
      `आपके डिवाइस पर पढ़कर सुनाने के लिए ${lang} आवाज़ नहीं है। आप जवाब पढ़ सकते हैं, या सिस्टम सेटिंग्स में ${lang} आवाज़ इंस्टॉल कर सकते हैं।`,
    open: "Rifaq.ai से चैट करें, मेरा AI सहायक",
    subtitle: "मेरा AI रूप · Gemini द्वारा संचालित",
    hello: () =>
      "नमस्ते, मैं Rifaq.ai हूँ 👋 मेरा AI रूप। मेरे प्रोजेक्ट्स, कौशल या अनुभव के बारे में पूछें।",
    placeholder: "मेरे काम के बारे में पूछें…",
    send: "भेजें",
    stop: "जवाब रोकें",
    reset: "नई बातचीत",
    close: "चैट बंद करें",
    thinking: "लिख रहा है…",
    slow: "अभी जवाब तैयार हो रहा है, एक पल…",
    retry: "फिर से कोशिश करें",
    note: "AI गलती कर सकता है। ज़रूरी बातों के लिए मुझे ईमेल करें।",
    offline: "आप ऑफ़लाइन हैं। कनेक्ट होते ही मैं तैयार रहूँगा।",
    online: "फिर से ऑनलाइन।",
    listen: "सुनें",
    stopListen: "रोकें",
    mic: "आवाज़ से पूछें",
    voiceLang: "वॉइस इनपुट की भाषा",
    listening: "सुन रहा हूँ… रोकने के लिए टैप करें",
    speaking: "बोल रहा है…",
    expand: "फ़ुल स्क्रीन",
    collapse: "फ़ुल स्क्रीन से बाहर",
    suggestions: [
      "आपने कौन से प्रोजेक्ट बनाए हैं?",
      "आपका टेक स्टैक क्या है?",
      "अपने अनुभव के बारे में बताइए",
      "मैं आपसे कैसे संपर्क करूँ?",
    ],
  },
  ur: {
    interrupted: "کنکشن ٹوٹ گیا، اس لیے یہ جواب نامکمل ہے۔",
    cut: "جواب درمیان میں کٹ گیا۔ مجھ سے آگے بتانے کو کہیں۔",
    stopped: "روک دیا گیا۔",
    left: (n: number) => `${n} حروف باقی`,
    errors: {"unavailable": "چیٹ ابھی دستیاب نہیں۔ براہ کرم مجھے ای میل کریں۔", "rate_limited": "کافی سوال ہو گئے! چند منٹ بعد دوبارہ کوشش کریں۔", "busy": "AI ابھی بہت مصروف ہے۔ تھوڑی دیر بعد کوشش کریں۔", "timeout": "بہت وقت لگ گیا۔ دوبارہ کوشش کریں۔", "offline": "آپ آف لائن ہیں۔ کنکشن بحال کر کے دوبارہ کوشش پر ٹیپ کریں۔", "network": "سرور تک رسائی نہیں ہو سکی۔ کنکشن چیک کر کے دوبارہ کوشش کریں۔", "blocked": "میں اس کا جواب نہیں دے سکتا۔ میرے کام، مہارتوں یا پروجیکٹس کے بارے میں پوچھیں۔", "empty": "اس بار جواب نہیں ملا۔ دوبارہ کوشش کریں۔", "too_long": "پیغام بہت لمبا ہے۔ براہ کرم مختصر کریں۔", "generic": "کچھ غلط ہو گیا۔ دوبارہ کوشش کریں۔"},
    mic_errors: {"denied": "مائیکروفون کی اجازت نہیں ملی۔ آپ ٹائپ کر سکتے ہیں۔", "no-speech": "کچھ سنائی نہیں دیا۔ مائیک پر ٹیپ کر کے دوبارہ کوشش کریں۔", "audio-capture": "کوئی مائیکروفون نہیں ملا۔ آپ ٹائپ کر سکتے ہیں۔", "network": "آواز سے پوچھنے کے لیے انٹرنیٹ درکار ہے۔", "generic": "آواز کا ان پٹ رک گیا۔ آپ ٹائپ کر سکتے ہیں۔"},
    noVoice: (lang: string) =>
      `آپ کے آلے پر بلند آواز میں پڑھنے کے لیے ${lang} آواز موجود نہیں۔ آپ جواب پڑھ سکتے ہیں، یا سسٹم سیٹنگز میں ${lang} آواز انسٹال کر سکتے ہیں۔`,
    open: "Rifaq.ai سے بات کریں، میرا AI معاون",
    subtitle: "میرا AI روپ · Gemini کے ذریعے",
    hello: () =>
      "السلام علیکم، میں Rifaq.ai ہوں 👋 میرا AI روپ۔ میرے منصوبوں، مہارتوں یا تجربے کے بارے میں پوچھیں۔",
    placeholder: "میرے کام کے بارے میں پوچھیں…",
    send: "بھیجیں",
    stop: "جواب روکیں",
    reset: "نئی گفتگو",
    close: "چیٹ بند کریں",
    thinking: "لکھ رہا ہے…",
    slow: "جواب تیار ہو رہا ہے، ایک لمحہ…",
    retry: "دوبارہ کوشش کریں",
    note: "AI غلطی کر سکتا ہے۔ اہم باتوں کے لیے مجھے ای میل کریں۔",
    offline: "آپ آف لائن ہیں۔ رابطہ بحال ہوتے ہی میں تیار ہوں گا۔",
    online: "دوبارہ آن لائن۔",
    listen: "سنیں",
    stopListen: "روکیں",
    mic: "آواز سے پوچھیں",
    voiceLang: "آواز سے پوچھنے کی زبان",
    listening: "سن رہا ہوں… روکنے کے لیے ٹیپ کریں",
    speaking: "بول رہا ہے…",
    expand: "فل اسکرین",
    collapse: "فل اسکرین سے باہر",
    suggestions: [
      "آپ نے کون سے منصوبے بنائے ہیں؟",
      "آپ کون سی ٹیکنالوجیز استعمال کرتے ہیں؟",
      "اپنے تجربے کے بارے میں بتائیں",
      "میں آپ سے کیسے رابطہ کروں؟",
    ],
  },
  ta: {
    interrupted: "இணைப்பு துண்டிக்கப்பட்டதால் இந்தப் பதில் முழுமையாக இல்லை.",
    cut: "பதில் பாதியில் நின்றுவிட்டது. தொடரச் சொல்லுங்கள்.",
    stopped: "நிறுத்தப்பட்டது.",
    left: (n: number) => `${n} எழுத்துகள் மீதம்`,
    errors: {"unavailable": "அரட்டை இப்போது இயக்கத்தில் இல்லை. எனக்கு மின்னஞ்சல் அனுப்புங்கள்.", "rate_limited": "நிறைய கேள்விகள்! சில நிமிடங்கள் கழித்து மீண்டும் முயலுங்கள்.", "busy": "AI இப்போது மிகவும் பிஸியாக உள்ளது. சிறிது நேரத்தில் மீண்டும் முயலுங்கள்.", "timeout": "அதிக நேரம் ஆனது. மீண்டும் முயலுங்கள்.", "offline": "நீங்கள் ஆஃப்லைனில் உள்ளீர்கள். இணைந்த பின் மீண்டும் முயற்சியைத் தட்டுங்கள்.", "network": "சர்வரை அணுக முடியவில்லை. இணைப்பைச் சரிபார்த்து மீண்டும் முயலுங்கள்.", "blocked": "அதற்கு என்னால் பதில் சொல்ல முடியாது. என் பணி, திறன்கள் அல்லது ப்ராஜெக்ட்கள் பற்றிக் கேளுங்கள்.", "empty": "இந்த முறை பதில் கிடைக்கவில்லை. மீண்டும் முயலுங்கள்.", "too_long": "செய்தி மிக நீளமாக உள்ளது. சுருக்குங்கள்.", "generic": "ஏதோ தவறு நடந்தது. மீண்டும் முயலுங்கள்."},
    mic_errors: {"denied": "மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது. தட்டச்சு செய்யலாம்.", "no-speech": "எதுவும் கேட்கவில்லை. மைக்கைத் தட்டி மீண்டும் முயலுங்கள்.", "audio-capture": "மைக்ரோஃபோன் இல்லை. தட்டச்சு செய்யலாம்.", "network": "குரல் உள்ளீட்டுக்கு இணைய இணைப்பு தேவை.", "generic": "குரல் உள்ளீடு நின்றது. தட்டச்சு செய்யலாம்."},
    noVoice: (lang: string) =>
      `உங்கள் சாதனத்தில் ${lang} குரல் இல்லை. பதிலைப் படிக்கலாம், அல்லது சிஸ்டம் அமைப்புகளில் ${lang} குரலை நிறுவலாம்.`,
    open: "Rifaq.ai உடன் அரட்டை, என் AI உதவியாளர்",
    subtitle: "என் AI வடிவம் · Gemini மூலம் இயங்குகிறது",
    hello: () =>
      "வணக்கம், நான் Rifaq.ai 👋 என் AI வடிவம். என் திட்டங்கள், திறன்கள் அல்லது அனுபவம் பற்றி கேளுங்கள்.",
    placeholder: "என் பணிகள் பற்றி கேளுங்கள்…",
    send: "அனுப்பு",
    stop: "பதிலை நிறுத்து",
    reset: "புதிய உரையாடல்",
    close: "அரட்டையை மூடு",
    thinking: "தட்டச்சு செய்கிறது…",
    slow: "பதில் தயாராகிறது, ஒரு நொடி…",
    retry: "மீண்டும் முயற்சி",
    note: "AI தவறு செய்யலாம். முக்கியமானவற்றுக்கு எனக்கு மின்னஞ்சல் அனுப்புங்கள்.",
    offline: "நீங்கள் ஆஃப்லைனில் உள்ளீர்கள். இணைப்பு வந்ததும் தயாராக இருப்பேன்.",
    online: "மீண்டும் ஆன்லைனில்.",
    listen: "கேள்",
    stopListen: "நிறுத்து",
    mic: "குரலில் கேளுங்கள்",
    voiceLang: "குரல் உள்ளீட்டு மொழி",
    listening: "கேட்கிறேன்… நிறுத்த தட்டவும்",
    speaking: "பேசுகிறது…",
    expand: "முழுத் திரை",
    collapse: "முழுத் திரையிலிருந்து வெளியேறு",
    suggestions: [
      "நீங்கள் என்ன திட்டங்களை உருவாக்கியுள்ளீர்கள்?",
      "உங்கள் தொழில்நுட்பங்கள் என்ன?",
      "உங்கள் அனுபவம் பற்றி சொல்லுங்கள்",
      "உங்களை எப்படித் தொடர்பு கொள்வது?",
    ],
  },
  ml: {
    interrupted: "കണക്ഷൻ മുറിഞ്ഞതിനാൽ ഈ ഉത്തരം പൂർണമല്ല.",
    cut: "ഉത്തരം പകുതിയിൽ നിന്നു. തുടരാൻ പറയൂ.",
    stopped: "നിർത്തി.",
    left: (n: number) => `${n} അക്ഷരങ്ങൾ ബാക്കി`,
    errors: {"unavailable": "ചാറ്റ് ഇപ്പോൾ ലഭ്യമല്ല. എനിക്ക് ഇമെയിൽ ചെയ്യൂ.", "rate_limited": "ഒരുപാട് ചോദ്യങ്ങളായി! കുറച്ച് മിനിറ്റ് കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കൂ.", "busy": "AI ഇപ്പോൾ വളരെ തിരക്കിലാണ്. അൽപ്പം കഴിഞ്ഞ് ശ്രമിക്കൂ.", "timeout": "ഒരുപാട് സമയമെടുത്തു. വീണ്ടും ശ്രമിക്കൂ.", "offline": "നിങ്ങൾ ഓഫ്‌ലൈനാണ്. കണക്റ്റ് ചെയ്ത് വീണ്ടും ശ്രമിക്കുക ടാപ്പ് ചെയ്യൂ.", "network": "സെർവറിലെത്താനായില്ല. കണക്ഷൻ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കൂ.", "blocked": "അതിന് ഉത്തരം നൽകാനാവില്ല. എന്റെ ജോലി, കഴിവുകൾ, പ്രോജക്റ്റുകൾ എന്നിവയെക്കുറിച്ച് ചോദിക്കൂ.", "empty": "ഇത്തവണ ഉത്തരം കിട്ടിയില്ല. വീണ്ടും ശ്രമിക്കൂ.", "too_long": "സന്ദേശം വളരെ നീളമുള്ളതാണ്. ചുരുക്കൂ.", "generic": "എന്തോ പിഴവ് സംഭവിച്ചു. വീണ്ടും ശ്രമിക്കൂ."},
    mic_errors: {"denied": "മൈക്രോഫോൺ അനുമതി ലഭിച്ചില്ല. ടൈപ്പ് ചെയ്യാം.", "no-speech": "ഒന്നും കേട്ടില്ല. മൈക്ക് ടാപ്പ് ചെയ്ത് വീണ്ടും ശ്രമിക്കൂ.", "audio-capture": "മൈക്രോഫോൺ കണ്ടെത്തിയില്ല. ടൈപ്പ് ചെയ്യാം.", "network": "ശബ്ദ ഇൻപുട്ടിന് ഇന്റർനെറ്റ് വേണം.", "generic": "ശബ്ദ ഇൻപുട്ട് നിന്നു. ടൈപ്പ് ചെയ്യാം."},
    noVoice: (lang: string) =>
      `നിങ്ങളുടെ ഉപകരണത്തിൽ ${lang} ശബ്ദം ഇല്ല. മറുപടി വായിക്കാം, അല്ലെങ്കിൽ സിസ്റ്റം സെറ്റിംഗ്സിൽ ${lang} ശബ്ദം ഇൻസ്റ്റാൾ ചെയ്യാം.`,
    open: "Rifaq.ai-യുമായി ചാറ്റ് ചെയ്യുക, എന്റെ AI സഹായി",
    subtitle: "എന്റെ AI രൂപം · Gemini വഴി",
    hello: () =>
      "നമസ്കാരം, ഞാൻ Rifaq.ai 👋 എന്റെ AI രൂപം. എന്റെ പ്രോജക്ടുകൾ, കഴിവുകൾ, അനുഭവം എന്നിവയെക്കുറിച്ച് ചോദിക്കൂ.",
    placeholder: "എന്റെ ജോലിയെക്കുറിച്ച് ചോദിക്കൂ…",
    send: "അയയ്ക്കുക",
    stop: "മറുപടി നിർത്തുക",
    reset: "പുതിയ സംഭാഷണം",
    close: "ചാറ്റ് അടയ്ക്കുക",
    thinking: "ടൈപ്പ് ചെയ്യുന്നു…",
    slow: "മറുപടി തയ്യാറാകുന്നു, ഒരു നിമിഷം…",
    retry: "വീണ്ടും ശ്രമിക്കുക",
    note: "AI തെറ്റുകൾ വരുത്താം. പ്രധാന കാര്യങ്ങൾക്ക് എനിക്ക് ഇമെയിൽ ചെയ്യൂ.",
    offline: "നിങ്ങൾ ഓഫ്‌ലൈനിലാണ്. കണക്ഷൻ തിരികെ വന്നാലുടൻ ഞാൻ തയ്യാർ.",
    online: "വീണ്ടും ഓൺലൈനിൽ.",
    listen: "കേൾക്കുക",
    stopListen: "നിർത്തുക",
    mic: "ശബ്ദത്തിൽ ചോദിക്കൂ",
    voiceLang: "ശബ്ദ ഇൻപുട്ട് ഭാഷ",
    listening: "കേൾക്കുന്നു… നിർത്താൻ ടാപ്പ് ചെയ്യുക",
    speaking: "സംസാരിക്കുന്നു…",
    expand: "പൂർണ്ണ സ്ക്രീൻ",
    collapse: "പൂർണ്ണ സ്ക്രീനിൽ നിന്ന് പുറത്തുകടക്കുക",
    suggestions: [
      "നിങ്ങൾ ഏതൊക്കെ പ്രോജക്ടുകൾ ചെയ്തിട്ടുണ്ട്?",
      "നിങ്ങളുടെ ടെക് സ്റ്റാക്ക് എന്താണ്?",
      "നിങ്ങളുടെ അനുഭവത്തെക്കുറിച്ച് പറയൂ",
      "നിങ്ങളെ എങ്ങനെ ബന്ധപ്പെടാം?",
    ],
  },
  kn: {
    interrupted: "ಸಂಪರ್ಕ ಕಡಿತಗೊಂಡಿದ್ದರಿಂದ ಈ ಉತ್ತರ ಅಪೂರ್ಣವಾಗಿದೆ.",
    cut: "ಉತ್ತರ ಅರ್ಧದಲ್ಲಿ ನಿಂತಿತು. ಮುಂದುವರಿಸಲು ಹೇಳಿ.",
    stopped: "ನಿಲ್ಲಿಸಲಾಗಿದೆ.",
    left: (n: number) => `${n} ಅಕ್ಷರಗಳು ಉಳಿದಿವೆ`,
    errors: {"unavailable": "ಚಾಟ್ ಈಗ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ನನಗೆ ಇಮೇಲ್ ಮಾಡಿ.", "rate_limited": "ತುಂಬಾ ಪ್ರಶ್ನೆಗಳು! ಕೆಲವು ನಿಮಿಷಗಳ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.", "busy": "AI ಈಗ ತುಂಬಾ ಬ್ಯುಸಿಯಾಗಿದೆ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.", "timeout": "ತುಂಬಾ ಸಮಯ ತೆಗೆದುಕೊಂಡಿತು. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.", "offline": "ನೀವು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದೀರಿ. ಸಂಪರ್ಕಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಒತ್ತಿ.", "network": "ಸರ್ವರ್ ತಲುಪಲಾಗಲಿಲ್ಲ. ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.", "blocked": "ಅದಕ್ಕೆ ಉತ್ತರಿಸಲಾರೆ. ನನ್ನ ಕೆಲಸ, ಕೌಶಲಗಳು ಅಥವಾ ಪ್ರಾಜೆಕ್ಟ್‌ಗಳ ಬಗ್ಗೆ ಕೇಳಿ.", "empty": "ಈ ಬಾರಿ ಉತ್ತರ ಸಿಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.", "too_long": "ಸಂದೇಶ ತುಂಬಾ ಉದ್ದವಾಗಿದೆ. ಚಿಕ್ಕದಾಗಿಸಿ.", "generic": "ಏನೋ ತಪ್ಪಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."},
    mic_errors: {"denied": "ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ಸಿಗಲಿಲ್ಲ. ಟೈಪ್ ಮಾಡಬಹುದು.", "no-speech": "ಏನೂ ಕೇಳಿಸಲಿಲ್ಲ. ಮೈಕ್ ಒತ್ತಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.", "audio-capture": "ಮೈಕ್ರೊಫೋನ್ ಸಿಗಲಿಲ್ಲ. ಟೈಪ್ ಮಾಡಬಹುದು.", "network": "ಧ್ವನಿ ಇನ್‌ಪುಟ್‌ಗೆ ಇಂಟರ್ನೆಟ್ ಬೇಕು.", "generic": "ಧ್ವನಿ ಇನ್‌ಪುಟ್ ನಿಂತಿತು. ಟೈಪ್ ಮಾಡಬಹುದು."},
    noVoice: (lang: string) =>
      `ನಿಮ್ಮ ಸಾಧನದಲ್ಲಿ ${lang} ಧ್ವನಿ ಇಲ್ಲ. ಉತ್ತರವನ್ನು ಓದಬಹುದು, ಅಥವಾ ಸಿಸ್ಟಮ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ${lang} ಧ್ವನಿಯನ್ನು ಸ್ಥಾಪಿಸಬಹುದು.`,
    open: "Rifaq.ai ಜೊತೆ ಚಾಟ್ ಮಾಡಿ, ನನ್ನ AI ಸಹಾಯಕ",
    subtitle: "ನನ್ನ AI ರೂಪ · Gemini ಮೂಲಕ",
    hello: () =>
      "ನಮಸ್ಕಾರ, ನಾನು Rifaq.ai 👋 ನನ್ನ AI ರೂಪ. ನನ್ನ ಪ್ರಾಜೆಕ್ಟ್‌ಗಳು, ಕೌಶಲ್ಯಗಳು ಅಥವಾ ಅನುಭವದ ಬಗ್ಗೆ ಕೇಳಿ.",
    placeholder: "ನನ್ನ ಕೆಲಸದ ಬಗ್ಗೆ ಕೇಳಿ…",
    send: "ಕಳುಹಿಸಿ",
    stop: "ಉತ್ತರ ನಿಲ್ಲಿಸಿ",
    reset: "ಹೊಸ ಸಂಭಾಷಣೆ",
    close: "ಚಾಟ್ ಮುಚ್ಚಿ",
    thinking: "ಟೈಪ್ ಮಾಡುತ್ತಿದೆ…",
    slow: "ಉತ್ತರ ಸಿದ್ಧವಾಗುತ್ತಿದೆ, ಒಂದು ಕ್ಷಣ…",
    retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
    note: "AI ತಪ್ಪು ಮಾಡಬಹುದು. ಮುಖ್ಯ ವಿಷಯಗಳಿಗೆ ನನಗೆ ಇಮೇಲ್ ಮಾಡಿ.",
    offline: "ನೀವು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದೀರಿ. ಸಂಪರ್ಕ ಮರಳಿದ ತಕ್ಷಣ ನಾನು ಸಿದ್ಧ.",
    online: "ಮತ್ತೆ ಆನ್‌ಲೈನ್.",
    listen: "ಕೇಳಿ",
    stopListen: "ನಿಲ್ಲಿಸಿ",
    mic: "ಧ್ವನಿಯಲ್ಲಿ ಕೇಳಿ",
    voiceLang: "ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಭಾಷೆ",
    listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ… ನಿಲ್ಲಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ",
    speaking: "ಮಾತನಾಡುತ್ತಿದೆ…",
    expand: "ಪೂರ್ಣ ಪರದೆ",
    collapse: "ಪೂರ್ಣ ಪರದೆಯಿಂದ ಹೊರಬನ್ನಿ",
    suggestions: [
      "ನೀವು ಯಾವ ಪ್ರಾಜೆಕ್ಟ್‌ಗಳನ್ನು ಮಾಡಿದ್ದೀರಿ?",
      "ನಿಮ್ಮ ಟೆಕ್ ಸ್ಟ್ಯಾಕ್ ಏನು?",
      "ನಿಮ್ಮ ಅನುಭವದ ಬಗ್ಗೆ ಹೇಳಿ",
      "ನಿಮ್ಮನ್ನು ಹೇಗೆ ಸಂಪರ್ಕಿಸುವುದು?",
    ],
  },
};
const chatText = (l: Locale): ChatText =>
  l === "en" || l === "ar" ? T[l] : { ...T.en, ...MORE[l] };

// ── Browser capabilities ──────────────────────────────────────────────────
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult:
    | ((e: {
        results: ArrayLike<
          ArrayLike<{ transcript: string }> & { isFinal: boolean }
        >;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionCtor = new () => Recognition;
const getRecognition = () =>
  typeof window === "undefined"
    ? undefined
    : ((window as unknown as { SpeechRecognition?: RecognitionCtor })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: RecognitionCtor })
        .webkitSpeechRecognition);
const noop = () => () => {};
/** True only in the browser, when the feature exists (false during server render, so no hydration mismatch). */
const useSupported = (check: () => boolean) =>
  useSyncExternalStore(noop, check, () => false);
const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};
const useOnline = () =>
  useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );

/** Best-guess language of a reply from its script, so read-aloud picks a matching voice. */
const SCRIPTS: [RegExp, string][] = [
  [/[\u0600-\u06FF]/, "ar"],
  [/[\u0900-\u097F]/, "hi"],
  [/[\u0D00-\u0D7F]/, "ml"],
  [/[\u0B80-\u0BFF]/, "ta"],
  [/[\u0C00-\u0C7F]/, "te"],
  [/[\u0C80-\u0CFF]/, "kn"],
  [/[\u0980-\u09FF]/, "bn"],
  [/[\u3040-\u30FF]/, "ja"],
  [/[\uAC00-\uD7AF]/, "ko"],
  [/[\u4E00-\u9FFF]/, "zh"],
  [/[\u0400-\u04FF]/, "ru"],
  [/[\u0370-\u03FF]/, "el"],
  [/[\u0E00-\u0E7F]/, "th"],
  [/[\u0590-\u05FF]/, "he"],
];
/** Languages offered for voice input (speech recognition can't auto-detect, so the visitor picks). */
const VOICE_LANGS = [
  { code: "en-US", label: "English" },
  { code: "ar-SA", label: "العربية" },
  { code: "hi-IN", label: "हिन्दी" },
  { code: "ur-PK", label: "اردو" },
  { code: "ta-IN", label: "தமிழ்" },
  { code: "ml-IN", label: "മലയാളം" },
  { code: "kn-IN", label: "ಕನ್ನಡ" },
] as const;
const VOICE_LANG_KEY = "rifaq-ai-voice-lang";
const VOICE_ON_KEY = "rifaq-ai-voice"; // "off" once the visitor mutes read-aloud
const LANG_NAMES: Record<string, string> = {
  ar: "Arabic",
  hi: "Hindi",
  ur: "Urdu",
  ta: "Tamil",
  ml: "Malayalam",
  kn: "Kannada",
  te: "Telugu",
  bn: "Bengali",
  ja: "Japanese",
  ko: "Korean",
  zh: "Chinese",
  ru: "Russian",
  el: "Greek",
  th: "Thai",
  he: "Hebrew",
};

function replyLang(text: string, l: Locale) {
  // Urdu shares the Arabic script; these letters only appear in Urdu (ٹ ڈ ڑ ں ھ ہ ے).
  if (
    (text.match(/[\u0679\u0688\u0691\u06BA\u06BE\u06C1\u06D2]/g)?.length ??
      0) >= 2
  )
    return "ur";
  const sample = text.replace(/https?:\/\/\S+/g, "").slice(0, 400);
  for (const [re, code] of SCRIPTS)
    if ((sample.match(new RegExp(re, "g"))?.length ?? 0) > 8) return code;
  // Latin script: the visitor's browser language if it's a Latin one they likely wrote in, else English.
  const nav = (typeof navigator !== "undefined" && navigator.language) || "en";
  return l === "en" &&
    /^(fr|es|de|it|pt|nl|tr|id|ms|sw|pl|sv|da|no|fi|ro|cs)/i.test(nav)
    ? nav.slice(0, 2)
    : "en";
}

/** Text for speaking: no links, emails, bullets or emoji. */
const forSpeech = (s: string) =>
  s
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "")
    .replace(/^[-*•]\s+/gm, "")
    // Sums read naturally: the voice says "times" / "divided by" for × and ÷ in its own language.
    .replace(/(\d)\s*\*\s*(?=[\d(])/g, "$1 × ")
    .replace(/(\d)\s*\/\s*(?=[\d(])/g, "$1 ÷ ")
    .replace(/\s·\s/g, ", ")
    .replace(/[*_#`]/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .trim();

/**
 * The most natural installed voice for a language: premium/enhanced/neural/Google voices first,
 * then the exact region (en-IN on an Indian browser, en-GB in the UK…), then on-device voices.
 */
function pickVoice(voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice | undefined {
  const region = (typeof navigator !== "undefined" ? navigator.language : "").toLowerCase();
  const score = (v: SpeechSynthesisVoice) => {
    const name = v.name.toLowerCase();
    let n = 0;
    if (/premium|enhanced|natural|neural|wavenet|studio/.test(name)) n += 8;
    if (/google|microsoft .* online/.test(name)) n += 4;
    if (v.lang.toLowerCase() === region) n += 2;
    if (v.localService) n += 1;
    // Novelty and whisper voices on macOS sound like a toy.
    if (/bad news|bells|boing|bubbles|cellos|wobble|zarvox|whisper|trinoids|organ|jester|superstar|albert|bahh|grandma|grandpa|junior|ralph|fred|kathy/.test(name)) n -= 20;
    return n;
  };
  return voices
    .filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(lang))
    .sort((a, b) => score(b) - score(a))[0];
}

/** Chrome silently stops utterances longer than ~15 s, so speak sentence-sized chunks. */
const speechChunks = (s: string) =>
  forSpeech(s)
    .split(/(?<=[.!?؟。\n])\s+/)
    .flatMap((p) =>
      p.length > 220 ? (p.match(/.{1,200}(\s|$)/g) ?? [p]) : [p],
    )
    .map((p) => p.trim())
    .filter(Boolean);

function loadStored(): Msg[] {
  try {
    const raw = sessionStorage.getItem(STORE);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v)
      ? v
          .filter(
            (m) =>
              m &&
              (m.role === "user" || m.role === "assistant") &&
              typeof m.text === "string" &&
              m.text,
          )
          .slice(-MAX_STORED)
      : [];
  } catch {
    return [];
  }
}
function saveStored(msgs: Msg[]) {
  try {
    if (msgs.length)
      sessionStorage.setItem(STORE, JSON.stringify(msgs.slice(-MAX_STORED)));
    else sessionStorage.removeItem(STORE);
  } catch {
    /* private mode / storage full: the chat still works, it just won't be remembered */
  }
}

// ── Rendering model text safely ──────────────────────────────────────────
const URL_OR_EMAIL = /(https?:\/\/[^\s<>()"']+|[\w.+-]+@[\w-]+\.[\w.-]+)/g;
function Rich({ text }: { text: string }) {
  const linkify = (line: string) =>
    line.split(URL_OR_EMAIL).map((part, i) => {
      if (/^https?:\/\//.test(part)) {
        const trail = part.match(/[.,;:!?]+$/)?.[0] ?? ""; // "…see https://x.com." → keep the dot out of the link
        const url = trail ? part.slice(0, -trail.length) : part;
        const internal =
          typeof location !== "undefined" && url.startsWith(location.origin);
        return (
          <Fragment key={i}>
            <a
              href={url}
              className="break-all underline underline-offset-2"
              {...(internal
                ? {}
                : { target: "_blank", rel: "noopener noreferrer" })}
            >
              {url.replace(/^https?:\/\/(www\.)?/, "")}
            </a>
            {trail}
          </Fragment>
        );
      }
      if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(part)) {
        const email = part.replace(/[.]+$/, "");
        return (
          <Fragment key={i}>
            <a
              href={`mailto:${email}`}
              className="underline underline-offset-2"
            >
              {email}
            </a>
            {part.slice(email.length)}
          </Fragment>
        );
      }
      return (
        <Fragment key={i}>{part.replace(/\*\*(.+?)\*\*/g, "$1")}</Fragment>
      );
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
    const m = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (m) bullets.push(m[1]);
    else {
      flush();
      if (line)
        blocks.push(
          <p key={blocks.length}>{linkify(line.replace(/^#+\s*/, ""))}</p>,
        );
    }
  }
  flush();
  return <div className="space-y-2 break-words">{blocks}</div>;
}

/**
 * Live microphone level (0–1) while listening, for the voice bars. Uses the Web Audio analyser on a
 * separate mic stream; if that isn't allowed the bars fall back to a gentle CSS animation.
 */
function useMicLevel(
  active: boolean,
  target: React.RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!active || !navigator.mediaDevices?.getUserMedia) return;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let raf = 0;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((tr) => tr.stop());
        stream = s;
        ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        ctx.createMediaStreamSource(s).connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        target.current?.setAttribute("data-live", "");
        const tick = () => {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (const v of data) sum += ((v - 128) / 128) ** 2;
          const level = Math.min(1, Math.sqrt(sum / data.length) * 4);
          target.current?.style.setProperty("--level", level.toFixed(3));
          raf = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => {
        /* no separate mic stream: CSS fallback animation keeps running */
      });
    const el = target.current;
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((tr) => tr.stop());
      ctx?.close().catch(() => {});
      el?.removeAttribute("data-live");
      el?.style.removeProperty("--level");
    };
  }, [active, target]);
}

/** Five bars; with data-live they follow --level, otherwise they bounce on their own. */
function VoiceBars({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`voice-bars ${className}`}>
      {[0.55, 0.85, 1, 0.75, 0.5].map((h, i) => (
        <i
          key={i}
          style={
            { "--h": h, animationDelay: `${i * 0.12}s` } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
}

class ChatError extends Error {
  constructor(public code: ErrCode) {
    super(code);
  }
}

export function ChatWidget({
  locale,
  name = "",
  photoUrl,
}: {
  locale: Locale;
  name?: string;
  photoUrl: string;
}) {
  const t = chatText(locale);
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; retry?: string } | null>(
    null,
  );
  const [notice, setNotice] = useState("");
  // True when an answer hasn't started after a few seconds, so the wait doesn't feel stuck.
  const [slow, setSlow] = useState(false);
  const [listening, setListening] = useState(false);
  // Replies are read aloud by default; muting is remembered across visits.
  const [voice, setVoice] = useState(true);
  const avatarRef = useRef<HTMLSpanElement>(null);
  const pulseRaf = useRef(0);
  const audioCtx = useRef<AudioContext | null>(null);
  const [micLang, setMicLang] = useState<string>(
    VOICE_LANGS.find((v) => v.code.startsWith(locale + "-"))?.code ?? "en-US",
  );
  const [speaking, setSpeaking] = useState(false);
  // Which reply is being read aloud, so only that one shows Stop.
  const [spokenText, setSpokenText] = useState<string | null>(null);
  // Full-screen mode: a large talking avatar beside the conversation.
  const [max, setMax] = useState(false);
  // Last time real speech gave us a signal (word boundary or audio level); see the talking fallback below.
  const lastSignal = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbort = useRef<AbortController | null>(null);
  const levelRef = useRef<HTMLDivElement>(null);
  useMicLevel(listening, levelRef);
  const online = useOnline();
  const canListen = useSupported(() => Boolean(getRecognition()));
  const canSpeak = useSupported(() => "speechSynthesis" in window);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<() => void>(() => {});
  const abortRef = useRef<{
    ctrl: AbortController;
    reason?: "stop" | "timeout" | "close";
  } | null>(null);
  const recRef = useRef<Recognition | null>(null);
  const wasOffline = useRef(false);

  // Restore the conversation (sessionStorage is only readable after mount).
  useEffect(() => {
    const stored = loadStored();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from storage after hydration
    if (stored.length) setMsgs(stored);
    try {
      // Remembered per page language, so the Malayalam page listens in Malayalam even if you
      // picked Urdu on another page earlier.
      if (localStorage.getItem(VOICE_ON_KEY) === "off") setVoice(false);
      const saved = localStorage.getItem(`${VOICE_LANG_KEY}-${locale}`);
      if (saved && VOICE_LANGS.some((v) => v.code === saved)) setMicLang(saved);
      else if (locale === "en") {
        // Default to the visitor's browser language when it's one we offer (e.g. hi-IN, ta-IN).
        const nav = navigator.language?.slice(0, 2);
        const match = VOICE_LANGS.find((v) => v.code.startsWith(nav + "-"));
        if (match) setMicLang(match.code);
      }
    } catch {
      /* storage blocked: keep the default */
    }
    setHydrated(true);
  }, [locale]);
  useEffect(() => {
    // Don't persist an empty placeholder for an answer still streaming.
    if (hydrated) saveStored(msgs.filter((m) => m.text));
  }, [msgs, hydrated]);

  // Offline → online notices.
  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      return;
    }
    if (!wasOffline.current) return;
    wasOffline.current = false;
    setNotice(t.online);
    const id = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(id);
  }, [online, t.online]);

  // Cancel everything when the widget unmounts (page change to a different root layout).
  useEffect(
    () => () => {
      abortRef.current?.ctrl.abort();
      recRef.current?.abort();
      if ("speechSynthesis" in window) speechSynthesis.cancel();
    },
    [],
  );

  // Stop talking when the tab is hidden.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden && "speechSynthesis" in window)
        speechSynthesis.cancel();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    // Only auto-scroll if the reader is already near the bottom (don't yank them while reading back).
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 160)
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [msgs, busy, error]);

  /** Drives the header avatar's "speaking" glow: 0 = quiet, 1 = loud. */
  function setLevel(v: number) {
    // Set on the panel so every avatar inside (header and the big full-screen one) moves its mouth.
    panelRef.current?.style.setProperty("--level", v.toFixed(3));
  }
  /** Speech synthesis has no audio stream to measure, so each spoken word gives the avatar a pulse that decays. */
  function pulse(amp: number | Event = 1) {
    let v = typeof amp === "number" ? amp : 1;
    if (typeof amp !== "number") lastSignal.current = performance.now();
    cancelAnimationFrame(pulseRaf.current);
    const step = () => {
      v *= 0.88;
      setLevel(v);
      if (v > 0.02) pulseRaf.current = requestAnimationFrame(step);
    };
    step();
  }
  /** Real loudness for cloud audio, read with an AnalyserNode while it plays. */
  function meter(audio: HTMLAudioElement) {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = (audioCtx.current ??= new Ctx());
      void ctx.resume();
      const src = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      analyser.connect(ctx.destination);
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const x of data) sum += ((x - 128) / 128) ** 2;
        setLevel(Math.min(1, Math.sqrt(sum / data.length) * 5));
        lastSignal.current = performance.now();
        if (!audio.paused && !audio.ended) pulseRaf.current = requestAnimationFrame(tick);
        else setLevel(0);
      };
      audio.addEventListener("play", () => {
        cancelAnimationFrame(pulseRaf.current);
        tick();
      });
    } catch {
      /* no Web Audio: the avatar keeps its plain speaking ring */
    }
  }

  function speak(text: string, source: "gemini" | "local" = "gemini") {
    setSpokenText(text);
    if (!canSpeak) {
      if (source !== "local") cloudSpeak(text, replyLang(text, locale));
      return;
    }
    speechSynthesis.cancel();
    const say = () => {
      const lang = replyLang(text, locale);
      const voices = speechSynthesis.getVoices();
      const v = pickVoice(voices, lang);
      // No voice installed for this language (e.g. Malayalam or Urdu on many Macs): an English
      // voice would read it as gibberish, so say so instead.
      if (!v && lang !== "en") {
        // No device voice for this language. Model replies can use the server's Gemini voice;
        // content-only replies (Gemini unavailable) stay silent rather than read with a wrong accent.
        if (source !== "local") cloudSpeak(text, lang);
        return;
      }
      const parts = speechChunks(text);
      parts.forEach((part, i) => {
        const u = new SpeechSynthesisUtterance(part);
        u.lang = v?.lang ?? lang;
        if (v) u.voice = v;
        u.rate = 1.03; // a touch brisker than default reads as more conversational
        if (i === 0) u.onstart = () => setSpeaking(true);
        if (i === parts.length - 1) u.onend = () => {
          setSpeaking(false);
          setLevel(0);
        };
        u.onboundary = pulse;
        u.onerror = () => setSpeaking(false);
        speechSynthesis.speak(u);
      });
    };
    // Voices load asynchronously the first time.
    if (speechSynthesis.getVoices().length) say();
    else speechSynthesis.addEventListener("voiceschanged", say, { once: true });
  }

  /** Cloud read-aloud for languages the device can't speak (e.g. Malayalam, Urdu on macOS). */
  async function cloudSpeak(text: string, lang: string) {
    audioRef.current?.pause();
    ttsAbort.current?.abort();
    const ctrl = new AbortController();
    ttsAbort.current = ctrl;
    setSpeaking(true);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: forSpeech(text).slice(0, 1500), lang }),
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = audio.onerror = () => {
        setSpeaking(false);
        URL.revokeObjectURL(url);
      };
      track("chat_voice", { kind: "tts_cloud", lang });
      meter(audio);
      await audio.play();
    } catch (e) {
      setSpeaking(false);
      setLevel(0);
      // NotAllowedError = the browser blocked autoplay; the reply's Listen button still works.
      if ((e as Error).name !== "AbortError" && (e as Error).name !== "NotAllowedError")
        setError({ text: t.noVoice(LANG_NAMES[lang] ?? lang) });
    }
  }

  function stopVoice() {
    recRef.current?.abort();
    ttsAbort.current?.abort();
    audioRef.current?.pause();
    if (canSpeak) speechSynthesis.cancel();
    cancelAnimationFrame(pulseRaf.current);
    setLevel(0);
    setSpeaking(false);
  }

  function cancelRequest(reason: "stop" | "close") {
    if (abortRef.current) {
      abortRef.current.reason = reason;
      abortRef.current.ctrl.abort();
    }
  }

  async function ask(
    question: string,
    base: Msg[] = msgs,
    opts: { speak?: boolean } = {},
  ) {
    const q = question.trim().slice(0, MAX_INPUT);
    if (!q || busy) return;
    if (!navigator.onLine) {
      setError({ text: t.errors.offline, retry: q });
      return;
    }
    setError(null);
    setInput("");
    const history: Msg[] = [
      ...base.filter((m) => m.text),
      { role: "user", text: q },
    ];
    setMsgs([...history, { role: "assistant", text: "" }]);
    setBusy(true);
    track("chat_message", {
      turn: history.filter((m) => m.role === "user").length,
    });

    const ctrl = new AbortController();
    const job: {
      ctrl: AbortController;
      reason?: "stop" | "timeout" | "close";
    } = { ctrl };
    abortRef.current = job;
    let timer = setTimeout(() => {
      job.reason = "timeout";
      ctrl.abort();
    }, FIRST_BYTE_MS);
    const slowTimer = setTimeout(() => setSlow(true), SLOW_MS);
    const bump = () => {
      clearTimeout(timer);
      clearTimeout(slowTimer);
      setSlow(false);
      timer = setTimeout(() => {
        job.reason = "timeout";
        ctrl.abort();
      }, STALL_MS);
    };

    let text = "";
    const show = (status?: Status) =>
      setMsgs([...history, { role: "assistant", text, status }]);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        // Only what the model needs: role + text of the last turns.
        body: JSON.stringify({
          messages: history
            .slice(-12)
            .map(({ role, text }) => ({ role, text })),
          locale,
        }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const code = (await res.json().catch(() => ({})))?.error as
          string | undefined;
        throw new ChatError(
          code && code in t.errors
            ? (code as ErrCode)
            : res.status >= 500
              ? "busy"
              : "generic",
        );
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let raw = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bump();
        raw += dec.decode(value, { stream: true });
        text = raw.split(END)[0];
        show();
      }
      raw += dec.decode();
      const [body, trailer] = raw.split(END);
      text = body.trim();
      let status = "ok";
      let source: "gemini" | "local" = "gemini";
      try {
        const info = trailer ? JSON.parse(trailer) : null;
        status = info ? info.status : "interrupted"; // no trailer = stream ended early
        if (info?.source === "local") source = "local";
      } catch {
        status = "interrupted";
      }
      if (status === "blocked" && !text) throw new ChatError("blocked");
      if (status === "empty" || !text) throw new ChatError("empty");
      const final: Status =
        status === "cut"
          ? "cut"
          : status === "blocked"
            ? "blocked"
            : status === "interrupted"
              ? "interrupted"
              : "ok";
      show(final);
      if (final === "interrupted") setError({ text: t.interrupted, retry: q });
      if ((voice || opts.speak || max) && final !== "interrupted") speak(text, source);
    } catch (e) {
      const reason = job.reason;
      const code: ErrCode =
        e instanceof ChatError
          ? e.code
          : reason === "timeout"
            ? "timeout"
            : !navigator.onLine
              ? "offline"
              : (e as Error)?.name === "AbortError"
                ? "generic"
                : "network";
      if (reason === "close") {
        // Panel closed mid-answer: keep what arrived, quietly.
        setMsgs(
          text
            ? [...history, { role: "assistant", text, status: "interrupted" }]
            : history.slice(0, -1),
        );
        if (!text) setInput(q);
      } else if (reason === "stop") {
        setMsgs(
          text
            ? [...history, { role: "assistant", text, status: "interrupted" }]
            : history,
        );
        if (!text) setNotice(t.stopped);
      } else if (text) {
        // Got part of an answer before things went wrong: keep it and offer a retry.
        setMsgs([
          ...history,
          { role: "assistant", text, status: "interrupted" },
        ]);
        setError({ text: t.errors[code], retry: q });
      } else {
        setMsgs(history.slice(0, -1)); // drop the question so Retry re-asks it cleanly
        setError({
          text: t.errors[code],
          retry:
            code === "too_long" || code === "blocked" || code === "unavailable"
              ? undefined
              : q,
        });
        if (code === "too_long" || code === "blocked") setInput(q);
      }
    } finally {
      clearTimeout(timer);
      clearTimeout(slowTimer);
      setSlow(false);
      if (abortRef.current === job) abortRef.current = null;
      setBusy(false);
    }
  }

  function retry(q: string) {
    // Remove a half answer to this question before asking again.
    const last = msgs.at(-1);
    const prev = msgs.at(-2);
    const base =
      last?.role === "assistant" &&
      last.status === "interrupted" &&
      prev?.text === q
        ? msgs.slice(0, -2)
        : msgs;
    ask(q, base);
  }

  function reset() {
    cancelRequest("stop");
    stopVoice();
    setMsgs([]);
    setError(null);
    setNotice("");
    setInput("");
    inputRef.current?.focus();
  }

  function close() {
    cancelRequest("close");
    stopVoice();
    setOpen(false);
    buttonRef.current?.focus();
  }

  closeRef.current = close;

  function toggle() {
    if (open) close();
    else {
      track("chat_open", { page: location.pathname });
      setOpen(true);
    }
  }

  function toggleListen() {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const Ctor = getRecognition();
    if (!Ctor || busy) return;
    if (canSpeak) speechSynthesis.cancel();
    let rec: Recognition;
    try {
      rec = new Ctor();
    } catch {
      setError({ text: t.mic_errors.generic });
      return;
    }
    rec.lang = micLang;
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    let failed = false;
    rec.onresult = (e) => {
      let interim = "";
      finalText = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      setInput((finalText + interim).trim().slice(0, MAX_INPUT));
    };
    rec.onerror = (e) => {
      if (e.error === "aborted") return;
      failed = true;
      const key =
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "denied"
          : e.error === "no-speech" ||
              e.error === "audio-capture" ||
              e.error === "network"
            ? e.error
            : "generic";
      setError({ text: t.mic_errors[key] });
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      if (!failed && finalText.trim()) {
        track("chat_voice", { kind: "stt" });
        ask(finalText, msgs, { speak: true }); // asked by voice → answer by voice
      }
    };
    recRef.current = rec;
    setError(null);
    try {
      rec.start();
      setListening(true);
    } catch {
      recRef.current = null;
      setError({ text: t.mic_errors.generic });
    }
  }

  // Other parts of the page (e.g. the contact section) can open the chat with this event.
  useEffect(() => {
    const onOpen = () => {
      track("chat_open", { page: location.pathname, from: "page" });
      setOpen(true);
    };
    window.addEventListener("rifaq:open-chat", onOpen);
    // The installed app's "Chat" shortcut opens /en?chat=1.
    if (new URLSearchParams(location.search).has("chat")) onOpen();
    return () => window.removeEventListener("rifaq:open-chat", onOpen);
  }, []);

  // Phones: the chat becomes a full-screen sheet sized to the visible area, so the on-screen
  // keyboard never covers the input or pushes the header off screen (iOS does not resize the page).
  useEffect(() => {
    if (!open) return;
    const vv = window.visualViewport;
    const root = document.documentElement;
    const fit = () => {
      const h = vv?.height ?? window.innerHeight;
      root.style.setProperty("--chat-vh", `${Math.round(h)}px`);
      root.style.setProperty("--chat-top", `${Math.round(vv?.offsetTop ?? 0)}px`);
      // Keyboard up (little height left): drop the big avatar stage to leave room for messages.
      root.classList.toggle("chat-kb", h < 520);
    };
    fit();
    root.classList.add("chat-lock");
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    window.addEventListener("orientationchange", fit);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      window.removeEventListener("orientationchange", fit);
      root.classList.remove("chat-lock", "chat-kb");
      root.style.removeProperty("--chat-vh");
      root.style.removeProperty("--chat-top");
    };
  }, [open]);

  // Keyboard: Esc closes (and stops everything).
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        cancelRequest("close");
        recRef.current?.abort();
        if ("speechSynthesis" in window) speechSynthesis.cancel();
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    // Clicking or tapping anywhere outside the chat closes it (the chat button toggles it itself).
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        panelRef.current?.contains(target) ||
        buttonRef.current?.contains(target)
      )
        return;
      closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  // Some voices never send word boundaries: while speaking with no real signal, keep the mouth moving
  // with syllable-like pulses so the avatar still talks.
  useEffect(() => {
    if (!speaking) return;
    const panel = panelRef.current;
    const id = window.setInterval(() => {
      if (performance.now() - lastSignal.current > 320) pulse(0.45 + Math.random() * 0.55);
    }, 170);
    return () => {
      window.clearInterval(id);
      panel?.style.setProperty("--level", "0");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pulse only touches refs
  }, [speaking]);

  // Small avatars use a 2x-sized copy (photo-sm) instead of downloading the large one.
  const photo = (size: number) => (size <= 56 ? photoUrl.replace(/\.webp$/, "-sm.webp") : photoUrl);
  const avatar = (size: number, cls: string, talk = false) =>
    photoUrl ? (
      talk ? (
        <span className={`relative block overflow-hidden rounded-full ${cls}`}>
          <img src={photo(size)} alt="" width={size} height={size} className="h-full w-full object-cover" />
          {/* Voice glow: a soft light that brightens with the voice level (--level). */}
          <span aria-hidden="true" className="avatar-glow" />
        </span>
      ) : (
        <img
          src={photo(size)}
          alt=""
          width={size}
          height={size}
          className={`rounded-full object-cover ${cls}`}
        />
      )
    ) : (
      <span
        className={`grid place-items-center rounded-full bg-accent font-semibold text-white ${cls}`}
        style={{ width: size, height: size }}
      >
        R
      </span>
    );

  const left = MAX_INPUT - input.length;
  const canSend = online && !busy && input.trim().length > 0;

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
            <span
              aria-hidden="true"
              className="absolute -top-1 -end-1 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow"
            >
              AI
            </span>
            <span
              aria-hidden="true"
              className={`absolute bottom-1 end-1 h-3 w-3 rounded-full border-2 border-surface ${online ? "bg-emerald-500" : "bg-zinc-400"}`}
            />
          </>
        )}
      </button>

      {open && (
        <section
          ref={panelRef}
          id="chat-panel"
          role="dialog"
          aria-label={t.title}
          className={
            max
              ? "chat-panel chat-max fixed inset-2 z-[95] flex flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl sm:inset-6 md:flex-row print:hidden"
              : "chat-panel fixed bottom-24 end-5 z-50 flex max-h-[min(640px,calc(100dvh-8rem))] w-[min(380px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl print:hidden"
          }
        >
          {max && (
            <div className="chat-stage relative flex shrink-0 flex-col items-center justify-center gap-4 border-b border-line p-6 text-center md:w-[44%] md:border-b-0 md:border-e md:p-10">
              <span className={`chat-avatar chat-avatar-big relative rounded-full ${speaking ? "is-speaking" : listening ? "listening-ring" : ""}`}>
                {avatar(320, "h-36 w-36 sm:h-52 sm:w-52 md:h-72 md:w-72", true)}
              </span>
              <p className="font-display mt-2 text-xl font-medium sm:text-2xl">{name}</p>
              <p className="flex min-h-6 items-center gap-2 text-sm text-muted" aria-hidden="true">
                {speaking && <VoiceBars className="voice-bars-sm" />}
                {listening ? t.listening : speaking ? t.speaking : t.subtitle}
              </p>
            </div>
          )}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span
              ref={avatarRef}
              className={`chat-avatar relative shrink-0 rounded-full ${speaking ? "is-speaking" : listening ? "listening-ring" : ""}`}
            >
              {avatar(40, "h-10 w-10", true)}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display truncate font-semibold">{t.title}</h2>
              <p className="truncate text-xs text-muted" aria-live="polite">
                {listening ? t.listening : speaking ? t.speaking : t.subtitle}
              </p>
            </div>
            {canSpeak && (
              <button
                type="button"
                onClick={() => {
                  if (voice) {
                    speechSynthesis.cancel();
                    setSpeaking(false);
                    stopVoice();
                  } else track("chat_voice", { kind: "tts_on" });
                  setVoice(!voice);
                  try {
                    localStorage.setItem(VOICE_ON_KEY, voice ? "off" : "on");
                  } catch {
                    /* not remembered */
                  }
                }}
                aria-pressed={voice}
                aria-label={voice ? t.voiceOff : t.voiceOn}
                title={voice ? t.voiceOff : t.voiceOn}
                className={`rounded-full p-2 hover:bg-bg hover:text-accent ${voice ? "text-accent" : "text-muted"}`}
              >
                {speaking ? (
                  <VoiceBars className="voice-bars-sm" />
                ) : voice ? (
                  <VolumeUp aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <VolumeMute aria-hidden="true" className="h-4 w-4" />
                )}
              </button>
            )}
            {msgs.length > 0 && (
              <button
                type="button"
                onClick={reset}
                aria-label={t.reset}
                title={t.reset}
                className="rounded-full p-2 text-muted hover:bg-bg hover:text-accent"
              >
                <Renew aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMax((m) => !m)}
              aria-pressed={max}
              aria-label={max ? t.collapse : t.expand}
              title={max ? t.collapse : t.expand}
              className="rounded-full p-2 text-muted hover:bg-bg hover:text-accent"
            >
              {max ? <Minimize aria-hidden="true" className="h-4 w-4" /> : <Maximize aria-hidden="true" className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={close}
              aria-label={t.close}
              className="rounded-full p-2 text-muted hover:bg-bg hover:text-accent"
            >
              <Close aria-hidden="true" className="h-5 w-5" />
            </button>
          </header>

          {!online && (
            <p
              role="status"
              className="flex items-center gap-2 border-b border-line bg-bg px-4 py-2 text-xs text-muted"
            >
              <WifiOff aria-hidden="true" className="h-4 w-4 shrink-0" />
              {t.offline}
            </p>
          )}

          <div
            ref={listRef}
            className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 text-sm"
            aria-live="polite"
            aria-busy={busy}
          >
            <div className="flex gap-2">
              {avatar(28, "mt-0.5 h-7 w-7 shrink-0")}
              <div className="rounded-2xl rounded-ss-sm bg-bg px-3 py-2">
                {t.hello()}
              </div>
            </div>
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-se-sm bg-accent px-3 py-2 text-white">
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={i} className="flex gap-2">
                  {avatar(28, "mt-0.5 h-7 w-7 shrink-0")}
                  <div className="min-w-0 max-w-[85%] rounded-2xl rounded-ss-sm bg-bg px-3 py-2">
                    {m.text ? (
                      <>
                        <Rich text={m.text} />
                        {m.status === "cut" && (
                          <p className="mt-2 text-xs italic text-muted">
                            {t.cut}
                          </p>
                        )}
                        {canSpeak && !(busy && i === msgs.length - 1) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (speaking && spokenText === m.text) stopVoice();
                              else {
                                // Reading another reply: speak() cancels the current one first.
                                track("chat_voice", { kind: "tts_play" });
                                speak(m.text);
                              }
                            }}
                            className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-[11px] text-muted transition hover:border-accent hover:text-accent"
                          >
                            {speaking && spokenText === m.text ? (
                              <VoiceBars className="voice-bars-sm" />
                            ) : (
                              <VolumeUp
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                              />
                            )}
                            {speaking && spokenText === m.text ? t.stopListen : t.listen}
                          </button>
                        )}
                        {m.status === "interrupted" && (
                          <p className="mt-2 text-xs italic text-muted">…</p>
                        )}
                      </>
                    ) : (
                      <span role="status" className="flex items-center gap-2">
                        <span
                          className="chat-typing inline-flex gap-1 py-1"
                          aria-label={t.thinking}
                        >
                          <i />
                          <i />
                          <i />
                        </span>
                        {slow && (
                          <span className="text-xs text-muted">{t.slow}</span>
                        )}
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
                    disabled={!online}
                    onClick={() => ask(s)}
                    className="rounded-full border border-line px-3 py-1.5 text-xs transition hover:border-accent hover:text-accent disabled:opacity-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 rounded-lg border border-line bg-bg px-3 py-2 text-xs text-muted"
              >
                <span>{error.text}</span>
                {error.retry && (
                  <button
                    type="button"
                    disabled={!online || busy}
                    onClick={() => retry(error.retry!)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line px-2.5 py-1 font-medium text-text hover:border-accent hover:text-accent disabled:opacity-50"
                  >
                    <Renew aria-hidden="true" className="h-3.5 w-3.5" />
                    {t.retry}
                  </button>
                )}
              </div>
            )}
            {notice && (
              <p role="status" className="text-center text-xs text-muted">
                {notice}
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (canSend) ask(input);
            }}
            className="border-t border-line p-3"
          >
            {listening && (
              <div
                ref={levelRef}
                className="voice-strip mb-2 flex items-center gap-3 rounded-xl bg-accent-soft px-3 py-2 text-xs text-accent"
              >
                <VoiceBars className="voice-bars-lg" />
                <span className="flex-1 truncate">{input || t.listening}</span>
              </div>
            )}
            <div className="flex items-end gap-2">
              <label htmlFor="chat-input" className="sr-only">
                {t.placeholder}
              </label>
              <textarea
                id="chat-input"
                ref={inputRef}
                rows={1}
                maxLength={MAX_INPUT}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    if (canSend) ask(input);
                  }
                }}
                placeholder={listening ? t.listening : t.placeholder}
                aria-describedby={left <= 100 ? "chat-left" : undefined}
                className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-accent"
              />
              {canListen && (
                <button
                  type="button"
                  onClick={toggleListen}
                  disabled={busy || !online}
                  aria-pressed={listening}
                  aria-label={listening ? t.listening : t.mic}
                  title={listening ? t.listening : t.mic}
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border transition disabled:opacity-40 ${
                    listening
                      ? "chat-listening border-accent bg-accent-soft text-accent"
                      : "border-line text-muted hover:border-accent hover:text-accent"
                  }`}
                >
                  {listening ? (
                    <MicrophoneFilled aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <Microphone aria-hidden="true" className="h-4 w-4" />
                  )}
                </button>
              )}
              {busy ? (
                <button
                  type="button"
                  onClick={() => cancelRequest("stop")}
                  aria-label={t.stop}
                  title={t.stop}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-white transition hover:opacity-90"
                >
                  <StopFilledAlt aria-hidden="true" className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!canSend}
                  aria-label={t.send}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-white transition disabled:opacity-40"
                >
                  <Send
                    aria-hidden="true"
                    className="h-4 w-4 rtl:-scale-x-100"
                  />
                </button>
              )}
            </div>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-muted">
              {canListen && (
                <>
                  <label htmlFor="chat-voice-lang" className="sr-only">
                    {t.voiceLang}
                  </label>
                  <select
                    id="chat-voice-lang"
                    value={micLang}
                    title={t.voiceLang}
                    disabled={listening}
                    onChange={(e) => {
                      setMicLang(e.target.value);
                      try {
                        localStorage.setItem(
                          `${VOICE_LANG_KEY}-${locale}`,
                          e.target.value,
                        );
                      } catch {
                        /* not remembered, still used for this visit */
                      }
                    }}
                    className="max-w-[7.5rem] shrink-0 rounded-md border border-line bg-bg px-1.5 py-0.5 text-[11px] text-text"
                  >
                    {VOICE_LANGS.map((v) => (
                      <option
                        key={v.code}
                        value={v.code}
                        lang={v.code.slice(0, 2)}
                      >
                        🎙 {v.label}
                      </option>
                    ))}
                  </select>
                </>
              )}
              <p className="min-w-0 flex-1 text-center">
                {left <= 100 ? (
                  <span id="chat-left" aria-live="polite">
                    {t.left(left)}
                  </span>
                ) : (
                  t.note
                )}
              </p>
            </div>
          </form>
          </div>
        </section>
      )}
      {open && max && <div aria-hidden="true" className="fixed inset-0 z-[94] bg-bg/70 backdrop-blur-sm print:hidden" />}
    </>
  );
}
