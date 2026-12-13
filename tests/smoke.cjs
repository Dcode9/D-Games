const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const assert = require("assert");
const root = path.resolve(__dirname, "../public");
const artifacts = process.env.ARTIFACTS_DIR || "/tmp/dgames-test";
fs.mkdirSync(artifacts, { recursive: true });
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split("?")[0]);
  if (urlPath === "/favicon.ico") {
    res.writeHead(204);
    return res.end();
  }
  let p = path.join(root, urlPath);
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
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push("console.error: " + msg.text());
  });
  await page.goto("http://localhost:8123");
  assert.equal(await page.locator("#featured-title").innerText(), "Parcel Sort");
  assert.equal(await page.locator("#featured-tag").innerText(), "Original");
  assert.equal(await page.locator("#plays-count").innerText(), "27");
  assert.equal(await page.locator("#home-games-grid .dg-game-card").count(), 9);
  assert.equal(await page.locator("#home-solo-grid .dg-game-card").count(), 6);
  const originalsBox = await page.locator("#home-games-grid").boundingBox();
  const minisBox = await page.locator("#home-solo-grid").boundingBox();
  assert.ok(originalsBox.y < minisBox.y, "Originals shelf should appear above Quick mini-games");
  await page.locator("#originals-toggle").click();
  assert.equal(await page.locator("#home-games-grid .dg-game-card").count(), 17);
  await page.locator("#originals-toggle").click();
  assert.equal(await page.locator("#home-games-grid .dg-game-card").count(), 9);
  await page
    .getByRole("button", { name: "See all", exact: false })
    .first()
    .click();
  assert.equal(await page.locator("#all-games-sections .dg-game-card").count(), 27);
  const sectionTitles = await page
    .locator("#all-games-sections .dg-group h2")
    .allInnerTexts();
  assert.deepEqual(sectionTitles, [
    "Arcade & action",
    "Puzzle & brain",
    "Classics",
    "Multiplayer & party",
    "Quick mini-games",
  ]);
  await page.screenshot({
    path: path.join(artifacts, "library.png"),
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("searchbox").fill("snake");
  assert.deepEqual(
    await page.locator("#all-games-grid .dg-game-card h3").allInnerTexts(),
    ["Neon Snake"],
  );
  await page.getByRole("searchbox").fill("simon");
  assert.deepEqual(
    await page.locator("#all-games-grid .dg-game-card h3").allInnerTexts(),
    ["Pulse Memory"],
  );
  await page.getByRole("searchbox").fill("no-such-game");
  assert.equal(await page.locator("#all-games-grid .dg-game-card").count(), 0);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.locator("#all-games-sections .dg-save-btn").first().click();
  assert.equal(await page.locator("#saved-count").innerText(), "1");
  await page.reload();
  assert.equal(await page.locator("#saved-count").innerText(), "1");
  await page.locator(".dg-album").nth(1).click();
  assert.equal(await page.locator("#all-games-grid .dg-game-card").count(), 10);
  await page.getByRole("searchbox").fill("");
  await page.locator('.dg-sidebar [data-category="all"]').click();
  const totalGames = await page.locator("#all-games-sections .dg-game-launch").count();
  assert.equal(totalGames, 27);
  let gameResults = [];
  for (let i = 0; i < totalGames; i++) {
    const card = page.locator("#all-games-sections .dg-game-card").nth(i);
    const gameId = await card.getAttribute("data-game-id");
    await card.locator(".dg-game-launch").click();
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
    if (gameId === "3xo") {
      assert.equal(await f.locator("#board button").count(), 25);
      await f.locator("#board button").first().click();
      assert.equal(await f.locator("#board button").first().innerText(), "△");
    }
    let canvases = await f.locator("canvas").count();
    gameResults.push({ id: gameId, title, canvases });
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
  await page.evaluate(() => {
    localStorage.setItem("dgames-favorites", JSON.stringify(["snakes", "snake", "simon"]));
    localStorage.setItem("dgames-recent", JSON.stringify(["snakes", "simon", "snake"]));
  });
  await page.reload();
  assert.equal(await page.locator("#saved-count").innerText(), "2");
  assert.deepEqual(
    await page.evaluate(() => JSON.parse(localStorage.getItem("dgames-favorites"))),
    ["snake", "pulse-memory"],
  );
  assert.deepEqual(
    await page.evaluate(() => JSON.parse(localStorage.getItem("dgames-recent"))),
    ["snake", "pulse-memory"],
  );
  await page.evaluate(() => localStorage.setItem("dgames-favorites", "broken"));
  await page.reload();
  assert.equal(await page.locator("#saved-count").innerText(), "0");
  await page.goto("http://localhost:8123/arcade/#snakes");
  await page.waitForURL("**/snake/");
  await page.goto("http://localhost:8123/arcade/#simon");
  await page.waitForURL("**/pulse-memory/");
  await page.goto("http://localhost:8123/arcade/?embed=1#snakes");
  await page.waitForURL("**/snake/");
  await page.goto("http://localhost:8123");
  await page.evaluate(() => {
    localStorage.removeItem("dgames-favorites");
    localStorage.removeItem("dgames-recent");
  });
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
      animations: "disabled",
    });
    if (width === 390)
      await page.screenshot({
        path: path.join(artifacts, "mobile-viewport.png"),
        animations: "disabled",
      });
  }
  assert.equal(errors.length, 0);
  console.log(
    "PASS: catalog, search/empty/reset, collections, saved persistence/corruption, all player routes, iframe teardown, 4 responsive widths",
  );
  await b.close();
  server.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
