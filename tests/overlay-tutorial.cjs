const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "../public");
const screenshotsDir = process.env.SCREENSHOTS_DIR || "";
if (screenshotsDir) fs.mkdirSync(screenshotsDir, { recursive: true });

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

async function waitFor(page, fn, timeout = 8000, interval = 100) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const val = await page.evaluate(fn);
    if (val) return val;
    await page.waitForTimeout(interval);
  }
  throw new Error("Timed out waiting for condition");
}

async function testOrbitGuard(page, baseUrl) {
  await page.goto(`${baseUrl}/orbit-guard/`);
  await page.click("#tutBtn");
  await waitFor(page, () => window.__t.s().tut === 0);

  // Step 0: hold LEFT
  await page.evaluate(() => window.__t.hold("L", true));
  await waitFor(page, () => window.__t.s().tut === 1);
  await page.evaluate(() => window.__t.hold("L", false));

  // Step 1: hold RIGHT
  await page.evaluate(() => window.__t.hold("R", true));
  await waitFor(page, () => window.__t.s().tut === 2);
  await page.evaluate(() => window.__t.hold("R", false));

  // Step 2: let rock hit core (shield is ~1.7..2.3 rad away), verify respawn
  await page.waitForTimeout(5000);
  let s = await page.evaluate(() => window.__t.s());
  assert.equal(s.tut, 2, "Orbit Guard should stay on step 2 after miss");
  assert.equal(s.health, 100, "Orbit Guard tutorial should not lose health");
  assert.ok(s.m > 0, "Orbit Guard step 2 should respawn missed rock");
  if (screenshotsDir) {
    await page.screenshot({ path: path.join(screenshotsDir, "orbit-guard-tut-respawn.png") });
  }
  // Block replacement rock
  await waitFor(page, () => {
    if (window.__t.s().tut === 3) return true;
    window.__t.aim();
    return false;
  });

  // Step 3: rock spawns behind shield; wait for it to hit core and respawn
  await page.waitForTimeout(5000);
  s = await page.evaluate(() => window.__t.s());
  assert.equal(s.tut, 3, "Orbit Guard should stay on step 3 after miss");
  assert.equal(s.health, 100, "Orbit Guard step 3 should not lose health");
  assert.ok(s.m > 0, "Orbit Guard step 3 should respawn missed rock");
  // Flip & block replacement rock
  await page.evaluate(() => window.__t.flip());
  await waitFor(page, () => {
    if (window.__t.s().tut === 4) return true;
    window.__t.aim();
    return false;
  });

  // Step 4: let a rock hit core by keeping shield away, verify respawn
  const missUntil = Date.now() + 5000;
  while (Date.now() < missUntil) {
    await page.evaluate(() => {
      // Aim opposite to nearest threat so we don't accidentally block
      window.__t.aim();
      window.__t.flip();
    });
    await page.waitForTimeout(250);
  }
  s = await page.evaluate(() => window.__t.s());
  assert.equal(s.tut, 4, "Orbit Guard should still be on step 4 after miss");
  assert.equal(s.health, 100, "Orbit Guard step 4 should not lose health");
  assert.ok(s.m > 0, "Orbit Guard step 4 should keep meteors.length > 0");
  // Now block 3 rocks to finish tutorial
  await waitFor(
    page,
    () => {
      window.__t.aim();
      return window.__t.s().tut === null;
    },
    15000,
  );
  console.log("PASS: Orbit Guard tutorial respawn in steps 2, 3, 4");
}

