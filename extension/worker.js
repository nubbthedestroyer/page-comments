// Injects the picker, takes the pictures, and hands finished comments to the
// small program on this computer that saves them where coding agents read them.
const HOST = "com.desktopninjas.page_comments";
// Chrome can keep running an old copy of this file after an update, even through
// a restart, while the manifest and the page scripts are new. So this file says
// for itself which version it is. Keep it the same as in manifest.json. It was
// background.js before 1.7; the new name is what made Chrome drop that copy.
const VERSION = "1.9.0";

async function inject(tabId) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ["components.js"], world: "MAIN" });
  await chrome.scripting.executeScript({ target: { tabId }, files: ["picker.js"] });
}

async function openTabs(change) {
  const { open = [] } = await chrome.storage.session.get("open");
  const next = change ? change(new Set(open)) : new Set(open);
  if (change) await chrome.storage.session.set({ open: [...next] });
  if (change && ready && !next.size) setTimeout(() => load(ready), 0);
  return next;
}

async function badge(tabId, text) {
  await chrome.action.setBadgeText({ tabId, text }).catch(() => {});
}

chrome.action.onClicked.addListener(async (tab) => {
  try {
    await inject(tab.id); // a second click closes the toolbar, see picker.js
    await openTabs((s) => s.add(tab.id));
  } catch {
    // Chrome keeps extensions off its own pages and the Web Store.
    await badge(tab.id, "n/a");
  }
});

// The click's permission lasts while the tab stays on the same site, so the
// toolbar comes back by itself after a page load there.
chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (info.status !== "complete" || !(await openTabs()).has(tabId)) return;
  try {
    const [r] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => Boolean(globalThis.__pageComments),
    });
    if (!r.result) await inject(tabId);
  } catch {
    await openTabs((s) => (s.delete(tabId), s));
  }
});
chrome.tabs.onRemoved.addListener((tabId) => openTabs((s) => (s.delete(tabId), s)));

const toDataUrl = async (canvas) => {
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return "data:image/png;base64," + btoa(s);
};

async function capture(tab, rect, viewport) {
  const full = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
  const bmp = await createImageBitmap(await (await fetch(full)).blob());
  const k = bmp.width / viewport.width;
  const pad = 40;
  const x = Math.max(0, Math.floor((rect.x - pad) * k));
  const y = Math.max(0, Math.floor((rect.y - pad) * k));
  const w = Math.min(bmp.width - x, Math.ceil((rect.width + pad * 2) * k));
  const h = Math.min(bmp.height - y, Math.ceil((rect.height + pad * 2) * k));
  if (w <= 0 || h <= 0) return { full };
  const c = new OffscreenCanvas(w, h);
  c.getContext("2d").drawImage(bmp, x, y, w, h, 0, 0, w, h);
  return { full, crop: await toDataUrl(c) };
}

// What the toolbar needs to know when it opens.
async function hello(tab) {
  const { tabNames = {} } = await chrome.storage.session.get("tabNames");
  const known = await chrome.runtime.sendNativeMessage(HOST, { type: "names" }).catch(() => null);
  // The answer goes out first, because a reload cuts it off.
  setTimeout(() => renew(known?.version, known?.build), 500);
  return { version: VERSION, name: tabNames[tab.id], names: known?.names ?? [], waiting: known?.waiting ?? [], saved: known?.saved ?? [], beta: known?.beta ?? {}, folders: known?.folders };
}

// Loads what install.sh put on disk, once for each build, so that an extension
// loaded from some other folder doesn't reload for ever.
async function renew(onDisk, build) {
  if (!onDisk || fromStore()) return;
  const found = build ? `${onDisk} ${build}` : onDisk;
  const { renewed } = await chrome.storage.local.get("renewed");
  if (renewed === found || (!build && onDisk === VERSION)) return;
  if (!renewed && onDisk === VERSION) return chrome.storage.local.set({ renewed: found }); // just installed
  await load(found);
}
const fromStore = () => Boolean(chrome.runtime.getManifest().update_url);

// Reloads into the new version. That cuts off open toolbars, so it waits until
// the last one is closed.
let ready = null;
async function load(found) {
  ready = found;
  const open = await openTabs();
  if (open.size) {
    for (const tabId of open) {
      await badge(tabId, "new");
      await chrome.action.setTitle({ tabId, title: "A new version is ready. Close the comment toolbar to load it." }).catch(() => {});
    }
    return;
  }
  await chrome.storage.local.set({ renewed: found });
  chrome.runtime.reload();
}
// Chrome installs a store update only when the extension is idle, and the open
// connection to the add-on means it never is.
chrome.runtime.onUpdateAvailable.addListener((u) => load(u.version));

