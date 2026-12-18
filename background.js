chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "checkSponsor",
    title: "Check sponsor licence for \"%s\"",
    contexts: ["selection"]
  });
});

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId !== "checkSponsor" || !info.selectionText) return;
  const q = encodeURIComponent(info.selectionText.trim());
  chrome.windows.create({
    url: chrome.runtime.getURL(`popup.html?q=${q}`),
    type: "popup",
    width: 480,
    height: 640
  });
});
