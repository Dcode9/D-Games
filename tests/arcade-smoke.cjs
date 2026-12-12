const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "../public");
const artifacts = process.env.ARTIFACTS_DIR || "/tmp/dgames-arcade-test";
fs.mkdirSync(artifacts, { recursive: true });

const MIME = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split("?")[0]);
  if (urlPath === "/favicon.ico") {
    res.writeHead(204);
    return res.end();
  }
  let p = path.join(root, urlPath);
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

async function openGame(page, baseUrl, hash, opts = {}) {
  await page.goto(`${baseUrl}/arcade/#${hash}`);
  if (opts.level) {
    await page.evaluate(
      ({ id, level }) => {
        localStorage.setItem(`dg1p:${id}:level`, JSON.stringify(level));
        localStorage.setItem(`dg1p:${id}:max`, JSON.stringify(level));
      },
      { id: hash, level: opts.level },
    );
    await page.reload();
  }
  const introGo = page.locator("#intro-go");
  if (await introGo.isVisible()) {
    await introGo.click();
  }
  const suGo = page.locator("#su-go");
  await suGo.waitFor({ state: "visible" });
  await suGo.click();
}

async function testSlide(browser, baseUrl, viewport, tag) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await openGame(page, baseUrl, "slide");
  await page.locator("#slb .tl").first().waitFor({ state: "visible" });

  const info = await page.evaluate(() => {
    const board = document.querySelector("#slb");
    const N = 3;
    const gap = 7;
    const w = (board.clientWidth - gap * (N - 1)) / N;
    const step = w + gap;
    const tiles = [...board.querySelectorAll(".tl")].map((el) => {
      const left = parseFloat(el.style.left);
      const top = parseFloat(el.style.top);
      const col = Math.round(left / step);
      const row = Math.round(top / step);
      return {
        val: Number(el.textContent),
        left,
        top,
        col,
        row,
        idx: row * N + col,
      };
    });
    const occupied = new Set(tiles.map((t) => t.idx));
    let blankIdx = -1;
    for (let i = 0; i < N * N; i++) {
      if (!occupied.has(i)) {
        blankIdx = i;
        break;
      }
    }
    const bx = blankIdx % N;
    const by = (blankIdx / N) | 0;
    const neighbor = tiles.find(
      (t) => Math.abs(t.col - bx) + Math.abs(t.row - by) === 1,
    );
    return {
      blankIdx,
      blankX: bx * step,
      blankY: by * step,
      neighbor,
    };
  });

  assert.ok(info.blankIdx >= 0, "Slide Puzzle should have a blank gap");
  assert.ok(info.neighbor, "Slide Puzzle should have a tile adjacent to the gap");

  const tileLoc = page.locator("#slb .tl", { hasText: new RegExp(`^${info.neighbor.val}$`) });
  await tileLoc.dispatchEvent("pointerdown");

  const afterMove = await page.evaluate((val) => {
    const el = [...document.querySelectorAll("#slb .tl")].find(
      (n) => Number(n.textContent) === val,
    );
    return {
      moves: document.querySelector("#slm").textContent,
      left: parseFloat(el.style.left),
      top: parseFloat(el.style.top),
      isHome: el.classList.contains("home"),
    };
  }, info.neighbor.val);

  assert.equal(afterMove.moves, "1", "Slide Puzzle #slm should increment to 1");
  assert.ok(
    Math.abs(afterMove.left - info.blankX) < 1 && Math.abs(afterMove.top - info.blankY) < 1,
    `Slide Puzzle tile ${info.neighbor.val} should move to gap (${info.blankX}, ${info.blankY}), got (${afterMove.left}, ${afterMove.top})`,
  );
  assert.equal(
    afterMove.isHome,
    info.neighbor.val === info.blankIdx + 1,
    "Slide Puzzle tile .home class should reflect its new slot",
  );

  // Move the same tile back into its original slot to confirm repeated moves work
  await tileLoc.dispatchEvent("pointerdown");
  const afterReturn = await page.evaluate((val) => {
    const el = [...document.querySelectorAll("#slb .tl")].find(
      (n) => Number(n.textContent) === val,
    );
    return {
      moves: document.querySelector("#slm").textContent,
      left: parseFloat(el.style.left),
      top: parseFloat(el.style.top),
    };
  }, info.neighbor.val);
  assert.equal(afterReturn.moves, "2", "Slide Puzzle #slm should increment to 2");
  assert.ok(
    Math.abs(afterReturn.left - info.neighbor.left) < 1 &&
      Math.abs(afterReturn.top - info.neighbor.top) < 1,
    "Slide Puzzle tile should return cleanly to its prior coordinates",
  );

  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(artifacts, `slide-${tag}.png`) });
  assert.deepEqual(errors, [], `Slide Puzzle (${tag}) had console/page errors: ${errors.join("; ")}`);
  await ctx.close();
}

