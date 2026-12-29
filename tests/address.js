// Posting comments to a web address, with the real extension in a throwaway Chromium profile and stand-ins for Slack,
// an automation and a Claude session. Nothing leaves this computer. Needs openssl.
//   npm i --no-save playwright && npx playwright install chromium
//   node tests/address.js [folder for screenshots]
const { chromium } = require("playwright");
const fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), https = require("https"), cp = require("child_process");

const SRC = path.dirname(__dirname), SHOTS = process.argv[2];
const T = fs.mkdtempSync(path.join(os.tmpdir(), "pc-address-"));
const root = T + "/comments", ext = T + "/app/extension", prof = T + "/prof";
const ok = (name, good, got) => { console.log((good ? "PASS " : "FAIL ") + name + (good ? "" : "  -> " + JSON.stringify(got))); if (!good) process.exitCode = 1; };

fs.cpSync(SRC + "/extension", ext, { recursive: true });
fs.cpSync(SRC + "/host", T + "/app/host", { recursive: true });
fs.writeFileSync(T + "/app/host/inbox-path.txt", root);
fs.mkdirSync(T + "/home/.local/bin", { recursive: true });
fs.writeFileSync(T + "/home/.local/bin/claude", '#!/bin/bash\ncat > "$HOME/told.txt"; echo \'{"ok":true}\'\n', { mode: 0o755 });
fs.writeFileSync(T + "/wrap.sh", `#!/bin/bash\nexport HOME="${T}/home"\nexec python3 "${T}/app/host/host.py"\n`, { mode: 0o755 });
const edit = (file, change) => fs.writeFileSync(file, change(fs.readFileSync(file, "utf8")));
edit(ext + "/picker.js", (s) => s.replace('mode: "closed"', 'mode: "open"'));
edit(ext + "/manifest.json", (s) => JSON.stringify({ ...JSON.parse(s), host_permissions: ["<all_urls>"] }));
const hostFile = prof + "/NativeMessagingHosts/com.desktopninjas.page_comments.json";
const addOn = (on) => {
  fs.mkdirSync(path.dirname(hostFile), { recursive: true });
  if (on) fs.writeFileSync(hostFile, JSON.stringify({ name: "com.desktopninjas.page_comments", description: "test", type: "stdio", path: T + "/wrap.sh", allowed_origins: ["chrome-extension://clffbconolbenkgpaplcghfjajkcdgnn/"] }));
  else fs.rmSync(hostFile, { force: true });
};

