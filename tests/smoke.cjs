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
  assert.equal(
    await page.locator("#all-games-grid .dg-game-card").count(),
    27,
  );
  await page.screenshot({
    path: path.join(artifacts, "library.png"),
    fullPage: true,
  });
  await page.getByRole("searchbox").fill("no-such-game");
  assert.equal(await page.locator("#all-games-grid .dg-game-card").count(), 0);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.locator("#all-games-sections .dg-save-btn").first().click();
  assert.equal(await page.locator("#saved-count").innerText(), "1");
  await page.reload();
  assert.equal(await page.locator("#saved-count").innerText(), "1");
  await page.locator('.dg-sidebar [data-view="home"]').click();
  await page.locator(".dg-album").nth(1).click();
  assert.equal(
    await page.locator("#all-games-grid .dg-game-card").count(),
    11,
  );
  await page.getByRole("searchbox").fill("");
  await page.locator('.dg-sidebar [data-category="all"]').click();
  let gameResults = [];
  const totalGames = await page
    .locator("#all-games-sections .dg-game-launch")
    .count();
  assert.equal(totalGames, 29);
  for (let i = 0; i < 11; i++) {
    await page
      .locator("#all-games-sections .dg-game-launch")
      .nth(i)
      .click();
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
        "button#start, #startBtn, #btn-start, #start-btn, #btn-play, button#play",
      )
      .filter({ visible: true });
    if (await start.count()) {
      await start.first().click();
      await page.waitForTimeout(400);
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
    await page.waitForFunction(
      () =>
        document.querySelector("#game-iframe").contentWindow.location.href ===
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

  // History API query-parameter routing checks
  await page.goto("http://localhost:8123/");
  assert.equal(await page.evaluate(() => location.pathname + location.search), "/");
  assert.equal(await page.title(), "D'Games");

  // 1. Step-by-step navigation: Home -> Games -> Puzzle -> Game modal
  await page.locator('.dg-sidebar [data-view="plays"]').click();
  assert.equal(
    await page.evaluate(() => location.pathname + location.search),
    "/?view=plays",
  );
  assert.equal(await page.title(), "Games — D'Games");

  await page.locator('.dg-sidebar [data-category="puzzle"]').click();
  assert.equal(
    await page.evaluate(() => location.pathname + location.search),
    "/?view=plays&category=puzzle",
  );
  assert.equal(await page.title(), "Puzzle Games — D'Games");
  await page.screenshot({
    path: path.join(artifacts, "routing-puzzle-filter.png"),
  });

  await page
    .locator('#all-games-grid [data-game-id="neon-tetris"] .dg-game-launch')
    .click();
  await page.locator("#game-modal").waitFor({ state: "visible" });
  assert.equal(
    await page.evaluate(() => location.pathname + location.search),
    "/?view=plays&category=puzzle&game=neon-tetris",
  );
  assert.equal(await page.title(), "Neon Tetris — D'Games");

  // Reloading iframe must not pollute history
  await page.locator("#modal-reload").click();
  await page.waitForTimeout(200);

  // 2. Browser Back steps: modal -> puzzle -> plays -> home
  await page.goBack();
  await page.locator("#game-modal").waitFor({ state: "hidden" });
  assert.equal(
    await page.evaluate(() => location.pathname + location.search),
    "/?view=plays&category=puzzle",
  );
  assert.equal(await page.title(), "Puzzle Games — D'Games");
  assert.equal(
    await page
      .locator('.dg-sidebar [data-category="puzzle"]')
      .evaluate((el) => el.classList.contains("is-active")),
    true,
  );

  await page.goBack();
  assert.equal(
    await page.evaluate(() => location.pathname + location.search),
    "/?view=plays",
  );
  assert.equal(
    await page
      .locator('.dg-sidebar [data-category="all"]')
      .evaluate((el) => el.classList.contains("is-active")),
    true,
  );

  await page.goBack();
  assert.equal(
    await page.evaluate(() => location.pathname + location.search),
    "/",
  );
  assert.equal(
    await page
      .locator("#view-home")
      .evaluate((el) => el.classList.contains("is-active")),
    true,
  );

  // 3. Browser Forward steps back into plays -> puzzle -> game modal
  await page.goForward();
  assert.equal(
    await page.evaluate(() => location.pathname + location.search),
    "/?view=plays",
  );
  await page.goForward();
  assert.equal(
    await page.evaluate(() => location.pathname + location.search),
    "/?view=plays&category=puzzle",
  );
  await page.goForward();
  await page.locator("#game-modal").waitFor({ state: "visible" });
  assert.equal(
    await page.evaluate(() => location.pathname + location.search),
    "/?view=plays&category=puzzle&game=neon-tetris",
  );

  // Closing modal opened from portal uses history.back() to return to puzzle view
  await page.locator("#modal-close").click();
  await page.locator("#game-modal").waitFor({ state: "hidden" });
  await page.waitForFunction(
    () => location.pathname + location.search === "/?view=plays&category=puzzle",
  );

  // 4. Debounced search typing updates q with replaceState without flooding history
  const histLenBeforeSearch = await page.evaluate(() => history.length);
  await page.getByRole("searchbox").fill("te");
  await page.getByRole("searchbox").fill("tet");
  await page.getByRole("searchbox").fill("tetris");
  await page.waitForFunction(
    () =>
      location.pathname + location.search ===
      "/?view=plays&category=puzzle&q=tetris",
  );
  const histLenAfterSearch = await page.evaluate(() => history.length);
  assert.equal(histLenAfterSearch, histLenBeforeSearch);
  await page.reload();
  assert.equal(await page.getByRole("searchbox").inputValue(), "tetris");
  assert.equal(
    await page.locator("#all-games-grid .dg-game-card").count(),
    1,
  );

  // 5. Clicking brand logo navigates to Home in-app without a full page reload
  await page.evaluate(() => {
    window.__spaAlive = true;
  });
  await page.locator("a.dg-brand").click();
  assert.equal(
    await page.evaluate(() => location.pathname + location.search),
    "/",
  );
  assert.equal(await page.evaluate(() => window.__spaAlive), true);
  assert.equal(
    await page
      .locator("#view-home")
      .evaluate((el) => el.classList.contains("is-active")),
    true,
  );

  // 6. Direct deep link /?game=parcel-sort + close via Modal Close, Escape, and dgames:home
  for (const closeMode of ["button", "escape", "postMessage"]) {
    const deepPage = await b.newPage({ viewport: { width: 1280, height: 900 } });
    deepPage.on("pageerror", (e) => errors.push(e.message + " " + e.stack));
    await deepPage.goto("http://localhost:8123/?game=parcel-sort");
    await deepPage.locator("#game-modal").waitFor({ state: "visible" });
    assert.equal(await deepPage.locator("#modal-title").innerText(), "Parcel Sort");
    assert.equal(await deepPage.title(), "Parcel Sort — D'Games");
    if (closeMode === "button") {
      await deepPage.screenshot({
        path: path.join(artifacts, "routing-deep-link-modal.png"),
      });
      await deepPage.locator("#modal-close").click();
    } else if (closeMode === "escape") {
      await deepPage.keyboard.press("Escape");
    } else {
      let f;
      for (let n = 0; n < 30; n++) {
        f = deepPage
          .frames()
          .find(
            (fr) =>
              fr.url().includes("parcel-sort") && fr !== deepPage.mainFrame(),
          );
        if (f) break;
        await deepPage.waitForTimeout(100);
      }
      await f.waitForLoadState("load");
      await f.evaluate(() =>
        parent.postMessage({ type: "dgames:home" }, location.origin),
      );
    }
    await deepPage.locator("#game-modal").waitFor({ state: "hidden" });
    assert.equal(
      await deepPage.evaluate(() => location.pathname + location.search),
      "/",
    );
    assert.equal(
      await deepPage
        .locator("#view-home")
        .evaluate((el) => el.classList.contains("is-active")),
      true,
    );
    await deepPage.close();
  }

  // 7. Direct deep link for filtered multiplayer view
  await page.goto("http://localhost:8123/?view=plays&players=multi");
  assert.equal(
    await page.evaluate(() => location.pathname + location.search),
    "/?view=plays&players=multi",
  );
  assert.equal(
    await page
      .locator('.dg-sidebar [data-players="multi"]')
      .evaluate((el) => el.classList.contains("is-active")),
    true,
  );
  assert.equal(
    await page.locator("#all-games-grid .dg-game-card").count(),
    2,
  );

  // 8. Legacy /?section=1p backward compatibility and URL normalization
  await page.goto("http://localhost:8123/?section=1p");
  assert.equal(
    await page.evaluate(() => location.pathname + location.search),
    "/?view=plays&players=1",
  );
  assert.equal(
    await page
      .locator('.dg-sidebar [data-players="1"]')
      .evaluate((el) => el.classList.contains("is-active")),
    true,
  );
  assert.equal(
    await page.locator("#all-games-grid .dg-game-card").count(),
    27,
  );

  // 9. Invalid query parameters fall back safely and normalize URL
  await page.goto(
    "http://localhost:8123/?view=bogus&category=nope&players=99&game=does-not-exist",
  );
  assert.equal(
    await page.evaluate(() => location.pathname + location.search),
    "/",
  );
  assert.equal(
    await page
      .locator("#view-home")
      .evaluate((el) => el.classList.contains("is-active")),
    true,
  );
  assert.equal(await page.locator("#game-modal").isVisible(), false);
  assert.equal(errors.length, 0);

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
    "PASS: catalog, search/empty/reset, collections, saved persistence/corruption, all player routes, iframe teardown, History API routing, 4 responsive widths",
  );
  await b.close();
  server.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
