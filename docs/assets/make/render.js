// Turns the captures into docs/assets/*. See capture.js. Needs ffmpeg. Give names to draw only some: hero demo gets social buttons
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), cp = require("child_process"), { pathToFileURL } = require("url");
const WORK = path.resolve(process.argv[2]), OUT = path.dirname(__dirname), only = process.argv.slice(3), FPS = 12.5;
const at = JSON.parse(fs.readFileSync(WORK + "/at.json")), count = {};
for (const k of Object.keys(at)) { const m = k.match(/^(.*-(?:type|area))-(\d+)$/); if (m) count[m[1]] = Math.max(count[m[1]] ?? 0, +m[2]); }

async function one(kind) {
  const b = await chromium.launch({ args: ["--allow-file-access-from-files"] }), still = kind === "gets" || kind === "buttons";
  const p = await b.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: still ? 2 : kind === "social" ? 1 : 1.5 });
  await p.addInitScript((w) => { window.name = w; }, pathToFileURL(WORK).href);
  await p.goto(pathToFileURL(__dirname + "/stage.html").href + "?" + kind);
  const length = await p.evaluate(([a, c]) => setUp(a, c), [at, count]);
  if (kind === "buttons") for (const id of ["try", "mac"]) await p.locator("#" + id).screenshot({ path: `${OUT}/button-${id}.png`, omitBackground: true });
  else if (kind === "gets") await p.locator(".stage").screenshot({ path: OUT + "/what-your-agent-gets.png" });
  else if (kind === "social") { await p.evaluate((t) => draw(t, 5.2), length); await p.locator(".stage").screenshot({ path: OUT + "/social-preview.png" }); }
  else {
    const dir = `${WORK}/frames-${kind}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    const n = Math.round(length * FPS), box = await p.locator(".stage").boundingBox();
    for (let i = 0; i < n; i++) { await p.evaluate((t) => draw(t), i / FPS); await p.screenshot({ path: `${dir}/${String(i).padStart(4, "0")}.png`, clip: box }); }
    cp.execSync(`ffmpeg -v error -y -framerate ${FPS} -i "${dir}/%04d.png" -filter_complex "split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" -loop 0 "${OUT}/${kind}.gif"`);
    console.log(kind, length.toFixed(1) + "s", (fs.statSync(`${OUT}/${kind}.gif`).size / 1e6).toFixed(1) + " MB");
  }
  await b.close();
}
Promise.all((only.length ? only : ["hero", "demo", "gets", "social", "buttons"]).map(one)).catch((e) => { console.error(e); process.exit(1); });
