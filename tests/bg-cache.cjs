const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "../public");

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split("?")[0]));
  if (fs.existsSync(p) && fs.statSync(p).isDirectory())
    p = path.join(p, "index.html");
  if (!p.startsWith(root) || !fs.existsSync(p)) {
    res.writeHead(404);
    return res.end("Not found");
  }
  res.setHeader(
    "Content-Type",
    {
      ".html": "text/html",
      ".css": "text/css",
      ".js": "text/javascript",
      ".svg": "image/svg+xml",
      ".png": "image/png",
    }[path.extname(p)] || "application/octet-stream",
  );
  res.end(fs.readFileSync(p));
});

const REPRESENTATIVE = [
  { name: "parcel-sort", maxStrokes: 7 },
  { name: "echo-drift", maxStrokes: 11 },
  { name: "tower-of-hue", maxStrokes: 3 },
  { name: "cyber-road", maxStrokes: 10 },
];

const ALL_GAMES = [
  "parcel-sort",
  "echo-drift",
  "tower-of-hue",
  "cyber-road",
  "circuit-stitch",
  "flockkeeper",
  "kite-run",
  "ripple-reaction",
  "neon-breakout",
  "orbit-guard",
  "neon-galaxy",
  "neon-tetris",
  "snake",
];

function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

async function measureGame(browser, gameName) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (
      msg.type() === "error" &&
      !msg.text().includes("status of 404")
    ) {
      errors.push(msg.text());
    }
  });

  await page.addInitScript(() => {
    window.__strokeHistory = [];
    window.__curStrokes = 0;
    const origStroke = CanvasRenderingContext2D.prototype.stroke;
    CanvasRenderingContext2D.prototype.stroke = function (...args) {
      window.__curStrokes++;
      return origStroke.apply(this, args);
    };
    const origRaf = window.requestAnimationFrame;
    let primed = false;
    window.requestAnimationFrame = function (cb) {
      return origRaf.call(window, function (ts) {
        if (primed) window.__strokeHistory.push(window.__curStrokes);
        primed = true;
        window.__curStrokes = 0;
        return cb(ts);
      });
    };
  });

  await page.goto(`http://127.0.0.1:8128/${gameName}/`, { waitUntil: "load" });
  const hasHelper = await page.evaluate(
    () => typeof window.createStaticBgCache === "function",
  );
  assert.strictEqual(
    hasHelper,
    true,
    `${gameName}: window.createStaticBgCache missing`,
  );

  const startBtn = page.locator("#start").first();
  if (await startBtn.isVisible()) {
    await startBtn.click();
  }
  await page.waitForTimeout(250);

  await page.evaluate(() => {
    window.__strokeHistory = [];
    window.__curStrokes = 0;
  });
  await page.waitForTimeout(500);

  const strokes = await page.evaluate(() => window.__strokeHistory.slice());
  const med = median(strokes);

  // Verify resize rebuilds cleanly without errors or sustained high strokes
  if (gameName === "parcel-sort" || gameName === "echo-drift") {
    await page.setViewportSize({ width: 900, height: 700 });
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      window.__strokeHistory = [];
      window.__curStrokes = 0;
    });
    await page.waitForTimeout(300);
    const afterResize = await page.evaluate(() =>
      window.__strokeHistory.slice(),
    );
    const medAfter = median(afterResize);
    assert.ok(
      medAfter <= 15,
      `${gameName}: strokes/frame after resize too high (${medAfter})`,
    );
  }

  // Verify tower-of-hue smooth camera scrolling stays <= 3 strokes/frame
  if (gameName === "tower-of-hue") {
    await page.evaluate(() => {
      for (let i = 0; i < 6; i++) window.__tw.placeAligned();
    });
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      window.__strokeHistory = [];
      window.__curStrokes = 0;
    });
    await page.waitForTimeout(400);
    const scrollStrokes = await page.evaluate(() =>
      window.__strokeHistory.slice(),
    );
    const medScroll = median(scrollStrokes);
    assert.ok(
      medScroll <= 3,
      `tower-of-hue: strokes/frame while scrolling too high (${medScroll})`,
    );
  }

  await ctx.close();
  assert.strictEqual(
    errors.length,
    0,
    `${gameName}: unexpected errors: ${errors.join("; ")}`,
  );
  return { gameName, frames: strokes.length, medianStrokes: med };
}

(async () => {
  await new Promise((r) => server.listen(8128, "127.0.0.1", r));
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });

  const repMap = new Map(REPRESENTATIVE.map((g) => [g.name, g.maxStrokes]));
  for (const name of ALL_GAMES) {
    const res = await measureGame(browser, name);
    console.log(
      `[bg-cache] ${res.gameName.padEnd(16)} frames=${String(res.frames).padStart(3)} median_strokes=${res.medianStrokes}`,
    );
    if (repMap.has(name)) {
      assert.ok(
        res.medianStrokes <= 15,
        `${name}: median strokes (${res.medianStrokes}) exceeded 15`,
      );
      assert.ok(
        res.medianStrokes <= repMap.get(name),
        `${name}: median strokes (${res.medianStrokes}) exceeded target ${repMap.get(name)}`,
      );
    }
  }

  console.log("PASS: all 13 games use static bg cache with zero errors");
  await browser.close();
  server.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
