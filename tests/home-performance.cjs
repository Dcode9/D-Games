const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "../public");
const screenshotsDir = process.env.SCREENSHOTS_DIR || "";

const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split("?")[0]));
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
    p = path.join(p, "index.html");
  }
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
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });

  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.addInitScript(() => {
    window.__perf = {
      cardClickListeners: 0,
      allClickListeners: 0,
      levelStorageReads: [],
    };

    const origAdd = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type, listener, options) {
      if (type === "click") {
        window.__perf.allClickListeners += 1;
        if (
          this instanceof Element &&
          (this.matches(".dg-game-launch, .dg-save-btn, .dg-game-card") ||
            this.closest?.(".dg-game-card"))
        ) {
          window.__perf.cardClickListeners += 1;
        }
      }
      return origAdd.call(this, type, listener, options);
    };

    const origGetItem = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (typeof key === "string" && key.startsWith("dg1p:")) {
        window.__perf.levelStorageReads.push(key);
      }
      return origGetItem.call(this, key);
    };
  });

  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await page.locator("#home-solo-grid .dg-game-card").first().waitFor();

  // Verify startup attached zero per-card click listeners and cached initial levels.
  const startupPerf = await page.evaluate(() => ({
    cardClickListeners: window.__perf.cardClickListeners,
    levelStorageReads: window.__perf.levelStorageReads.length,
    initialEnteringCards: document.querySelectorAll("#home-solo-grid .dg-game-card.is-entering").length,
    soloCount: document.querySelectorAll("#home-solo-grid .dg-game-card").length,
  }));
  assert.equal(startupPerf.cardClickListeners, 0, "Expected zero per-card click listeners on startup");
  assert.equal(
    startupPerf.initialEnteringCards,
    startupPerf.soloCount,
    "Expected initial bootstrap cards to include .is-entering",
  );
  assert.ok(
    startupPerf.levelStorageReads <= 24,
    `Expected cached startup level reads (<= 24 for 12 mini-games), got ${startupPerf.levelStorageReads}`,
  );

  // Capture DOM node references for untouched grids.
  await page.evaluate(() => {
    window.__refs = {
      soloFirst: document.querySelector("#home-solo-grid .dg-game-card"),
      homeGamesFirst: document.querySelector("#home-games-grid .dg-game-card"),
      allSectionsFirst: document.querySelector("#all-games-sections .dg-game-card"),
      favoritesEmpty: document.querySelector("#favorites-grid .dg-empty"),
    };
    window.__resetPerf = () => {
      window.__perf.cardClickListeners = 0;
      window.__perf.allClickListeners = 0;
      window.__perf.levelStorageReads = [];
    };
  });

  // 1. Test toggleFavorite() on Home view.
  await page.evaluate(() => window.__resetPerf());
  await page.locator('#home-solo-grid [data-game-id="tic-tac-toe"] .dg-save-btn').click();

  const favState = await page.evaluate(() => {
    const soloBtn = document.querySelector('#home-solo-grid [data-game-id="tic-tac-toe"] .dg-save-btn');
    const libBtn = document.querySelector('#all-games-sections [data-game-id="tic-tac-toe"] .dg-save-btn');
    return {
      cardClickListeners: window.__perf.cardClickListeners,
      allClickListeners: window.__perf.allClickListeners,
      levelReads: window.__perf.levelStorageReads.length,
      savedCount: document.querySelector("#saved-count").textContent,
      soloOn: soloBtn.classList.contains("is-on"),
      soloPressed: soloBtn.getAttribute("aria-pressed"),
      soloLabel: soloBtn.getAttribute("aria-label"),
      libOn: libBtn.classList.contains("is-on"),
      libPressed: libBtn.getAttribute("aria-pressed"),
      soloPreserved: document.querySelector("#home-solo-grid .dg-game-card") === window.__refs.soloFirst,
      homeGamesPreserved: document.querySelector("#home-games-grid .dg-game-card") === window.__refs.homeGamesFirst,
      allSectionsPreserved: document.querySelector("#all-games-sections .dg-game-card") === window.__refs.allSectionsFirst,
      favoritesUntouched: document.querySelector("#favorites-grid .dg-empty") === window.__refs.favoritesEmpty,
    };
  });
  assert.equal(favState.cardClickListeners, 0);
  assert.equal(favState.allClickListeners, 0);
  assert.equal(favState.levelReads, 0);
  assert.equal(favState.savedCount, "1");
  assert.equal(favState.soloOn, true);
  assert.equal(favState.soloPressed, "true");
  assert.equal(favState.soloLabel, "Remove saved Tic Tac Toe");
  assert.equal(favState.libOn, true);
  assert.equal(favState.libPressed, "true");
  assert.equal(favState.soloPreserved, true, "toggleFavorite should not rebuild #home-solo-grid");
  assert.equal(favState.homeGamesPreserved, true, "toggleFavorite should not rebuild #home-games-grid");
  assert.equal(favState.allSectionsPreserved, true, "toggleFavorite should not rebuild #all-games-sections");
  assert.equal(favState.favoritesUntouched, true, "toggleFavorite on Home should not rebuild #favorites-grid");

  // Switch to Favorites view and verify it syncs cleanly with zero storage reads or per-card listeners.
  await page.evaluate(() => window.__resetPerf());
  await page.locator('.dg-sidebar [data-view="favorites"]').click();
  const favViewState = await page.evaluate(() => ({
    cardClickListeners: window.__perf.cardClickListeners,
    levelReads: window.__perf.levelStorageReads.length,
    favCards: document.querySelectorAll("#favorites-grid .dg-game-card").length,
    favEntering: document.querySelectorAll("#favorites-grid .dg-game-card.is-entering").length,
  }));
  assert.equal(favViewState.cardClickListeners, 0);
  assert.equal(favViewState.levelReads, 0);
  assert.equal(favViewState.favCards, 1);
  assert.equal(favViewState.favEntering, 0);

  if (screenshotsDir) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
    await page.screenshot({ path: path.join(screenshotsDir, "saved-view.png") });
  }

  // Return to Home view.
  await page.locator('.dg-sidebar [data-view="home"]').click();

  // 2. Test openGame() + mini-game level progression + closeGame() + immediate follow-up launch.
  await page.locator('#home-solo-grid [data-game-id="tic-tac-toe"] .dg-game-launch').click();
  await page.locator("#game-modal.is-open").waitFor();

  // Simulate level progression written by mini-game while open.
  await page.evaluate(() => {
    localStorage.setItem("dg1p:tic-tac-toe:max", "4");
    window.__resetPerf();
  });

  await page.locator("#modal-close").click();
  await page.locator("#game-modal").waitFor({ state: "hidden" });

  const afterClose = await page.evaluate(() => {
    const recentCard = document.querySelector('#home-recent-grid [data-game-id="tic-tac-toe"]');
    const runningRise = Array.from(document.querySelectorAll("#home-recent-grid .dg-game-card"))
      .flatMap((el) => el.getAnimations())
      .filter((anim) => anim.animationName === "dg-rise");
    return {
      cardClickListeners: window.__perf.cardClickListeners,
      allClickListeners: window.__perf.allClickListeners,
      levelReads: [...window.__perf.levelStorageReads],
      soloPreserved: document.querySelector("#home-solo-grid .dg-game-card") === window.__refs.soloFirst,
      homeGamesPreserved: document.querySelector("#home-games-grid .dg-game-card") === window.__refs.homeGamesFirst,
      allSectionsPreserved: document.querySelector("#all-games-sections .dg-game-card") === window.__refs.allSectionsFirst,
      soloLv: document.querySelector('#home-solo-grid [data-game-id="tic-tac-toe"] .dg-lv')?.textContent,
      libLv: document.querySelector('#all-games-sections [data-game-id="tic-tac-toe"] .dg-lv')?.textContent,
      recentLv: recentCard?.querySelector(".dg-lv")?.textContent,
      recentEntering: recentCard?.classList.contains("is-entering"),
      runningRiseCount: runningRise.length,
      activeInSolo: document.activeElement === document.querySelector('#home-solo-grid [data-game-id="tic-tac-toe"] .dg-game-launch'),
    };
  });
  assert.equal(afterClose.cardClickListeners, 0);
  assert.equal(afterClose.allClickListeners, 0);
  assert.deepEqual(
    afterClose.levelReads,
    ["dg1p:tic-tac-toe:max"],
    `Expected only closed mini-game level to be re-read, got ${JSON.stringify(afterClose.levelReads)}`,
  );
  assert.equal(afterClose.soloPreserved, true, "closeGame should preserve #home-solo-grid");
  assert.equal(afterClose.homeGamesPreserved, true, "closeGame should preserve #home-games-grid");
  assert.equal(afterClose.allSectionsPreserved, true, "closeGame should preserve #all-games-sections");
  assert.equal(afterClose.soloLv, "Lv 4", "closeGame should update .dg-lv in #home-solo-grid in place");
  assert.equal(afterClose.libLv, "Lv 4", "closeGame should update .dg-lv in #all-games-sections in place");
  assert.equal(afterClose.recentLv, "Lv 4", "renderRecent should show updated level badge");
  assert.equal(afterClose.recentEntering, false, "Recent cards after closeGame must not run dg-rise");
  assert.equal(afterClose.runningRiseCount, 0, "Expected zero running dg-rise animations on recent cards");
  assert.equal(afterClose.activeInSolo, true, "Focus should return to the static launch button");

  if (screenshotsDir) {
    await page.screenshot({ path: path.join(screenshotsDir, "home-after-close.png") });
  }

  // Immediate follow-up launch from #home-recent-grid (tests fast launch + detached focus restoration).
  const t0 = Date.now();
  await page.locator('#home-recent-grid [data-game-id="tic-tac-toe"] .dg-game-launch').click();
  await page.locator("#game-modal.is-open").waitFor();
  const launchMs = Date.now() - t0;
  assert.ok(launchMs < 500, `Expected fast follow-up launch (<500ms), took ${launchMs}ms`);

  await page.evaluate(() => {
    localStorage.setItem("dg1p:tic-tac-toe:max", "5");
    window.__resetPerf();
  });
  await page.locator("#modal-close").click();
  await page.locator("#game-modal").waitFor({ state: "hidden" });

  const afterRecentClose = await page.evaluate(() => ({
    activeInRecent:
      document.activeElement ===
      document.querySelector('#home-recent-grid [data-game-id="tic-tac-toe"] .dg-game-launch'),
    soloLv: document.querySelector('#home-solo-grid [data-game-id="tic-tac-toe"] .dg-lv')?.textContent,
    recentLv: document.querySelector('#home-recent-grid [data-game-id="tic-tac-toe"] .dg-lv')?.textContent,
  }));
  assert.equal(
    afterRecentClose.activeInRecent,
    true,
    "Focus should restore to the matching launch button in #home-recent-grid after renderRecent()",
  );
  assert.equal(afterRecentClose.soloLv, "Lv 5");
  assert.equal(afterRecentClose.recentLv, "Lv 5");

  // 3. Test search typing and clearing.
  await page.evaluate(() => {
    window.__refs.recentFirst = document.querySelector("#home-recent-grid .dg-game-card");
    window.__resetPerf();
  });

  await page.locator("#search-input").fill("snake");
  const afterSearch = await page.evaluate(() => {
    const runningRise = Array.from(document.querySelectorAll("#all-games-grid .dg-game-card"))
      .flatMap((el) => el.getAnimations())
      .filter((anim) => anim.animationName === "dg-rise");
    return {
      cardClickListeners: window.__perf.cardClickListeners,
      allClickListeners: window.__perf.allClickListeners,
      levelReads: window.__perf.levelStorageReads.length,
      soloPreserved: document.querySelector("#home-solo-grid .dg-game-card") === window.__refs.soloFirst,
      homeGamesPreserved: document.querySelector("#home-games-grid .dg-game-card") === window.__refs.homeGamesFirst,
      recentPreserved: document.querySelector("#home-recent-grid .dg-game-card") === window.__refs.recentFirst,
      resultCards: document.querySelectorAll("#all-games-grid .dg-game-card").length,
      enteringCards: document.querySelectorAll("#all-games-grid .dg-game-card.is-entering").length,
      runningRiseCount: runningRise.length,
    };
  });
  assert.equal(afterSearch.cardClickListeners, 0);
  assert.equal(afterSearch.allClickListeners, 0);
  assert.equal(afterSearch.levelReads, 0);
  assert.equal(afterSearch.soloPreserved, true, "Search should not rebuild #home-solo-grid");
  assert.equal(afterSearch.homeGamesPreserved, true, "Search should not rebuild #home-games-grid");
  assert.equal(afterSearch.recentPreserved, true, "Search should not rebuild #home-recent-grid");
  assert.ok(afterSearch.resultCards >= 2, `Expected at least 2 snake games, got ${afterSearch.resultCards}`);
  assert.equal(afterSearch.enteringCards, 0, "Search results must not have .is-entering");
  assert.equal(afterSearch.runningRiseCount, 0, "Search results must not run dg-rise");

  if (screenshotsDir) {
    await page.screenshot({ path: path.join(screenshotsDir, "search-view.png") });
  }

  // Test immediate launch from search results (verifies delegated click works in #all-games-grid).
  await page.locator('#all-games-grid [data-game-id="snakes"] .dg-game-launch').click();
  await page.locator("#game-modal.is-open").waitFor();
  await page.locator("#modal-close").click();
  await page.locator("#game-modal").waitFor({ state: "hidden" });

  // Test clearing search and empty-state clear filters.
  await page.evaluate(() => window.__resetPerf());
  await page.locator("#search-input").fill("no-such-game");
  await page.locator("[data-clear-filters]").click();
  const afterClear = await page.evaluate(() => ({
    cardClickListeners: window.__perf.cardClickListeners,
    levelReads: window.__perf.levelStorageReads.length,
    soloPreserved: document.querySelector("#home-solo-grid .dg-game-card") === window.__refs.soloFirst,
    homeGamesPreserved: document.querySelector("#home-games-grid .dg-game-card") === window.__refs.homeGamesFirst,
    sectionsVisible: !document.querySelector("#all-games-sections").hidden,
    sectionsEntering: document.querySelectorAll("#all-games-sections .dg-game-card.is-entering").length,
  }));
  assert.equal(afterClear.cardClickListeners, 0);
  assert.equal(afterClear.levelReads, 0);
  assert.equal(afterClear.soloPreserved, true);
  assert.equal(afterClear.homeGamesPreserved, true);
  assert.equal(afterClear.sectionsVisible, true);
  assert.equal(afterClear.sectionsEntering, 0);

  assert.equal(errors.length, 0, `Unexpected page errors: ${errors.join("; ")}`);
  console.log(
    JSON.stringify(
      {
        status: "PASS",
        startupPerf,
        followUpLaunchMs: launchMs,
      },
      null,
      2,
    ),
  );

  await browser.close();
  server.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
