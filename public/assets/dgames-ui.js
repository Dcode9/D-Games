(() => {
  if (window.__DGAMES_CHROME__) return;
  window.__DGAMES_CHROME__ = true;

  // Load shared distinctive fonts once for every game page.
  if (!document.querySelector("link[data-dgames-fonts]")) {
    const fontLink = document.createElement("link");
    fontLink.rel = "stylesheet";
    fontLink.href =
      "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=IBM+Plex+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap";
    fontLink.dataset.dgamesFonts = "true";
    document.head.appendChild(fontLink);
  }

  // Load the shared paper-console game skin once for every game page.
  document.body.classList.add("dg-retro-skin");
  if (!document.querySelector("link[data-dgames-skin]")) {
    const skinLink = document.createElement("link");
    skinLink.rel = "stylesheet";
    skinLink.href = "/assets/dgames-game-skin.css?v=20261205";
    skinLink.dataset.dgamesSkin = "true";
    document.head.appendChild(skinLink);
  }

  const SVG = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 10 9-7 9 7"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-7h6v7"/></svg>',
    restart:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0 1 4"/><path d="M20 5v6h-6"/></svg>',
    fullscreen:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4H4v4M16 4h4v4M20 16v4h-4M4 16v4h4"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>',
  };

  const rawTitle = document.title
    .replace(/\s*[—-]\s*D['’]Games.*$/i, "")
    .trim();
  const title = rawTitle || "D'Games";
  const root = document.createElement("div");
  root.className = "dg-chrome";
  root.innerHTML = [
    '<span class="dg-corner a" aria-hidden="true"></span>',
    '<span class="dg-corner b" aria-hidden="true"></span>',
    '<span class="dg-corner c" aria-hidden="true"></span>',
    '<span class="dg-corner d" aria-hidden="true"></span>',
    '<div class="dg-top">',
    '<div class="dg-brand">',
    '<span class="dg-mark" aria-hidden="true">D</span>',
    '<span class="dg-title-wrap"><span class="dg-title" data-title></span><span class="dg-live">D\'Games</span></span>',
    "</div>",
    '<div class="dg-actions">',
    '<button class="dg-btn" type="button" data-action="home" aria-label="Back to D\'Games"><span class="dg-btn-label"><span class="dg-btn-glyph">' +
      SVG.home +
      "</span><span>Deck</span></span></button>",
    '<button class="dg-btn" type="button" data-action="restart" aria-label="Restart game"><span class="dg-btn-label"><span class="dg-btn-glyph">' +
      SVG.restart +
      "</span><span>Reset</span></span></button>",
    '<button class="dg-btn" type="button" data-action="fullscreen" aria-label="Enter fullscreen"><span class="dg-btn-label"><span class="dg-btn-glyph">' +
      SVG.fullscreen +
      "</span><span>Full</span></span></button>",
    "</div>",
    "</div>",
    '<div class="dg-bottom">',
    '<div class="dg-status" role="status" aria-live="polite">',
    '<span class="dg-led" aria-hidden="true"></span>',
    '<span class="dg-status-copy"><span class="dg-status-main" data-status>Live input</span><span class="dg-status-sub" data-sub>Touch or keyboard ready</span></span>',
    "</div>",
    '<div class="dg-meter" aria-hidden="true">',
    '<div class="dg-meter-head"><span>Progress</span><span data-meter-label>Ready</span></div>',
    '<div class="dg-meter-track"><div class="dg-meter-fill"></div></div>',
    "</div>",
    "</div>",
  ].join("");

  root.querySelector("[data-title]").textContent = title;
  document.body.appendChild(root);

  const embedded = window.parent !== window;
  if (embedded) document.body.classList.add("dg-embedded");
  const home = () => {
    if (window.parent && window.parent !== window)
      window.parent.postMessage(
        { type: "dgames:home" },
        window.location.origin,
      );
    else window.location.href = "/";
  };
  const restart = () => window.location.reload();
  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  root.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.action;
      if (action === "home") home();
      if (action === "restart") restart();
      if (action === "fullscreen") fullscreen();
    });
  });

  document.addEventListener("fullscreenchange", () => {
    const btn = root.querySelector('[data-action="fullscreen"]');
    const active = !!document.fullscreenElement;
    btn.querySelector(".dg-btn-glyph").innerHTML = active
      ? SVG.close
      : SVG.fullscreen;
    btn.setAttribute(
      "aria-label",
      active ? "Exit fullscreen" : "Enter fullscreen",
    );
  });

  const fill = root.querySelector(".dg-meter-fill");
  const meterLabel = root.querySelector("[data-meter-label]");
  let lastPct = 68;

  const readNumber = (selectors) => {
    for (const selector of selectors) {
      const node = document.querySelector(selector);
      if (!node) continue;
      const value = Number.parseFloat(
        (node.textContent || "").replace(/[^0-9.\-]/g, ""),
      );
      if (Number.isFinite(value)) return value;
    }
    return null;
  };

  const updateMeter = () => {
    if (document.hidden) return;
    const energyNode = document.querySelector("#energy");
    if (energyNode) {
      const match = (energyNode.style.width || "").match(/([0-9.]+)/);
      if (match) lastPct = Math.max(4, Math.min(100, Number(match[1])));
      meterLabel.textContent = "Energy";
    } else {
      const health = readNumber(["#health", "#hud-health"]);
      if (health !== null && health <= 100) {
        lastPct = Math.max(4, Math.min(100, health));
        meterLabel.textContent = "Shield";
      } else {
        const score = readNumber(["#score", "#hud-score", "#s"]);
        lastPct = score === null ? 68 : 45 + (Math.abs(score) % 55);
        meterLabel.textContent = "Run";
      }
    }
    fill.style.transform = "scaleX(" + (lastPct / 100).toFixed(3) + ")";
  };

  const setReady = () => {
    root.querySelector("[data-status]").textContent = "Live input";
    root.querySelector("[data-sub]").textContent = "Touch or keyboard ready";
    root.querySelector(".dg-led").style.background = "var(--dg-olive)";
  };
  const setStandby = () => {
    root.querySelector("[data-status]").textContent = "Standby";
    root.querySelector("[data-sub]").textContent = "Select window to resume";
  };

  updateMeter();
  const meterTimer = embedded ? null : window.setInterval(updateMeter, 900);

  window.addEventListener("pointerdown", setReady, { passive: true });
  window.addEventListener("keydown", setReady, { passive: true });
  window.addEventListener("blur", setStandby);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) setStandby();
    else {
      setReady();
      updateMeter();
    }
  });

  window.addEventListener("pagehide", () => window.clearInterval(meterTimer), {
    once: true,
  });
})();