const got = { slack: [], auto: [] };
let slackSays = [200, "ok"];
const hear = (list, say) => (q, r) => { let b = ""; q.on("data", (d) => b += d).on("end", () => { list.push({ url: q.url, headers: q.headers, body: b }); const [code, text] = say(); r.writeHead(code); r.end(text); }); };
cp.execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout "${T}/k.pem" -out "${T}/c.pem" -days 2 -subj /CN=hooks.slack.com 2>/dev/null`);
const slack = https.createServer({ key: fs.readFileSync(T + "/k.pem"), cert: fs.readFileSync(T + "/c.pem") }, hear(got.slack, () => slackSays)).listen(0);
const auto = http.createServer(hear(got.auto, () => [200, ""])).listen(0);
const site = http.createServer((q, r) => {
  r.setHeader("content-type", "text/html");
  r.end(`<title>Shop &lt;!channel&gt;</title><body style="font:18px system-ui;margin:60px"><h1>Checkout</h1><p id=total>Total: $42</p><button id=pay data-secret="s3cret">Pay now</button></body>`);
}).listen(0);

(async () => {
  const c = await chromium.launchPersistentContext(prof, { channel: "chromium", headless: true, viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, "--ignore-certificate-errors", "--no-proxy-server",
      `--host-resolver-rules=MAP hooks.slack.com:443 127.0.0.1:${slack.address().port}`] });
  const w = c.serviceWorkers()[0] || await c.waitForEvent("serviceworker");
  // The welcome page opens in front, and Chrome pauses drawing in tabs behind it.
  const hi = c.pages().find((x) => x.url().includes("welcome.html")) || await c.waitForEvent("page", (x) => x.url().includes("welcome.html") || x.waitForURL(/welcome/).then(() => true));
  await hi.click("#agree"); await hi.close();
  const p = await c.newPage(), base = `http://localhost:${site.address().port}`;
  const open = async (where) => {
    await p.goto(where); await p.waitForTimeout(500);
    if (!await p.locator(".bar").count()) await w.evaluate(async (u) => { const t = (await chrome.tabs.query({})).find((t) => t.url === u); await inject(t.id); }, where);
    await p.waitForTimeout(700);
  };
  const comment = async (sel, text) => {
    if (await p.locator(".pick").innerText() === "Pick") await p.locator(".pick").click();
    await p.mouse.move(5, 5);
    const b = await p.locator(sel).boundingBox();
    await p.mouse.move(b.x + 5, b.y + 5); await p.mouse.down(); await p.mouse.up();
    await p.locator(".card textarea").fill(text); await p.keyboard.press("Enter"); await p.waitForTimeout(300);
  };
  const press = async (sel) => { await p.locator(sel).click(); await p.waitForTimeout(400); };
  const msg = () => p.locator(".msg").innerText();
  const settle = async () => { for (let i = 0; i < 80; i++) { await p.waitForTimeout(250); if (!/Sending/.test(await msg())) return msg(); } };
  const stored = (key) => w.evaluate(async (k) => (await chrome.storage.local.get(k))[k], key);
  const shot = (name) => SHOTS && p.screenshot({ path: `${SHOTS}/${name}.png` });
  const add = async (url, name) => {
    if (await p.locator(".addplace").isVisible()) await press(".addplace");
    await p.locator("[name=url]").fill(url); await p.locator("[name=label]").fill(name); await press("form.place [type=submit]");
    return await p.locator(".oops").isVisible() ? p.locator(".oops").innerText() : "";
  };
  const files = () => fs.existsSync(root + "/inbox") ? cp.execSync(`find "${root}" -name comments.json | wc -l`).toString().trim() : "0";
  let m;

  // 1. No add-on at all: what somebody has who only installed the extension.
  await open(base + "/cart?token=secret#frag");
  ok("no address yet: no Send", await p.locator(".send").isHidden(), "");
  await press(".gear"); await press(".addplace"); await shot("1-form");
  ok("refuses what is no address", /not a full web address/.test(await add("hooks.slack.com/x", "Slack")), "");
  ok("refuses http", /https/.test(await add("http://example.com/x", "Slack")), "");
  ok("adds Slack", await add("https://hooks.slack.com/services/T0/B0/key", "Design channel") === "", "");
  ok("on for this site", await p.locator(".places input").isChecked(), "");
  ok("the toolbar never holds the address itself", !(await p.locator(".panel").innerHTML()).includes("B0/key"), "");
  ok("refuses the same one twice", /already have/.test(await add("https://hooks.slack.com/services/T0/B0/key", "Again")), "");
  await press(".place [type=button]"); await shot("2-added");
  await p.keyboard.press("Escape"); await press(".gear"); await press(".gear");
  ok("Send names it", await p.locator(".send").innerText() === "Send to Design channel", await p.locator(".send").innerText());
  await comment("#pay", "make this green\n<!channel> & bigger");
  await press(".send"); m = await settle(); await shot("3-sent");
  ok("says it was sent", m === "Sent to Design channel.", m);
  const s = got.slack[0], text = s && JSON.parse(s.body).text;
  ok("Slack gets only a text field", s?.url === "/services/T0/B0/key" && Object.keys(JSON.parse(s.body)).join() === "text", s);
  ok("with the words, page and element", /&gt;? ?make this green|> make this green/.test(text) && text.includes(base + "/cart") && /`button#pay`/.test(text), text);
  ok("nothing in it can notify a channel", !/<!/.test(text) && /&lt;!channel&gt; &amp; bigger/.test(text), text);
  ok("no query string, no cookies", !/token|secret|frag/.test(s.body) && !s.headers.cookie, s);
  ok("sent comments are gone", !(await stored("comments")).length, "");
  console.log("\n" + text + "\n");

  slackSays = [404, "no_service"];
  await comment("#total", "show tax"); await press(".send"); m = await settle(); await shot("4-failed");
  ok("a failure says why and keeps the comment", /kept.*Design channel: hooks\.slack\.com answered 404: no_service/.test(m) && (await stored("comments")).length === 1, m);

  // 2. One of two fails: only that one is tried again.
  await press(".gear"); await add(`http://127.0.0.1:${auto.address().port}/hook`, "Tracker"); await press(".gear");
  await press(".send"); m = await settle(); await shot("5-half");
  ok("says who got them and who did not", /^Sent to Tracker\..*Design channel did not get them/.test(m), m);
  const a = JSON.parse(got.auto[0].body);
  ok("an automation gets fields too", a.source === "page-comments" && a.comments[0].comment === "show tax" && a.comments[0].elements[0].selector === "#total" && /show tax/.test(a.text) && !/s3cret|data:image/.test(got.auto[0].body), a);
  slackSays = [200, "ok"]; await press(".undo"); m = await settle();
  ok("Try again reaches only the one that failed", m === "Sent to Design channel." && got.auto.length === 1 && /show tax/.test(got.slack.at(-1).body), m);

  // 3. Another site: nothing goes to this site's addresses.
  const other = base.replace("localhost", "127.0.0.1") + "/other", n = got.slack.length;
  await comment("#pay", "for the shop");
  await open(other); await comment("#pay", "for the other site");
  await press(".send"); m = await settle();
  ok("only the comment from the chosen site goes out", got.slack.length === n + 1 && /for the shop/.test(got.slack.at(-1).body) && !/other site/.test(got.slack.at(-1).body), got.slack.at(-1));
  ok("the other one stays", (await stored("comments")).map((x) => x.comment).join() === "for the other site" && /1 comment had nowhere to go/.test(m), m);
  ok("and Send is gone there", await p.locator(".send").isHidden(), "");
  await w.evaluate(() => chrome.storage.local.set({ comments: [] }));

  // 4. With the add-on and an agent.
  addOn(true);
  await open(base + "/cart");
  await comment("#pay", "saved too"); await press(".send"); m = await settle();
  ok("with the add-on they are saved as well", /^Sent to Design channel and Tracker\.$/.test(m) && files() === "1", m + files());
  fs.mkdirSync(root + "/_claude", { recursive: true });
  fs.writeFileSync(root + "/_claude/targets.json", '{"Shop chat":"session_A"}');
  await open(base + "/cart"); await comment("#pay", "ask first"); const before = got.slack.length;
  await press(".send"); await p.locator(".ask button").first().waitFor(); await shot("6-ask");
  ok("asks before anything goes out", got.slack.length === before, "");
  await press(".ask button:has-text('Only')"); m = await settle();
  ok("can go to the addresses only", got.slack.length === before + 1 && !fs.existsSync(T + "/home/told.txt"), m);
  await comment("#pay", "again"); await press(".send"); m = await settle();
  ok("and remembers that", got.slack.length === before + 2 && !fs.existsSync(T + "/home/told.txt"), m);
  await press(".gear"); await shot("7-settings");
  ok("settings show that choice", await p.locator(".agent", { hasText: "No agent" }).locator("input").isChecked(), "");
  await p.locator(".agent", { hasText: "Shop chat" }).locator("input").check();
  await p.locator(".agent", { hasText: "Tracker" }).locator("input").uncheck(); await p.waitForTimeout(400); await press(".gear");
  const autos = got.auto.length;
  await comment("#pay", "both"); await press(".send"); m = await settle();
  ok("an agent and an address together, without the unticked one", m === "Sent to Shop chat and Design channel." && /both/.test(fs.readFileSync(T + "/home/told.txt", "utf8")) && got.auto.length === autos, m);
  const slacks = got.slack.length;
  await comment("#pay", "copy only"); await press(".copy"); await p.waitForTimeout(900);
  ok("Copy prompt posts nothing", got.slack.length === slacks, "");
  await press(".gear"); await press("[aria-label='Remove Design channel']");
  ok("Remove forgets the address", (await stored("addresses")).map((x) => x.name).join() === "Tracker", "");
  await c.close();
  for (const x of [slack, auto, site]) x.close();
  fs.rmSync(T, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
