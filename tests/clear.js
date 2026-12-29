// Clearing comments and what Copy prompt holds, with the real extension and add-on in a throwaway Chromium profile.
//   npm i --no-save playwright && npx playwright install chromium
//   node tests/clear.js [folder for screenshots]
const { chromium } = require("playwright");
const fs = require("fs"), os = require("os"), path = require("path"), http = require("http");

const SRC = path.dirname(__dirname), SHOTS = process.argv[2];
const T = fs.mkdtempSync(path.join(os.tmpdir(), "pc-clear-"));
const root = T + "/comments", ext = T + "/app/extension", prof = T + "/prof";
const ok = (name, good, got) => { console.log((good ? "PASS " : "FAIL ") + name + (good ? "" : "  -> " + got)); if (!good) process.exitCode = 1; };

fs.cpSync(SRC + "/extension", ext, { recursive: true });
fs.cpSync(SRC + "/host", T + "/app/host", { recursive: true });
fs.writeFileSync(T + "/app/host/inbox-path.txt", root);
// For the test only: a toolbar it can look into, and no need to click the extension's icon.
const edit = (file, change) => fs.writeFileSync(file, change(fs.readFileSync(file, "utf8")));
edit(ext + "/picker.js", (s) => s.replace('mode: "closed"', 'mode: "open"'));
edit(ext + "/manifest.json", (s) => JSON.stringify({ ...JSON.parse(s), host_permissions: ["<all_urls>"] }));
const hostFile = prof + "/NativeMessagingHosts/com.desktopninjas.page_comments.json";
fs.mkdirSync(path.dirname(hostFile), { recursive: true });
fs.writeFileSync(hostFile, JSON.stringify({ name: "com.desktopninjas.page_comments", description: "test", type: "stdio",
  path: T + "/app/host/host.py", allowed_origins: ["chrome-extension://clffbconolbenkgpaplcghfjajkcdgnn/"] }));

const server = http.createServer((q, r) => {
  r.setHeader("content-type", "text/html");
  r.end(`<title>Shop</title><body style="font:18px system-ui;margin:60px"><h1>${q.url.split("?")[0]}</h1><p id=total>Total: $42</p><button id=pay>Pay now</button><textarea id=paste></textarea></body>`);
}).listen(0);

