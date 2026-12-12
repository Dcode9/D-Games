(() => {
  if (window.__DGAMES_CHROME__) return;
  window.__DGAMES_CHROME__ = true;

  // Load the shared paper-console game skin once for every game page.
  document.body.classList.add("dg-retro-skin");
  if (!document.querySelector("link[data-dgames-skin]")) {
    const skinLink = document.createElement("link");
    skinLink.rel = "stylesheet";
    skinLink.href = "/assets/dgames-game-skin.css?v=20261011";
    skinLink.dataset.dgamesSkin = "true";
    document.head.appendChild(skinLink);
  }

  const rawTitle = document.title
    .replace(/\s*[—-]\s*D['’]Games.*$/i, "")
    .trim();
  const title = rawTitle || "D’GAME";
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
    '<span class="dg-title-wrap"><span class="dg-title" data-title></span><span class="dg-live">D\'GAMES · FIELD CONSOLE</span></span>',
    "</div>",
    '<div class="dg-actions">',
    '<button class="dg-btn" type="button" data-action="home" aria-label="Back to D\'Games"><span class="dg-btn-label"><span class="dg-btn-glyph">⌂</span><span>DECK</span></span></button>',
    '<button class="dg-btn" type="button" data-action="restart" aria-label="Restart game"><span class="dg-btn-label"><span class="dg-btn-glyph">↻</span><span>RESET</span></span></button>',
    '<button class="dg-btn" type="button" data-action="fullscreen" aria-label="Enter fullscreen"><span class="dg-btn-label"><span class="dg-btn-glyph">⛶</span><span>FULL</span></span></button>',
    "</div>",
    "</div>",
    '<div class="dg-hud-tag" aria-hidden="true">D\'GAMES / INPUT LINK / READY</div>',
    '<div class="dg-bottom">',
    '<div class="dg-status" role="status" aria-live="polite">',
    '<span class="dg-led" aria-hidden="true"></span>',
    '<span class="dg-status-copy"><span class="dg-status-main" data-status>LIVE INPUT</span><span class="dg-status-sub" data-sub>TOUCH / KEYBOARD · SIGNAL GOOD</span></span>',
    "</div>",
    '<div class="dg-meter" aria-hidden="true">',
    '<div class="dg-meter-head"><span>SYSTEM LOAD</span><span data-meter-label>READY</span></div>',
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
    btn.querySelector(".dg-btn-glyph").textContent = active ? "×" : "⛶";
    btn.setAttribute(
      "aria-label",
      active ? "Exit fullscreen" : "Enter fullscreen",
    );
  });

  const fill = root.querySelector(".dg-meter-fill");
  const meterLabel = root.querySelector("[data-meter-label]");
  let lastWidth = 68;

  const readNumber = (selectors) => {
    for (const selector of selectors) {
      const node = document.querySelector(selector);
      if (!node) continue;
      const value = Number.parseFloat(
        (node.textContent || "").replace(/[^0-9.\\-]/g, ""),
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
      if (match) lastWidth = Math.max(4, Math.min(100, Number(match[1])));
      meterLabel.textContent = "ENERGY";
    } else {
      const health = readNumber(["#health", "#hud-health"]);
      if (health !== null && health <= 100) {
        lastWidth = Math.max(4, Math.min(100, health));
        meterLabel.textContent = "SHIELD";
      } else {
        const score = readNumber(["#score", "#hud-score", "#s"]);
        lastWidth = score === null ? 68 : 45 + (Math.abs(score) % 55);
        meterLabel.textContent = "RUN";
      }
    }
    fill.style.width = lastWidth + "%";
  };

  const setReady = () => {
    root.querySelector("[data-status]").textContent = "LIVE INPUT";
    root.querySelector("[data-sub]").textContent =
      "TOUCH / KEYBOARD · SIGNAL GOOD";
    root.querySelector(".dg-led").style.background = "var(--dg-olive)";
  };
  const setStandby = () => {
    root.querySelector("[data-status]").textContent = "STANDBY";
    root.querySelector("[data-sub]").textContent =
      "WINDOW UNFOCUSED · RESUME INPUT";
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

  // Shared modal dialog focus manager for standalone game #overlay dialogs.
  const initDialogFocusManager = () => {
    const overlay = document.getElementById("overlay");
    if (!overlay) return;

    const FOCUSABLE_SELECTOR = [
      "a[href]",
      "area[href]",
      "button:not([disabled])",
      'input:not([disabled]):not([type="hidden"])',
      "select:not([disabled])",
      "textarea:not([disabled])",
      "summary",
      "iframe",
      '[tabindex]:not([tabindex="-1"])',
      '[contenteditable="true"]',
    ].join(",");

    const isElementFocusable = (el) => {
      if (!el || !el.isConnected) return false;
      if (el.hasAttribute("disabled")) return false;
      if (el.closest("[hidden], [inert]")) return false;
      const details = el.closest("details");
      if (details && !details.open && !el.closest("summary")) return false;
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        return false;
      }
      return el.getClientRects().length > 0;
    };

    const getFocusable = (container) =>
      Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
        isElementFocusable,
      );

    const getPanel = () =>
      overlay.querySelector(".panel") ||
      overlay.querySelector('[role="dialog"]') ||
      overlay.firstElementChild ||
      overlay;

    const ensureDialogSemantics = (panel) => {
      if (!panel) return;
      const role = panel.getAttribute("role");
      if (role !== "dialog" && role !== "alertdialog") {
        panel.setAttribute("role", "dialog");
      }
      panel.setAttribute("aria-modal", "true");

      const labelledBy = (panel.getAttribute("aria-labelledby") || "").trim();
      const hasValidLabel =
        labelledBy.length > 0 &&
        labelledBy.split(/\s+/).some((id) => Boolean(document.getElementById(id)));

      if (!hasValidLabel) {
        const heading = panel.querySelector("h1, h2, h3, h4, h5, h6");
        if (heading) {
          if (!heading.id) {
            heading.id = document.getElementById("title")
              ? "dg-dialog-title"
              : "title";
          }
          panel.setAttribute("aria-labelledby", heading.id);
        }
      }
    };

    const isOverlayVisible = () => {
      if (overlay.hidden) return false;
      if (overlay.style.display === "none") return false;
      const style = window.getComputedStyle(overlay);
      return style.display !== "none" && style.visibility !== "hidden";
    };

    let isOpen = false;
    let triggerEl = null;
    let lastFocusedOutside = null;
    const inertedSiblings = new Set();

    const setSiblingsInert = () => {
      for (const child of Array.from(document.body.children)) {
        if (child === overlay) continue;
        if (!child.inert) {
          child.inert = true;
          inertedSiblings.add(child);
        }
      }
    };

    const clearSiblingsInert = () => {
      for (const child of inertedSiblings) {
        if (child.isConnected) {
          child.inert = false;
        }
      }
      inertedSiblings.clear();
    };

    const focusInsideDialog = (panel) => {
      const focusables = getFocusable(panel);
      if (focusables.length > 0) {
        focusables[0].focus({ preventScroll: true });
        return;
      }
      if (!panel.hasAttribute("tabindex")) {
        panel.setAttribute("tabindex", "-1");
      }
      panel.focus({ preventScroll: true });
    };

    const focusFallbackGameControl = () => {
      const candidates = Array.from(
        document.body.querySelectorAll(FOCUSABLE_SELECTOR),
      ).filter(
        (el) =>
          !overlay.contains(el) &&
          !root.contains(el) &&
          isElementFocusable(el),
      );
      if (candidates.length > 0) {
        candidates[0].focus({ preventScroll: true });
        return;
      }
      const container =
        document.querySelector(
          "canvas, main, [role='main'], #stage, .ui, .stage",
        ) || null;
      if (container && !overlay.contains(container) && !root.contains(container)) {
        if (!container.hasAttribute("tabindex")) {
          container.setAttribute("tabindex", "-1");
        }
        container.focus({ preventScroll: true });
      }
    };

    const openDialog = () => {
      const panel = getPanel();
      ensureDialogSemantics(panel);

      const active = document.activeElement;
      if (
        active &&
        active !== document.body &&
        active !== document.documentElement &&
        !overlay.contains(active)
      ) {
        triggerEl = active;
      } else if (
        lastFocusedOutside &&
        lastFocusedOutside.isConnected &&
        !overlay.contains(lastFocusedOutside)
      ) {
        triggerEl = lastFocusedOutside;
      } else {
        triggerEl = null;
      }

      isOpen = true;
      setSiblingsInert();
      focusInsideDialog(panel);
    };

    const closeDialog = () => {
      isOpen = false;
      clearSiblingsInert();

      const target = triggerEl;
      triggerEl = null;

      if (
        target &&
        target !== document.body &&
        target !== document.documentElement &&
        !overlay.contains(target) &&
        isElementFocusable(target)
      ) {
        target.focus({ preventScroll: true });
      } else {
        focusFallbackGameControl();
      }
    };

    const syncState = () => {
      const visible = isOverlayVisible();
      if (visible && !isOpen) {
        openDialog();
      } else if (!visible && isOpen) {
        closeDialog();
      } else if (visible && isOpen) {
        const panel = getPanel();
        ensureDialogSemantics(panel);
        setSiblingsInert();
      }
    };

    document.addEventListener("focusin", (e) => {
      if (
        !isOpen &&
        e.target instanceof Element &&
        e.target !== document.body &&
        e.target !== document.documentElement &&
        !overlay.contains(e.target)
      ) {
        lastFocusedOutside = e.target;
      }
    });

    document.addEventListener(
      "keydown",
      (e) => {
        if (!isOpen || e.key !== "Tab") return;
        const panel = getPanel();
        const focusables = getFocusable(panel);
        if (focusables.length === 0) {
          e.preventDefault();
          if (!panel.hasAttribute("tabindex")) {
            panel.setAttribute("tabindex", "-1");
          }
          panel.focus({ preventScroll: true });
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (e.shiftKey) {
          if (active === first || !panel.contains(active)) {
            e.preventDefault();
            last.focus({ preventScroll: true });
          }
        } else if (active === last || !panel.contains(active)) {
          e.preventDefault();
          first.focus({ preventScroll: true });
        }
      },
      true,
    );

    const observer = new MutationObserver(() => {
      syncState();
    });
    observer.observe(overlay, {
      attributes: true,
      attributeFilter: ["hidden", "style", "class"],
    });

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", syncState, { once: true });
    }
    syncState();
  };

  initDialogFocusManager();
})();
