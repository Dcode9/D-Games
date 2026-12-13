#!/usr/bin/env node
"use strict";

const assert = require("assert");
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const COVERS_DIR = path.join(PUBLIC_DIR, "assets", "covers");
const VERCEL_CONFIG = JSON.parse(
  fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"),
);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};

function vercelSourceToRegex(source) {
  // Convert Vercel path-to-regexp patterns used in vercel.json to RegExp
  const pattern = source
    .replace(/:([a-zA-Z0-9_]+)\(([^)]+)\)/g, "($2)")
    .replace(/:([a-zA-Z0-9_]+)/g, "([^/]+)");
  return new RegExp(`^${pattern}$`);
}

function getConfiguredHeaders(pathname) {
  const out = {};
  for (const rule of VERCEL_CONFIG.headers || []) {
    const re = vercelSourceToRegex(rule.source);
    if (re.test(pathname)) {
      for (const h of rule.headers || []) {
        out[h.key] = h.value;
      }
    }
  }
  return out;
}

function startServer() {
  const requests = [];
  const server = http.createServer((req, res) => {
    const parsed = new URL(req.url, "http://127.0.0.1");
    const pathname = decodeURIComponent(parsed.pathname);
    let filePath = path.join(PUBLIC_DIR, pathname);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end("Not found");
      requests.push({ url: req.url, pathname, status: 404, cacheControl: null });
      return;
    }

    const body = fs.readFileSync(filePath);
    const etag = `"${crypto.createHash("sha256").update(body).digest("hex").slice(0, 16)}"`;
    const configured = getConfiguredHeaders(pathname);
    const headers = {
      "Content-Type":
        MIME_TYPES[path.extname(filePath)] || "application/octet-stream",
      ETag: etag,
      ...configured,
    };

    if (req.headers["if-none-match"] === etag) {
      res.writeHead(304, headers);
      res.end();
      requests.push({
        url: req.url,
        pathname,
        status: 304,
        cacheControl: headers["Cache-Control"] || null,
      });
      return;
    }

    res.writeHead(200, headers);
    res.end(body);
    requests.push({
      url: req.url,
      pathname,
      status: 200,
      cacheControl: headers["Cache-Control"] || null,
    });
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, port, requests });
    });
  });
}

