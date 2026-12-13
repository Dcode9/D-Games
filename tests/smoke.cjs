const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const assert = require("assert");
const root = path.resolve(__dirname, "../public");
const artifacts = process.env.ARTIFACTS_DIR || "/tmp/dgames-test";
fs.mkdirSync(artifacts, { recursive: true });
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
(async () => {
  await new Promise((r) => server.listen(8123, r));
  const b = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });
  let page = await b.newPage({ viewport: { width: 1280, height: 900 } });
  let errors = [];
  page.on("pageerror", (e) => errors.push(e.message + " " + e.stack));
  await page.goto("http://localhost:8123");
  await page
    .getByRole("button", { name: "See all", exact: false })
    .first()
    .click();
  assert.equal(await page.locator("#all-games-grid .dg-game-card").count(), 11);
  await page.screenshot({
    path: path.join(artifacts, "library.png"),
    fullPage: true,
  });
  await page.getByRole("searchbox").fill("no-such-game");
  assert.equal(await page.locator("#all-games-grid .dg-game-card").count(), 0);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.locator("#all-games-grid .dg-save-btn").first().click();
  assert.equal(await page.locator("#saved-count").innerText(), "1");
  await page.reload();
  assert.equal(await page.locator("#saved-count").innerText(), "1");
  await page.locator(".dg-album").nth(1).click();
  assert.equal(await page.locator("#all-games-grid .dg-game-card").count(), 3);
  await page.getByRole("searchbox").fill("");
  await page.locator('.dg-sidebar [data-category="all"]').click();
  let gameResults = [];
  for (let i = 0; i < 11; i++) {
    await page.locator("#all-games-grid .dg-game-launch").nth(i).click();
    await page.locator("#game-iframe").waitFor();
    let f;
    for (let n = 0; n < 30; n++) {
      f = page
        .frames()
        .find((f) => f.url().includes("localhost") && f !== page.mainFrame());
      if (f && (await f.locator("body").count())) break;
      await page.waitForTimeout(100);
    }
    await f.waitForLoadState("load");
    const title = await f.title();
    const start = f
      .locator(
        "button#start, #startBtn, #btn-start, #start-btn, #btn-play, #play",
      )
      .filter({ visible: true });
    if (await start.count()) {
      await start.first().click();
      await page.waitForTimeout(400);
    }
    if (i === 10) {
      assert.equal(await f.locator("#board button").count(), 25);
      await f.locator("#board button").first().click();
      assert.equal(await f.locator("#board button").first().innerText(), "△");
    }
    let canvases = await f.locator("canvas").count();
    gameResults.push({ title, canvases });
    await page.screenshot({ path: path.join(artifacts, "game-" + i + ".png") });
    await f.evaluate(() =>
      parent.postMessage({ type: "dgames:home" }, location.origin),
    );
    await page.locator("#game-modal").waitFor({ state: "hidden" });
    assert.equal(
      await page.locator("#game-iframe").getAttribute("src"),
      "about:blank",
    );
  }
  console.log(JSON.stringify({ errors, gameResults }, null, 2));
  assert.equal(errors.length, 0);
  await page.locator('.dg-sidebar [data-view="home"]').click();
  await page.locator("#featured-play").click();
  await page.locator("#modal-reload").click();
  await page.waitForTimeout(200);
  await page.locator("#modal-close").click();
  await page.locator("#featured-play").click();
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#game-modal").isVisible(), false);
  await page.goto("http://localhost:8123");
  await page.evaluate(() => localStorage.setItem("dgames-favorites", "broken"));
  await page.reload();
  assert.equal(await page.locator("#saved-count").innerText(), "0");
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("http://localhost:8123");
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await page.screenshot({
      path: path.join(artifacts, "home-" + width + ".png"),
      fullPage: true,
    });
    if (width === 390)
      await page.screenshot({
        path: path.join(artifacts, "mobile-viewport.png"),
      });
  }
  // Arcade lifecycle regression checks: timers & context guards
  const arcadePage = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const arcadeErrors = [];
  arcadePage.on("pageerror", (e) => arcadeErrors.push(e.message + " " + e.stack));
  await arcadePage.goto("http://localhost:8123/arcade/#snakes");
  await arcadePage.evaluate(() => {
    localStorage.setItem("dg1p:snakes:seen", "true");
    localStorage.setItem("dg1p:mines:seen", "true");
    localStorage.setItem("dg1p:whack:seen", "true");
  });

  // 1. Snakes crash -> switch to #mines within 520ms -> #mines dock preserved after 600ms
  await arcadePage.reload();
  await arcadePage.locator('#setup [data-l="9"]').click();
  await arcadePage.locator("#su-go").click();
  await arcadePage.locator("#board canvas").waitFor();
  await arcadePage.keyboard.press("ArrowUp");
  await arcadePage.waitForFunction(
    () => {
      const cv = document.querySelector("#board canvas");
      return cv && cv.style.transform && cv.style.transform !== "";
    },
    null,
    { timeout: 5000 },
  );
  await arcadePage.evaluate(() => {
    location.hash = "mines";
  });
  await arcadePage.locator("#su-go").click();
  await arcadePage.locator("#mnb .cl").first().waitFor();
  const minesDockBefore = await arcadePage.locator("#dock").innerText();
  assert.ok(minesDockBefore.includes("Clear every safe tile"));
  await arcadePage.waitForTimeout(650);
  const minesDockAfter = await arcadePage.locator("#dock").innerText();
  assert.equal(minesDockAfter, minesDockBefore);
  assert.ok(!minesDockAfter.includes("Crash!"));
  await arcadePage.screenshot({
    path: path.join(artifacts, "arcade-snakes-to-mines.png"),
  });

  // 2. Mines long-press pointercancel & leaving #mines within 380ms
  const minesLeftBefore = await arcadePage.locator("#mnm").innerText();
  await arcadePage.locator("#mnb .cl").nth(0).dispatchEvent("pointerdown");
  await arcadePage.locator("#mnb .cl").nth(0).dispatchEvent("pointercancel");
  await arcadePage.waitForTimeout(450);
  assert.equal(
    await arcadePage
      .locator("#mnb .cl")
      .nth(0)
      .evaluate((el) => el.classList.contains("flag")),
    false,
  );
  assert.equal(await arcadePage.locator("#mnm").innerText(), minesLeftBefore);

  await arcadePage.locator("#mnb .cl").nth(1).dispatchEvent("pointerdown");
  await arcadePage.evaluate(() => {
    location.hash = "snakes";
  });
  await arcadePage.locator("#su-go").click();
  await arcadePage.locator("#board canvas").waitFor();
  await arcadePage.waitForTimeout(450);
  assert.equal(await arcadePage.locator("#dock button").count(), 4);

  // 3. Leaving #whack (active round & bomb timeout) does not mutate new game's #dock
  await arcadePage.evaluate(() => {
    location.hash = "whack";
  });
  await arcadePage.locator('#setup [data-l="9"]').click();
  await arcadePage.locator("#su-go").click();
  await arcadePage.locator(".wh .h").first().waitFor();
  await arcadePage.waitForFunction(
    () => !!document.querySelector('.wh .h .m.up circle[r="30"]'),
    null,
    { timeout: 10000 },
  );
  await arcadePage.evaluate(() => {
    const bombCircle = document.querySelector('.wh .h .m.up circle[r="30"]');
    const hole = bombCircle && bombCircle.closest(".h");
    if (hole) hole.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    location.hash = "mines";
  });
  await arcadePage.locator("#su-go").click();
  await arcadePage.locator("#mnb .cl").first().waitFor();
  await arcadePage.waitForTimeout(1150);
  const dockAfterWhack = await arcadePage.locator("#dock").innerText();
  assert.ok(dockAfterWhack.includes("Clear every safe tile"));
  assert.ok(!dockAfterWhack.includes("Time "));

  // 4. Leaving #setup restore flow (#su-imp) cancels the 500ms setup() timer
  const backupCode = Buffer.from(
    JSON.stringify({ "dg1p:mines:level": "2", "dg1p:mines:seen": "true" }),
  ).toString("base64");
  await arcadePage.locator("#g-level").click();
  await arcadePage.locator("#setup details.save summary").click();
  await arcadePage.locator("#su-code").fill(backupCode);
  await arcadePage.locator("#su-imp").click();
  assert.equal(await arcadePage.locator("#su-msg").innerText(), "Restored.");
  await arcadePage.locator("#su-go").click();
  await arcadePage.waitForTimeout(600);
  assert.equal(await arcadePage.locator("#setup").isHidden(), true);

  // Also verify route change cancels pending #su-imp timer
  await arcadePage.locator("#g-level").click();
  await arcadePage.locator("#setup details.save summary").click();
  await arcadePage.locator("#su-code").fill(backupCode);
  await arcadePage.locator("#su-imp").click();
  await arcadePage.evaluate(() => {
    location.hash = "snakes";
  });
  await arcadePage.waitForTimeout(600);
  assert.equal(await arcadePage.locator("#setup h3").innerText(), "Snakes");

  assert.equal(arcadeErrors.length, 0);
  await arcadePage.close();

  console.log(
    "PASS: catalog, search/empty/reset, collections, saved persistence/corruption, all player routes, iframe teardown, 4 responsive widths, arcade timer/context lifecycle",
  );
  await b.close();
  server.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
