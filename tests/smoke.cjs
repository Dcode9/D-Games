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
async function runA11yChecks(page) {
  await page.goto("http://localhost:8123");
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // 1. Initial ARIA attributes on nav, filters, groups, and live regions
  const initialAria = await page.evaluate(() => {
    const homeNavs = Array.from(document.querySelectorAll('[data-view="home"]'));
    const otherNavs = Array.from(document.querySelectorAll('[data-view]:not([data-view="home"])'));
    const allFilters = Array.from(document.querySelectorAll('[data-category="all"], [data-players="all"]'));
    const otherFilters = Array.from(
      document.querySelectorAll('[data-category]:not([data-category="all"]), [data-players]:not([data-players="all"])'),
    );
    const mobileGroups = Array.from(document.querySelectorAll(".dg-mobile-filters"));
    const resultCount = document.querySelector("#result-count");
    const favCount = document.querySelector("#favorites-count");
    return {
      homeCurrent: homeNavs.map((el) => el.getAttribute("aria-current")),
      otherCurrent: otherNavs.map((el) => el.getAttribute("aria-current")),
      totalFilterCount: allFilters.length + otherFilters.length,
      allPressed: allFilters.map((el) => el.getAttribute("aria-pressed")),
      otherPressed: otherFilters.map((el) => el.getAttribute("aria-pressed")),
      groupRoles: mobileGroups.map((el) => el.getAttribute("role")),
      resultLive: [resultCount.getAttribute("aria-live"), resultCount.getAttribute("aria-atomic")],
      favLive: [favCount.getAttribute("aria-live"), favCount.getAttribute("aria-atomic")],
    };
  });
  assert.deepEqual(initialAria.homeCurrent, ["page", "page"]);
  assert.ok(initialAria.otherCurrent.every((v) => v === null));
  assert.equal(initialAria.totalFilterCount, 16);
  assert.ok(initialAria.allPressed.every((v) => v === "true"));
  assert.ok(initialAria.otherPressed.every((v) => v === "false"));
  assert.deepEqual(initialAria.groupRoles, ["group", "group"]);
  assert.deepEqual(initialAria.resultLive, ["polite", "true"]);
  assert.deepEqual(initialAria.favLive, ["polite", "true"]);

  // 2. ARIA updates on view switch, filter changes, empty state, and clear filters
  await page.locator('.dg-sidebar [data-view="plays"]').click();
  const playsNavCurrent = await page.evaluate(() => ({
    plays: Array.from(document.querySelectorAll('[data-view="plays"]')).map((el) => el.getAttribute("aria-current")),
    home: Array.from(document.querySelectorAll('[data-view="home"]')).map((el) => el.getAttribute("aria-current")),
  }));
  assert.deepEqual(playsNavCurrent.plays, ["page", "page"]);
  assert.deepEqual(playsNavCurrent.home, [null, null]);

  await page.locator('.dg-sidebar [data-category="puzzle"]').click();
  await page.locator('.dg-sidebar [data-players="1"]').click();
  const activeFilterAria = await page.evaluate(() => ({
    puzzle: Array.from(document.querySelectorAll('[data-category="puzzle"]')).map((el) => el.getAttribute("aria-pressed")),
    catAll: Array.from(document.querySelectorAll('[data-category="all"]')).map((el) => el.getAttribute("aria-pressed")),
    p1: Array.from(document.querySelectorAll('[data-players="1"]')).map((el) => el.getAttribute("aria-pressed")),
    pAll: Array.from(document.querySelectorAll('[data-players="all"]')).map((el) => el.getAttribute("aria-pressed")),
  }));
  assert.deepEqual(activeFilterAria.puzzle, ["true", "true"]);
  assert.deepEqual(activeFilterAria.catAll, ["false", "false"]);
  assert.deepEqual(activeFilterAria.p1, ["true", "true"]);
  assert.deepEqual(activeFilterAria.pAll, ["false", "false"]);

  await page.getByRole("searchbox").fill("no-such-game");
  const emptyAttrs = await page.evaluate(() => {
    const el = document.querySelector("#all-games-grid .dg-empty");
    return [el?.getAttribute("role"), el?.getAttribute("aria-live")];
  });
  assert.deepEqual(emptyAttrs, ["status", "polite"]);

  await page.getByRole("button", { name: "Clear filters" }).click();
  const resetFilterAria = await page.evaluate(() => ({
    catAll: Array.from(document.querySelectorAll('[data-category="all"]')).map((el) => el.getAttribute("aria-pressed")),
    puzzle: Array.from(document.querySelectorAll('[data-category="puzzle"]')).map((el) => el.getAttribute("aria-pressed")),
    pAll: Array.from(document.querySelectorAll('[data-players="all"]')).map((el) => el.getAttribute("aria-pressed")),
    p1: Array.from(document.querySelectorAll('[data-players="1"]')).map((el) => el.getAttribute("aria-pressed")),
  }));
  assert.deepEqual(resetFilterAria.catAll, ["true", "true"]);
  assert.deepEqual(resetFilterAria.puzzle, ["false", "false"]);
  assert.deepEqual(resetFilterAria.pAll, ["true", "true"]);
  assert.deepEqual(resetFilterAria.p1, ["false", "false"]);

  // 3. Modal close focus restoration (non-recent grid card, recent grid card, and #featured-play)
  await page.locator('.dg-sidebar [data-view="home"]').click();
  const soloGameId = await page.evaluate(() => {
    const btn = document.querySelector("#home-solo-grid .dg-game-launch");
    btn.__dgFocusMarker = true;
    btn.focus();
    return btn.closest(".dg-game-card").dataset.gameId;
  });
  await page.locator("#home-solo-grid .dg-game-launch").first().click();
  await page.locator("#game-modal.is-open").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#game-modal").waitFor({ state: "hidden" });
  const afterSoloClose = await page.evaluate(() => ({
    sameNode: Boolean(document.activeElement?.__dgFocusMarker),
    connected: Boolean(document.activeElement?.isConnected),
    gameId: document.activeElement?.closest(".dg-game-card")?.dataset.gameId || null,
  }));
  assert.equal(afterSoloClose.sameNode, true);
  assert.equal(afterSoloClose.connected, true);
  assert.equal(afterSoloClose.gameId, soloGameId);

  // Launch from #home-recent-grid (which re-renders on close) and verify focus restores to card
  await page.locator("#home-recent-grid .dg-game-launch").first().focus();
  await page.locator("#home-recent-grid .dg-game-launch").first().click();
  await page.locator("#game-modal.is-open").waitFor();
  await page.locator("#modal-close").click();
  await page.locator("#game-modal").waitFor({ state: "hidden" });
  const afterRecentClose = await page.evaluate(() => ({
    isLaunch: document.activeElement?.classList.contains("dg-game-launch") || false,
    gameId: document.activeElement?.closest(".dg-game-card")?.dataset.gameId || null,
  }));
  assert.equal(afterRecentClose.isLaunch, true);
  assert.equal(afterRecentClose.gameId, soloGameId);

  // Launch from #featured-play and verify focus restores to #featured-play
  await page.locator("#featured-play").focus();
  await page.locator("#featured-play").click();
  await page.locator("#game-modal.is-open").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#game-modal").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => document.activeElement?.id), "featured-play");

  // 4. Modal + iframe Tab and Shift+Tab focus trap
  await page.locator("#home-solo-grid .dg-game-launch").first().click();
  await page.locator("#game-modal.is-open").waitFor();
  await page.locator("#player-status").waitFor({ state: "hidden" });

  // Shift+Tab from #modal-close enters #game-iframe (last focusable element)
  await page.locator("#modal-close").focus();
  await page.keyboard.press("Shift+Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "game-iframe");

  // Forward Tab from last focusable inside #game-iframe wraps to #modal-close
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "modal-close");

  // Forward Tab cycles #modal-close -> #modal-reload -> #modal-fullscreen -> #game-iframe
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "modal-reload");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "modal-fullscreen");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "game-iframe");

  // Shift+Tab from first focusable inside #game-iframe wraps back to #modal-fullscreen
  await page.keyboard.press("Shift+Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "modal-fullscreen");

  // Edge case: iframe with no focusable controls still traps Tab cleanly
  await page.evaluate(() => {
    const doc = document.querySelector("#game-iframe").contentDocument;
    doc.body.innerHTML = "<canvas></canvas>";
  });
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "game-iframe");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "modal-close");

  await page.keyboard.press("Escape");
  await page.locator("#game-modal").waitFor({ state: "hidden" });

  // 5. In-place save update & focus preservation when unsaving in Saved view
  const firstSavePreserved = await page.evaluate(() => {
    const btn = document.querySelector("#home-solo-grid .dg-save-btn");
    btn.__dgSaveMarker = true;
    btn.focus();
    btn.click();
    return {
      sameNode: Boolean(document.activeElement?.__dgSaveMarker),
      pressed: btn.getAttribute("aria-pressed"),
      isOn: btn.classList.contains("is-on"),
    };
  });
  assert.equal(firstSavePreserved.sameNode, true);
  assert.equal(firstSavePreserved.pressed, "true");
  assert.equal(firstSavePreserved.isOn, true);

  // Save a second game and switch to Saved view
  await page.locator("#home-solo-grid .dg-save-btn").nth(1).click();
  await page.locator('.dg-sidebar [data-view="favorites"]').click();
  assert.equal(await page.locator("#favorites-grid .dg-game-card").count(), 2);

  // Unsave first card -> focus moves to the remaining card's .dg-save-btn
  const secondCardId = await page.locator("#favorites-grid .dg-game-card").nth(1).getAttribute("data-game-id");
  await page.locator("#favorites-grid .dg-save-btn").first().click();
  assert.equal(await page.locator("#favorites-grid .dg-game-card").count(), 1);
  const afterFirstUnsave = await page.evaluate(() => ({
    isSaveBtn: document.activeElement?.classList.contains("dg-save-btn") || false,
    gameId: document.activeElement?.closest(".dg-game-card")?.dataset.gameId || null,
  }));
  assert.equal(afterFirstUnsave.isSaveBtn, true);
  assert.equal(afterFirstUnsave.gameId, secondCardId);

  // Unsave final remaining card -> focus moves to #favorites-heading
  await page.locator("#favorites-grid .dg-save-btn").first().click();
  assert.equal(await page.locator("#favorites-grid .dg-game-card").count(), 0);
  const afterLastUnsave = await page.evaluate(() => {
    const empty = document.querySelector("#favorites-grid .dg-empty");
    return {
      activeId: document.activeElement?.id || null,
      emptyRole: empty?.getAttribute("role"),
      emptyLive: empty?.getAttribute("aria-live"),
    };
  });
  assert.equal(afterLastUnsave.activeId, "favorites-heading");
  assert.equal(afterLastUnsave.emptyRole, "status");
  assert.equal(afterLastUnsave.emptyLive, "polite");
}

(async () => {
  await new Promise((r) => server.listen(8123, r));
  const b = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });
  let page = await b.newPage({ viewport: { width: 1280, height: 900 } });
  let errors = [];
  page.on("pageerror", (e) => errors.push(e.message + " " + e.stack));
  await runA11yChecks(page);
  assert.equal(errors.length, 0);
  if (process.argv.includes("--a11y")) {
    console.log("PASS: keyboard focus restoration, modal+iframe Tab trap, unsave focus, ARIA states");
    await b.close();
    server.close();
    return;
  }
  await page.evaluate(() => localStorage.clear());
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
