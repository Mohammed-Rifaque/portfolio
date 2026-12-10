import "server-only";
import type { PortfolioContent } from "@/lib/content";
import { formatMonth, ui, type Locale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";

/**
 * Offline answers for the chat when Gemini can't be used (no key, quota, timeout, outage).
 * Deterministic keyword/intent matching over the published portfolio content only: every fact
 * in a reply comes from Contentful (or the site's own interface text), never from a template.
 */

type Intent =
  | "contact"
  | "resume"
  | "availability"
  | "location"
  | "experience"
  | "skills"
  | "projects"
  | "who"
  | "greet"
  | "thanks"
  | "how"
  | "personal"
  | "bye"
  | "bot"
  | "help";

// ASCII keywords match at word starts; other scripts match as substrings.
const KEYWORDS: Record<Intent, string[]> = {
  contact: ["contact", "rabta", "raabta", "sampark", "reach", "email", "e-mail", "mail", "hire", "linkedin", "github", "in touch", "connect", "message you",
    "تواصل", "اتصال", "بريد", "ايميل", "إيميل", "लिंक्डइन", "संपर्क", "ईमेल", "رابطہ", "ای میل", "தொடர்பு", "மின்னஞ்சல்", "ഈമെയിൽ", "ഇമെയിൽ", "ബന്ധപ്പെ", "ಸಂಪರ್ಕ", "ಇಮೇಲ್"],
  resume: ["resume", "résumé", "cv", "curriculum",
    "السيرة", "سيرة", "रिज्यूमे", "रेज़्यूमे", "बायोडाटा", "سی وی", "ریزیوم", "ரெஸ்யூம்", "சுயவிவர", "റെസ്യൂമെ", "ബയോഡാറ്റ", "ರೆಸ್ಯೂಮೆ", "ಸ್ವವಿವರ"],
  availability: ["available", "availability", "open to", "looking for", "hiring", "notice", "join", "opportunit", "freelance", "new role",
    "متاح", "متوفر", "فرص", "उपलब्ध", "मौक", "دستیاب", "கிடைக்", "வாய்ப்பு", "ലഭ്യ", "അവസര", "ಲಭ್ಯ", "ಅವಕಾಶ"],
  location: ["where are you", "where do you live", "based", "location", "located", "live in", "city", "country", "relocat",
    "أين", "مقيم", "تعيش", "कहाँ", "कहां", "کہاں", "எங்கே", "எங்கு", "എവിടെ", "ಎಲ್ಲಿ"],
  experience: ["experience", "tajurba", "tajruba", "anubhav", "naukri", "worked", "work history", "job", "career", "compan", "employer", "years", "background", "role",
    "خبر", "وظيف", "شركة", "شركات", "عملت", "अनुभव", "नौकरी", "कंपनी", "تجربہ", "ملازمت", "کمپنی", "அனுபவ", "வேலை", "நிறுவன", "അനുഭവ", "ജോലി", "കമ്പനി", "ಅನುಭವ", "ಕೆಲಸ", "ಕಂಪನಿ"],
  skills: ["skill", "stack", "tech", "tool", "language", "framework", "library", "libraries", "expertise", "good at", "strength",
    "مهار", "تقني", "تقنيات", "أدوات", "कौशल", "स्टैक", "तकनीक", "مہارت", "ٹیک", "اسٹیک", "திறன்", "தொழில்நுட்ப", "ஸ்டாக்", "കഴിവ്", "സ്റ്റാക്ക്", "സാങ്കേതിക", "ಕೌಶಲ", "ಸ್ಟ್ಯಾಕ್", "ತಂತ್ರಜ್ಞಾನ"],
  projects: ["project", "kaam dikhao", "kya banaya", "built", "build", "portfolio", "work", "case stud", "app", "website", "client",
    "مشروع", "مشاريع", "أعمال", "प्रोजेक्ट", "परियोजना", "پروجیکٹ", "پراجیکٹ", "منصوب", "ப்ராஜெக்ட்", "திட்ட", "പ്രോജക്റ്റ", "പദ്ധതി", "ಪ್ರಾಜೆಕ್ಟ್", "ಯೋಜನೆ"],
  who: ["who are you", "aap kaun", "ap kaun", "kaun ho", "kon ho", "apne bare", "apne baare", "tum kaun", "about you", "yourself", "introduce", "your name", "who is", "tell me about you",
    "من أنت", "من انت", "عرّف", "عرف بنفسك", "कौन", "अपने बारे", "آپ کون", "اپنے بارے", "யார்", "உங்களைப் பற்றி", "ആരാണ്", "നിങ്ങളെക്കുറിച്ച്", "ಯಾರು", "ನಿಮ್ಮ ಬಗ್ಗೆ"],
  greet: ["hi", "hello", "hey", "salam", "assalam", "namaste", "adaab", "good morning", "good evening",
    "مرحبا", "السلام", "أهلا", "اهلا", "नमस्ते", "हैलो", "سلام", "வணக்கம்", "നമസ്കാരം", "ഹലോ", "ನಮಸ್ಕಾರ", "ಹಲೋ"],
  thanks: ["thank", "thanks", "thx", "shukriya", "shukria", "dhanyavad", "شكر", "धन्यवाद", "शुक्रिया", "شکریہ", "நன்றி", "നന്ദി", "ಧನ್ಯವಾದ"],
  // Personal details that the portfolio doesn't publish: declined politely, every time.
  personal: ["how old", "your age", "age?", "birthday", "date of birth", "dob", "born in", "when were you born", "married", "wife", "girlfriend", "boyfriend", "family", "religion", "salary", "ctc", "expected pay", "phone number", "your number", "mobile number", "whatsapp", "home address", "where exactly", "your address", "height", "weight", "umar", "umr", "shaadi", "tankhwah",
    "عمرك", "كم عمر", "متزوج", "راتب", "رقم هاتف", "عنوانك", "उम्र", "शादी", "सैलरी", "वेतन", "फोन नंबर", "पता", "عمر", "شادی", "تنخواہ", "فون نمبر", "پتہ", "வயது", "திருமண", "சம்பள", "தொலைபேசி", "முகவரி", "വയസ്", "പ്രായം", "വിവാഹ", "ശമ്പള", "ഫോൺ നമ്പർ", "വിലാസം", "ವಯಸ್ಸು", "ಮದುವೆ", "ಸಂಬಳ", "ಫೋನ್ ಸಂಖ್ಯೆ", "ವಿಳಾಸ"],
  // Small talk: answered briefly, then steered back to the portfolio.
  how: ["how are you", "kaise ho", "kese ho", "kaisay ho", "kya haal", "kia haal", "how r u", "how are u", "how's it going", "hows it going", "how is it going", "what's up", "whats up", "how do you do",
    "كيف حالك", "كيفك", "कैसे हो", "कैसे हैं", "क्या हाल", "کیسے ہیں", "کیا حال", "எப்படி இருக்க", "സുഖമാണോ", "എങ്ങനെയുണ്ട്", "ಹೇಗಿದ್ದೀ"],
  bye: ["bye", "goodbye", "good bye", "see you", "see ya", "good night", "cya", "take care",
    "مع السلامة", "وداعا", "अलविदा", "फिर मिलते", "خدا حافظ", "اللہ حافظ", "போய் வருக", "விடைபெறு", "ബൈ", "പിന്നെ കാണാം", "ವಿದಾಯ", "ಮತ್ತೆ ಸಿಗೋಣ"],
  bot: ["are you a bot", "are you ai", "are you an ai", "are you real", "are you human", "are you a robot", "chatgpt", "are you a person",
    "هل أنت روبوت", "هل انت روبوت", "हो बॉट", "क्या आप इंसान", "کیا آپ بوٹ", "நீங்கள் ரோபோ", "റോബോട്ട്", "ರೋಬೋಟ್"],
  help: ["help", "what can you do", "what can i ask", "what should i ask", "options", "menu", "joke",
    "مساعدة", "ساعدني", "मदद", "مدد", "உதவி", "സഹായ", "ಸಹಾಯ"],
};
const ORDER: Intent[] = ["personal", "contact", "resume", "availability", "location", "experience", "skills", "projects", "bot", "who", "how", "thanks", "bye", "help", "greet"];
// One- to three-word reactions ("ok", "cool", "lol") get a friendly nudge rather than "not sure what you mean".
const ACK = ["ok", "okay", "k", "cool", "nice", "great", "awesome", "lol", "haha", "hmm", "wow", "fine", "sure", "yes", "no", "yeah", "nope", "👍", "😂", "🙂",
  "تمام", "حسنا", "ठीक", "अच्छा", "اچھا", "ٹھیک", "சரி", "ശരി", "ಸರಿ"];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function hits(q: string, kw: string) {
  return /^[\x00-\x7f]+$/.test(kw) ? new RegExp(`(^|[^a-z0-9])${escape(kw)}`, "i").test(q) : q.includes(kw);
}

/** Language of the reply: the script the visitor typed in, else the page language. */
export function replyLocale(text: string, page: Locale): Locale {
  if (/[؀-ۿ]/.test(text)) return /[ٹڈڑںےۓہھگچپژک]/.test(text) || page === "ur" ? "ur" : "ar";
  if (/[ऀ-ॿ]/.test(text)) return "hi";
  if (/[஀-௿]/.test(text)) return "ta";
  if (/[ഀ-ൿ]/.test(text)) return "ml";
  if (/[ಀ-೿]/.test(text)) return "kn";
  // Latin script on a non-English page is usually romanized (Roman Urdu, Hinglish…) or a visitor who
  // picked that language anyway: answer in the language they chose.
  return page;
}

type Words = {
  greet: string;
  who: (name: string, title: string, location: string) => string;
  experience: string;
  job: (role: string, company: string) => string;
  skills: string;
  projects: string;
  page: string;
  tech: string;
  contact: (email: string) => string;
  form: string;
  resume: string;
  resumeNone: string;
  location: (place: string) => string;
  usedIn: (skill: string) => string;
  thanks: string;
  unknown: (email: string) => string;
  unclear: string;
  how: string;
  personal: (email: string) => string;
  bye: string;
  bot: (name: string) => string;
  ack: string;
  nudge: string;
  yes: string;
  no: string;
};

const W: Record<Locale, Words> = {
  en: {
    greet: "Hi! Ask me about my experience, skills, projects, resume or how to get in touch.",
    who: (n, t, l) => `I'm ${n}, ${t}${l ? `, based in ${l}` : ""}.`,
    experience: "Where I've worked:",
    job: (r, c) => `${r} at ${c}`,
    skills: "What I work with:",
    projects: "Some of my projects:",
    page: "More",
    tech: "Stack",
    contact: (e) => `The quickest way to reach me is email: ${e}`,
    form: "You can also use the contact form at the bottom of this page.",
    resume: "You can view or download my resume here:",
    resumeNone: "My resume is under the Resume button at the top of the page.",
    location: (p) => `I'm based in ${p}.`,
    usedIn: (s) => `Yes, ${s} is part of my toolkit. Where I've used it:`,
    thanks: "You're welcome! Anything else you'd like to know?",
    unknown: (e) => `I can tell you about my experience, skills, projects and resume, or how to reach me. For anything else, email me at ${e}.`,
    unclear: "Not sure what you mean. Try asking:\n- What projects have you built?\n- What's your tech stack?\n- How much experience do you have?\n- How can I contact you?",
    how: "I'm doing well, thanks for asking! What would you like to know about my work?",
    personal: (e) => `I keep personal details like age, family, address, phone number or salary private. Happy to talk about my work, skills and projects, or email me at ${e}.`,
    bye: "Thanks for stopping by! Email me any time.",
    bot: (n) => `I'm Rifaq.ai, an assistant that answers from ${n}'s portfolio.`,
    ack: "Great! Want to see my projects or my tech stack?",
    nudge: "Now, want to hear about my projects or my tech stack?",
    yes: "Yes",
    no: "No",
  },
  ar: {
    greet: "مرحبًا! اسألني عن خبراتي أو مهاراتي أو مشاريعي أو سيرتي الذاتية أو طريقة التواصل معي.",
    who: (n, t, l) => `أنا ${n}، ${t}${l ? `، مقيم في ${l}` : ""}.`,
    experience: "الأماكن التي عملت فيها:",
    job: (r, c) => `${r} في ${c}`,
    skills: "التقنيات التي أعمل بها:",
    projects: "بعض مشاريعي:",
    page: "المزيد",
    tech: "التقنيات",
    contact: (e) => `أسرع طريقة للتواصل معي هي البريد الإلكتروني: ${e}`,
    form: "يمكنك أيضًا استخدام نموذج التواصل في أسفل هذه الصفحة.",
    resume: "يمكنك عرض سيرتي الذاتية أو تنزيلها من هنا:",
    resumeNone: "سيرتي الذاتية متاحة من زر «السيرة الذاتية» أعلى الصفحة.",
    location: (p) => `أنا مقيم في ${p}.`,
    usedIn: (s) => `نعم، ${s} من الأدوات التي أعمل بها. استخدمتها في:`,
    thanks: "على الرحب والسعة! هل تودّ معرفة شيء آخر؟",
    unknown: (e) => `يمكنني إخبارك عن خبراتي ومهاراتي ومشاريعي وسيرتي الذاتية وطريقة التواصل معي. لأي شيء آخر راسلني على ${e}.`,
    unclear: "لم أفهم قصدك تمامًا. جرّب أن تسأل:\n- ما المشاريع التي بنيتها؟\n- ما التقنيات التي تستخدمها؟\n- كم سنة خبرتك؟\n- كيف أتواصل معك؟",
    how: "أنا بخير، شكرًا لسؤالك! ماذا تودّ أن تعرف عن عملي؟",
    personal: (e) => `أحتفظ بالتفاصيل الشخصية مثل العمر والعائلة والعنوان ورقم الهاتف والراتب لنفسي. يسعدني الحديث عن عملي ومهاراتي ومشاريعي، أو راسلني على ${e}.`,
    bye: "شكرًا لزيارتك! راسلني في أي وقت.",
    bot: (n) => `أنا Rifaq.ai، مساعد يجيب من ملف ${n} المهني.`,
    ack: "رائع! هل تودّ الاطلاع على مشاريعي أو التقنيات التي أستخدمها؟",
    nudge: "والآن، هل تودّ معرفة مشاريعي أو التقنيات التي أستخدمها؟",
    yes: "نعم",
    no: "لا",
  },
  hi: {
    greet: "नमस्ते! मेरे अनुभव, कौशल, प्रोजेक्ट्स, रिज्यूमे या संपर्क के बारे में पूछें।",
    who: (n, t, l) => `मैं ${n} हूँ, ${t}${l ? `, ${l} में` : ""}।`,
    experience: "मैंने कहाँ काम किया है:",
    job: (r, c) => `${c} में ${r}`,
    skills: "मैं इनके साथ काम करता हूँ:",
    projects: "मेरे कुछ प्रोजेक्ट्स:",
    page: "और जानें",
    tech: "तकनीक",
    contact: (e) => `मुझसे संपर्क का सबसे तेज़ तरीका ईमेल है: ${e}`,
    form: "आप इस पेज के नीचे दिए संपर्क फ़ॉर्म का भी उपयोग कर सकते हैं।",
    resume: "मेरा रिज्यूमे यहाँ देखें या डाउनलोड करें:",
    resumeNone: "मेरा रिज्यूमे पेज के ऊपर Resume बटन में है।",
    location: (p) => `मैं ${p} में रहता हूँ।`,
    usedIn: (s) => `हाँ, ${s} मेरे टूलकिट का हिस्सा है। मैंने इसका उपयोग यहाँ किया है:`,
    thanks: "आपका स्वागत है! और कुछ जानना चाहेंगे?",
    unknown: (e) => `मैं अपने अनुभव, कौशल, प्रोजेक्ट्स, रिज्यूमे और संपर्क के बारे में बता सकता हूँ। बाकी किसी बात के लिए मुझे ${e} पर ईमेल करें।`,
    unclear: "मैं ठीक से समझ नहीं पाया। ऐसे पूछकर देखें:\n- आपने कौन से प्रोजेक्ट बनाए हैं?\n- आपका टेक स्टैक क्या है?\n- आपके पास कितना अनुभव है?\n- आपसे संपर्क कैसे करूँ?",
    how: "मैं ठीक हूँ, पूछने के लिए धन्यवाद! मेरे काम के बारे में क्या जानना चाहेंगे?",
    personal: (e) => `उम्र, परिवार, पता, फ़ोन नंबर या सैलरी जैसी निजी जानकारी मैं साझा नहीं करता। मेरे काम, कौशल और प्रोजेक्ट्स के बारे में पूछें, या ${e} पर ईमेल करें।`,
    bye: "आने के लिए धन्यवाद! कभी भी ईमेल करें।",
    bot: (n) => `मैं Rifaq.ai हूँ, ${n} के पोर्टफोलियो से जवाब देने वाला सहायक।`,
    ack: "बढ़िया! मेरे प्रोजेक्ट्स या टेक स्टैक देखना चाहेंगे?",
    nudge: "अब, मेरे प्रोजेक्ट्स या टेक स्टैक के बारे में जानना चाहेंगे?",
    yes: "हाँ",
    no: "नहीं",
  },
  ur: {
    greet: "السلام علیکم! میرے تجربے، مہارتوں، پروجیکٹس، ریزیوم یا رابطے کے بارے میں پوچھیں۔",
    who: (n, t, l) => `میں ${n} ہوں، ${t}${l ? `، ${l} میں مقیم` : ""}۔`,
    experience: "میں نے کہاں کام کیا ہے:",
    job: (r, c) => `${c} میں ${r}`,
    skills: "میں ان کے ساتھ کام کرتا ہوں:",
    projects: "میرے چند پروجیکٹس:",
    page: "مزید",
    tech: "ٹیکنالوجی",
    contact: (e) => `مجھ سے رابطے کا تیز ترین طریقہ ای میل ہے: ${e}`,
    form: "آپ اس صفحے کے نیچے رابطہ فارم بھی استعمال کر سکتے ہیں۔",
    resume: "میرا ریزیوم یہاں دیکھیں یا ڈاؤن لوڈ کریں:",
    resumeNone: "میرا ریزیوم صفحے کے اوپر Resume بٹن میں ہے۔",
    location: (p) => `میں ${p} میں مقیم ہوں۔`,
    usedIn: (s) => `جی ہاں، ${s} میرے کام کا حصہ ہے۔ میں نے اسے یہاں استعمال کیا:`,
    thanks: "خوش آمدید! کچھ اور جاننا چاہیں گے؟",
    unknown: (e) => `میں اپنے تجربے، مہارتوں، پروجیکٹس، ریزیوم اور رابطے کے بارے میں بتا سکتا ہوں۔ کسی اور بات کے لیے ${e} پر ای میل کریں۔`,
    unclear: "میں ٹھیک سے سمجھ نہیں سکا۔ یوں پوچھ کر دیکھیں:\n- آپ نے کون سے پروجیکٹس بنائے ہیں؟\n- آپ کا ٹیک اسٹیک کیا ہے؟\n- آپ کا کتنا تجربہ ہے؟\n- آپ سے رابطہ کیسے کروں؟",
    how: "میں ٹھیک ہوں، پوچھنے کا شکریہ! میرے کام کے بارے میں کیا جاننا چاہیں گے؟",
    personal: (e) => `عمر، خاندان، پتہ، فون نمبر یا تنخواہ جیسی ذاتی معلومات میں نجی رکھتا ہوں۔ میرے کام، مہارتوں اور پروجیکٹس کے بارے میں پوچھیں، یا ${e} پر ای میل کریں۔`,
    bye: "آنے کا شکریہ! کبھی بھی ای میل کریں۔",
    bot: (n) => `میں Rifaq.ai ہوں، ${n} کے پورٹ فولیو سے جواب دینے والا معاون۔`,
    ack: "بہت خوب! میرے پروجیکٹس یا ٹیک اسٹیک دیکھنا چاہیں گے؟",
    nudge: "اب، میرے پروجیکٹس یا ٹیک اسٹیک کے بارے میں جاننا چاہیں گے؟",
    yes: "جی ہاں",
    no: "نہیں",
  },
  ta: {
    greet: "வணக்கம்! என் அனுபவம், திறன்கள், ப்ராஜெக்ட்கள், ரெஸ்யூம் அல்லது தொடர்பு பற்றி கேளுங்கள்.",
    who: (n, t, l) => `நான் ${n}, ${t}${l ? `, ${l}` : ""}.`,
    experience: "நான் பணியாற்றிய இடங்கள்:",
    job: (r, c) => `${c} - ${r}`,
    skills: "நான் பயன்படுத்தும் தொழில்நுட்பங்கள்:",
    projects: "என் சில ப்ராஜெக்ட்கள்:",
    page: "மேலும்",
    tech: "தொழில்நுட்பம்",
    contact: (e) => `என்னைத் தொடர்புகொள்ள விரைவான வழி மின்னஞ்சல்: ${e}`,
    form: "இந்தப் பக்கத்தின் கீழே உள்ள தொடர்பு படிவத்தையும் பயன்படுத்தலாம்.",
    resume: "என் ரெஸ்யூமை இங்கே பார்க்கலாம் அல்லது பதிவிறக்கலாம்:",
    resumeNone: "என் ரெஸ்யூம் பக்கத்தின் மேலே உள்ள Resume பொத்தானில் உள்ளது.",
    location: (p) => `நான் ${p}-இல் இருக்கிறேன்.`,
    usedIn: (s) => `ஆம், ${s} என் கருவிகளில் ஒன்று. இதைப் பயன்படுத்திய இடங்கள்:`,
    thanks: "நன்றி! வேறு ஏதாவது தெரிந்துகொள்ள வேண்டுமா?",
    unknown: (e) => `என் அனுபவம், திறன்கள், ப்ராஜெக்ட்கள், ரெஸ்யூம், தொடர்பு பற்றி சொல்ல முடியும். மற்றவற்றுக்கு ${e} என்ற முகவரிக்கு மின்னஞ்சல் அனுப்புங்கள்.`,
    unclear: "நீங்கள் என்ன கேட்கிறீர்கள் என்று புரியவில்லை. இப்படிக் கேட்டுப் பாருங்கள்:\n- நீங்கள் என்ன ப்ராஜெக்ட்கள் செய்திருக்கிறீர்கள்?\n- உங்கள் டெக் ஸ்டாக் என்ன?\n- உங்களுக்கு எவ்வளவு அனுபவம் உள்ளது?\n- உங்களை எப்படித் தொடர்பு கொள்வது?",
    how: "நான் நன்றாக இருக்கிறேன், கேட்டதற்கு நன்றி! என் வேலையைப் பற்றி என்ன தெரிந்துகொள்ள வேண்டும்?",
    personal: (e) => `வயது, குடும்பம், முகவரி, தொலைபேசி எண் அல்லது சம்பளம் போன்ற தனிப்பட்ட விவரங்களை நான் பகிர்வதில்லை. என் வேலை, திறன்கள், ப்ராஜெக்ட்கள் பற்றிக் கேளுங்கள், அல்லது ${e} க்கு மின்னஞ்சல் அனுப்புங்கள்.`,
    bye: "வந்ததற்கு நன்றி! எப்போது வேண்டுமானாலும் மின்னஞ்சல் அனுப்புங்கள்.",
    bot: (n) => `நான் Rifaq.ai, ${n} அவர்களின் போர்ட்ஃபோலியோவிலிருந்து பதில் சொல்லும் உதவியாளர்.`,
    ack: "அருமை! என் ப்ராஜெக்ட்கள் அல்லது டெக் ஸ்டாக்கைப் பார்க்க விரும்புகிறீர்களா?",
    nudge: "இப்போது, என் ப்ராஜெக்ட்கள் அல்லது டெக் ஸ்டாக் பற்றி தெரிந்துகொள்ள விரும்புகிறீர்களா?",
    yes: "ஆம்",
    no: "இல்லை",
  },
  ml: {
    greet: "നമസ്കാരം! എന്റെ അനുഭവം, കഴിവുകൾ, പ്രോജക്റ്റുകൾ, റെസ്യൂമെ, ബന്ധപ്പെടാനുള്ള വഴി എന്നിവയെക്കുറിച്ച് ചോദിക്കൂ.",
    who: (n, t, l) => `ഞാൻ ${n}, ${t}${l ? `, ${l}` : ""}.`,
    experience: "ഞാൻ ജോലി ചെയ്ത ഇടങ്ങൾ:",
    job: (r, c) => `${c} - ${r}`,
    skills: "ഞാൻ ഉപയോഗിക്കുന്ന സാങ്കേതികവിദ്യകൾ:",
    projects: "എന്റെ ചില പ്രോജക്റ്റുകൾ:",
    page: "കൂടുതൽ",
    tech: "സാങ്കേതികവിദ്യ",
    contact: (e) => `എന്നെ ബന്ധപ്പെടാനുള്ള ഏറ്റവും വേഗമേറിയ വഴി ഇമെയിൽ ആണ്: ${e}`,
    form: "ഈ പേജിന്റെ താഴെയുള്ള കോൺടാക്റ്റ് ഫോമും ഉപയോഗിക്കാം.",
    resume: "എന്റെ റെസ്യൂമെ ഇവിടെ കാണാം അല്ലെങ്കിൽ ഡൗൺലോഡ് ചെയ്യാം:",
    resumeNone: "എന്റെ റെസ്യൂമെ പേജിന്റെ മുകളിലുള്ള Resume ബട്ടണിൽ ഉണ്ട്.",
    location: (p) => `ഞാൻ ${p}-ൽ ആണ്.`,
    usedIn: (s) => `അതെ, ${s} ഞാൻ ഉപയോഗിക്കുന്ന ഒന്നാണ്. ഉപയോഗിച്ച ഇടങ്ങൾ:`,
    thanks: "സന്തോഷം! മറ്റെന്തെങ്കിലും അറിയണോ?",
    unknown: (e) => `എന്റെ അനുഭവം, കഴിവുകൾ, പ്രോജക്റ്റുകൾ, റെസ്യൂമെ, ബന്ധപ്പെടാനുള്ള വഴി എന്നിവയെക്കുറിച്ച് പറയാം. മറ്റു കാര്യങ്ങൾക്ക് ${e} എന്ന വിലാസത്തിൽ ഇമെയിൽ ചെയ്യൂ.`,
    unclear: "ചോദിച്ചത് വ്യക്തമായില്ല. ഇങ്ങനെ ചോദിച്ചു നോക്കൂ:\n- ഏതൊക്കെ പ്രോജക്റ്റുകൾ ചെയ്തിട്ടുണ്ട്?\n- നിങ്ങളുടെ ടെക് സ്റ്റാക്ക് എന്താണ്?\n- എത്ര വർഷത്തെ അനുഭവമുണ്ട്?\n- നിങ്ങളെ എങ്ങനെ ബന്ധപ്പെടാം?",
    how: "സുഖമാണ്, ചോദിച്ചതിന് നന്ദി! എന്റെ ജോലിയെക്കുറിച്ച് എന്താണ് അറിയേണ്ടത്?",
    personal: (e) => `പ്രായം, കുടുംബം, വിലാസം, ഫോൺ നമ്പർ, ശമ്പളം പോലുള്ള വ്യക്തിപരമായ വിവരങ്ങൾ ഞാൻ പങ്കുവയ്ക്കാറില്ല. എന്റെ ജോലി, കഴിവുകൾ, പ്രോജക്റ്റുകൾ എന്നിവയെക്കുറിച്ച് ചോദിക്കൂ, അല്ലെങ്കിൽ ${e} ലേക്ക് ഇമെയിൽ ചെയ്യൂ.`,
    bye: "വന്നതിന് നന്ദി! എപ്പോൾ വേണമെങ്കിലും ഇമെയിൽ ചെയ്യൂ.",
    bot: (n) => `ഞാൻ Rifaq.ai, ${n}-ന്റെ പോർട്ട്ഫോളിയോയിൽ നിന്ന് മറുപടി നൽകുന്ന സഹായി.`,
    ack: "നന്നായി! എന്റെ പ്രോജക്റ്റുകളോ ടെക് സ്റ്റാക്കോ കാണണോ?",
    nudge: "ഇനി, എന്റെ പ്രോജക്റ്റുകളെക്കുറിച്ചോ ടെക് സ്റ്റാക്കിനെക്കുറിച്ചോ അറിയണോ?",
    yes: "അതെ",
    no: "അല്ല",
  },
  kn: {
    greet: "ನಮಸ್ಕಾರ! ನನ್ನ ಅನುಭವ, ಕೌಶಲಗಳು, ಪ್ರಾಜೆಕ್ಟ್‌ಗಳು, ರೆಸ್ಯೂಮೆ ಅಥವಾ ಸಂಪರ್ಕದ ಬಗ್ಗೆ ಕೇಳಿ.",
    who: (n, t, l) => `ನಾನು ${n}, ${t}${l ? `, ${l}` : ""}.`,
    experience: "ನಾನು ಕೆಲಸ ಮಾಡಿದ ಸ್ಥಳಗಳು:",
    job: (r, c) => `${c} - ${r}`,
    skills: "ನಾನು ಬಳಸುವ ತಂತ್ರಜ್ಞಾನಗಳು:",
    projects: "ನನ್ನ ಕೆಲವು ಪ್ರಾಜೆಕ್ಟ್‌ಗಳು:",
    page: "ಇನ್ನಷ್ಟು",
    tech: "ತಂತ್ರಜ್ಞಾನ",
    contact: (e) => `ನನ್ನನ್ನು ಸಂಪರ್ಕಿಸಲು ವೇಗವಾದ ಮಾರ್ಗ ಇಮೇಲ್: ${e}`,
    form: "ಈ ಪುಟದ ಕೆಳಗಿನ ಸಂಪರ್ಕ ಫಾರ್ಮ್ ಅನ್ನೂ ಬಳಸಬಹುದು.",
    resume: "ನನ್ನ ರೆಸ್ಯೂಮೆಯನ್ನು ಇಲ್ಲಿ ನೋಡಿ ಅಥವಾ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ:",
    resumeNone: "ನನ್ನ ರೆಸ್ಯೂಮೆ ಪುಟದ ಮೇಲಿನ Resume ಬಟನ್‌ನಲ್ಲಿದೆ.",
    location: (p) => `ನಾನು ${p}ನಲ್ಲಿದ್ದೇನೆ.`,
    usedIn: (s) => `ಹೌದು, ${s} ನನ್ನ ಕೆಲಸದ ಭಾಗ. ಬಳಸಿದ ಸ್ಥಳಗಳು:`,
    thanks: "ಸ್ವಾಗತ! ಇನ್ನೇನಾದರೂ ತಿಳಿಯಬೇಕೇ?",
    unknown: (e) => `ನನ್ನ ಅನುಭವ, ಕೌಶಲಗಳು, ಪ್ರಾಜೆಕ್ಟ್‌ಗಳು, ರೆಸ್ಯೂಮೆ ಮತ್ತು ಸಂಪರ್ಕದ ಬಗ್ಗೆ ಹೇಳಬಲ್ಲೆ. ಬೇರೆ ವಿಷಯಗಳಿಗೆ ${e} ಗೆ ಇಮೇಲ್ ಮಾಡಿ.`,
    unclear: "ನೀವು ಏನು ಕೇಳುತ್ತಿದ್ದೀರಿ ಎಂದು ಸ್ಪಷ್ಟವಾಗಲಿಲ್ಲ. ಹೀಗೆ ಕೇಳಿ ನೋಡಿ:\n- ನೀವು ಯಾವ ಪ್ರಾಜೆಕ್ಟ್‌ಗಳನ್ನು ಮಾಡಿದ್ದೀರಿ?\n- ನಿಮ್ಮ ಟೆಕ್ ಸ್ಟ್ಯಾಕ್ ಯಾವುದು?\n- ನಿಮಗೆ ಎಷ್ಟು ಅನುಭವವಿದೆ?\n- ನಿಮ್ಮನ್ನು ಹೇಗೆ ಸಂಪರ್ಕಿಸುವುದು?",
    how: "ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ, ಕೇಳಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ! ನನ್ನ ಕೆಲಸದ ಬಗ್ಗೆ ಏನು ತಿಳಿಯಬೇಕು?",
    personal: (e) => `ವಯಸ್ಸು, ಕುಟುಂಬ, ವಿಳಾಸ, ಫೋನ್ ಸಂಖ್ಯೆ ಅಥವಾ ಸಂಬಳದಂತಹ ವೈಯಕ್ತಿಕ ವಿವರಗಳನ್ನು ನಾನು ಹಂಚಿಕೊಳ್ಳುವುದಿಲ್ಲ. ನನ್ನ ಕೆಲಸ, ಕೌಶಲಗಳು, ಪ್ರಾಜೆಕ್ಟ್‌ಗಳ ಬಗ್ಗೆ ಕೇಳಿ, ಅಥವಾ ${e} ಗೆ ಇಮೇಲ್ ಮಾಡಿ.`,
    bye: "ಭೇಟಿ ನೀಡಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ! ಯಾವಾಗ ಬೇಕಾದರೂ ಇಮೇಲ್ ಮಾಡಿ.",
    bot: (n) => `ನಾನು Rifaq.ai, ${n} ಅವರ ಪೋರ್ಟ್‌ಫೋಲಿಯೊದಿಂದ ಉತ್ತರಿಸುವ ಸಹಾಯಕ.`,
    ack: "ಸೂಪರ್! ನನ್ನ ಪ್ರಾಜೆಕ್ಟ್‌ಗಳು ಅಥವಾ ಟೆಕ್ ಸ್ಟ್ಯಾಕ್ ನೋಡಬೇಕೇ?",
    nudge: "ಈಗ, ನನ್ನ ಪ್ರಾಜೆಕ್ಟ್‌ಗಳು ಅಥವಾ ಟೆಕ್ ಸ್ಟ್ಯಾಕ್ ಬಗ್ಗೆ ತಿಳಿಯಬೇಕೇ?",
    yes: "ಹೌದು",
    no: "ಇಲ್ಲ",
  },
};

const firstSentences = (s: string, n = 2) => s.trim().split(/(?<=[.!?।۔])\s+/).slice(0, n).join(" ");

/** Too short or not a real question (e.g. "?", "tell", "2+2", "asdf"). */
function unclear(q: string) {
  const words = q.match(/[\p{L}]{2,}/gu) ?? [];
  return words.length < 2 || !/[\p{L}]/u.test(q) || /^[\d\s+\-*/=().?x]+$/.test(q.trim());
}

/**
 * A sum or a quick equation ("2+2", "what is 12*3", "2=2", "2+2=5"). Evaluated with a tiny parser
 * (numbers, + - * / ^ % and brackets), never eval. Returns null when the text isn't one.
 */
function arithmetic(q: string, w: Words): string | null {
  let e = q
    .toLowerCase()
    .replace(/[×xX](?=\s*[\d(])/g, "*")
    .replace(/÷/g, "/")
    // Spoken sums from the mic ("2 plus 2", "6 divided by 3").
    .replace(/\bplus\b/g, "+")
    .replace(/\bminus\b/g, "-")
    .replace(/\b(times|multiplied by|into)\b/g, "*")
    .replace(/\b(divided by|over)\b/g, "/")
    .replace(/\b(to the power of|power)\b/g, "^")
    .replace(/\b(equals?|is equal to)\b/g, "=")
    .replace(/\b(what('s| is)|whats|calculate|compute|solve|is it|please)\b/g, " ")
    .replace(/[?!]/g, "")
    .trim();
  if (!e || !/\d/.test(e) || !/^[\d\s+\-*/^%().,=]+$/.test(e) || e.length > 60) return null;
  e = e.replace(/,/g, "").replace(/=\s*$/, "");
  const parse = (src: string): number | null => {
    let i = 0;
    const ws = () => { while (src[i] === " ") i++; };
    const num = (): number | null => {
      ws();
      if (src[i] === "(") { i++; const v = add(); ws(); if (src[i++] !== ")") return null; return v; }
      if (src[i] === "-") { i++; const v = num(); return v === null ? null : -v; }
      const m = /^\d+(\.\d+)?/.exec(src.slice(i));
      if (!m) return null;
      i += m[0].length;
      return parseFloat(m[0]);
    };
    const pow = (): number | null => { const b = num(); ws(); if (b !== null && src[i] === "^") { i++; const x = pow(); return x === null ? null : b ** x; } return b; };
    const mul = (): number | null => {
      let v = pow();
      for (ws(); v !== null && /[*/%]/.test(src[i] ?? ""); ws()) {
        const op = src[i++]; const r = pow(); if (r === null) return null;
        v = op === "*" ? v * r : op === "/" ? v / r : v % r;
      }
      return v;
    };
    const add = (): number | null => {
      let v = mul();
      for (ws(); v !== null && /[+-]/.test(src[i] ?? ""); ws()) {
        const op = src[i++]; const r = mul(); if (r === null) return null;
        v = op === "+" ? v + r : v - r;
      }
      return v;
    };
    const v = add(); ws();
    return i === src.length ? v : null;
  };
  const fmt = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 1e10) / 1e10) : "∞");
  const tidy = (x: string) => x.replace(/\s+/g, "").replace(/([+\-*/^%=])/g, " $1 ").replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").replace(/ \* /g, " × ").replace(/ \/ /g, " ÷ ").trim();
  const sides = e.split("=");
  if (sides.length === 2 && sides[0].trim() && sides[1].trim()) {
    const [l, r] = sides.map(parse);
    if (l === null || r === null) return null;
    return l === r
      ? `${w.yes}, ${tidy(sides[0])} = ${tidy(sides[1])}. ${w.nudge}`
      : `${w.no}, ${tidy(sides[0])} = ${fmt(l)}. ${w.nudge}`;
  }
  if (sides.length !== 1) return null;
  const v = parse(e);
  if (v === null || !/[+\-*/^%]/.test(e.replace(/^-/, ""))) return null;
  return `${tidy(e)} = ${fmt(v)}. ${w.nudge}`;
}

/** Builds a reply to the visitor's last message from published content only. */
export function localAnswer(question: string, c: PortfolioContent, locale: Locale): string {
  const w = W[locale];
  const t = ui[locale];
  const p = c.profile;
  const q = question.toLowerCase().normalize("NFC");
  const link = (path: string) => `${SITE_URL}/${locale}${path}`;
  const period = (e: PortfolioContent["experiences"][number]) => {
    const from = formatMonth(e.startDate, locale);
    return from ? `${from} – ${e.endDate ? formatMonth(e.endDate, locale) : t.present}` : e.period;
  };
  const jobLine = (e: PortfolioContent["experiences"][number]) => `- ${w.job(e.role, e.company)} (${period(e)})`;
  const projectLine = (pr: PortfolioContent["projects"][number]) => `- ${pr.title}: ${firstSentences(pr.summary, 1)} ${link(`/projects/${pr.slug}`)}`;
  const contactBlock = () =>
    [p.email && w.contact(p.email), p.linkedin && `LinkedIn: ${p.linkedin}`, w.form].filter(Boolean).join("\n");

  // 0. A quick sum or equation gets the right answer, then a nudge back to the portfolio.
  const sum = arithmetic(question, w);
  if (sum) return sum;

  // 1. A specific project, company or technology named in the question wins.
  const project = c.projects.find((pr) => {
    const words = pr.title.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 3);
    return q.includes(pr.title.toLowerCase()) || (pr.client && q.includes(pr.client.toLowerCase())) || words.filter((x) => q.includes(x)).length >= 2;
  });
  if (project)
    return [
      `${project.title}${project.client ? ` (${project.client})` : ""}`,
      firstSentences(project.summary, 3),
      project.tags.length ? `${w.tech}: ${project.tags.join(", ")}` : "",
      project.url ? project.url : "",
      `${w.page}: ${link(`/projects/${project.slug}`)}`,
    ].filter(Boolean).join("\n");

  const job = c.experiences.find((e) => e.company && q.includes(e.company.toLowerCase().split(/\s+/)[0]));
  if (job && job.company.split(/\s+/)[0].length > 2)
    return [jobLine(job).slice(2), ...job.highlights.slice(0, 4).map((h) => `- ${h}`), job.technologies.length ? `${w.tech}: ${job.technologies.join(", ")}` : ""]
      .filter(Boolean)
      .join("\n");

  const allSkills = [...new Set([...c.skillGroups.flatMap((g) => g.skills), ...c.projects.flatMap((pr) => pr.tags), ...c.experiences.flatMap((e) => e.technologies)])];
  const skill = allSkills
    .filter((s) => s.length > 1 && hits(q, s.toLowerCase().replace(/\.js$/, "")))
    .sort((a, b) => b.length - a.length)[0];
  if (skill) {
    const base = skill.toLowerCase().replace(/\.js$/, "");
    const used = [
      ...c.experiences.filter((e) => e.technologies.some((x) => x.toLowerCase().includes(base))).map((e) => `- ${w.job(e.role, e.company)}`),
      ...c.projects.filter((pr) => pr.tags.some((x) => x.toLowerCase().includes(base))).map((pr) => `- ${pr.title} ${link(`/projects/${pr.slug}`)}`),
    ].slice(0, 5);
    if (used.length) return [w.usedIn(skill), ...used].join("\n");
  }

  // 2. Otherwise the best matching topic.
  let best: Intent | null = null;
  let score = 0;
  for (const intent of ORDER) {
    const s = KEYWORDS[intent].filter((k) => hits(q, k.toLowerCase())).length;
    if (s > score) {
      best = intent;
      score = s;
    }
  }

  switch (best) {
    case "contact":
      return contactBlock();
    case "resume": {
      const r = c.resumes[0];
      return r?.pdfUrl ? `${w.resume}\n${r.pdfUrl.startsWith("//") ? `https:${r.pdfUrl}` : r.pdfUrl}` : w.resumeNone;
    }
    case "availability":
      return [t.contact.text, p.email && `Email: ${p.email}`, p.linkedin && `LinkedIn: ${p.linkedin}`].filter(Boolean).join("\n");
    case "location":
      return p.location ? w.location(p.location) : contactBlock();
    case "experience":
      return [w.experience, ...c.experiences.map(jobLine)].join("\n");
    case "skills":
      return [w.skills, ...c.skillGroups.map((g) => `- ${g.name}: ${g.skills.join(", ")}`)].join("\n");
    case "projects":
      return [w.projects, ...c.projects.slice(0, 5).map(projectLine)].join("\n");
    case "who":
      return [w.who(p.name, p.title, p.location), firstSentences(p.about, 2)].filter(Boolean).join(" ");
    case "thanks":
      return w.thanks;
    case "greet":
    case "help":
      return w.greet;
    case "how":
      return w.how;
    case "personal":
      return w.personal(p.email);
    case "bye":
      return w.bye;
    case "bot":
      return w.bot(p.name.split(" ")[0] || p.name);
    default:
      if ((q.match(/\S+/g) ?? []).length <= 3 && ACK.some((a) => (q.match(/[^\s.!?,]+/gu) ?? ([] as string[])).includes(a))) return w.ack;
      // A word or two, a sum, a stray character: show what can be asked instead of a refusal.
      return unclear(q) ? w.unclear : w.unknown(p.email);
  }
}
