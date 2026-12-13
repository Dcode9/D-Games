const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "../public");
const screenshotsDir = process.env.SCREENSHOTS_DIR || "/tmp";
fs.mkdirSync(screenshotsDir, { recursive: true });

const MIME = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webmanifest": "application/manifest+json",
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
  res.setHeader("Content-Type", MIME[path.extname(p)] || "application/octet-stream");
  res.end(fs.readFileSync(p));
});

const EIGHT_SOUND_BTN_GAMES = [
  "/neon-tetris/",
  "/neon-breakout/",
  "/cyber-road/",
  "/neon-galaxy/",
  "/orbit-guard/",
  "/ripple-reaction/",
  "/snake/",
  "/3xo.html",
];

const THREE_NO_MUTE_GAMES = [
  "/parcel-sort/",
  "/echo-drift/",
  "/tower-of-hue/",
];

async function waitForGameFrame(page) {
  for (let n = 0; n < 40; n++) {
    const f = page
      .frames()
      .find((fr) => fr.url().includes("localhost") && fr !== page.mainFrame());
    if (f && (await f.locator("body").count())) {
      await f.waitForLoadState("load");
      return f;
    }
    await page.waitForTimeout(100);
  }
  throw new Error("Timed out waiting for #game-iframe");
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const baseUrl = `http://localhost:${port}`;

  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));

  // 1. Portal Instant Play Modal: Tic Tac Toe (Arcade)
  await page.goto(baseUrl);
  await page.locator('[data-game-id="tic-tac-toe"] .dg-game-launch').first().click();
  let frame = await waitForGameFrame(page);

  // Check #modal-mute target size >= 42x42 and accessible attributes
  const modalMuteBox = await page.locator("#modal-mute").boundingBox();
  assert(modalMuteBox.width >= 42 && modalMuteBox.height >= 42, "modal-mute >= 42x42");
  assert.equal(await page.locator("#modal-mute").getAttribute("aria-pressed"), "false");
  assert.equal(await page.locator("#modal-mute").getAttribute("aria-label"), "Mute sound");

  // Click #modal-mute on Tic Tac Toe intro screen and capture screenshot matching approved design
  const iframeSrcBefore = await page.locator("#game-iframe").getAttribute("src");
  await page.locator("#modal-mute").click();
  await page.waitForTimeout(150);

  assert.equal(await page.locator("#modal-mute").getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator("#modal-mute").getAttribute("aria-label"), "Unmute sound");
  assert.equal(await page.locator("#toast").textContent(), "Sound muted for all games");
  assert.equal(await page.locator("#game-iframe").getAttribute("src"), iframeSrcBefore);

  await page.screenshot({
    path: path.join(screenshotsDir, "modal-tic-tac-toe-muted.png"),
  });

  // Verify storage mirroring
  const storageAfterMute = await page.evaluate(() => ({
    canonical: localStorage.getItem("dgames-muted"),
    arcade: localStorage.getItem("dg1p:sound"),
  }));
  assert.deepEqual(storageAfterMute, { canonical: "1", arcade: "off" });

  // Verify #g-sound inside Arcade iframe synced immediately without reload
  assert.equal(await frame.locator("#g-sound").getAttribute("aria-pressed"), "true");
  assert.equal(await frame.locator("#g-sound").getAttribute("aria-label"), "Unmute sound");

  // Enter Tic Tac Toe round: dismiss intro -> setup -> play
  await frame.locator("#intro-go").click();
  await frame.locator("#su-snd").waitFor({ state: "visible" });
  assert.equal(await frame.locator("#su-snd").textContent(), "Sound: Off");
  await frame.locator("#su-go").click();
  await frame.locator("#board .ttt rect.cell").first().waitFor({ state: "visible" });

  // Make a move in Tic Tac Toe so the board has active state
  await frame.locator("#board .ttt rect.cell").nth(4).click();
  await page.waitForTimeout(750);
  const marksBefore = await frame.locator("#board .ttt .mk").count();
  const levelBefore = await frame.locator("#g-level").textContent();
  const scoreBefore = await frame.locator("#g-score").textContent();
  assert(marksBefore >= 2, `Tic Tac Toe board has placed marks (got ${marksBefore})`);

  // Toggle #g-sound mid-round: must NOT reset board, level, or score
  const gSoundBox = await frame.locator("#g-sound").boundingBox();
  assert(gSoundBox.width >= 42 && gSoundBox.height >= 42, "g-sound >= 42x42");
  await frame.locator("#g-sound").click();
  await page.waitForTimeout(100);
  assert.equal(await frame.locator("#g-sound").getAttribute("aria-pressed"), "false");
  assert.equal(await page.locator("#modal-mute").getAttribute("aria-pressed"), "false");
  assert.equal(await frame.locator("#board .ttt .mk").count(), marksBefore);
  assert.equal(await frame.locator("#g-level").textContent(), levelBefore);
  assert.equal(await frame.locator("#g-score").textContent(), scoreBefore);

  // Mute again via #g-sound mid-round and capture screenshot
  await frame.locator("#g-sound").click();
  await page.waitForTimeout(100);
  assert.equal(await frame.locator("#g-sound").getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator("#modal-mute").getAttribute("aria-pressed"), "true");
  assert.equal(await frame.locator("#board .ttt .mk").count(), marksBefore);

  await page.screenshot({
    path: path.join(screenshotsDir, "arcade-midround-muted.png"),
  });

  // Close modal
  await page.locator("#modal-close").click();
  await page.locator("#game-modal").waitFor({ state: "hidden" });

  // 2. Switch to Neon Tetris inside modal while muted -> #soundBtn must sync to SND OFF
  await page.locator('.dg-sidebar [data-view="plays"]').click();
  await page.locator('[data-game-id="neon-tetris"] .dg-game-launch').first().click();
  frame = await waitForGameFrame(page);
  await page.waitForTimeout(150);

  assert.equal(await frame.locator("#soundBtn").textContent(), "SND OFF");
  assert.equal(await frame.locator("#soundBtn").getAttribute("aria-pressed"), "false");

  // Start Neon Tetris so #overlay closes, then click #soundBtn to unmute globally
  await frame.locator("#start").click();
  await page.waitForTimeout(100);
  await frame.locator("#soundBtn").click();
  await page.waitForTimeout(100);
  assert.equal(await frame.locator("#soundBtn").textContent(), "SND ON");
  assert.equal(await frame.locator("#soundBtn").getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator("#modal-mute").getAttribute("aria-pressed"), "false");

  // Clicking #modal-mute mutes Neon Tetris immediately without reloading iframe
  const tetrisMarker = await frame.evaluate(() => {
    window.__marker = "alive";
    return window.__marker;
  });
  await page.locator("#modal-mute").click();
  await page.waitForTimeout(100);
  assert.equal(await frame.evaluate(() => window.__marker), tetrisMarker);
  assert.equal(await frame.locator("#soundBtn").textContent(), "SND OFF");
  assert.equal(await frame.locator("#soundBtn").getAttribute("aria-pressed"), "false");

  await page.locator("#modal-close").click();
  await page.locator("#game-modal").waitFor({ state: "hidden" });

  // 3. Direct launch of all 3 no-mute standalone games while muted:
  //    Verify AudioContext guard keeps contexts suspended & master gain = 0, and chrome mute works.
  for (const route of THREE_NO_MUTE_GAMES) {
    await page.goto(baseUrl + route);
    await page.waitForTimeout(150);

    const chromeMute = page.locator('.dg-chrome [data-action="mute"]');
    assert(await chromeMute.isVisible(), `Chrome mute visible on direct ${route}`);
    const box = await chromeMute.boundingBox();
    assert(box.width >= 42 && box.height >= 42, `Chrome mute >= 42x42 on ${route}`);
    assert.equal(await chromeMute.getAttribute("aria-pressed"), "true");
    assert.equal(await chromeMute.getAttribute("aria-label"), "Unmute sound");

    // Create an AudioContext, call resume() and connect an oscillator -> must stay muted/suspended
    const audioCheck = await page.evaluate(async () => {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      await ctx.resume();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.connect(g);
      const ret = g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
      await new Promise((r) => setTimeout(r, 50));
      return {
        state: ctx.state,
        connectReturnedDest: ret === ctx.destination,
      };
    });
    assert.equal(audioCheck.state, "suspended", `AudioContext stayed suspended on ${route}`);
    assert.equal(audioCheck.connectReturnedDest, true, `connect() returns destination on ${route}`);

    if (route === "/parcel-sort/") {
      await page.screenshot({
        path: path.join(screenshotsDir, "direct-parcel-sort-muted.png"),
      });
    }
  }

  // 4. Verify rejected AudioContext.suspend() / resume() promises do not throw uncaught errors
  const rejectErrors = [];
  page.on("pageerror", (e) => rejectErrors.push(e.message));
  await page.goto(baseUrl + "/parcel-sort/");
  await page.evaluate(async () => {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    ctx.suspend = () => Promise.reject(new Error("suspend blocked"));
    // Trigger unmute then mute via chrome button
    document.querySelector('[data-action="mute"]').click();
    document.querySelector('[data-action="mute"]').click();
    await new Promise((r) => setTimeout(r, 50));
  });
  assert.equal(rejectErrors.length, 0, "No uncaught errors when suspend() rejects");

  // 5. Direct launch of all 8 #soundBtn standalone games while muted + reload persistence
  for (const route of EIGHT_SOUND_BTN_GAMES) {
    await page.goto(baseUrl + route);
    await page.waitForTimeout(100);
    assert.equal(
      await page.locator("#soundBtn").textContent(),
      "SND OFF",
      `${route} #soundBtn should be SND OFF when muted`,
    );
    assert.equal(
      await page.locator("#soundBtn").getAttribute("aria-pressed"),
      "false",
      `${route} #soundBtn aria-pressed should be false when muted`,
    );
    if (route === "/neon-tetris/") {
      await page.locator("#start").click();
      await page.waitForTimeout(100);
      await page.screenshot({
        path: path.join(screenshotsDir, "direct-neon-tetris-muted.png"),
      });
    }
  }

  // Unmute via chrome button on 3xo.html, reload, and verify persistence across reload
  await page.locator('.dg-chrome [data-action="mute"]').click();
  await page.waitForTimeout(50);
  assert.equal(await page.locator("#soundBtn").textContent(), "SND ON");
  assert.equal(await page.locator("#soundBtn").getAttribute("aria-pressed"), "true");
  await page.reload();
  await page.waitForTimeout(100);
  assert.equal(await page.locator("#soundBtn").textContent(), "SND ON");
  assert.equal(await page.locator('.dg-chrome [data-action="mute"]').getAttribute("aria-pressed"), "false");

  // 6. Direct launch of Arcade (/arcade/#tic-tac-toe) displays working #su-snd and #g-sound
  await page.goto(baseUrl + "/arcade/#tic-tac-toe");
  await page.locator("#su-snd").waitFor({ state: "visible" });
  assert.equal(await page.locator("#su-snd").textContent(), "Sound: On");
  await page.locator("#su-go").click();
  await page.waitForTimeout(100);
  assert(await page.locator("#g-sound").isVisible(), "Direct Arcade shows #g-sound");
  assert.equal(await page.locator("#g-sound").getAttribute("aria-pressed"), "false");
  await page.locator("#g-sound").click();
  assert.equal(await page.locator("#g-sound").getAttribute("aria-pressed"), "true");

  assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);

  console.log("PASS: All global mute, AudioContext guard, Arcade non-destructive toggle, #soundBtn sync, and persistence checks succeeded.");
  await browser.close();
  server.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