(async () => {
  const c = await chromium.launchPersistentContext(prof, { channel: "chromium", headless: true, viewport: { width: 1280, height: 800 },
    deviceScaleFactor: SHOTS ? 2 : 1, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  const w = c.serviceWorkers()[0] || await c.waitForEvent("serviceworker");
  // The welcome page opens in front, and Chrome pauses drawing in tabs behind it.
  const hi = c.pages().find((x) => x.url().includes("welcome.html")) || await c.waitForEvent("page", (x) => x.url().includes("welcome.html") || x.waitForURL(/welcome/).then(() => true));
  await hi.click("#agree"); await hi.close();
  const p = await c.newPage(), base = `http://localhost:${server.address().port}`;
  const open = async (where) => {
    await p.goto(base + where);
    await p.waitForTimeout(500);
    if (!await p.locator(".bar").count()) await w.evaluate(async (u) => { const t = (await chrome.tabs.query({})).find((t) => t.url === u); await inject(t.id); }, base + where);
    await p.waitForTimeout(700);
  };
  const comment = async (sel, text) => {
    if (await p.locator(".pick").innerText() === "Pick") await p.locator(".pick").click();
    await p.mouse.move(5, 5);
    const b = await p.locator(sel).boundingBox();
    await p.mouse.move(b.x + 5, b.y + 5); await p.mouse.down(); await p.mouse.up();
    await p.locator(".card textarea").fill(text);
    await p.keyboard.press("Enter");
    await p.waitForTimeout(300);
  };
  const ready = async () => await p.locator(".ready").isVisible() ? p.locator(".ready").innerText() : "";
  const msg = () => p.locator(".msg").innerText();
  const stored = (key) => w.evaluate(async (k) => (await chrome.storage.local.get(k))[k], key);
  const press = async (sel) => { await p.locator(sel).click(); await p.waitForTimeout(300); };
  const shot = (name) => SHOTS && p.screenshot({ path: `${SHOTS}/${name}.png` });
  const copied = async () => {
    await press(".copy");
    await p.waitForFunction(() => /Copied/.test([...document.documentElement.children].find((n) => n.shadowRoot).shadowRoot.querySelector(".msg").textContent));
    const said = await msg();
    if (await p.locator(".pick").innerText() === "Picking") await press(".pick");
    await p.locator("#paste").fill("");
    await p.locator("#paste").focus();
    await p.keyboard.press("ControlOrMeta+v");
    return { said, text: await p.inputValue("#paste") };
  };

  await open("/cart?token=secret");
  ok("nothing to clear at first", await ready() === "", await ready());
  await comment("#pay", "make this green");
  await comment("#total", "show tax");
  await open("/account");
  await comment("#pay", "wrong label");
  ok("says how much and from how many pages", await ready() === "3 comments on 2 pages", await ready());

  await press(".ready");
  const list = await p.locator(".list").innerText();
  ok("lists every page and comment", /\/cart/.test(list) && /\/account \(this page\)/.test(list) && /show tax/.test(list) && !/secret/.test(list), list);
  await shot("1-list");
  await press(".list .page:has-text('/cart') button");
  ok("clears one page", await ready() === "1 comment" && (await stored("comments")).length === 1, await ready());
  await shot("2-cleared");
  await press(".undo");
  const back = await stored("comments");
  ok("Undo puts them back in order, with pictures", back.map((x) => x.comment).join() === "make this green,show tax,wrong label" && back.every((x) => x.images.full), await ready());
  await press("[aria-label='Clear comment: show tax']");
  ok("clears one comment", (await stored("comments")).map((x) => x.comment).join() === "make this green,wrong label", await ready());
  await p.keyboard.press("Escape");
  ok("Escape closes the list", !await p.locator(".list").isVisible(), "open");

  let { said, text } = await copied();
  ok("says what was copied", /^Copied 2 comments on 2 pages/.test(said), said);
  ok("holds only what was left", /make this green/.test(text) && /wrong label/.test(text) && !/show tax/.test(text), text);
  const folders = [...text.matchAll(/^- (\/.*\/inbox\/.*)$/gm)].map((m) => m[1]);
  ok("names a real folder for each page", folders.length === 2 && folders.every((f) => ["comments.md", "comments.json"].every((n) => fs.existsSync(`${f}/${n}`))), text);
  ok("pictures carry the numbers in the prompt", fs.existsSync(folders[0] + "/1-close.png") && fs.existsSync(folders[1] + "/2-window.png"), folders.map((f) => fs.readdirSync(f)));
  if (SHOTS) fs.writeFileSync(SHOTS + "/prompt.txt", text);

  ok("shows that copying repeats the last ones", await ready() === "Last 2 comments on 2 pages", await ready());
  await press(".ready");
  await shot("3-last");
  await press(".list button");
  ok("clears those too, and keeps the files", await ready() === "" && !await stored("last") && fs.existsSync(folders[0]), await ready());
  await press(".undo");
  ok("Undo works for those", await ready() === "Last 2 comments on 2 pages", await ready());
  await press(".ready"); await press(".list button");
  ({ said, text } = await copied());
  ok("then the prompt holds no old comments", !/make this green|wrong label/.test(text) && /There are none yet/.test(said), said + text);

  // The ✕ on the count button deletes everything, after a question.
  await open("/cart");
  await comment("#pay", "one");
  await copied();
  await comment("#total", "two");
  await open("/account");
  await comment("#pay", "three");
  await press(".wipe");
  ok("asks before it deletes", await p.locator(".sure").isVisible() && /Are you sure you want to delete your comments\?/.test(await p.locator(".sure").innerText()), "no question");
  await shot("4-sure");
  await p.keyboard.press("Escape");
  ok("Escape keeps them", !await p.locator(".sure").isVisible() && (await stored("comments")).length === 2, await ready());
  await press(".wipe"); await press(".sure .no");
  ok("Cancel keeps them", !await p.locator(".sure").isVisible() && (await stored("comments")).length === 2, await ready());
  await press(".wipe"); await press(".sure .yes");
  ok("Delete removes all, also the ones handed over", await ready() === "" && !await p.locator(".wipe").isVisible() && !(await stored("comments")).length && !await stored("last") && /^Deleted 2 comments on 2 pages/.test(await msg()), await msg());
  await press(".undo");
  ok("Undo puts all of it back", (await stored("comments")).map((x) => x.comment).join() === "two,three" && (await stored("last")).comments[0].comment === "one", await ready());
  await press(".wipe"); await press(".sure .yes");
  await comment("#pay", "four");
  await copied();
  await shot("5-last");
  await press(".wipe"); await press(".sure .yes");
  ok("works on Last 1 comment", await ready() === "" && !await stored("last") && /^Deleted 1 comment\./.test(await msg()), await msg());

  // The add-on gone.
  fs.rmSync(hostFile);
  await open("/cart");
  await comment("#total", "bold");
  ({ said, text } = await copied());
  ok("without the add-on it says there are no files", /no screenshots or files/.test(said) && /There are no files/.test(text) && /Comment: bold/.test(text), said + text);
  await press(".ready"); await press("[aria-label='Clear all comments']");
  ok("an unsaved copy can be cleared", !(await stored("comments")).length, await ready());
  await c.close();
  server.close();
  fs.rmSync(T, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