(async () => {
  // 1. Validate sprite sheet on disk
  const coverSlugs = fs
    .readdirSync(COVERS_DIR)
    .filter((f) => f.endsWith(".svg"))
    .map((f) => f.replace(/\.svg$/, ""))
    .sort();
  assert.equal(coverSlugs.length, 29, "Expected 29 source cover SVGs");

  const spriteFiles = fs
    .readdirSync(path.join(PUBLIC_DIR, "assets"))
    .filter((f) => /^covers-sprite\.[a-f0-9]+\.svg$/.test(f));
  assert.equal(spriteFiles.length, 1, "Expected exactly 1 versioned sprite sheet");
  const spriteUrl = `/assets/${spriteFiles[0]}`;
  const spriteContent = fs.readFileSync(
    path.join(PUBLIC_DIR, "assets", spriteFiles[0]),
    "utf8",
  );

  // Check zero duplicate IDs in sprite sheet
  const allIds = [...spriteContent.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(
    new Set(allIds).size,
    allIds.length,
    "Sprite sheet must not contain duplicate id attributes",
  );
  for (const slug of coverSlugs) {
    assert(
      spriteContent.includes(`<view id="${slug}" `),
      `Sprite sheet missing <view id="${slug}">`,
    );
  }

  // Check initial HTML hero markup matches GAMES[0]
  const rawHtml = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf8");
  assert(
    rawHtml.includes(`id="featured-image" src="${spriteUrl}#arcade-tic-tac-toe"`),
    "public/index.html #featured-image must point to arcade-tic-tac-toe sprite fragment",
  );
  assert(
    !rawHtml.includes("parcel-sort.svg"),
    "public/index.html must not reference parcel-sort.svg",
  );

  const { server, port, requests } = await startServer();
  const baseUrl = `http://127.0.0.1:${port}`;

  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));

    // 2. Cold load audit at 1280x800
    await page.goto(baseUrl + "/", { waitUntil: "networkidle" });
    await page.waitForTimeout(200);

    const coldRequests = [...requests];
    const pageAssetRequests = coldRequests.filter(
      (r) => r.pathname !== "/favicon.ico",
    );
    console.log("Cold-load requests:", pageAssetRequests);

    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);
    assert(
      coldRequests.length <= 10,
      `Cold-load home requests (${coldRequests.length}) exceeded limit of 10`,
    );
    assert.equal(
      pageAssetRequests.length,
      5,
      `Expected exactly 5 cold-load page requests (HTML, CSS, 2 JS, 1 SVG sprite), got ${pageAssetRequests.length}`,
    );

    const paths = pageAssetRequests.map((r) => r.pathname);
    assert(paths.includes("/"), "Missing HTML request");
    assert(paths.includes("/assets/dgames-home.css"), "Missing CSS request");
    assert(paths.includes("/assets/dgames-home.js"), "Missing dgames-home.js request");
    assert(paths.includes("/haptics.js"), "Missing haptics.js request");
    assert(paths.includes(spriteUrl), `Missing sprite request ${spriteUrl}`);

    for (const r of pageAssetRequests) {
      assert(!r.pathname.includes("parcel-sort"), "Must not request parcel-sort.svg");
      assert(!r.pathname.startsWith("/assets/covers/"), "Must not request individual cover SVGs");
      if (r.pathname === "/") {
        assert.equal(r.cacheControl, "public, max-age=0, must-revalidate");
      } else {
        assert.equal(r.cacheControl, "public, max-age=31536000, immutable");
      }
    }

    // Verify #featured-image after renderFeatured()
    const featuredInfo = await page.evaluate(() => {
      const img = document.getElementById("featured-image");
      const rect = img.getBoundingClientRect();
      return {
        srcAttr: img.getAttribute("src"),
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        width: rect.width,
        height: rect.height,
        title: document.getElementById("featured-title").textContent,
      };
    });
    assert.equal(featuredInfo.srcAttr, `${spriteUrl}#arcade-tic-tac-toe`);
    assert.equal(featuredInfo.title, "Tic Tac Toe");
    assert.equal(featuredInfo.complete, true);
    assert.equal(featuredInfo.naturalWidth, 640);
    assert.equal(featuredInfo.naturalHeight, 420);
    assert(featuredInfo.width > 200 && featuredInfo.height > 200);

    // Capture desktop home screenshot if SCREENSHOTS_DIR is set
    const screenshotsDir = process.env.SCREENSHOTS_DIR;
    if (screenshotsDir) {
      fs.mkdirSync(screenshotsDir, { recursive: true });
      await page.screenshot({
        path: path.join(screenshotsDir, "home-desktop.png"),
      });
    }

    // 3. Warm reload audit in the same browser context
    requests.length = 0;
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(200);

    const warmRequests = [...requests];
    console.log("Warm-reload requests:", warmRequests);

    const assetRevalidations = warmRequests.filter(
      (r) => r.pathname !== "/" && r.status === 304,
    );
    assert.equal(
      assetRevalidations.length,
      0,
      `Expected 0 HTTP 304 revalidations for static assets, got: ${JSON.stringify(assetRevalidations)}`,
    );
    const assetRequestsOnWarm = warmRequests.filter((r) => r.pathname !== "/");
    assert.equal(
      assetRequestsOnWarm.length,
      0,
      `Expected 0 static asset network requests on warm reload, got: ${JSON.stringify(assetRequestsOnWarm)}`,
    );

    // 4. Verify all 29 cover fragments render visibly in Games view with 0 new requests
    requests.length = 0;
    await page.locator('.dg-sidebar [data-view="plays"]').click();
    await page.waitForTimeout(200);

    // Scroll through Games view so all lazy images decode
    await page.evaluate(async () => {
      const imgs = Array.from(
        document.querySelectorAll("#all-games-sections .dg-game-art img"),
      );
      for (const img of imgs) {
        img.scrollIntoView();
        if (!img.complete) {
          await new Promise((r) => {
            img.onload = r;
            img.onerror = r;
          });
        }
      }
      window.scrollTo(0, 0);
    });

    const gamesCovers = await page.evaluate(() => {
      return Array.from(
        document.querySelectorAll("#all-games-sections .dg-game-art img"),
      ).map((img) => {
        const rect = img.getBoundingClientRect();
        return {
          src: img.getAttribute("src"),
          complete: img.complete,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          width: rect.width,
          height: rect.height,
        };
      });
    });

    assert.equal(gamesCovers.length, 29, "Expected 29 game cards in Games view");
    const renderedSlugs = new Set();
    for (const c of gamesCovers) {
      assert(c.src.startsWith(`${spriteUrl}#`), `Card image not using sprite: ${c.src}`);
      assert.equal(c.complete, true, `Card image not complete: ${c.src}`);
      assert.equal(c.naturalWidth, 640, `Expected naturalWidth 640 for ${c.src}, got ${c.naturalWidth}`);
      assert.equal(c.naturalHeight, 420, `Expected naturalHeight 420 for ${c.src}, got ${c.naturalHeight}`);
      assert(c.width > 100 && c.height > 60, `Card image collapsed: ${JSON.stringify(c)}`);
      renderedSlugs.add(c.src.split("#")[1]);
    }
    assert.equal(renderedSlugs.size, 29, "Expected all 29 unique cover slugs rendered");
    assert.equal(
      requests.length,
      0,
      `Switching to Games view triggered unexpected requests: ${JSON.stringify(requests)}`,
    );

    if (screenshotsDir) {
      await page.screenshot({
        path: path.join(screenshotsDir, "games-desktop.png"),
      });
    }

    // 5. Verify mobile viewport (390x844)
    await page.locator('.dg-sidebar [data-view="home"]').click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    assert.equal(mobileOverflow, false, "Mobile viewport has horizontal overflow");
    assert.equal(
      requests.length,
      0,
      `Mobile resize triggered unexpected requests: ${JSON.stringify(requests)}`,
    );

    if (screenshotsDir) {
      await page.screenshot({
        path: path.join(screenshotsDir, "home-mobile.png"),
      });
    }

    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);
    console.log(
      "PASS: 5 cold-load requests, 0 warm-reload asset 304s, all 29 SVG cover fragments verified.",
    );
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