async function testTowerOfHue(page, baseUrl) {
  await page.goto(`${baseUrl}/tower-of-hue/`);
  await page.click("#start");
  await waitFor(page, () => window.__tw.s().state === "play");

  await page.evaluate(() => {
    window.__tw.placeAligned();
    window.__tw.placeAligned();
  });
  const before = await page.evaluate(() => window.__tw.s());
  assert.equal(before.score, 2);
  assert.equal(before.streak, 2);

  // Open HOW TO
  await page.click("#helpBtn");
  assert.equal(await page.locator("#overlay").isVisible(), true);
  assert.equal(await page.locator("#start").innerText(), "RESUME");
  assert.equal((await page.evaluate(() => window.__tw.s())).state, "paused");
  if (screenshotsDir) {
    await page.screenshot({ path: path.join(screenshotsDir, "tower-of-hue-howto.png") });
  }

  // Resume via button
  await page.click("#start");
  assert.equal(await page.locator("#overlay").isVisible(), false);
  let after = await page.evaluate(() => window.__tw.s());
  assert.equal(after.state, "play");
  assert.equal(after.score, before.score);
  assert.equal(after.streak, before.streak);
  assert.equal(after.w, before.w);

  // Resume via Enter
  await page.click("#helpBtn");
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("#overlay").isVisible(), false);
  after = await page.evaluate(() => window.__tw.s());
  assert.equal(after.state, "play");
  assert.equal(after.score, before.score);

  // Resume via Space
  await page.click("#helpBtn");
  await page.keyboard.press("Space");
  assert.equal(await page.locator("#overlay").isVisible(), false);
  after = await page.evaluate(() => window.__tw.s());
  assert.equal(after.state, "play");
  assert.equal(after.score, before.score);

  // Tutorial HOW TO -> Resume
  await page.click("#helpBtn");
  await page.click("#tutBtn");
  await waitFor(page, () => window.__tw.s().tut === 0);
  await page.evaluate(() => window.__tw.placeAligned());
  assert.equal((await page.evaluate(() => window.__tw.s())).tut, 1);
  await page.click("#helpBtn");
  assert.equal(await page.locator("#start").innerText(), "RESUME");
  await page.click("#start");
  after = await page.evaluate(() => window.__tw.s());
  assert.equal(after.state, "play");
  assert.equal(after.tut, 1);
  console.log("PASS: Tower of Hue HOW TO pause-resume (click, Enter, Space, tutorial)");
}

async function testEchoDrift(page, baseUrl) {
  await page.goto(`${baseUrl}/echo-drift/`);
  await page.click("#start");
  await waitFor(page, () => window.__ed.s().state === "play");

  // Collect 2 echoes to build score and chain
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => {
      const n = window.__ed.nearest();
      if (n) window.__ed.moveTo(n.x, n.y);
    });
    await page.waitForTimeout(150);
  }
  const before = await page.evaluate(() => window.__ed.s());
  assert.ok(before.score > 0, "Echo Drift score should be > 0");
  assert.ok(before.chain >= 2, "Echo Drift chain should be >= 2");

  // Simulate held inputs before HOW TO
  await page.keyboard.down("ArrowRight");
  await page.evaluate(() => {
    window.__ed.setBoost(true);
    window.__ed.drag(1, 0);
  });

  // Open HOW TO
  await page.click("#helpBtn");
  await page.keyboard.up("ArrowRight");
  assert.equal(await page.locator("#overlay").isVisible(), true);
  assert.equal(await page.locator("#start").innerText(), "RESUME");
  assert.equal((await page.evaluate(() => window.__ed.s())).state, "paused");

  // Resume via button
  await page.click("#start");
  assert.equal(await page.locator("#overlay").isVisible(), false);
  let after = await page.evaluate(() => window.__ed.s());
  assert.equal(after.state, "play");
  assert.equal(after.score, before.score);
  assert.equal(after.wave, before.wave);
  assert.equal(after.chain, before.chain);

  // Trigger visibilitychange with document.hidden === true
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  assert.equal(await page.locator("#overlay").isVisible(), true);
  assert.equal(await page.locator("#start").innerText(), "RESUME");
  assert.equal((await page.evaluate(() => window.__ed.s())).state, "paused");
  if (screenshotsDir) {
    await page.screenshot({ path: path.join(screenshotsDir, "echo-drift-paused.png") });
  }

  // Restore visibility and resume via Enter
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
  });
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("#overlay").isVisible(), false);
  after = await page.evaluate(() => window.__ed.s());
  assert.equal(after.state, "play");
  assert.equal(after.score, before.score);
  assert.equal(after.wave, before.wave);
  assert.equal(after.chain, before.chain);
  console.log("PASS: Echo Drift HOW TO and visibilitychange pause-resume");
}