// The button in the settings. The store updates installs that came from it, and
// update.py the ones on a developer's computer.
async function update() {
  const later = (version) => ({ ok: true, text: `Version ${version} is ready. Close every comment toolbar to load it.` });
  if (fromStore()) {
    const r = await chrome.runtime.requestUpdateCheck();
    if (r.status === "update_available") return later(r.version);
    return { ok: true, text: r.status === "throttled" ? "Chrome checked a moment ago. Try again later." : "You have the newest version." };
  }
  const r = await chrome.runtime.sendNativeMessage(HOST, { type: "update" });
  if (!r.ok) return r;
  return r.changed ? later(r.version) : { ok: true, text: "You have the newest version." };
}

// A thread on this computer can ask for a page to be opened with the toolbar on.
// That works by itself once the person has allowed it on setup.html; until then
// the page opens after they press Allow, or with one click on the icon.
async function openPage({ url, name }) {
  if (!/^https?:\/\//.test(url)) return;
  const allowed = await chrome.permissions.contains({ origins: ["<all_urls>"] });
  const setup = chrome.runtime.getURL("setup.html") + "?" + new URLSearchParams({ url, name });
  // Noted before the page loads, so that its load is not missed.
  const tab = await chrome.tabs.create({ url: allowed ? "about:blank" : setup });
  if (allowed) await tie(tab.id, name).then(() => chrome.tabs.update(tab.id, { url }));
  await chrome.windows.update(tab.windowId, { focused: true });
}
async function tie(tabId, name) {
  const { tabNames = {} } = await chrome.storage.session.get("tabNames");
  await chrome.storage.session.set({ tabNames: { ...tabNames, [tabId]: name } });
  await openTabs((s) => s.add(tabId));
}

let port = null;
function listen() {
  if (port) return;
  port = chrome.runtime.connectNative(HOST);
  const started = Date.now();
  port.onMessage.addListener((m) => {
    if (m.type === "open") openPage(m);
    if (m.type === "version") renew(m.version, m.build);
  });
  port.onDisconnect.addListener(() => {
    void chrome.runtime.lastError;
    port = null;
    // Not installed here: it ends at once, so don't keep trying.
    if (Date.now() - started > 5000) setTimeout(listen, 3000);
  });
  port.postMessage({ type: "watch" });
}
chrome.runtime.onStartup.addListener(listen);
chrome.runtime.onInstalled.addListener(listen);
listen();

async function send(name, wake) {
  const { comments = [] } = await chrome.storage.local.get("comments");
  if (!comments.length) return { ok: false, error: "There are no comments to send yet." };
  // A comment made before a name was typed takes the one in the box now.
  for (const c of comments) c.for ||= name;
  let reply;
  try {
    reply = await chrome.runtime.sendNativeMessage(HOST, { type: "save", comments, wake });
  } catch (e) {
    // Without the saver, the toolbar leaves the comments on the page instead.
    const noSaver = /not found|forbidden/i.test(e.message);
    return { ok: false, noSaver, error: `Not sent, your comments are kept. ${e.message}` };
  }
  if (!reply?.ok) return { ok: false, error: `Not sent, your comments are kept. ${reply?.error ?? ""}` };
  // Keep anything that was added while this batch was being saved.
  const sent = new Set(comments.map((c) => c.id));
  const now = (await chrome.storage.local.get("comments")).comments ?? [];
  await chrome.storage.local.set({ comments: now.filter((c) => !sent.has(c.id)) });
  // Kept without its pictures, so that Copy prompt can still hand it over.
  const last = { comments: comments.map(({ images, ...c }) => c), folders: reply.batches.flatMap((b) => b.folders) };
  await chrome.storage.local.set({ last });
  return { ok: true, count: comments.length, batches: reply.batches };
}

chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  const work = {
    capture: () => capture(sender.tab, msg.rect, msg.viewport),
    send: () => send(msg.name, msg.wake),
    hello: () => hello(sender.tab),
    // From the settings panel: connects a Claude session, or removes an agent.
    target: () => chrome.runtime.sendNativeMessage(HOST, { type: "target", name: msg.name, session: msg.session }),
    update,
    // From setup.html, in the tab that becomes the page.
    tie: () => tie(sender.tab.id, msg.name).then(() => ({})),
    closed: () => openTabs((s) => (s.delete(sender.tab.id), s)).then(() => ({})),
  }[msg.type];
  if (!work) return false;
  work().then(respond, (e) => respond({ ok: false, error: String(e?.message ?? e) }));
  return true;
});
