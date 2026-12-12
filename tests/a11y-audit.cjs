const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "../public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
};

function createStaticServer() {
  return http.createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
    let filePath = path.join(root, reqPath);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }
    if (!filePath.startsWith(root) || !fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.setHeader("Content-Type", MIME_TYPES[ext] || "application/octet-stream");
    res.end(fs.readFileSync(filePath));
  });
}

async function waitForAnimations(page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
}

async function openView(page, view, isMobile) {
  if (view === "modal") {
    const navSel = isMobile
      ? '.dg-mobile-nav [data-view="home"]'
      : '.dg-sidebar [data-view="home"]';
    await page.locator(navSel).click();
    await page.locator("#featured-play").click();
    await page.locator("#game-modal.is-open").waitFor({ state: "visible" });
    await waitForAnimations(page);
    return;
  }

  if (await page.locator("#game-modal.is-open").count()) {
    await page.locator("#modal-close").click();
    await page.locator("#game-modal").waitFor({ state: "hidden" });
  }

  const navSel = isMobile
    ? `.dg-mobile-nav [data-view="${view}"]`
    : `.dg-sidebar [data-view="${view}"]`;
  await page.locator(navSel).click();
  await page.locator(`#view-${view}.is-active`).waitFor({ state: "visible" });
  await waitForAnimations(page);
}