async function test2048(browser, baseUrl, viewport, tag) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await openGame(page, baseUrl, "2048");
  await page.locator(".g48 .tl").first().waitFor({ state: "visible" });

  const keys = ["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"];
  let mergedOccurred = false;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press(keys[i % keys.length]);
    const state = await page.evaluate(() => {
      const els = [...document.querySelectorAll(".g48 .tl")];
      const positions = els.map(
        (e) => `${Math.round(parseFloat(e.style.left))},${Math.round(parseFloat(e.style.top))}`,
      );
      const uniquePositions = new Set(positions);
      return {
        count: els.length,
        uniqueCount: uniquePositions.size,
        score: Number(document.querySelector("#g-score").textContent) || 0,
        moves: Number(document.querySelector("#g48m").textContent) || 0,
      };
    });

    assert.ok(state.count <= 16, `2048 .tl count (${state.count}) must never exceed 16`);
    assert.equal(
      state.count,
      state.uniqueCount,
      `2048 should have no ghost/overlapping .tl nodes (count=${state.count}, unique=${state.uniqueCount})`,
    );
    if (state.score > 0 && state.moves >= 8) {
      mergedOccurred = true;
    }
    if (mergedOccurred && i >= 20) break;
  }

  assert.ok(mergedOccurred, "2048 should have completed merges during play");

  const beforeUndo = await page.evaluate(() => ({
    moves: Number(document.querySelector("#g48m").textContent),
    count: document.querySelectorAll(".g48 .tl").length,
  }));

  await page.locator('button[aria-label="Undo last move"]').click();
  const afterUndo = await page.evaluate(() => {
    const els = [...document.querySelectorAll(".g48 .tl")];
    const positions = new Set(
      els.map((e) => `${Math.round(parseFloat(e.style.left))},${Math.round(parseFloat(e.style.top))}`),
    );
    return {
      moves: Number(document.querySelector("#g48m").textContent),
      count: els.length,
      uniqueCount: positions.size,
    };
  });

  assert.equal(afterUndo.moves, beforeUndo.moves - 1, "2048 Undo should restore previous move count");
  assert.equal(afterUndo.count, afterUndo.uniqueCount, "2048 Undo should leave no ghost tiles");
  assert.ok(afterUndo.count <= 16, "2048 Undo .tl count must not exceed 16");

  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(artifacts, `g2048-${tag}.png`) });
  assert.deepEqual(errors, [], `2048 (${tag}) had console/page errors: ${errors.join("; ")}`);
  await ctx.close();
}

