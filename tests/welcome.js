// The welcome page: nothing starts before the person agrees.
//   npm i --no-save playwright && npx playwright install chromium
//   node tests/welcome.js
const { chromium } = require("playwright");
const fs = require("fs"), os = require("os"), path = require("path");
const T = fs.mkdtempSync(path.join(os.tmpdir(), "pc-welcome-")), ext = path.join(path.dirname(__dirname), "extension");
const ok = (name, good, got) => { console.log((good ? "PASS " : "FAIL ") + name + (good ? "" : "  -> " + got)); if (!good) process.exitCode = 1; };
(async () => {
  const c = await chromium.launchPersistentContext(T, { channel: "chromium", headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  const w = c.serviceWorkers()[0] || await c.waitForEvent("serviceworker");
  await new Promise((r) => setTimeout(r, 1000));
  const pages = () => c.pages().filter((p) => p.url().includes("welcome.html"));
  ok("opens after installing", pages().length === 1, c.pages().map((p) => p.url()));
  const press = () => w.evaluate(async () => { const [t] = await chrome.tabs.query({}); chrome.action.onClicked.dispatch(t); });
  await press(); await new Promise((r) => setTimeout(r, 700));
  ok("the icon shows it again instead of starting", pages().length === 2 && !(await w.evaluate(() => chrome.storage.session.get("open"))).open, pages().length);
  await w.evaluate(() => openPage({ url: "https://example.com/", name: "Shop" }));
  await new Promise((r) => setTimeout(r, 700));
  const asked = pages().find((p) => p.url().includes("example.com"));
  ok("an agent's page waits for it too", Boolean(asked), pages().map((p) => p.url()));
  await asked.click("#agree"); await asked.waitForURL(/setup\.html\?url=.*name=Shop/);
  ok("then goes on to the agent's page", true);
  const first = pages()[0]; await first.reload(); await first.waitForSelector("#start:visible");
  ok("doesn't ask twice", !await first.locator("#agree").isVisible(), "asked");
  const before = pages().length;
  await press(); await new Promise((r) => setTimeout(r, 700));
  ok("the icon no longer shows it", pages().length === before, pages().length);
  await c.close(); fs.rmSync(T, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
