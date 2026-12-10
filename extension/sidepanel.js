const APP = "https://mohammed-rifaque.vercel.app";
const frame = document.getElementById("app");
const note = document.getElementById("note");
let ready = false;
let queued = null;

frame.src = `${APP}/ai`;
document.getElementById("tab").href = `${APP}/ai`;
document.getElementById("reload").onclick = () => {
  ready = false;
  frame.src = `${APP}/ai`;
};

const say = (text) => {
  note.textContent = text;
  if (text) setTimeout(() => note.textContent === text && (note.textContent = ""), 6000);
};

// The app says when it is ready; pages are only ever posted to the app's own origin.
function deliver(page) {
  if (!page?.text) return say(page ? "This page couldn't be read." : "");
  if (!ready) {
    queued = page;
    return say("Waiting for Rifaq.ai… sign in with Open in tab if it doesn't load.");
  }
  frame.contentWindow.postMessage({ rifaqPage: page }, APP);
  say("Attached. Type your question and send.");
}
addEventListener("message", (e) => {
  if (e.origin !== APP || e.source !== frame.contentWindow || !e.data?.rifaqReady) return;
  ready = true;
  if (queued) deliver(queued);
  queued = null;
});

// From the right-click menu (set by the background worker).
async function takePending() {
  const { pending } = await chrome.storage.session.get("pending");
  if (!pending || Date.now() - pending.at > 60000) return;
  await chrome.storage.session.remove("pending");
  deliver(pending);
}
chrome.storage.session.onChanged.addListener((c) => c.pending?.newValue && takePending());
takePending();

const grab = () => ({ title: document.title, url: location.href, text: (String(getSelection() ?? "").trim() || document.body.innerText).slice(0, 140000) });

document.getElementById("add").onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return say("No page to read.");
  const read = () => chrome.scripting.executeScript({ target: { tabId: tab.id }, func: grab }).then(([r]) => r?.result);
  try {
    deliver(await read());
  } catch {
    // No access to this site yet: ask for it (this site only), then try once more.
    try {
      const origin = new URL(tab.url ?? "").origin;
      if (!/^https?:/.test(origin) || !(await chrome.permissions.request({ origins: [`${origin}/*`] }))) return say("This page can't be read.");
      deliver(await read());
    } catch {
      say("This page can't be read.");
    }
  }
};
