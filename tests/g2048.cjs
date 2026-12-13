const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "../public");
const artifacts = process.env.ARTIFACTS_DIR || "/tmp/dgames-2048";
fs.mkdirSync(artifacts, { recursive: true });

const MIME = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split("?")[0]));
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

async function readBoardState(page) {
  return page.evaluate(() => {
    const tls = Array.from(document.querySelectorAll("#g48b2 .tl"));
    const tiles = tls
      .map((el) => ({
        id: el.dataset.t,
        v: Number(el.textContent),
        translate: el.style.translate,
        left: el.style.left,
        top: el.style.top,
      }))
      .sort((a, b) => Number(a.id) - Number(b.id));
    return {
      cells: document.querySelectorAll("#g48b2 .cells i").length,
      tlCount: tls.length,
      moves: Number(document.querySelector("#g48m")?.textContent || 0),
      score: Number(document.querySelector("#g-score")?.textContent || 0),
      tiles,
    };
  });
}

async function runBoardSuite(browser, port, { name, level, expectedCells, movesCount }) {
  const page = await browser.newPage({ viewport: { width: 430, height: 932 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");

  await page.addInitScript((lv) => {
    // Deterministic PRNG for repeatable merges and Undo assertions
    let seed = 2048 + lv * 97;
    Math.random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    localStorage.setItem("dg1p:2048:seen", "true");
    localStorage.setItem("dg1p:2048:level", String(lv));
    localStorage.setItem("dg1p:sound", "off");
  }, level);

  await page.goto(`http://127.0.0.1:${port}/arcade/index.html?embed=1#2048`);
  await page.locator("#su-go").click();
  await page.locator("#g48b2 .tl").first().waitFor();

  // Verify CSS uses composited translate transition and scale keyframes
  const cssText = await page.evaluate(() => document.getElementById("css-g2048")?.textContent || "");
  assert.ok(cssText.includes("transition:translate"), "Expected .g48 .tl to transition translate");
  assert.ok(!cssText.includes("transition:left"), "Did not expect .g48 .tl to transition left/top");
  assert.ok(cssText.includes("@keyframes g48in{from{scale:.2}to{scale:1}}"), "Expected g48in to animate scale");
  assert.ok(cssText.includes("@keyframes g48pop{40%{scale:1.18}}"), "Expected g48pop to animate scale");

  const initial = await readBoardState(page);
  assert.equal(initial.cells, expectedCells, `${name}: expected ${expectedCells} cells`);
  assert.equal(initial.tlCount, 2, `${name}: expected 2 starting tiles`);

  const getLayoutCount = async () => {
    const { metrics } = await cdp.send("Performance.getMetrics");
    return metrics.find((m) => m.name === "LayoutCount")?.value || 0;
  };

  const keys = ["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"];
  let mergedAndVerifiedUndo = false;
  let verifiedBlockedSwipe = false;
  let maxLayoutDelta = 0;
  let totalLayoutDelta = 0;
  let totalMs = 0;
  let maxMs = 0;
  let totalMovesExecuted = 0;

  for (let i = 0; i < movesCount; i++) {
    const before = await readBoardState(page);
    const key = keys[i % keys.length];

    const beforeL = await getLayoutCount();
    const t0 = performance.now();
    await page.keyboard.press(key);
    const dt = performance.now() - t0;
    const afterL = await getLayoutCount();

    const dL = afterL - beforeL;
    totalLayoutDelta += dL;
    if (dL > maxLayoutDelta) maxLayoutDelta = dL;
    totalMs += dt;
    if (dt > maxMs) maxMs = dt;
    totalMovesExecuted++;

    const after = await readBoardState(page);

    // Every tile must use composited translate positioning and never inline left/top
    const seenPositions = new Set();
    for (const tile of after.tiles) {
      assert.match(
        tile.translate,
        /^-?[\d.]+px(\s+-?[\d.]+px(\s+0px)?)?$/,
        `${name}: expected composited translate, got "${tile.translate}"`
      );
      assert.equal(tile.left, "", `${name}: inline style.left must be empty`);
      assert.equal(tile.top, "", `${name}: inline style.top must be empty`);
      assert.ok(
        !seenPositions.has(tile.translate),
        `${name}: duplicate tile position ${tile.translate} indicates leaked DOM node`
      );
      seenPositions.add(tile.translate);
    }

    assert.ok(
      after.tlCount <= expectedCells,
      `${name}: .tl count (${after.tlCount}) exceeded board capacity (${expectedCells})`
    );

    if (after.moves === before.moves) {
      // Blocked swipe must not remove active tiles
      assert.deepStrictEqual(after.tiles, before.tiles, `${name}: blocked swipe altered active tiles`);
      verifiedBlockedSwipe = true;
    } else if (after.score > before.score) {
      // At least one merge occurred: net tile count must be <= before.tlCount (at least 1 absorbed tile removed + 1 spawned)
      assert.ok(
        after.tlCount <= before.tlCount,
        `${name}: expected .tl count after merge (${after.tlCount}) <= before (${before.tlCount})`
      );

      if (!mergedAndVerifiedUndo) {
        const undoBtn = page.locator('button[aria-label="Undo last move"]');
        if (await undoBtn.isVisible()) {
          await undoBtn.click();
          const undone = await readBoardState(page);
          assert.equal(undone.moves, before.moves, `${name}: Undo did not restore moves`);
          assert.equal(undone.score, before.score, `${name}: Undo did not restore score`);
          assert.equal(undone.tlCount, before.tlCount, `${name}: Undo .tl count mismatch`);
          assert.deepStrictEqual(undone.tiles, before.tiles, `${name}: Undo board state mismatch`);
          mergedAndVerifiedUndo = true;
        }
      }
    }

    // If win/game-over dialog appears, stop early after verifying
    const keepBtn = page.getByRole("button", { name: "Keep merging" });
    if (await keepBtn.isVisible().catch(() => false)) {
      await keepBtn.click();
    } else if (await page.getByRole("button", { name: "Try again" }).isVisible().catch(() => false)) {
      break;
    }
  }

  // Explicitly test a blocked swipe if one didn't occur naturally
  if (!verifiedBlockedSwipe) {
    for (let j = 0; j < 6; j++) {
      const before = await readBoardState(page);
      await page.keyboard.press("ArrowLeft");
      const after = await readBoardState(page);
      if (after.moves === before.moves) {
        assert.deepStrictEqual(after.tiles, before.tiles, `${name}: blocked swipe altered active tiles`);
        verifiedBlockedSwipe = true;
        break;
      }
    }
  }

  assert.ok(mergedAndVerifiedUndo, `${name}: expected at least one merge + Undo verification`);
  assert.ok(verifiedBlockedSwipe, `${name}: expected at least one blocked-swipe verification`);
  assert.equal(errors.length, 0, `${name}: page errors: ${errors.join("; ")}`);

  // Capture screenshot of board state
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(artifacts, `g2048-${name}.png`) });

  const finalState = await readBoardState(page);
  const avgLayoutDelta = +(totalLayoutDelta / totalMovesExecuted).toFixed(2);
  const avgMs = +(totalMs / totalMovesExecuted).toFixed(2);

  // Performance assertions: hoisted clientWidth + composited transform eliminates per-tile layout thrashing
  assert.ok(
    maxLayoutDelta <= 2,
    `${name}: expected max LayoutCount delta <= 2, got ${maxLayoutDelta}`
  );
  assert.ok(
    avgLayoutDelta <= 2,
    `${name}: expected avg LayoutCount delta <= 2, got ${avgLayoutDelta}`
  );

  await page.close();

  return {
    name,
    level,
    cells: expectedCells,
    movesExecuted: totalMovesExecuted,
    finalMoves: finalState.moves,
    finalScore: finalState.score,
    finalTlCount: finalState.tlCount,
    totalLayoutDelta,
    avgLayoutDelta,
    maxLayoutDelta,
    avgMs,
    maxMs: +maxMs.toFixed(2),
  };
}

(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });

  try {
    const r4 = await runBoardSuite(browser, port, {
      name: "4x4",
      level: 1,
      expectedCells: 16,
      movesCount: 80,
    });
    const r5 = await runBoardSuite(browser, port, {
      name: "5x5",
      level: 12,
      expectedCells: 25,
      movesCount: 160,
    });

    console.log(JSON.stringify({ g2048_4x4: r4, g2048_5x5: r5 }, null, 2));
    console.log("PASS: 2048 4x4 & 5x5 tile Map tracking, Undo, blocked swipe, transform positioning, and CDP layout metrics");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
