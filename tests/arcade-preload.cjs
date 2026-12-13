const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const assert = require("assert");

const repoRoot = path.resolve(__dirname, "..");
const publicRoot = path.join(repoRoot, "public");

function createStaticServer() {
  return http.createServer((req, res) => {
    let p = path.join(publicRoot, decodeURIComponent(req.url.split("?")[0]));
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
      p = path.join(p, "index.html");
    }
    if (!p.startsWith(publicRoot) || !fs.existsSync(p)) {
      res.writeHead(404);
      return res.end("Not found");
    }
    const ext = path.extname(p);
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
      }[ext] || "application/octet-stream",
    );
    res.end(fs.readFileSync(p));
  });
}

(async () => {
  // 1. Validate vercel.json Cache-Control rule for /arcade/*.js
  const vercelCfg = JSON.parse(
    fs.readFileSync(path.join(repoRoot, "vercel.json"), "utf8"),
  );
  const arcadeRule = (vercelCfg.headers || []).find(
    (r) => r.source === "/arcade/:file(.*\\.js)",
  );
  assert.ok(
    arcadeRule,
    'vercel.json must define a headers rule for "/arcade/:file(.*\\.js)"',
  );
  const ccHeader = (arcadeRule.headers || []).find(
    (h) => h.key.toLowerCase() === "cache-control",
  );
  assert.ok(ccHeader, "vercel.json arcade rule must set Cache-Control");
  assert.equal(
    ccHeader.value,
    "public, max-age=3600, stale-while-revalidate=86400",
  );

  const server = createStaticServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });

  try {
    // 2. Verify active game script is preloaded during route() before Play click
    //    and zero post-Play script requests occur (and only the active script is fetched)
    const sampleGames = [
      { id: "tic-tac-toe", file: "ttt.js" },
      { id: "2048", file: "g2048.js" },
      { id: "snakes", file: "snakes.js" },
      { id: "mines", file: "mines.js" },
    ];

    for (const game of sampleGames) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
      });
      const page = await context.newPage();
      const pageErrors = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));

      // Returning player with seen=true and max>1 tests both #su-go and #su-cont paths
      await page.addInitScript((id) => {
        localStorage.setItem(`dg1p:${id}:seen`, "true");
        localStorage.setItem(`dg1p:${id}:max`, "2");
        localStorage.setItem(`dg1p:${id}:level`, "2");
      }, game.id);

      let playClicked = false;
      const beforePlayScripts = [];
      const afterPlayScripts = [];
      page.on("request", (req) => {
        const pathname = new URL(req.url()).pathname;
        if (pathname.startsWith("/arcade/") && pathname.endsWith(".js") && pathname !== "/arcade/arcade.js") {
          if (playClicked) afterPlayScripts.push(pathname);
          else beforePlayScripts.push(pathname);
        }
      });

      await page.goto(`${baseUrl}/arcade?embed=1#${game.id}`, {
        waitUntil: "networkidle",
      });

      assert.deepEqual(
        beforePlayScripts,
        [`/arcade/${game.file}`],
        `Expected only /arcade/${game.file} to be preloaded during route() for ${game.id}, got ${JSON.stringify(beforePlayScripts)}`,
      );

      const scriptCountBefore = await page.evaluate(
        (file) => document.head.querySelectorAll(`script[src="/arcade/${file}"]`).length,
        game.file,
      );
      assert.equal(scriptCountBefore, 1, `Expected 1 script tag for ${game.file} before Play`);

      playClicked = true;
      await page.locator("#su-cont").click();
      await page.waitForFunction(() => document.querySelector("#board").children.length > 0);

      assert.equal(
        afterPlayScripts.length,
        0,
        `Expected 0 script requests after Play click for ${game.id}, got ${JSON.stringify(afterPlayScripts)}`,
      );

      const scriptCountAfter = await page.evaluate(
        (file) => document.head.querySelectorAll(`script[src="/arcade/${file}"]`).length,
        game.file,
      );
      assert.equal(scriptCountAfter, 1, `Duplicate script tag detected for ${game.file}`);
      assert.deepEqual(pageErrors, [], `Unexpected page errors for ${game.id}: ${pageErrors}`);
      await context.close();
    }

    // 3. Rapid Play click while preload is still in flight -> only 1 <script> tag and 1 mount
    {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
      });
      const page = await context.newPage();
      await page.addInitScript(() => {
        localStorage.setItem("dg1p:tic-tac-toe:seen", "true");
      });

      let releaseScript;
      const scriptGate = new Promise((r) => {
        releaseScript = r;
      });
      let networkCount = 0;

      await page.route("**/arcade/ttt.js", async (route) => {
        networkCount++;
        await scriptGate;
        await route.continue();
      });

      await page.goto(`${baseUrl}/arcade?embed=1#tic-tac-toe`, {
        waitUntil: "domcontentloaded",
      });
      await page.locator("#su-go").waitFor({ state: "visible" });
      await page.locator("#su-go").click();
      // Also click Restart rapidly while script is still in flight
      await page.locator("#g-restart").click();

      const inFlightTags = await page.evaluate(
        () => document.head.querySelectorAll('script[src="/arcade/ttt.js"]').length,
      );
      assert.equal(inFlightTags, 1, "Rapid Play while preload in flight must not duplicate <script>");
      assert.equal(networkCount, 1, "Rapid Play while preload in flight must issue only 1 network request");

      releaseScript();
      await page.waitForFunction(() => document.querySelector("#board").children.length > 0);

      const finalTags = await page.evaluate(
        () => document.head.querySelectorAll('script[src="/arcade/ttt.js"]').length,
      );
      const boardChildren = await page.evaluate(
        () => document.querySelector("#board").children.length,
      );
      assert.equal(finalTags, 1, "Expected exactly 1 <script> tag after in-flight preload completes");
      assert.equal(boardChildren, 1, "Expected board to mount exactly once");
      await context.close();
    }

    // 4. Network failure shows "Could not load this game." and recovers on "Try again"
    {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
      });
      const page = await context.newPage();
      await page.addInitScript(() => {
        localStorage.setItem("dg1p:mines:seen", "true");
      });

      let failNext = true;
      let attempts = 0;
      await page.route("**/arcade/mines.js", async (route) => {
        attempts++;
        if (failNext) {
          await route.abort("failed");
        } else {
          await route.continue();
        }
      });

      await page.goto(`${baseUrl}/arcade?embed=1#mines`, {
        waitUntil: "domcontentloaded",
      });
      await page.locator("#su-go").waitFor({ state: "visible" });
      // Wait for initial preload attempt to fail
      await page.waitForTimeout(100);
      assert.equal(attempts, 1, "Initial preload should have attempted mines.js once");

      // Failed <script> tag must have been removed
      const failedTags = await page.evaluate(
        () => document.head.querySelectorAll('script[src="/arcade/mines.js"]').length,
      );
      assert.equal(failedTags, 0, "Failed <script> element must be removed on error");

      // Click Play while still offline -> should attempt again and show error fallback UI
      await page.locator("#su-go").click();
      await page.locator("#dock .msg").waitFor({ state: "visible" });
      const errText = await page.locator("#dock .msg").textContent();
      assert.equal(errText.trim(), "Could not load this game.");
      assert.equal(attempts, 2, "Clicking Play after preload error should trigger a fresh fetch");

      // Recover network and click "Try again"
      failNext = false;
      await page.getByRole("button", { name: "Try again" }).click();
      await page.waitForFunction(() => document.querySelector("#board").children.length > 0);

      assert.equal(attempts, 3, "Clicking Try again should fetch mines.js cleanly");
      const recoveredTags = await page.evaluate(
        () => document.head.querySelectorAll('script[src="/arcade/mines.js"]').length,
      );
      assert.equal(recoveredTags, 1, "Expected 1 <script> tag after recovery");
      await context.close();
    }

    // 5. Switching games via hashchange preloads new script and cancels stale start()
    {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
      });
      const page = await context.newPage();
      await page.addInitScript(() => {
        localStorage.setItem("dg1p:snakes:seen", "true");
        localStorage.setItem("dg1p:2048:seen", "true");
      });

      let releaseSnakes;
      const snakesGate = new Promise((r) => {
        releaseSnakes = r;
      });
      await page.route("**/arcade/snakes.js", async (route) => {
        await snakesGate;
        await route.continue();
      });

      const g2048Requested = new Promise((resolve) => {
        page.on("request", (req) => {
          if (new URL(req.url()).pathname === "/arcade/g2048.js") resolve(true);
        });
      });

      await page.goto(`${baseUrl}/arcade?embed=1#snakes`, {
        waitUntil: "domcontentloaded",
      });
      await page.locator("#su-go").waitFor({ state: "visible" });
      await page.locator("#su-go").click();

      // Switch to 2048 via hashchange while snakes.js is still in flight
      await page.evaluate(() => {
        location.hash = "2048";
      });
      await g2048Requested;

      // Release stale snakes.js and verify it does NOT mount over 2048's setup modal
      releaseSnakes();
      await page.waitForTimeout(150);
      const boardBefore2048Play = await page.evaluate(
        () => document.querySelector("#board").children.length,
      );
      assert.equal(
        boardBefore2048Play,
        0,
        "Stale snakes start() must be cancelled by token on hashchange",
      );

      // Now click Play on 2048 and verify it mounts cleanly
      await page.locator("#su-go").click();
      await page.waitForFunction(() => document.querySelector("#board").children.length > 0);
      const title = await page.locator("#g-title").textContent();
      assert.equal(title, "2048");
      await context.close();
    }

    console.log(
      "PASS: arcade preload, deduplication, failure/retry recovery, hashchange cancellation, and vercel.json cache headers",
    );
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