async function testParcelSort(page, baseUrl) {
  await page.goto(`${baseUrl}/parcel-sort/`);
  await page.click("#start");
  await waitFor(page, () => window.__ps.state().running);

  // Solve 2 parcels
  for (let n = 0; n < 2; n++) {
    await page.evaluate(() => {
      const t = window.__ps.state().target;
      for (let i = 0; i < 3; i++) {
        if (t & (1 << i)) window.__ps.press(i);
      }
    });
    await page.waitForTimeout(80);
  }
  const before = await page.evaluate(() => window.__ps.state());
  assert.ok(before.score > 0, "Parcel Sort score should be > 0");

  // Open HOW TO
  await page.click("#helpBtn");
  assert.equal(await page.locator("#overlay").isVisible(), true);
  assert.equal(await page.locator("#start").innerText(), "RESUME");
  assert.equal((await page.evaluate(() => window.__ps.state())).running, false);

  // Resume via button
  await page.click("#start");
  assert.equal(await page.locator("#overlay").isVisible(), false);
  let after = await page.evaluate(() => window.__ps.state());
  assert.equal(after.running, true);
  assert.equal(after.score, before.score);

  // Tutorial mode: advance to step 1, open HOW TO, Resume keeps tut=1, Restart tutorial resets to tut=0
  await page.click("#helpBtn");
  await page.click("#tutBtn");
  await waitFor(page, () => window.__ps.state().tut === 0);
  await page.evaluate(() => window.__ps.press(0));
  await waitFor(page, () => window.__ps.state().tut === 1);

  await page.click("#helpBtn");
  assert.equal(await page.locator("#start").innerText(), "RESUME");
  assert.equal(await page.locator("#tutBtn").innerText(), "RESTART TUTORIAL");
  if (screenshotsDir) {
    await page.screenshot({ path: path.join(screenshotsDir, "parcel-sort-tut-howto.png") });
  }

  await page.click("#start");
  after = await page.evaluate(() => window.__ps.state());
  assert.equal(after.running, true);
  assert.equal(after.tut, 1, "Parcel Sort Resume should preserve tutorial step");

  await page.click("#helpBtn");
  await page.click("#tutBtn");
  after = await page.evaluate(() => window.__ps.state());
  assert.equal(after.running, true);
  assert.equal(after.tut, 0, "Parcel Sort Restart tutorial should restart tutorial, not normal run");
  console.log("PASS: Parcel Sort HOW TO pause-resume and tutorial restart");
}

async function testNeonTetris(page, baseUrl) {
  await page.goto(`${baseUrl}/neon-tetris/`);
  await page.click("#tutBtn");
  await waitFor(page, () => window.__t.s().tut === 0);

  // Open HOW TO during tutorial
  await page.click("#helpBtn");
  assert.equal(await page.locator("#overlay").isVisible(), true);
  assert.equal(await page.locator("#start").innerText(), "RESUME");
  assert.equal(await page.locator("#tutBtn").innerText(), "RESTART TUTORIAL");
  if (screenshotsDir) {
    await page.screenshot({ path: path.join(screenshotsDir, "neon-tetris-tut-howto.png") });
  }

  // Pressing Enter while paused must resume tutorial, NOT start a normal game
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("#overlay").isVisible(), false);
  let s = await page.evaluate(() => window.__t.s());
  assert.equal(s.running, true);
  assert.equal(s.tut, 0, "Neon Tetris Enter while paused should not exit tutorial");

  // Open HOW TO and click Resume
  await page.click("#helpBtn");
  await page.click("#start");
  assert.equal(await page.locator("#overlay").isVisible(), false);
  s = await page.evaluate(() => window.__t.s());
  assert.equal(s.running, true);
  assert.equal(s.tut, 0);

  // Trigger visibilitychange during tutorial
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  assert.equal(await page.locator("#overlay").isVisible(), true);
  assert.equal(await page.locator("#start").innerText(), "RESUME");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
  });
  await page.click("#start");
  s = await page.evaluate(() => window.__t.s());
  assert.equal(s.running, true);
  assert.equal(s.tut, 0);

  // Open HOW TO and click Restart tutorial
  await page.click("#helpBtn");
  await page.click("#tutBtn");
  assert.equal(await page.locator("#overlay").isVisible(), false);
  s = await page.evaluate(() => window.__t.s());
  assert.equal(s.running, true);
  assert.equal(s.tut, 0, "Neon Tetris Restart tutorial should stay in tutorial");
  console.log("PASS: Neon Tetris tutorial pause-resume, Enter guard, visibilitychange, and Restart tutorial");
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message + " " + e.stack));

  try {
    await testOrbitGuard(page, baseUrl);
    await testTowerOfHue(page, baseUrl);
    await testEchoDrift(page, baseUrl);
    await testParcelSort(page, baseUrl);
    await testNeonTetris(page, baseUrl);
    assert.equal(errors.length, 0, "Unexpected page errors: " + errors.join("\n"));
    console.log("PASS: All 5 overlay pause-resume and tutorial respawn regression checks");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
