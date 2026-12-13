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
  const homeJs = fs.readFileSync(
    path.join(root, "assets/dgames-home.js"),
    "utf8",
  );
  const gamesMatch = homeJs.match(/const GAMES = (\[[\s\S]*?\n  \]);/);
  assert.ok(gamesMatch, "Could not parse GAMES array from dgames-home.js");
  const games = Function("return " + gamesMatch[1])();

  async function verifyHeroCarousel(browser) {
    const heroPage = await browser.newPage({
      viewport: { width: 1280, height: 800 },
    });
    const heroErrors = [];
    heroPage.on("pageerror", (e) => heroErrors.push(e.message + " " + e.stack));
    await heroPage.clock.install();
    await heroPage.goto("http://localhost:8123");

    const now = new Date(await heroPage.evaluate(() => Date.now()));
    const dayOfYear = Math.floor(
      (now - new Date(now.getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24),
    );
    const dailyIndex = dayOfYear % games.length;
    const expectedDaily = games[dailyIndex];

    const hero = heroPage.locator(".dg-featured");
    assert.equal(await hero.getAttribute("role"), "region");
    assert.equal(await hero.getAttribute("aria-roledescription"), "carousel");
    assert.equal(await hero.getAttribute("aria-label"), "Featured games");
    assert.equal(
      await heroPage.locator("#featured-title").innerText(),
      expectedDaily.title,
    );
    assert.equal(
      await heroPage.locator("#featured-play").getAttribute("data-game-id"),
      expectedDaily.id,
    );
    assert.equal(
      await heroPage.locator("#featured-counter").innerText(),
      `${dailyIndex + 1} / ${games.length}`,
    );

    const nextIndex = (dailyIndex + 1) % games.length;
    const afterNext = await heroPage.evaluate(() => {
      document.querySelector("#featured-next").click();
      return {
        title: document.querySelector("#featured-title").textContent,
        gameId: document.querySelector("#featured-play").dataset.gameId,
        counter: document.querySelector("#featured-counter").textContent,
      };
    });
    assert.equal(afterNext.title, games[nextIndex].title);
    assert.equal(afterNext.gameId, games[nextIndex].id);
    assert.equal(afterNext.counter, `${nextIndex + 1} / ${games.length}`);

    const afterPrev = await heroPage.evaluate(() => {
      document.querySelector("#featured-prev").click();
      return {
        title: document.querySelector("#featured-title").textContent,
        gameId: document.querySelector("#featured-play").dataset.gameId,
        counter: document.querySelector("#featured-counter").textContent,
      };
    });
    assert.equal(afterPrev.title, expectedDaily.title);
    assert.equal(afterPrev.gameId, expectedDaily.id);
    assert.equal(afterPrev.counter, `${dailyIndex + 1} / ${games.length}`);

    // Clicking Prev from index 0 wraps safely to the last game
    for (let step = 0; step < dailyIndex + 1; step++) {
      await heroPage.evaluate(() =>
        document.querySelector("#featured-prev").click(),
      );
    }
    assert.equal(
      await heroPage.locator("#featured-title").innerText(),
      games[games.length - 1].title,
    );
    assert.equal(
      await heroPage.locator("#featured-counter").innerText(),
      `${games.length} / ${games.length}`,
    );

    // Move focus out of hero, verify auto-rotation advances after 6500ms
    await heroPage.evaluate(() => document.querySelector("#search-input").focus());
    const beforeAuto = await heroPage.locator("#featured-title").innerText();
    await heroPage.clock.runFor(6600);
    const afterAuto = await heroPage.locator("#featured-title").innerText();
    assert.notEqual(afterAuto, beforeAuto);

    // Pause button stops auto-rotation
    await heroPage.locator("#featured-pause").click();
    assert.equal(
      await heroPage.locator("#featured-pause").getAttribute("aria-pressed"),
      "true",
    );
    await heroPage.evaluate(() => document.querySelector("#search-input").focus());
    const pausedTitle = await heroPage.locator("#featured-title").innerText();
    await heroPage.clock.runFor(13000);
    assert.equal(
      await heroPage.locator("#featured-title").innerText(),
      pausedTitle,
    );

    // Resume via Pause button and move pointer off hero
    await heroPage.locator("#featured-pause").click();
    await heroPage.locator("#search-input").hover();
    assert.equal(
      await heroPage.locator("#featured-pause").getAttribute("aria-pressed"),
      "false",
    );

    // focusin inside .dg-featured stops auto-rotation; focusout resumes
    await heroPage.evaluate(() =>
      document.querySelector("#featured-play").focus(),
    );
    const focusTitle = await heroPage.locator("#featured-title").innerText();
    await heroPage.clock.runFor(13000);
    assert.equal(
      await heroPage.locator("#featured-title").innerText(),
      focusTitle,
    );
    await heroPage.evaluate(() => document.querySelector("#search-input").focus());
    await heroPage.clock.runFor(6600);
    assert.notEqual(
      await heroPage.locator("#featured-title").innerText(),
      focusTitle,
    );

    // touchstart inside .dg-featured pauses auto-rotation
    const touchTitle = await heroPage.locator("#featured-title").innerText();
    await heroPage.evaluate(() => {
      document
        .querySelector(".dg-featured")
        .dispatchEvent(new Event("touchstart", { bubbles: true }));
    });
    await heroPage.clock.runFor(13000);
    assert.equal(
      await heroPage.locator("#featured-title").innerText(),
      touchTitle,
    );

    assert.equal(heroErrors.length, 0);
    await heroPage.close();

    // prefers-reduced-motion: reduce starts paused while Prev/Next still work
    const reducedContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: "reduce",
    });
    const reducedPage = await reducedContext.newPage();
    await reducedPage.clock.install();
    await reducedPage.goto("http://localhost:8123");
    assert.equal(
      await reducedPage.locator("#featured-pause").getAttribute("aria-pressed"),
      "true",
    );
    const reducedInitial = await reducedPage
      .locator("#featured-title")
      .innerText();
    await reducedPage.clock.runFor(13000);
    assert.equal(
      await reducedPage.locator("#featured-title").innerText(),
      reducedInitial,
    );
    await reducedPage.locator("#featured-next").click();
    assert.notEqual(
      await reducedPage.locator("#featured-title").innerText(),
      reducedInitial,
    );
    await reducedContext.close();
  }

  await verifyHeroCarousel(b);
  console.log("PASS: hero carousel (dailyGame, sync Prev/Next, Pause, focusin/focusout, touchstart, reduced-motion)");
  if (process.env.HERO_ONLY === "1") {
    await b.close();
    server.close();
    return;
  }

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
  console.log(
    "PASS: catalog, search/empty/reset, collections, saved persistence/corruption, all player routes, iframe teardown, 4 responsive widths",
  );
  await b.close();
  server.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
