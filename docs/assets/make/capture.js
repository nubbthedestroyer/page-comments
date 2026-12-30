// Takes the pictures that the README's images are made of, from the real extension and add-on in a throwaway Chromium.
//   npm i --no-save playwright && npx playwright install chromium
//   node docs/assets/make/capture.js work-folder && node docs/assets/make/render.js work-folder
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const SRC = path.resolve(__dirname, "../../.."), OUT = path.resolve(process.argv[2]);
const T = fs.mkdtempSync(path.join(os.tmpdir(), "pc-art-")), ext = T + "/app/extension", prof = T + "/prof", home = T + "/home", root = home + "/Documents/page-comments";
fs.mkdirSync(OUT, { recursive: true });
fs.cpSync(SRC + "/extension", ext, { recursive: true });
fs.cpSync(SRC + "/host", T + "/app/host", { recursive: true });
fs.mkdirSync(root + "/_claude", { recursive: true });
fs.writeFileSync(T + "/app/host/inbox-path.txt", root);
fs.writeFileSync(root + "/_claude/targets.json", JSON.stringify({ Shop: "session_Example1", "Design review": "session_Example2" }));
fs.mkdirSync(home + "/.local/bin", { recursive: true });
fs.writeFileSync(home + "/.local/bin/claude", '#!/bin/bash\ncat >/dev/null; echo \'{"ok":true}\'\n', { mode: 0o755 });
fs.writeFileSync(T + "/wrap.sh", `#!/bin/bash\nexport HOME="${home}"\nexec python3 "${T}/app/host/host.py"\n`, { mode: 0o755 });
const edit = (f, change) => fs.writeFileSync(f, change(fs.readFileSync(f, "utf8")));
edit(ext + "/picker.js", (s) => s.replace('mode: "closed"', 'mode: "open"'));
edit(ext + "/manifest.json", (s) => JSON.stringify({ ...JSON.parse(s), host_permissions: ["<all_urls>"] }));
const hosts = prof + "/NativeMessagingHosts/com.desktopninjas.page_comments.json";
fs.mkdirSync(path.dirname(hosts), { recursive: true });
fs.writeFileSync(hosts, JSON.stringify({ name: "com.desktopninjas.page_comments", description: "art", type: "stdio", path: T + "/wrap.sh", allowed_origins: ["chrome-extension://clffbconolbenkgpaplcghfjajkcdgnn/"] }));
const server = http.createServer((q, r) => { r.setHeader("content-type", "text/html"); r.end(fs.readFileSync(__dirname + "/shop.html")); }).listen(3000);

(async () => {
  const c = await chromium.launchPersistentContext(prof, { channel: "chromium", headless: true, viewport: { width: 1000, height: 570 }, deviceScaleFactor: 2,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  const w = c.serviceWorkers()[0] || await c.waitForEvent("serviceworker"), p = await c.newPage(), url = "http://localhost:3000/cart";
  const at = {};  // where the mouse is in each picture
  let mouse = [500, 300];
  const shot = async (name) => { await p.waitForTimeout(120); await p.screenshot({ path: `${OUT}/${name}.png` }); at[name] = mouse; };
  const middle = async (sel, dx = 0.5, dy = 0.5) => { const b = await p.locator(sel).first().boundingBox(); return [Math.round(b.x + b.width * dx), Math.round(b.y + b.height * dy)]; };
  const go = async (...to) => { mouse = to; await p.mouse.move(...to); await p.waitForTimeout(100); };
  const click = async (sel, dx, dy) => { await go(...await middle(sel, dx, dy)); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(350); };
  const type = async (name, text) => {
    await p.locator(".card textarea").waitFor(); await shot(name + "-0");
    let n = 0;
    for (let i = 0; i < text.length; i += 3) { await p.keyboard.type(text.slice(i, i + 3)); await shot(`${name}-${++n}`); }
  };
  const start = async (u) => {
    await p.goto(u); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
    if (!await p.locator(".bar").count()) await w.evaluate(async (u) => { const t = (await chrome.tabs.query({})).find((t) => t.url === u); await inject(t.id); }, u);
    await p.waitForTimeout(700);
  };

  // One comment, sent and done: the hero.
  await w.evaluate(() => chrome.storage.local.set({ nameBySite: { "http://localhost:3000": "Shop" } }));
  await start(url);
  await go(330, 420); mouse = [560, 440]; await go(560, 440); await shot("h-idle");
  await go(...await middle(".pay", 0.6)); await shot("h-hover");
  await click(".pay", 0.6); await type("h-type", "Use the green from the logo, with white text.");
  await p.keyboard.press("Enter"); await p.waitForTimeout(400); await shot("h-saved");
  await click(".send"); await p.waitForFunction(() => /Sent to/.test([...document.documentElement.children].find((n) => n.shadowRoot).shadowRoot.querySelector(".msg").textContent));
  await shot("h-sent");
  const batch = fs.readdirSync(root + "/sent", { recursive: true }).map((f) => root + "/sent/" + f).find((f) => f.endsWith("comments.json"));
  fs.copyFileSync(batch, OUT + "/comments.json");
  await start(url + "?done"); mouse = at["h-sent"];
  await shot("h-done");

  // The tour.
  await w.evaluate(() => chrome.storage.local.set({ nameBySite: {}, last: null, comments: [] }));
  await start(url);
  await go(480, 455); await shot("d-idle");
  await go(...await middle(".item .name")); await shot("d-hover1");
  await p.keyboard.press("ArrowUp"); await shot("d-hover2");
  await go(...await middle(".logo")); await shot("d-hover3");
  await click(".price >> nth=1", 0.6); await type("d-type", "Show the price for one towel, too.");
  await p.keyboard.press("Enter"); await p.waitForTimeout(300); await shot("d-saved");
  const b = await p.locator(".row").first().boundingBox();
  await go(Math.round(b.x - 8), Math.round(b.y - 4)); await shot("d-drag0"); await p.mouse.down();
  for (const k of [1, 2, 3, 4]) { await go(Math.round(b.x - 8 + (b.width + 16) * k / 4), Math.round(b.y - 4 + 66 * k / 4)); await shot("d-drag" + k); }
  await p.mouse.up(); await p.waitForTimeout(400);
  await type("d-area", "Add the delivery date here.");
  await p.keyboard.press("Enter"); await p.waitForTimeout(300); await shot("d-saved2");
  await click(".ready"); await shot("d-list");
  await click(".ready"); await click(".send"); await p.locator(".ask button").first().waitFor(); await shot("d-ask");
  await click(".ask button >> nth=0"); await p.waitForFunction(() => /Sent to/.test([...document.documentElement.children].find((n) => n.shadowRoot).shadowRoot.querySelector(".msg").textContent));
  await shot("d-sent");
  await click(".copy"); await p.waitForTimeout(700); await shot("d-copied");
  await p.evaluate(() => { const t = document.createElement("textarea"); t.id = "paste"; document.body.append(t); });
  if (await p.locator(".pick").innerText() === "Picking") await p.locator(".pick").click();
  await p.locator("#paste").focus(); await p.keyboard.press("ControlOrMeta+v");
  fs.writeFileSync(OUT + "/prompt.txt", (await p.inputValue("#paste")).replaceAll(home, "/Users/you"));
  fs.writeFileSync(OUT + "/at.json", JSON.stringify(at));
  await c.close(); server.close(); fs.rmSync(T, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
