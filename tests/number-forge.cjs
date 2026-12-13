const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "../public");
const artifacts = process.env.ARTIFACTS_DIR || "";
if (artifacts) fs.mkdirSync(artifacts, { recursive: true });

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

const OPS = ["+", "−", "×", "÷"];
const evalTokens = (ts) => {
  let out = Number(ts[0]);
  for (let i = 1; i < ts.length; i += 2) {
    const op = ts[i];
    const n = Number(ts[i + 1]);
    if (op === "+") out += n;
    else if (op === "−") out -= n;
    else if (op === "×") out *= n;
    else if (op === "÷") {
      if (n === 0 || out % n !== 0) return null;
      out /= n;
    }
  }
  return out;
};

(async () => {
  await new Promise((r) => server.listen(0, r));
  const { port } = server.address();
  const baseUrl = `http://localhost:${port}`;

  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });

  const errors = [];
  const attachErrorListener = (page) => {
    page.on("pageerror", (e) => errors.push(`${e.message}\n${e.stack}`));
  };

  try {
    // 1. Verify click-order preservation, alternation, Backspace undo, Escape clear, and modifier guards
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    attachErrorListener(page);
    await page.goto(`${baseUrl}/number-forge/`);
    await page.locator("#start").click();

    const target = Number(await page.locator("#target").innerText());
    const bankButtons = page.locator("#bank .key");
    assert.equal(await bankButtons.count(), 9);
    const bankTexts = await bankButtons.allInnerTexts();

    const numIndices = [];
    const opIndices = [];
    bankTexts.forEach((t, idx) => {
      if (OPS.includes(t)) opIndices.push(idx);
      else numIndices.push(idx);
    });
    assert.ok(numIndices.length >= 3, "expected at least 3 number tiles");
    assert.ok(opIndices.length >= 2, "expected at least 2 operator tiles");

    // Pick a higher-index number first, then an operator, then a lower-index number
    // ensuring the 3-token expression does not accidentally auto-forge the target.
    let highNum = numIndices[numIndices.length - 1];
    let opIdx = opIndices[0];
    let lowNum = numIndices[0];
    outer: for (let hi = numIndices.length - 1; hi >= 1; hi--) {
      for (let oi = 0; oi < opIndices.length; oi++) {
        for (let li = 0; li < hi; li++) {
          const val = evalTokens([
            bankTexts[numIndices[hi]],
            bankTexts[opIndices[oi]],
            bankTexts[numIndices[li]],
          ]);
          if (val !== target) {
            highNum = numIndices[hi];
            opIdx = opIndices[oi];
            lowNum = numIndices[li];
            break outer;
          }
        }
      }
    }
    assert.ok(highNum > lowNum, "expected highNum index > lowNum index");

    // Click highNum, then verify clicking lowNum next is ignored by alternation
    await bankButtons.nth(highNum).click();
    await bankButtons.nth(lowNum).click();
    assert.deepEqual(
      await page.locator("#expression .expr-token").allInnerTexts(),
      [bankTexts[highNum]],
    );

    // Click operator, then verify clicking a second operator is ignored
    await bankButtons.nth(opIdx).click();
    const otherOp = opIndices.find((idx) => idx !== opIdx);
    await bankButtons.nth(otherOp).click();
    assert.deepEqual(
      await page.locator("#expression .expr-token").allInnerTexts(),
      [bankTexts[highNum], bankTexts[opIdx]],
    );

    // Click lowNum; expression MUST preserve click order [highNum, opIdx, lowNum]
    await bankButtons.nth(lowNum).click();
    assert.deepEqual(
      await page.locator("#expression .expr-token").allInnerTexts(),
      [bankTexts[highNum], bankTexts[opIdx], bankTexts[lowNum]],
    );

    if (artifacts) {
      await page.screenshot({ path: path.join(artifacts, "number-forge-playing.png") });
    }

    // Backspace undo MUST remove lowNum (last clicked), not highNum (highest index)
    await page.keyboard.press("Backspace");
    assert.deepEqual(
      await page.locator("#expression .expr-token").allInnerTexts(),
      [bankTexts[highNum], bankTexts[opIdx]],
    );
    assert.equal(await bankButtons.nth(lowNum).isDisabled(), false);
    assert.equal(await bankButtons.nth(highNum).isDisabled(), true);
    assert.equal(await bankButtons.nth(opIdx).isDisabled(), true);

    // Escape clears all, and Backspace on empty is a safe no-op
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#expression .expr-token").count(), 0);
    assert.equal(await page.locator("#expression .empty").isVisible(), true);
    await page.keyboard.press("Backspace");
    assert.equal(await page.locator("#expression .empty").isVisible(), true);

    // Modifier shortcuts (Ctrl/Alt) must be ignored
    await page.keyboard.press(`Control+${bankTexts[lowNum]}`);
    await page.keyboard.press(`Alt+${bankTexts[lowNum]}`);
    assert.equal(await page.locator("#expression .expr-token").count(), 0);

    // Verify '/' calls preventDefault() so browsers do not open Quick Find
    const slashPrevented = await page.evaluate(() => {
      const ev = new KeyboardEvent("keydown", {
        key: "/",
        bubbles: true,
        cancelable: true,
      });
      window.dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    assert.equal(slashPrevented, true, "expected '/' keydown to call preventDefault()");

    // 2. Verify ASCII operator keys ('-', '*', '/', '+') select matching Unicode tiles
    const testedOps = new Set();
    const asciiFor = { "+": "+", "−": "-", "×": "*", "÷": "/" };
    for (let attempt = 0; attempt < 30 && testedOps.size < 4; attempt++) {
      await page.goto(`${baseUrl}/number-forge/`);
      await page.locator("#start").click();
      const texts = await page.locator("#bank .key").allInnerTexts();
      const firstDigit = texts.find((t) => !OPS.includes(t));
      for (const sym of OPS) {
        if (testedOps.has(sym) || !texts.includes(sym)) continue;
        await page.keyboard.press("Escape");
        await page.keyboard.press(firstDigit);
        await page.keyboard.press(asciiFor[sym]);
        const expr = await page.locator("#expression .expr-token").allInnerTexts();
        assert.deepEqual(
          expr,
          [firstDigit, sym],
          `ASCII key '${asciiFor[sym]}' should select '${sym}' tile`,
        );
        testedOps.add(sym);
      }
    }
    assert.deepEqual(
      [...testedOps].sort(),
      [...OPS].sort(),
      `expected to exercise all ASCII operator keys, got: ${[...testedOps].join(", ")}`,
    );
    await page.close();

    // 3. Verify catalog listing, cover SVG, and modal launch from '/'
    const homePage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    attachErrorListener(homePage);
    await homePage.goto(baseUrl);
    await homePage.getByRole("searchbox").fill("Number Forge");

    const card = homePage.locator('#all-games-grid .dg-game-card[data-game-id="number-forge"]');
    await card.waitFor({ state: "visible" });
    assert.equal(await card.count(), 1);

    const imgInfo = await card.locator("img").evaluate((img) => ({
      src: img.getAttribute("src"),
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
    }));
    assert.equal(imgInfo.src, "/assets/covers/number-forge.svg");
    assert.equal(imgInfo.complete, true);
    assert.ok(imgInfo.naturalWidth > 0, "cover SVG should render with naturalWidth > 0");

    if (artifacts) {
      await homePage.waitForTimeout(350);
      await homePage.screenshot({ path: path.join(artifacts, "catalog-number-forge.png") });
    }

    await card.locator(".dg-game-launch").click();
    await homePage.locator("#game-modal.is-open").waitFor({ state: "visible" });
    assert.equal(
      await homePage.locator("#game-iframe").getAttribute("src"),
      "/number-forge/",
    );

    let frame;
    for (let n = 0; n < 30; n++) {
      frame = homePage
        .frames()
        .find((f) => f.url().includes("/number-forge/") && f !== homePage.mainFrame());
      if (frame && (await frame.locator("#start").count())) break;
      await homePage.waitForTimeout(100);
    }
    assert.ok(frame, "Number Forge iframe should load");
    await frame.locator("#start").click();
    assert.equal(await frame.locator("#bank .key").count(), 9);

    if (artifacts) {
      await homePage.screenshot({ path: path.join(artifacts, "modal-number-forge.png") });
    }

    await homePage.close();
    assert.equal(errors.length, 0, `Unexpected page errors:\n${errors.join("\n")}`);
    console.log(
      "PASS: Number Forge tile order, Backspace undo, Escape clear, ASCII operator keys (+ - * /), modifier guards, and catalog launch",
    );
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
