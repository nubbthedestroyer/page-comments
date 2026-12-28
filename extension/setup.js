const q = new URLSearchParams(location.search);
const url = q.get("url");
document.getElementById("url").textContent = url;
const go = async () => {
  // The name is kept either way, for when they click the icon.
  await chrome.runtime.sendMessage({ type: "tie", name: q.get("name") });
  if (/^https?:\/\//.test(url)) location.replace(url);
};
document.getElementById("allow").onclick = async () => { await chrome.permissions.request({ origins: ["<all_urls>"] }); go(); };
document.getElementById("skip").onclick = go;
