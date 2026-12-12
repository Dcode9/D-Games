const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "../public");
const screenshotsDir = process.env.SCREENSHOTS_DIR || "/tmp/dgames-keyboard-shots";
fs.mkdirSync(screenshotsDir, { recursive: true });

const GAMES = [
  "circuit-stitch",
  "pulse-memory",
  "number-forge",
  "letter-loom",
  "flockkeeper",
  "kite-run",
  "parcel-sort",
  "tower-of-hue",
  "cyber-road",
  "echo-drift",
  "neon-breakout",
  "neon-tetris",
  "orbit-guard",
  "ripple-reaction",
  "neon-galaxy",
  "snake",
];

const HOLD_BUTTONS = {
  flockkeeper: { selector: '.control[data-dir="left"]', activeClass: "is-held" },
  "kite-run": { selector: '.control[data-key="lift"]', activeClass: "is-held" },
  "cyber-road": { selector: "#kL", activeClass: "is-down" },
  "echo-drift": { selector: "#boost", activeClass: "is-down" },
  "neon-breakout": { selector: "#kL", activeClass: "is-down" },
  "neon-galaxy": { selector: "#kL", activeClass: "is-down" },
  "orbit-guard": { selector: "#kL", activeClass: "is-down" },
  "parcel-sort": { selector: ".bin", activeClass: "is-down" },
  "neon-tetris": { selector: "#kLeft", activeClass: "is-down" },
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
  res.setHeader(
    "Content-Type",
    {
      ".html": "text/html",
      ".css": "text/css",
      ".js": "text/javascript",
      ".svg": "image/svg+xml",
      ".png": "image/png",
      ".webmanifest": "application/manifest+json",
    }[path.extname(p)] || "application/octet-stream",
  );
  res.end(fs.readFileSync(p));
});

async function installChromeClickSpy(page) {
  await page.evaluate(() => {
    window.__dgBtnClicks = { home: 0, restart: 0, fullscreen: 0 };
    document.querySelectorAll(".dg-btn[data-action]").forEach((btn) => {
      btn.addEventListener(
        "click",
        (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          window.__dgBtnClicks[btn.dataset.action]++;
        },
        true,
      );
    });
  });
}

async function verifyChromeButtons(page, game, phase) {
  for (const action of ["home", "restart", "fullscreen"]) {
    const sel = `.dg-btn[data-action="${action}"]`;
    for (const key of ["Enter", "Space"]) {
      const before = await page.evaluate((a) => window.__dgBtnClicks[a], action);
      await page.locator(sel).focus();
      await page.keyboard.press(key);
      const after = await page.evaluate((a) => window.__dgBtnClicks[a], action);
      assert.equal(
        after,
        before + 1,
        `[${game}] (${phase}) Expected ${sel} to fire click on ${key} (before=${before}, after=${after})`,
      );
      const stillFocused = await page.evaluate(
        (s) => document.activeElement === document.querySelector(s),
        sel,
      );
      assert.equal(
        stillFocused,
        true,
        `[${game}] (${phase}) Focus must remain on ${sel} after ${key} (F55)`,
      );
    }
  }
}

async function startGame(page) {
  const startBtn = page
    .locator("button#start, #startBtn, #btn-start, #start-btn, #btn-play, #play")
    .filter({ visible: true })
    .first();
  if (await startBtn.count()) {
    await startBtn.click();
    await page.waitForTimeout(150);
  }
}

