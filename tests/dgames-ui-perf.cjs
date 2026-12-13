const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "../public");
const CAPTURE_SCREENSHOTS = process.env.CAPTURE_SCREENSHOTS === "1";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
};

const GAMES = [
  "echo-drift",
  "parcel-sort",
  "letter-loom",
  "neon-galaxy",
  "neon-breakout",
  "cyber-road",
  "orbit-guard",
  "flockkeeper",
  "kite-run",
  "tower-of-hue",
];

function startServer() {
  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent(req.url.split("?")[0]);
    if (reqPath === "/favicon.ico") {
      res.writeHead(204);
      return res.end();
    }
    let p = path.join(root, reqPath);
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
      p = path.join(p, "index.html");
    }
    if (!p.startsWith(root) || !fs.existsSync(p)) {
      res.writeHead(404);
      return res.end("Not found");
    }
    res.setHeader("Content-Type", MIME[path.extname(p)] || "application/octet-stream");
    res.end(fs.readFileSync(p));
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function testDGamesUIUnit(browser, baseUrl) {
  const page = await browser.newPage({ viewport: { width: 412, height: 915 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(`${baseUrl}/echo-drift/`, { waitUntil: "networkidle" });

  const result = await page.evaluate(async () => {
    const UI = window.DGamesUI;
    if (!UI) throw new Error("window.DGamesUI missing");

    // 1. Dirty-checked writers
    const el = document.createElement("div");
    document.body.appendChild(el);

    let textWrites = 0;
    const origTextDesc = Object.getOwnPropertyDescriptor(Node.prototype, "textContent");
    Object.defineProperty(el, "textContent", {
      get() {
        return origTextDesc.get.call(this);
      },
      set(v) {
        textWrites++;
        origTextDesc.set.call(this, v);
      },
      configurable: true,
    });

    const t1 = UI.setText(el, "100");
    const t2 = UI.setText(el, "100");
    const t3 = UI.setText(el, "200");
    const t4 = UI.setText(el, 200);

    let htmlWrites = 0;
    const origHtmlDesc = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
    Object.defineProperty(el, "innerHTML", {
      get() {
        return origHtmlDesc.get.call(this);
      },
      set(v) {
        htmlWrites++;
        origHtmlDesc.set.call(this, v);
      },
      configurable: true,
    });

    const h1 = UI.setHtml(el, "<em>A</em>");
    const h2 = UI.setHtml(el, "<em>A</em>");
    const h3 = UI.setHtml(el, "<em>B</em>");
    // Alternating setText after setHtml must still write even if previous text was "200"
    const t5 = UI.setText(el, "200");

    let toggleCalls = 0;
    const origToggle = el.classList.toggle.bind(el.classList);
    el.classList.toggle = (cls, force) => {
      toggleCalls++;
      return origToggle(cls, force);
    };

    const c0 = UI.toggleClass(el, "active", false); // already false -> skip
    const c1 = UI.toggleClass(el, "active", true);
    const c2 = UI.toggleClass(el, "active", true);
    const c3 = UI.toggleClass(el, "active", false);
    const c4 = UI.toggleClass(el, "active", false);

    const s1 = UI.setStyle(el, "opacity", "0.5");
    const s2 = UI.setStyle(el, "opacity", "0.5");
    const s3 = UI.setStyle(el, "opacity", "1");

    // 2. watchRect caching + resize + fullscreenchange invalidation
    let gbcrCalls = 0;
    const origGbcr = el.getBoundingClientRect.bind(el);
    el.getBoundingClientRect = () => {
      gbcrCalls++;
      return origGbcr();
    };
    const tracker = UI.watchRect(el);
    tracker.read();
    tracker.read();
    tracker.read();
    const gbcrAfterCachedReads = gbcrCalls;

    window.dispatchEvent(new Event("resize"));
    tracker.read();
    const gbcrAfterResize = gbcrCalls;

    document.dispatchEvent(new Event("fullscreenchange"));
    tracker.read();
    const gbcrAfterFullscreen = gbcrCalls;

    tracker.dispose();

    // 3. createBestStore memory update + flush + pagehide
    const testKey = "__dgames_ui_test_best__";
    localStorage.removeItem(testKey);
    let lsWrites = 0;
    const origSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === testKey) lsWrites++;
      return origSetItem.call(this, k, v);
    };

    const store = UI.createBestStore(testKey, 10);
    const initialBest = store.get();
    store.update(5);
    store.update(25);
    store.update(40);
    const lsWritesBeforeFlush = lsWrites;
    const memBest = store.get();
    const flushed1 = store.flush();
    const flushed2 = store.flush(); // not dirty -> should not write
    const lsWritesAfterFlush = lsWrites;
    const persisted1 = localStorage.getItem(testKey);

    store.update(99);
    window.dispatchEvent(new Event("pagehide"));
    const persistedAfterPagehide = localStorage.getItem(testKey);
    const lsWritesAfterPagehide = lsWrites;

    Storage.prototype.setItem = origSetItem;
    localStorage.removeItem(testKey);
    el.remove();

    return {
      textWrites,
      textReturns: [t1, t2, t3, t4, t5],
      htmlWrites,
      htmlReturns: [h1, h2, h3],
      toggleCalls,
      classReturns: [c0, c1, c2, c3, c4],
      styleReturns: [s1, s2, s3],
      gbcrAfterCachedReads,
      gbcrAfterResize,
      gbcrAfterFullscreen,
      initialBest,
      lsWritesBeforeFlush,
      memBest,
      flushed1,
      flushed2,
      lsWritesAfterFlush,
      persisted1,
      persistedAfterPagehide,
      lsWritesAfterPagehide,
    };
  });

  await page.close();

  assert.deepStrictEqual(errors, [], `Unexpected page errors: ${errors.join("; ")}`);
  assert.strictEqual(result.textWrites, 3, "setText should only write on changed values (and after setHtml)");
  assert.deepStrictEqual(result.textReturns, [true, false, true, false, true]);
  assert.strictEqual(result.htmlWrites, 2, "setHtml should only write on changed values");
  assert.deepStrictEqual(result.htmlReturns, [true, false, true]);
  assert.strictEqual(result.toggleCalls, 2, "toggleClass should skip initial no-op and repeated values");
  assert.deepStrictEqual(result.classReturns, [false, true, false, true, false]);
  assert.deepStrictEqual(result.styleReturns, [true, false, true]);
  assert.strictEqual(result.gbcrAfterCachedReads, 1, "watchRect should cache getBoundingClientRect");
  assert.strictEqual(result.gbcrAfterResize, 2, "watchRect should refresh on resize");
  assert.strictEqual(result.gbcrAfterFullscreen, 3, "watchRect should refresh on fullscreenchange");
  assert.strictEqual(result.initialBest, 10);
  assert.strictEqual(result.lsWritesBeforeFlush, 0, "createBestStore.update must not write localStorage");
  assert.strictEqual(result.memBest, 40);
  assert.strictEqual(result.flushed1, true);
  assert.strictEqual(result.flushed2, false);
  assert.strictEqual(result.lsWritesAfterFlush, 1);
  assert.strictEqual(result.persisted1, "40");
  assert.strictEqual(result.persistedAfterPagehide, "99");
  assert.strictEqual(result.lsWritesAfterPagehide, 2);

  console.log("PASS: DGamesUI unit/browser checks");
}

async function profileGame(browser, baseUrl, game) {
  const page = await browser.newPage({ viewport: { width: 412, height: 915 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");

  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto(`${baseUrl}/${game}/`, { waitUntil: "networkidle" });

  // Verify DGamesUI is loaded
  const hasUI = await page.evaluate(() => Boolean(window.DGamesUI));
  assert.strictEqual(hasUI, true, `${game}: window.DGamesUI missing`);

  // Verify letter-loom has no unused canvas
  if (game === "letter-loom") {
    const canvasCount = await page.locator("canvas#game").count();
    assert.strictEqual(canvasCount, 0, "letter-loom should not contain unused #game canvas");
  }

  // Start the game
  await page.locator("#start").click();
  // Let startup layout and initial ResizeObserver settle
  await page.waitForTimeout(300);

  if (CAPTURE_SCREENSHOTS && ["echo-drift", "letter-loom", "neon-galaxy", "parcel-sort"].includes(game)) {
    await page.screenshot({ path: `/tmp/dgames-${game}-412x915.png` });
  }

  // Install counters for the 2.5s active steady-gameplay window
  await page.evaluate(() => {
    const stats = {
      gbcr: 0,
      innerHTML: 0,
      qsa: 0,
      classToggle: 0,
      lsSetItem: 0,
      frames: 0,
    };
    window.__perfStats = stats;

    const origGbcr = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (...args) {
      stats.gbcr++;
      return origGbcr.apply(this, args);
    };

    const htmlDesc = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
    Object.defineProperty(Element.prototype, "innerHTML", {
      get: htmlDesc.get,
      set(v) {
        stats.innerHTML++;
        return htmlDesc.set.call(this, v);
      },
      configurable: true,
    });

    const origQsa = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (...args) {
      stats.qsa++;
      return origQsa.apply(this, args);
    };

    const origToggle = DOMTokenList.prototype.toggle;
    DOMTokenList.prototype.toggle = function (...args) {
      stats.classToggle++;
      return origToggle.apply(this, args);
    };

    const origSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (...args) {
      stats.lsSetItem++;
      return origSetItem.apply(this, args);
    };

    let active = true;
    window.__stopPerf = () => {
      active = false;
    };
    const tick = () => {
      if (!active) return;
      stats.frames++;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  const mStart = await cdp.send("Performance.getMetrics");
  const getMetric = (m, name) => (m.metrics.find((x) => x.name === name) || { value: 0 }).value;
  const layoutStart = getMetric(mStart, "LayoutCount");
  const t0 = Date.now();

  await page.waitForTimeout(2500);

  const elapsedSec = (Date.now() - t0) / 1000;
  const mEnd = await cdp.send("Performance.getMetrics");
  const layoutEnd = getMetric(mEnd, "LayoutCount");
  const stats = await page.evaluate(() => {
    window.__stopPerf();
    return window.__perfStats;
  });

  const layoutPerSec = Number(((layoutEnd - layoutStart) / elapsedSec).toFixed(2));

  // Extra functional check on tower-of-hue: placing blocks should not call localStorage.setItem until gameOver
  if (game === "tower-of-hue") {
    const lsBefore = stats.lsSetItem;
    await page.evaluate(() => {
      window.__tw.placeAligned();
      window.__tw.placeAligned();
    });
    const afterPlace = await page.evaluate(() => ({
      lsSetItem: window.__perfStats.lsSetItem,
      score: window.__tw.s().score,
      persisted: localStorage.getItem("tower-best"),
    }));
    assert.strictEqual(afterPlace.score, 2, "tower-of-hue should score 2 after 2 aligned placements");
    assert.strictEqual(afterPlace.lsSetItem, lsBefore, "tower-of-hue place() must not write localStorage");
  }

  // Extra functional check on letter-loom: typing next letter updates prompt
  if (game === "letter-loom") {
    const nextLetter = await page.evaluate(() => {
      const k = document.querySelector(".key.is-next");
      return k ? k.dataset.letter : null;
    });
    assert.ok(nextLetter, "letter-loom should mark the next key");
    await page.keyboard.press(nextLetter);
    const typedCount = await page.locator("#prompt .typed").count();
    assert.strictEqual(typedCount, 1, "letter-loom should update prompt after keypress");
  }

  await page.close();

  assert.deepStrictEqual(errors, [], `${game}: unexpected errors: ${errors.join("; ")}`);

  return {
    game,
    elapsedSec: Number(elapsedSec.toFixed(2)),
    frames: stats.frames,
    layoutCount: layoutEnd - layoutStart,
    layoutPerSec,
    gbcr: stats.gbcr,
    innerHTML: stats.innerHTML,
    qsa: stats.qsa,
    classToggle: stats.classToggle,
    lsSetItem: stats.lsSetItem,
  };
}

(async () => {
  const { server, baseUrl } = await startServer();
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });

  try {
    await testDGamesUIUnit(browser, baseUrl);

    const results = [];
    for (const game of GAMES) {
      const r = await profileGame(browser, baseUrl, game);
      results.push(r);
      console.log(
        `${r.game.padEnd(15)} frames=${String(r.frames).padStart(3)} layout/s=${String(r.layoutPerSec).padStart(4)} gbcr=${r.gbcr} innerHTML=${r.innerHTML} qsa=${r.qsa} classToggle=${r.classToggle} lsSet=${r.lsSetItem}`,
      );
    }

    const byGame = Object.fromEntries(results.map((r) => [r.game, r]));

    // Acceptance criteria assertions
    assert.strictEqual(byGame["echo-drift"].gbcr, 0, "echo-drift must have 0 getBoundingClientRect calls");
    assert.strictEqual(byGame["parcel-sort"].gbcr, 0, "parcel-sort must have 0 getBoundingClientRect calls");
    assert.strictEqual(byGame["letter-loom"].innerHTML, 0, "letter-loom must have 0 innerHTML writes during steady gameplay");
    assert.strictEqual(byGame["letter-loom"].qsa, 0, "letter-loom must have 0 querySelectorAll calls during steady gameplay");
    assert.strictEqual(byGame["letter-loom"].classToggle, 0, "letter-loom must have 0 classList.toggle calls during steady gameplay");
    assert.strictEqual(byGame["neon-galaxy"].innerHTML, 0, "neon-galaxy must have 0 innerHTML writes during steady gameplay");
    assert.strictEqual(byGame["neon-galaxy"].qsa, 0, "neon-galaxy must have 0 querySelectorAll calls during steady gameplay");
    assert.strictEqual(byGame["neon-galaxy"].classToggle, 0, "neon-galaxy must have 0 classList.toggle calls during steady gameplay");

    assert.ok(byGame["echo-drift"].layoutPerSec < 2, `echo-drift LayoutCount/s (${byGame["echo-drift"].layoutPerSec}) must be < 2`);
    assert.ok(byGame["letter-loom"].layoutPerSec < 2, `letter-loom LayoutCount/s (${byGame["letter-loom"].layoutPerSec}) must be < 2`);
    assert.ok(byGame["neon-galaxy"].layoutPerSec < 2, `neon-galaxy LayoutCount/s (${byGame["neon-galaxy"].layoutPerSec}) must be < 2`);

    console.log("\nALL 10 STANDALONE GAMES PASSED DOM-THRASHING & LAYOUT CHECKS!");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
