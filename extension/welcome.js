// Shown once, before anything is recorded: the Chrome Web Store asks for a clear
// yes inside the extension, not only in the listing or the privacy policy.
const q = new URLSearchParams(location.search);
const show = () => {
  document.getElementById("ask").hidden = true;
  document.getElementById("start").hidden = false;
  document.getElementById("start").focus();
};
chrome.storage.local.get("agreed").then(({ agreed }) => { if (agreed) show(); });
document.getElementById("agree").onclick = async () => {
  await chrome.storage.local.set({ agreed: new Date().toISOString() });
  // An agent was opening a page when this came up, so go on with that.
  if (q.get("url")) location.replace("setup.html?" + q);
  else show();
};
