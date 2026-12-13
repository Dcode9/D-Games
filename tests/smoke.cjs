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
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("http://localhost:8123/letter-loom/");
  const readLoomState = () =>
    page.evaluate(() => {
      const spans = [...document.querySelectorAll("#prompt span")];
      const nextKey = document.querySelector(".key.is-next");
      const timer = document.getElementById("timer");
      return {
        word: spans.map((s) => s.textContent).join(""),
        typedCount: spans.filter((s) => s.classList.contains("typed")).length,
        currentChars: spans
          .filter((s) => s.classList.contains("current"))
          .map((s) => s.textContent),
        nextKey: nextKey ? nextKey.dataset.letter : null,
        round: document.getElementById("round").textContent,
        limit: Number(timer.dataset.limit),
      };
    });
  await page.locator("#start").click();
  let state = await readLoomState();
  assert.match(state.word, /^[A-Z]{4,5}$/);
  assert.equal(state.typedCount, 0);
  assert.deepEqual(state.currentChars, [state.word[0]]);
  assert.equal(state.nextKey, state.word[0]);
  await page.keyboard.press(state.word[0]);
  const afterFirst = await readLoomState();
  assert.equal(afterFirst.typedCount, 1);
  assert.deepEqual(afterFirst.currentChars, [state.word[1]]);
  assert.equal(afterFirst.nextKey, state.word[1]);
  const limitsByLen = new Map();
  for (let tries = 0; tries < 40 && limitsByLen.size < 2; tries++) {
    await page.keyboard.press("Escape");
    await page.locator("#start").click();
    const s = await readLoomState();
    assert.match(s.word, /^[A-Z]{4,5}$/);
    limitsByLen.set(s.word.length, s.limit);
  }
  assert.ok(
    limitsByLen.has(4) && limitsByLen.has(5),
    "Expected both 4-letter and 5-letter words on round 1",
  );
  assert.ok(
    limitsByLen.get(5) > limitsByLen.get(4),
    "Longer words must receive more time on the same round",
  );
  let prevWord = "";
  const tierLengths = { short: [], medium: [], long: [] };
  for (let r = 1; r <= 12; r++) {
    const s = await readLoomState();
    assert.equal(s.round, String(r).padStart(2, "0"));
    assert.match(s.word, /^[A-Z]+$/);
    assert.notEqual(s.word, prevWord);
    assert.deepEqual(s.currentChars, [s.word[0]]);
    assert.equal(s.nextKey, s.word[0]);
    if (r < 5) {
      assert.ok(s.word.length >= 4 && s.word.length <= 5);
      tierLengths.short.push(s.word.length);
    } else if (r < 10) {
      assert.ok(s.word.length >= 6 && s.word.length <= 7);
      tierLengths.medium.push(s.word.length);
    } else {
      assert.ok(s.word.length >= 8 && s.word.length <= 10);
      tierLengths.long.push(s.word.length);
    }
    if (r === 12) {
      for (const width of [390, 320]) {
        await page.setViewportSize({ width, height: 844 });
        const overflow = await page.evaluate(() => {
          const prompt = document.getElementById("prompt");
          const board = document.querySelector(".board");
          return (
            document.documentElement.scrollWidth > innerWidth ||
            prompt.scrollWidth > board.clientWidth + 1
          );
        });
        assert.equal(
          overflow,
          false,
          `Letter Loom overflowed horizontally on ${width}px with word ${s.word}`,
        );
      }
      break;
    }
    prevWord = s.word;
    for (const ch of s.word) {
      await page.keyboard.press(ch);
    }
  }
  assert.ok(
    Math.min(...tierLengths.long) > Math.max(...tierLengths.medium) &&
      Math.min(...tierLengths.medium) > Math.max(...tierLengths.short),
    "Word lengths must increase across tiers",
  );
  assert.equal(errors.length, 0);
  console.log(
    "PASS: catalog, search/empty/reset, collections, saved persistence/corruption, all player routes, iframe teardown, 4 responsive widths, letter-loom gameplay",
  );
  await b.close();
  server.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
