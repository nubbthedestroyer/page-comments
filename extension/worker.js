// Injects the picker, takes the pictures, and hands finished comments to the
// small program on this computer that saves them where coding agents read them.
const HOST = "com.desktopninjas.page_comments";
// Chrome can keep running an old copy of this file after an update, even through
// a restart, while the manifest and the page scripts are new. So this file says
// for itself which version it is. Keep it the same as in manifest.json. It was
// background.js before 1.7; the new name is what made Chrome drop that copy.
const VERSION = "1.12.0";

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

// Nothing is recorded before the person has agreed to it on welcome.html.
const agreed = async () => Boolean((await chrome.storage.local.get("agreed")).agreed);
const welcome = (query = "") => chrome.runtime.getURL("welcome.html") + query;
chrome.runtime.onInstalled.addListener(async ({ reason, previousVersion }) => {
  if (reason === "install" && !await agreed()) await chrome.tabs.create({ url: welcome() });
  // Whoever used it before there was a welcome page keeps going. None of those came from the store.
  const [major, minor] = (previousVersion ?? "").split(".").map(Number);
  if (reason === "update" && major === 1 && minor < 12) await chrome.storage.local.set({ agreed: "before 1.12" });
});

chrome.action.onClicked.addListener(async (tab) => {
  if (!await agreed()) return chrome.tabs.create({ url: welcome() });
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
  return { version: VERSION, name: tabNames[tab.id], names: known?.names ?? [], waiting: known?.waiting ?? [], saved: known?.saved ?? [], beta: known?.beta ?? {}, folders: known?.folders,
    addresses: (await addresses()).map(({ url, ...a }) => ({ ...a, host: new URL(url).host })) };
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
  const query = "?" + new URLSearchParams({ url, name });
  if (!await agreed()) {
    const tab = await chrome.tabs.create({ url: welcome(query) });
    return chrome.windows.update(tab.windowId, { focused: true });
  }
  const setup = chrome.runtime.getURL("setup.html") + query;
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

// Web addresses that Send also posts to, such as a Slack channel's. Each is on
// only for the sites it was chosen for, so one project's comments stay out of
// another's channel. Posted from here, so it needs no local add-on. The address
// works like a password: the toolbar only gets to know its host.
const siteOf = (url) => new URL(url).origin;
async function addresses() { return (await chrome.storage.local.get("addresses")).addresses ?? []; }
const patternOf = (url) => { const u = new URL(url); return `${u.protocol}//${u.hostname}/*`; };

async function addAddress({ url, name }, page) {
  let u;
  try { u = new URL(url.trim()); } catch { return { ok: false, error: "That is not a full web address. It starts with https://" }; }
  const here = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  if (u.protocol !== "https:" && !(here && u.protocol === "http:")) return { ok: false, error: "The address has to start with https://, so that nobody can read along." };
  if (u.username || u.password) return { ok: false, error: "Chrome can't post to an address with a sign-in in it." };
  name = name.trim().slice(0, 40);
  if (!name) return { ok: false, error: "Give it a name, so you can tell it apart from others." };
  // Before anything that waits: Chrome only asks right after a click.
  if (!await chrome.permissions.request({ origins: [patternOf(u.href)] })) return { ok: false, error: `Not added. Chrome needs your permission to post to ${u.host}.` };
  const known = await addresses(), same = known.find((a) => a.url === u.href);
  if (same) return { ok: false, error: `You already have this address, as ${same.name}. Tick it to use it on this site.` };
  if (known.some((a) => a.name.toLowerCase() === name.toLowerCase())) return { ok: false, error: `There is already an address called ${name}. Use another name.` };
  await chrome.storage.local.set({ addresses: [...known, { id: crypto.randomUUID(), name, url: u.href, sites: [siteOf(page)] }] });
  return { ok: true };
}
async function changeAddress({ id, on, remove }, page) {
  const known = await addresses(), it = known.find((a) => a.id === id), site = siteOf(page);
  if (!it) return { ok: true };
  if (!remove) {
    it.sites = it.sites.filter((s) => s !== site).concat(on ? [site] : []);
    await chrome.storage.local.set({ addresses: known });
    return { ok: true };
  }
  const left = known.filter((a) => a !== it), origins = [patternOf(it.url)];
  await chrome.storage.local.set({ addresses: left });
  // Gives back what Chrome allowed for it, unless something else still needs it.
  if (!left.some((a) => patternOf(a.url) === origins[0]) && !await chrome.permissions.contains({ origins: ["<all_urls>"] })) await chrome.permissions.remove({ origins }).catch(() => {});
  return { ok: true };
}

// What goes out: the person's words and where they point. No pictures, no HTML,
// and no query string, which can hold tokens.
const short = (s, n) => { s = (s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; };
const outgoing = (c) => ({
  comment: c.comment, for: c.for || "", written_at: c.at, kind: c.kind,
  page: { url: c.page.url.split(/[?#]/)[0], title: c.page.title },
  elements: c.elements.slice(0, 5).map((e) => ({ tag: e.tag, selector: e.selector, text: short(e.name || e.text, 160), heading: e.heading || "", components: e.components.slice(0, 5), source: e.source || "" })),
});
function message(list) {
  // Slack's three special characters. Without this, a page or a comment could notify a whole channel.
  const safe = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const code = (s) => "`" + safe(s.replace(/`/g, "'")) + "`";
  const parts = list.map((c, i) => [
    `*${i + 1}.* ${safe(short(c.page.title, 100))} ${safe(c.page.url)}`,
    ...c.comment.split("\n").map((l) => "> " + safe(l)),
    ...c.elements.map((e) => [`${code(e.tag)} at ${code(e.selector)}`, e.text && `"${safe(e.text)}"`, e.components.length && `React: ${safe(e.components.join(" < "))}`, e.source && `Source: ${safe(e.source)}`].filter(Boolean).join(", ")),
  ].join("\n"));
  // Slack cuts a message at 40,000 characters. Leave out whole comments instead, and say so.
  let n = 0, size = 0;
  while (n < parts.length && (size += parts[n].length + 2) < 35000) n++;
  const head = `*${list.length} page comment${list.length === 1 ? "" : "s"}* from Chrome`;
  return [head, ...parts.slice(0, n), ...(n < parts.length ? [`${parts.length - n} more did not fit in this message.`] : [])].join("\n\n");
}
async function postTo(address, comments) {
  const host = new URL(address.url).host, list = comments.map(outgoing), text = message(list);
  if (!await chrome.permissions.contains({ origins: [patternOf(address.url)] })) return `Chrome no longer allows posting to ${host}. Remove it in Settings and add it again`;
  const body = host === "hooks.slack.com" ? { text } : { source: "page-comments", version: 1, text, comments: list };
  try {
    const r = await fetch(address.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (r.ok) return "";
    const said = short((await r.text().catch(() => "")).replace(/<[^>]*>/g, " "), 80);
    return `${host} answered ${r.status}${said ? `: ${said}` : ""}`;
  } catch (e) {
    return e.name === "TimeoutError" ? `${host} did not answer in time` : `${host} could not be reached`;
  }
}
// Posts each comment to the addresses chosen for its own site, or only to those in `ids`.
async function post(comments, ids) {
  const jobs = (await addresses()).filter((a) => !ids || ids.includes(a.id))
    .map((a) => ({ a, list: comments.filter((c) => a.sites.includes(siteOf(c.page.url))) })).filter((j) => j.list.length);
  return Promise.all(jobs.map(async ({ a, list }) => {
    const error = await postTo(a, list);
    return { id: a.id, name: a.name, ok: !error, error, comments: list.map((c) => c.id) };
  }));
}

async function send(name, wake) {
  const { comments = [] } = await chrome.storage.local.get("comments");
  if (!comments.length) return { ok: false, error: "There are no comments to send yet." };
  // A comment made before a name was typed takes the one in the box now.
  for (const c of comments) c.for ||= name;
  const [saved, posts] = await Promise.all([
    chrome.runtime.sendNativeMessage(HOST, { type: "save", comments, wake })
      .then((r) => (r?.ok ? r : { error: r?.error ?? "" }), (e) => ({ error: e.message, noSaver: /not found|forbidden/i.test(e.message) })),
    wake ? post(comments) : [],
  ]);
  const posted = new Set(posts.filter((p) => p.ok).flatMap((p) => p.comments));
  if (!saved.ok && !posted.size) {
    // Without the saver, the toolbar leaves the comments on the page instead, unless an address was to get them.
    const why = posts.length ? posts.map((p) => `${p.name}: ${p.error}`).join("; ") + "." : saved.error;
    return { ok: false, noSaver: saved.noSaver && !posts.length, error: `Not sent, your comments are kept. ${why}` };
  }
  const done = comments.filter((c) => saved.ok || posted.has(c.id)), sent = new Set(done.map((c) => c.id));
  // Keep anything that was added while this batch was being saved.
  const now = (await chrome.storage.local.get("comments")).comments ?? [];
  await chrome.storage.local.set({ comments: now.filter((c) => !sent.has(c.id)) });
  // Kept without its pictures, so that Copy prompt can still hand it over.
  const last = { comments: done.map(({ images, ...c }) => c), folders: (saved.batches ?? []).flatMap((b) => b.folders) };
  await chrome.storage.local.set({ last });
  const tried = new Set(posts.flatMap((p) => p.comments));
  return { ok: true, count: done.length, batches: saved.batches ?? [], posts, unsaved: !saved.ok, kept: comments.length - done.length,
    untold: saved.ok ? 0 : done.filter((c) => c.for).length, nowhere: comments.filter((c) => !c.for && !tried.has(c.id)).length };
}
// Try again in the toolbar: only the addresses that failed, so nobody gets the comments twice.
async function repost(ids) {
  const { last } = await chrome.storage.local.get("last");
  return { ok: true, posts: await post(last?.comments ?? [], ids) };
}

chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  const work = {
    capture: () => capture(sender.tab, msg.rect, msg.viewport),
    send: () => send(msg.name, msg.wake),
    hello: () => hello(sender.tab),
    // From the settings panel: connects a Claude session, or removes an agent.
    target: () => chrome.runtime.sendNativeMessage(HOST, { type: "target", name: msg.name, session: msg.session }),
    addAddress: () => addAddress(msg, sender.url),
    changeAddress: () => changeAddress(msg, sender.url),
    repost: () => repost(msg.ids),
    update,
    // From setup.html, in the tab that becomes the page.
    tie: () => tie(sender.tab.id, msg.name).then(() => ({})),
    closed: () => openTabs((s) => (s.delete(sender.tab.id), s)).then(() => ({})),
  }[msg.type];
  if (!work) return false;
  work().then(respond, (e) => respond({ ok: false, error: String(e?.message ?? e) }));
  return true;
});