async function testReaction(browser, baseUrl, viewport, tag) {
  const ctx = await browser.newContext({ viewport });
  // Deterministic Math.random so Level 12 always triggers a fake flash quickly (~522ms)
  await ctx.addInitScript(() => {
    Math.random = () => 0.1;
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await page.goto(`${baseUrl}/arcade/#reaction`);
  await page.evaluate(() => {
    localStorage.setItem("dg1p:reaction:level", JSON.stringify(12));
    localStorage.setItem("dg1p:reaction:max", JSON.stringify(12));
  });
  await page.reload();
  const introGo = page.locator("#intro-go");
  if (await introGo.isVisible()) await introGo.click();
  await page.locator("#su-go").waitFor({ state: "visible" });

  // Observe #board before starting so we tap synchronously the instant .orb.fake appears
  await page.evaluate(() => {
    window.__rxnFakeTapped = false;
    window.__rxnFakeFeedback = null;
    window.__rxnLeakedGo = false;
    window.__rxnRearmed = false;
    const board = document.querySelector("#board");
    window.__rxnObserver = new MutationObserver(() => {
      const orb = document.querySelector("#rxo");
      if (!orb) return;
      if (!window.__rxnFakeTapped && orb.classList.contains("fake")) {
        window.__rxnFakeTapped = true;
        orb.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
        window.__rxnFakeFeedback = {
          cls: orb.className,
          text: document.querySelector("#rxs").textContent,
        };
      } else if (window.__rxnFakeTapped) {
        if (!window.__rxnRearmed && orb.classList.contains("go")) {
          window.__rxnLeakedGo = true;
        }
        if (orb.classList.contains("wait")) {
          window.__rxnRearmed = true;
        }
      }
    });
    window.__rxnObserver.observe(board, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class"],
    });
  });

  await page.locator("#su-go").click();
  await page.waitForFunction(() => window.__rxnFakeTapped === true, null, { timeout: 4000 });
  const fakeFeedback = await page.evaluate(() => window.__rxnFakeFeedback);
  assert.ok(fakeFeedback.cls.includes("early"), "Reaction orb should enter .early state on fake tap");
  assert.equal(fakeFeedback.text, "Not that one!", 'Fake-flash tap should display "Not that one!"');

  await page.screenshot({ path: path.join(artifacts, `reaction-fake-${tag}.png`) });

  // Wait for the fresh round to arm after the 1100ms cooldown
  await page.locator("#rxo.wait").waitFor({ state: "visible", timeout: 3000 });
  const leakCheck = await page.evaluate(() => {
    if (window.__rxnObserver) window.__rxnObserver.disconnect();
    return { leakedGo: window.__rxnLeakedGo, rearmed: window.__rxnRearmed };
  });
  assert.equal(leakCheck.leakedGo, false, ".orb.go must not fire during the 1100ms cooldown");
  assert.equal(leakCheck.rearmed, true, "Reaction Time should arm a fresh round after cooldown");

  // Also verify wait-state early tap displays "Too soon!"
  await page.locator("#rxo").dispatchEvent("pointerdown");
  const waitFeedback = await page.locator("#rxs").textContent();
  assert.equal(waitFeedback, "Too soon!", 'Wait-state tap should display "Too soon!"');

  // Let the next round arm and reach .orb.go, then tap to verify a normal round succeeds
  await page.locator("#rxo.go").waitFor({ state: "visible", timeout: 5000 });
  await page.locator("#rxo").dispatchEvent("pointerdown");
  const histCount = await page.locator("#rxh b").count();
  assert.ok(histCount >= 2, "Reaction Time should record a valid tap time and average in #rxh");

  assert.deepEqual(errors, [], `Reaction Time (${tag}) had console/page errors: ${errors.join("; ")}`);
  await ctx.close();
}

async function testSimon(browser, baseUrl, viewport, tag) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  // Record which pads light up during playback via a MutationObserver installed before start
  await page.goto(`${baseUrl}/arcade/#simon`);
  const introGo = page.locator("#intro-go");
  if (await introGo.isVisible()) await introGo.click();
  await page.locator("#su-go").waitFor({ state: "visible" });

  await page.evaluate(() => {
    window.__simonSeq = [];
    const board = document.querySelector("#board");
    const obs = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "attributes" && m.attributeName === "class") {
          const el = m.target;
          if (el.classList.contains("pad") && el.classList.contains("lit")) {
            window.__simonSeq.push(Number(el.dataset.p));
          }
        }
      }
    });
    obs.observe(board, { subtree: true, attributes: true, attributeFilter: ["class"] });
  });

  await page.locator("#su-go").click();
  await page.locator("#scn").waitFor({ state: "visible" });

  // Initial two-step chain should display "2"
  const initialCount = await page.locator("#scn").textContent();
  assert.equal(initialCount, "2", "Simon #scn should show 2 during initial two-step chain");

  // Wait for playback to finish ("Your turn")
  await page.locator("#dock .msg", { hasText: "Your turn" }).waitFor({ state: "visible", timeout: 5000 });
  const observed = await page.evaluate(() => window.__simonSeq.slice());
  assert.equal(observed.length, 2, `Simon should have lit 2 pads, saw ${JSON.stringify(observed)}`);

  // Repeat the two-step chain
  for (const padIdx of observed) {
    await page.locator(`.sim .pad[data-p="${padIdx}"]`).dispatchEvent("pointerdown");
    await page.waitForTimeout(120);
  }

  // Wait for next chain playback and verify #scn increments to "3"
  await page.waitForFunction(
    () => document.querySelector("#scn") && document.querySelector("#scn").textContent === "3",
    null,
    { timeout: 5000 },
  );
  const nextCount = await page.locator("#scn").textContent();
  assert.equal(nextCount, "3", "Simon #scn should increment to 3 after completing the 2-step chain");

  await page.screenshot({ path: path.join(artifacts, `simon-${tag}.png`) });
  assert.deepEqual(errors, [], `Simon (${tag}) had console/page errors: ${errors.join("; ")}`);
  await ctx.close();
}

(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });

  const viewports = [
    { tag: "mobile", width: 412, height: 915 },
    { tag: "desktop", width: 1280, height: 900 },
  ];

  for (const vp of viewports) {
    const size = { width: vp.width, height: vp.height };
    await testSlide(browser, baseUrl, size, vp.tag);
    await test2048(browser, baseUrl, size, vp.tag);
    await testReaction(browser, baseUrl, size, vp.tag);
    await testSimon(browser, baseUrl, size, vp.tag);
  }

  console.log("PASS: Arcade smoke tests (slide, 2048, reaction, simon) at mobile and desktop viewports");
  await browser.close();
  server.close();
})().catch((e) => {
  console.error(e);
  server.close();
  process.exit(1);
});