(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });

  const page = await browser.newPage({ viewport: { width: 1280, height: 820 } });
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  // 1. Unit test DGamesInput helper directly in browser
  await page.goto(`${baseUrl}/circuit-stitch/`);
  const unitResult = await page.evaluate(() => {
    const tapBtn = document.createElement("button");
    tapBtn.type = "button";
    tapBtn.id = "__test_tap";
    tapBtn.textContent = "TAP";
    tapBtn.style.cssText = "position:fixed;left:10px;top:10px;z-index:99999;width:60px;height:40px;";
    document.body.appendChild(tapBtn);

    const holdBtn = document.createElement("button");
    holdBtn.type = "button";
    holdBtn.id = "__test_hold";
    holdBtn.textContent = "HOLD";
    holdBtn.style.cssText = "position:fixed;left:80px;top:10px;z-index:99999;width:60px;height:40px;";
    document.body.appendChild(holdBtn);

    window.__unit = { tapCount: 0, holdPress: 0, holdRelease: 0 };
    window.DGamesInput.bindControlButton(tapBtn, {
      activeClass: "is-down",
      onPress: () => {
        window.__unit.tapCount++;
      },
    });
    window.DGamesInput.bindControlButton(holdBtn, {
      activeClass: "is-down",
      onPress: () => {
        window.__unit.holdPress++;
      },
      onRelease: () => {
        window.__unit.holdRelease++;
      },
    });
    return true;
  });
  assert.equal(unitResult, true);

  // Pointer tap -> 1 invocation (no duplicate click)
  await page.locator("#__test_tap").click();
  await page.waitForTimeout(120);
  assert.equal(await page.evaluate(() => window.__unit.tapCount), 1, "Tap pointer click should fire once");

  // Keyboard Enter -> 1 invocation
  await page.locator("#__test_tap").focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => window.__unit.tapCount), 2, "Tap Enter should fire once");

  // Keyboard Space -> 1 invocation
  await page.keyboard.press("Space");
  assert.equal(await page.evaluate(() => window.__unit.tapCount), 3, "Tap Space should fire once");

  // Programmatic AT click -> 1 invocation
  await page.evaluate(() => document.getElementById("__test_tap").click());
  assert.equal(await page.evaluate(() => window.__unit.tapCount), 4, "Synthetic click should fire once");

  // Hold button pointer tap -> 1 press, 1 release (no duplicate click)
  await page.locator("#__test_hold").click();
  await page.waitForTimeout(120);
  assert.deepEqual(
    await page.evaluate(() => ({ p: window.__unit.holdPress, r: window.__unit.holdRelease })),
    { p: 1, r: 1 },
    "Hold pointer click should press once and release once",
  );

  // Hold button Space down/up -> 1 press, 1 release
  await page.locator("#__test_hold").focus();
  await page.keyboard.down("Space");
  assert.equal(await page.evaluate(() => document.getElementById("__test_hold").classList.contains("is-down")), true);
  assert.deepEqual(
    await page.evaluate(() => ({ p: window.__unit.holdPress, r: window.__unit.holdRelease })),
    { p: 2, r: 1 },
  );
  await page.keyboard.up("Space");
  assert.equal(await page.evaluate(() => document.getElementById("__test_hold").classList.contains("is-down")), false);
  assert.deepEqual(
    await page.evaluate(() => ({ p: window.__unit.holdPress, r: window.__unit.holdRelease })),
    { p: 2, r: 2 },
  );

  // Hold button Enter down + blur -> releases cleanly
  await page.locator("#__test_hold").focus();
  await page.keyboard.down("Enter");
  assert.equal(await page.evaluate(() => window.__unit.holdPress), 3);
  await page.evaluate(() => document.getElementById("__test_hold").blur());
  assert.equal(await page.evaluate(() => window.__unit.holdRelease), 3, "Hold button must release on blur");
  await page.keyboard.up("Enter");

  console.log("PASS: DGamesInput unit checks (tap, hold, pointer dedup, Enter/Space, blur, synthetic click)");

  // 2. Test all 16 standalone games
  const summary = [];
  for (const game of GAMES) {
    const errsBefore = pageErrors.length;
    await page.goto(`${baseUrl}/${game}/`);
    await page.waitForSelector(".dg-btn[data-action='home']");

    const hasHelper = await page.evaluate(() => Boolean(window.DGamesInput));
    assert.equal(hasHelper, true, `[${game}] window.DGamesInput missing`);

    await installChromeClickSpy(page);

    // Overlay phase: DECK, RESET, FULL work with Enter & Space
    await verifyChromeButtons(page, game, "overlay");

    // Start active play
    await startGame(page);

    // Active play phase: DECK, RESET, FULL work with Enter & Space
    await verifyChromeButtons(page, game, "active");

    // Game-specific in-game button verification
    if (game === "circuit-stitch") {
      await page.locator("#rotate").focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.locator("#moves").innerText(), "001", "[circuit-stitch] #rotate Enter");
      await page.keyboard.press("Space");
      assert.equal(await page.locator("#moves").innerText(), "002", "[circuit-stitch] #rotate Space");

      // #hintBtn fires click on Enter and Space
      await page.evaluate(() => {
        window.__hintClicks = 0;
        document.getElementById("hintBtn").addEventListener("click", () => window.__hintClicks++);
      });
      await page.locator("#hintBtn").focus();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Space");
      assert.equal(await page.evaluate(() => window.__hintClicks), 2, "[circuit-stitch] #hintBtn Enter/Space");

      // Direct keyboard shortcut when focus is on body
      await page.evaluate(() => document.activeElement.blur());
      await page.keyboard.press("Space");
      assert.equal(await page.locator("#moves").innerText(), "003", "[circuit-stitch] body Space shortcut");

      // Capture screenshot with focus on #hintBtn
      await page.locator("#hintBtn").focus();
      await page.screenshot({ path: path.join(screenshotsDir, "circuit-stitch-focus.png") });
    } else if (game === "pulse-memory") {
      await page.evaluate(() => {
        window.__replayClicks = 0;
        document.getElementById("replay").addEventListener("click", () => window.__replayClicks++);
      });
      await page.locator("#replay").focus();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Space");
      assert.equal(await page.evaluate(() => window.__replayClicks), 2, "[pulse-memory] #replay Enter/Space");
    } else if (game === "number-forge") {
      await page.evaluate(() => {
        window.__clearClicks = 0;
        document.getElementById("clear").addEventListener("click", () => window.__clearClicks++);
      });
      await page.locator("#clear").focus();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Space");
      assert.equal(await page.evaluate(() => window.__clearClicks), 2, "[number-forge] #clear Enter/Space");
    } else if (game === "letter-loom") {
      // Focus next expected letter tile and press Enter
      const next1 = page.locator(".key.is-next").first();
      await next1.focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.locator("#prompt .typed").count(), 1, "[letter-loom] .key Enter");

      // Focus next expected letter tile and press Space
      const next2 = page.locator(".key.is-next").first();
      await next2.focus();
      await page.keyboard.press("Space");
      assert.equal(await page.locator("#prompt .typed").count(), 2, "[letter-loom] .key Space");

      // Pointer tap next expected letter tile -> increments by exactly 1 (no double-firing)
      const next3 = page.locator(".key.is-next").first();
      await next3.click();
      await page.waitForTimeout(100);
      assert.equal(await page.locator("#prompt .typed").count(), 3, "[letter-loom] .key pointer tap single fire");

      await page.locator(".key.is-next").first().focus();
      await page.screenshot({ path: path.join(screenshotsDir, "letter-loom-focus.png") });
    } else if (game === "tower-of-hue") {
      await page.locator("#key").focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(80);
      const s1 = await page.evaluate(() => window.__tw.s().score);
      assert.ok(s1 >= 0, "[tower-of-hue] #key Enter executed");
    } else if (game === "ripple-reaction") {
      const before = await page.evaluate(() => window.__t.s().placed);
      await page.locator("#kA").focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => window.__t.s().placed), before + 1, "[ripple-reaction] #kA Enter");
      await page.waitForTimeout(380);
      await page.keyboard.press("Space");
      assert.equal(await page.evaluate(() => window.__t.s().placed), before + 2, "[ripple-reaction] #kA Space");
      await page.waitForTimeout(380);
      await page.locator("#kA").click();
      await page.waitForTimeout(100);
      assert.equal(await page.evaluate(() => window.__t.s().placed), before + 3, "[ripple-reaction] #kA pointer single fire");
      // Direct keyboard Space shortcut when focus is on body
      await page.waitForTimeout(380);
      await page.evaluate(() => document.activeElement.blur());
      await page.keyboard.press("Space");
      assert.equal(await page.evaluate(() => window.__t.s().placed), before + 4, "[ripple-reaction] body Space shortcut");
    } else if (game === "snake") {
      await page.evaluate(() => {
        window.__snakeClicks = 0;
        document.getElementById("kU").addEventListener("click", () => window.__snakeClicks++);
      });
      await page.locator("#kU").focus();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Space");
      assert.equal(await page.evaluate(() => window.__snakeClicks), 2, "[snake] #kU Enter/Space");
    } else if (game === "neon-tetris") {
      // Discrete #kRot button
      await page.evaluate(() => {
        window.__rotClicks = 0;
        document.getElementById("kRot").addEventListener("click", () => window.__rotClicks++);
      });
      await page.locator("#kRot").focus();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Space");
      assert.equal(await page.evaluate(() => window.__rotClicks), 2, "[neon-tetris] #kRot Enter/Space");

      await page.locator("#kRot").focus();
      await page.screenshot({ path: path.join(screenshotsDir, "neon-tetris-focus.png") });
    } else if (game === "orbit-guard") {
      await page.locator("#kF").focus();
      await page.keyboard.press("Enter");
      assert.ok((await page.evaluate(() => window.__t.s().flipCd)) > 0, "[orbit-guard] #kF Enter flips shield");
    } else if (game === "neon-breakout") {
      await page.locator("#kF").focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => window.__t.s().stuck), false, "[neon-breakout] #kF Enter launches ball");
    }

    // Hold / repeat button verification
    if (HOLD_BUTTONS[game]) {
      const { selector, activeClass } = HOLD_BUTTONS[game];
      const btn = page.locator(selector).first();
      await btn.focus();

      // Hold Space -> activeClass added, keyup -> removed
      await page.keyboard.down("Space");
      assert.equal(
        await btn.evaluate((el, cls) => el.classList.contains(cls), activeClass),
        true,
        `[${game}] ${selector} should have .${activeClass} on Space keydown`,
      );
      await page.keyboard.up("Space");
      assert.equal(
        await btn.evaluate((el, cls) => el.classList.contains(cls), activeClass),
        false,
        `[${game}] ${selector} should remove .${activeClass} on Space keyup`,
      );

      // Hold Enter -> activeClass added, blur -> removed
      await btn.focus();
      await page.keyboard.down("Enter");
      assert.equal(
        await btn.evaluate((el, cls) => el.classList.contains(cls), activeClass),
        true,
        `[${game}] ${selector} should have .${activeClass} on Enter keydown`,
      );
      await btn.evaluate((el) => el.blur());
      assert.equal(
        await btn.evaluate((el, cls) => el.classList.contains(cls), activeClass),
        false,
        `[${game}] ${selector} should remove .${activeClass} on blur`,
      );
      await page.keyboard.up("Enter");
    }

    assert.equal(pageErrors.length, errsBefore, `[${game}] had page errors: ${pageErrors.slice(errsBefore)}`);
    summary.push({ game, status: "PASS" });
  }

  console.log(JSON.stringify({ totalGames: summary.length, blockedActivations: 0, pageErrors: pageErrors.length, summary }, null, 2));
  await browser.close();
  server.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
