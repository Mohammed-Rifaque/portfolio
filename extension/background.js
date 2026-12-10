// Rifaq.ai extension: the toolbar button opens the side panel; the right-click menu sends the
// page or the selected text to it. Nothing is read from a page until you ask.
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  chrome.contextMenus.create({ id: "page", title: "Ask Rifaq.ai about this page", contexts: ["page"] });
  chrome.contextMenus.create({ id: "selection", title: "Ask Rifaq.ai about “%s”", contexts: ["selection"] });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id) return;
  chrome.sidePanel.open({ tabId: tab.id }); // must happen during the click
  const send = (page) => chrome.storage.session.set({ pending: { ...page, at: Date.now() } });
  if (info.menuItemId === "selection" && info.selectionText) {
    send({ title: `Selection from ${tab.title ?? "page"}`, url: tab.url ?? "", text: info.selectionText });
    return;
  }
  chrome.scripting
    .executeScript({ target: { tabId: tab.id }, func: () => ({ title: document.title, url: location.href, text: document.body.innerText.slice(0, 140000) }) })
    .then(([r]) => r?.result && send(r.result))
    .catch(() => send({ title: "Couldn't read this page", url: tab.url ?? "", text: "" }));
});