async function auditContrast(page, { minNormalRatio = 4.5, minLargeRatio = 3.0 } = {}) {
  return page.evaluate(
    ({ minNormal, minLarge }) => {
      function parseColor(str) {
        if (!str || str === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
        const m = str.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/i);
        if (!m) return null;
        return {
          r: Number(m[1]),
          g: Number(m[2]),
          b: Number(m[3]),
          a: m[4] === undefined ? 1 : Number(m[4]),
        };
      }

      function composite(fg, bg) {
        const a = fg.a + bg.a * (1 - fg.a);
        if (a === 0) return { r: 255, g: 255, b: 255, a: 1 };
        return {
          r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
          g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
          b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
          a,
        };
      }

      function relLum({ r, g, b }) {
        const toLinear = (v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
      }

      function contrastRatio(c1, c2) {
        const l1 = relLum(c1);
        const l2 = relLum(c2);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }

      function effectiveBg(el) {
        const layers = [];
        let cur = el;
        while (cur && cur.nodeType === 1) {
          const style = getComputedStyle(cur);
          const bg = parseColor(style.backgroundColor);
          if (bg && bg.a > 0) {
            layers.unshift(bg);
            if (bg.a >= 0.999) break;
          }
          cur = cur.parentElement;
        }
        let acc = { r: 255, g: 255, b: 255, a: 1 };
        for (const layer of layers) {
          acc = composite(layer, acc);
        }
        return acc;
      }

      function isHiddenOrInert(el) {
        let cur = el;
        while (cur && cur.nodeType === 1) {
          if (cur.inert || cur.hidden) return true;
          const style = getComputedStyle(cur);
          if (
            style.display === "none" ||
            style.visibility === "hidden" ||
            Number(style.opacity) === 0
          ) {
            return true;
          }
          cur = cur.parentElement;
        }
        const rect = el.getBoundingClientRect();
        if (rect.width <= 1 || rect.height <= 1) return true;
        if (rect.bottom <= 0 || rect.right <= 0) return true;
        return false;
      }

      function describe(el) {
        const id = el.id ? `#${el.id}` : "";
        const cls =
          typeof el.className === "string" && el.className.trim()
            ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".")
            : "";
        return `${el.tagName.toLowerCase()}${id}${cls}`;
      }

      const ignoredTags = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "IFRAME", "TEMPLATE"]);
      const elements = Array.from(document.querySelectorAll("*"));
      const failures = [];
      let total = 0;

      for (const el of elements) {
        if (ignoredTags.has(el.tagName)) continue;
        if (el.closest("svg, [aria-hidden='true'], .dg-skip")) continue;
        if (isHiddenOrInert(el)) continue;

        const hasDirectText = Array.from(el.childNodes).some(
          (n) => n.nodeType === 3 && n.textContent.trim().length > 0,
        );
        if (!hasDirectText) continue;

        const style = getComputedStyle(el);
        const fgRaw = parseColor(style.color);
        if (!fgRaw) continue;
        const bg = effectiveBg(el);
        const fg = fgRaw.a < 1 ? composite(fgRaw, bg) : fgRaw;
        const ratio = contrastRatio(fg, bg);
        const fontSize = parseFloat(style.fontSize) || 15;
        const fontWeight = parseInt(style.fontWeight, 10) || 400;
        const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
        const required = isLarge ? minLarge : minNormal;

        total += 1;
        if (ratio < required) {
          failures.push({
            element: describe(el),
            text: el.textContent.trim().slice(0, 40),
            ratio: Number(ratio.toFixed(2)),
            required,
            color: style.color,
            bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`,
            fontSize,
            fontWeight,
          });
        }
      }

      return { total, passed: total - failures.length, failures };
    },
    { minNormal: minNormalRatio, minLarge: minLargeRatio },
  );
}

async function auditTouchTargets(page, minSize = 44) {
  return page.evaluate((minTarget) => {
    function isHiddenOrInert(el) {
      let cur = el;
      while (cur && cur.nodeType === 1) {
        if (cur.inert || cur.hidden) return true;
        const style = getComputedStyle(cur);
        if (
          style.display === "none" ||
          style.visibility === "hidden" ||
          Number(style.opacity) === 0
        ) {
          return true;
        }
        cur = cur.parentElement;
      }
      return false;
    }

    function describe(el) {
      const id = el.id ? `#${el.id}` : "";
      const cls =
        typeof el.className === "string" && el.className.trim()
          ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".")
          : "";
      return `${el.tagName.toLowerCase()}${id}${cls}`;
    }

    const controls = Array.from(
      document.querySelectorAll("button, a[href], input, select, textarea, [role='button']"),
    );
    const failures = [];
    let total = 0;

    for (const el of controls) {
      if (el.classList.contains("dg-skip")) continue;
      if (isHiddenOrInert(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;

      total += 1;
      if (rect.width < minTarget - 0.1 || rect.height < minTarget - 0.1) {
        failures.push({
          element: describe(el),
          label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40),
          width: Number(rect.width.toFixed(1)),
          height: Number(rect.height.toFixed(1)),
          required: minTarget,
        });
      }
    }

    return { total, passed: total - failures.length, failures };
  }, minSize);
}

(async () => {
  const server = createStaticServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const chromeBin = process.env.CHROME_BIN || "/usr/bin/google-chrome";
  const launchOptions = { args: ["--no-sandbox"] };
  if (fs.existsSync(chromeBin)) {
    launchOptions.executablePath = chromeBin;
  }

  const browser = await chromium.launch(launchOptions);
  const summary = [];

  try {
    const viewports = [
      { name: "desktop", width: 1280, height: 800, isMobile: false },
      { name: "mobile", width: 390, height: 844, isMobile: true },
    ];
    const views = ["home", "plays", "favorites", "upcoming", "modal"];

    for (const vp of viewports) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();
      const pageErrors = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));

      await page.goto(baseUrl, { waitUntil: "networkidle" });

      // Save one game so Saved view renders cards + counters
      await page.locator("#home-solo-grid .dg-save-btn").first().click();

      // 1. Default mode across all 5 views
      for (const view of views) {
        await openView(page, view, vp.isMobile);
        const contrast = await auditContrast(page, {
          minNormalRatio: 4.5,
          minLargeRatio: 3.0,
        });
        assert.strictEqual(
          contrast.failures.length,
          0,
          `[${vp.name}/${view}/default] Contrast failures:\n${JSON.stringify(contrast.failures, null, 2)}`,
        );

        const hasHorizontalOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        assert.strictEqual(
          hasHorizontalOverflow,
          false,
          `[${vp.name}/${view}] Document has horizontal overflow`,
        );

        let touchInfo = null;
        if (vp.isMobile) {
          const touch = await auditTouchTargets(page, 44);
          assert.strictEqual(
            touch.failures.length,
            0,
            `[${vp.name}/${view}] Touch target failures:\n${JSON.stringify(touch.failures, null, 2)}`,
          );
          touchInfo = `${touch.passed}/${touch.total}`;
        }

        summary.push({
          viewport: vp.name,
          view,
          mode: "default",
          contrast: `${contrast.passed}/${contrast.total}`,
          touch: touchInfo,
        });
      }

      // Close modal before layout/mode checks
      if (await page.locator("#game-modal.is-open").count()) {
        await page.locator("#modal-close").click();
        await page.locator("#game-modal").waitFor({ state: "hidden" });
      }

      // 2. Mobile-specific checks: 16px search input, 44px clear button, horizontal filter rails & cards above the fold
      if (vp.isMobile) {
        await openView(page, "plays", true);

        const searchMetrics = await page.evaluate(() => {
          const input = document.getElementById("search-input");
          const style = getComputedStyle(input);
          const rect = input.getBoundingClientRect();
          return {
            fontSize: parseFloat(style.fontSize),
            height: rect.height,
          };
        });
        assert.ok(
          searchMetrics.fontSize >= 16,
          `Expected mobile #search-input font-size >= 16px, got ${searchMetrics.fontSize}px`,
        );
        assert.ok(
          searchMetrics.height >= 44,
          `Expected mobile #search-input height >= 44px, got ${searchMetrics.height}px`,
        );

        // Reveal clear button and verify 44x44px touch target
        await page.locator("#search-input").fill("snake");
        const clearBox = await page.locator("#search-clear").boundingBox();
        assert.ok(
          clearBox && clearBox.width >= 44 && clearBox.height >= 44,
          `Expected #search-clear >= 44x44px, got ${JSON.stringify(clearBox)}`,
        );
        await page.locator("#search-clear").click();

        // Verify horizontal scrollable single-row filter rails & game cards above the fold
        const railMetrics = await page.evaluate(() => {
          const rails = Array.from(document.querySelectorAll("#view-plays .dg-mobile-filters"));
          return {
            railCount: rails.length,
            rails: rails.map((rail) => {
              const style = getComputedStyle(rail);
              const chips = Array.from(rail.querySelectorAll(".dg-filter-chip"));
              const tops = chips.map((c) => Math.round(c.getBoundingClientRect().top));
              const heights = chips.map((c) => c.getBoundingClientRect().height);
              return {
                flexWrap: style.flexWrap,
                overflowX: style.overflowX,
                clientWidth: rail.clientWidth,
                scrollWidth: rail.scrollWidth,
                singleRow: tops.every((t) => Math.abs(t - tops[0]) <= 2),
                minChipHeight: Math.min(...heights),
              };
            }),
            firstCardTop: document
              .querySelector("#all-games-sections .dg-game-card")
              ?.getBoundingClientRect().top,
            docOverflow: document.documentElement.scrollWidth > window.innerWidth,
          };
        });

        assert.strictEqual(railMetrics.railCount, 2, "Expected 2 filter rails on Games view");
        for (const rail of railMetrics.rails) {
          assert.strictEqual(rail.flexWrap, "nowrap", "Mobile filter rail must not wrap");
          assert.ok(
            rail.overflowX === "auto" || rail.overflowX === "scroll",
            `Expected horizontal scrollable rail, got overflow-x: ${rail.overflowX}`,
          );
          assert.strictEqual(rail.singleRow, true, "All chips in a rail must sit on a single row");
          assert.ok(rail.minChipHeight >= 44, `Expected chips >= 44px tall, got ${rail.minChipHeight}`);
        }
        assert.ok(
          railMetrics.rails.some((r) => r.scrollWidth > r.clientWidth),
          "Expected horizontal scroll affordance (scrollWidth > clientWidth) on mobile filter rails",
        );
        assert.ok(
          typeof railMetrics.firstCardTop === "number" && railMetrics.firstCardTop + 100 < 844,
          `Expected first game card visible above the fold at 390x844, got top=${railMetrics.firstCardTop}`,
        );
        assert.strictEqual(railMetrics.docOverflow, false, "Mobile Games view must not overflow horizontally");
      }

      // 3. Measure default border/text luminance before enabling prefers-contrast: more
      const defaultTokens = await page.evaluate(() => {
        const rootStyle = getComputedStyle(document.documentElement);
        return {
          textMuted: rootStyle.getPropertyValue("--text-muted-on-bg").trim(),
          controlBorder: rootStyle.getPropertyValue("--control-border").trim(),
          line: rootStyle.getPropertyValue("--line").trim(),
        };
      });

      // 4. Emulate prefers-contrast: more across all 5 views
      await page.emulateMedia({ contrast: "more" });
      const moreContrastTokens = await page.evaluate(() => {
        const rootStyle = getComputedStyle(document.documentElement);
        return {
          textMuted: rootStyle.getPropertyValue("--text-muted-on-bg").trim(),
          controlBorder: rootStyle.getPropertyValue("--control-border").trim(),
          line: rootStyle.getPropertyValue("--line").trim(),
        };
      });
      assert.notStrictEqual(
        moreContrastTokens.textMuted,
        defaultTokens.textMuted,
        "prefers-contrast: more must deepen muted text token",
      );
      assert.notStrictEqual(
        moreContrastTokens.controlBorder,
        defaultTokens.controlBorder,
        "prefers-contrast: more must deepen control border token",
      );

      for (const view of views) {
        await openView(page, view, vp.isMobile);
        const contrast = await auditContrast(page, {
          minNormalRatio: 7.0,
          minLargeRatio: 4.5,
        });
        assert.strictEqual(
          contrast.failures.length,
          0,
          `[${vp.name}/${view}/prefers-contrast:more] Enhanced contrast failures:\n${JSON.stringify(contrast.failures, null, 2)}`,
        );
      }

      if (await page.locator("#game-modal.is-open").count()) {
        await page.locator("#modal-close").click();
      }

      // 5. High contrast header toggle + reload persistence + corrupted localStorage resilience
      await page.emulateMedia({ contrast: "no-preference" });
      await page.locator("#contrast-toggle").click();
      assert.strictEqual(
        await page.evaluate(() => document.documentElement.dataset.contrast),
        "high",
        "Clicking High contrast toggle must set data-contrast='high'",
      );
      assert.strictEqual(
        await page.locator("#contrast-toggle").getAttribute("aria-pressed"),
        "true",
      );

      await page.reload({ waitUntil: "networkidle" });
      assert.strictEqual(
        await page.evaluate(() => document.documentElement.dataset.contrast),
        "high",
        "High contrast preference must persist across reload",
      );
      assert.strictEqual(
        await page.locator("#contrast-toggle").getAttribute("aria-pressed"),
        "true",
      );

      // Corrupted localStorage must not crash
      await page.evaluate(() => localStorage.setItem("dgames-contrast", "{broken"));
      await page.reload({ waitUntil: "networkidle" });
      assert.strictEqual(
        await page.evaluate(() => document.documentElement.dataset.contrast || ""),
        "",
        "Corrupted localStorage contrast value must fall back safely",
      );

      assert.strictEqual(
        pageErrors.length,
        0,
        `[${vp.name}] Unhandled page errors: ${pageErrors.join("; ")}`,
      );
      await context.close();
    }

    // 6. Narrow mobile width (320px) horizontal overflow check
    const narrowPage = await browser.newPage({ viewport: { width: 320, height: 844 } });
    await narrowPage.goto(baseUrl, { waitUntil: "networkidle" });
    for (const view of ["home", "plays"]) {
      await openView(narrowPage, view, true);
      const overflow320 = await narrowPage.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      assert.strictEqual(overflow320, false, `[320px/${view}] Document has horizontal overflow`);
    }
    await narrowPage.close();

    console.log("PASS: WCAG 2.1 AA contrast, prefers-contrast: more (AAA), high-contrast toggle persistence, 44x44px mobile touch targets, 16px mobile search, horizontal mobile filter rails, zero overflow");
    console.table(summary);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
