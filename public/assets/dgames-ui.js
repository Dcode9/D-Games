(() => {
  if (!window.DGamesUI) {
    const domCache = new WeakMap();
    const getCache = (el) => {
      let entry = domCache.get(el);
      if (!entry) {
        entry = {
          text: undefined,
          html: undefined,
          classes: Object.create(null),
          styles: Object.create(null),
        };
        domCache.set(el, entry);
      }
      return entry;
    };

    const setText = (el, value) => {
      if (!el) return false;
      const next = value == null ? "" : String(value);
      const cache = getCache(el);
      if (cache.text === next) return false;
      cache.text = next;
      cache.html = undefined;
      el.textContent = next;
      return true;
    };

    const setHtml = (el, value) => {
      if (!el) return false;
      const next = value == null ? "" : String(value);
      const cache = getCache(el);
      if (cache.html === next) return false;
      cache.html = next;
      cache.text = undefined;
      el.innerHTML = next;
      return true;
    };

    const toggleClass = (el, className, force) => {
      if (!el || !className) return false;
      const next = Boolean(force);
      const cache = getCache(el);
      if (cache.classes[className] === undefined) {
        const current = el.classList.contains(className);
        cache.classes[className] = current;
        if (current === next) return false;
      } else if (cache.classes[className] === next) {
        return false;
      }
      cache.classes[className] = next;
      el.classList.toggle(className, next);
      return true;
    };

    const setStyle = (el, prop, value) => {
      if (!el || !prop) return false;
      const next = value == null ? "" : String(value);
      const cache = getCache(el);
      if (cache.styles[prop] === next) return false;
      cache.styles[prop] = next;
      el.style[prop] = next;
      return true;
    };

    const EMPTY_RECT = Object.freeze({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      width: 0,
      height: 0,
      x: 0,
      y: 0,
    });

    const rectInvalidators = new Set();
    const roTargets = new WeakMap();
    let sharedRO = null;
    let rectListenersBound = false;

    const invalidateAllRects = () => {
      rectInvalidators.forEach((fn) => fn());
    };

    const ensureRectListeners = () => {
      if (rectListenersBound) return;
      rectListenersBound = true;
      window.addEventListener("resize", invalidateAllRects, { passive: true });
      window.addEventListener("orientationchange", invalidateAllRects, {
        passive: true,
      });
      document.addEventListener("fullscreenchange", invalidateAllRects);
    };

    const ensureResizeObserver = () => {
      if (sharedRO || typeof ResizeObserver !== "function") return sharedRO;
      sharedRO = new ResizeObserver((entries) => {
        for (let i = 0; i < entries.length; i++) {
          const set = roTargets.get(entries[i].target);
          if (set) set.forEach((fn) => fn());
        }
      });
      return sharedRO;
    };

    const watchRect = (el) => {
      if (!el || typeof el.getBoundingClientRect !== "function") {
        return {
          read: () => EMPTY_RECT,
          invalidate: () => {},
          dispose: () => {},
        };
      }
      ensureRectListeners();
      let cached = null;
      let disposed = false;
      const invalidate = () => {
        cached = null;
      };
      rectInvalidators.add(invalidate);
      const ro = ensureResizeObserver();
      if (ro) {
        let targetSet = roTargets.get(el);
        if (!targetSet) {
          targetSet = new Set();
          roTargets.set(el, targetSet);
          ro.observe(el);
        }
        targetSet.add(invalidate);
      }
      return {
        read: () => {
          if (!cached) cached = el.getBoundingClientRect();
          return cached;
        },
        invalidate,
        dispose: () => {
          if (disposed) return;
          disposed = true;
          cached = null;
          rectInvalidators.delete(invalidate);
          const targetSet = roTargets.get(el);
          if (targetSet) {
            targetSet.delete(invalidate);
            if (targetSet.size === 0) {
              roTargets.delete(el);
              if (sharedRO) sharedRO.unobserve(el);
            }
          }
        },
      };
    };

    const bestFlushers = new Set();
    let bestListenersBound = false;

    const flushAllBest = () => {
      bestFlushers.forEach((fn) => fn());
    };

    const ensureBestListeners = () => {
      if (bestListenersBound) return;
      bestListenersBound = true;
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) flushAllBest();
      });
    };

    const createBestStore = (key, initialValue) => {
      let saved = 0;
      try {
        const raw = window.localStorage.getItem(key);
        if (raw !== null) {
          const parsed = Number(raw);
          if (Number.isFinite(parsed)) saved = parsed;
        }
      } catch (_) {}
      const initNum = Number(initialValue);
      let best = Math.max(saved, Number.isFinite(initNum) ? initNum : 0);
      let dirty = false;

      const flush = () => {
        if (!dirty) return false;
        dirty = false;
        try {
          window.localStorage.setItem(key, String(best));
          return true;
        } catch (_) {
          dirty = true;
          return false;
        }
      };

      ensureBestListeners();
      bestFlushers.add(flush);

      return {
        get: () => best,
        update: (score) => {
          const next = Number(score);
          if (Number.isFinite(next) && next > best) {
            best = next;
            dirty = true;
            return true;
          }
          return false;
        },
        flush,
      };
    };

    window.addEventListener(
      "pagehide",
      () => {
        flushAllBest();
        if (sharedRO) {
          sharedRO.disconnect();
          sharedRO = null;
        }
        rectInvalidators.clear();
        if (rectListenersBound) {
          window.removeEventListener("resize", invalidateAllRects);
          window.removeEventListener("orientationchange", invalidateAllRects);
          document.removeEventListener("fullscreenchange", invalidateAllRects);
          rectListenersBound = false;
        }
      },
      { once: true },
    );

    window.DGamesUI = {
      setText,
      setHtml,
      toggleClass,
      setStyle,
      watchRect,
      createBestStore,
      _invalidateRects: invalidateAllRects,
    };
  }

  if (window.__DGAMES_CHROME__) return;
  window.__DGAMES_CHROME__ = true;

  // Load the shared paper-console game skin once for every game page.
  document.body.classList.add("dg-retro-skin");
  if (!document.querySelector("link[data-dgames-skin]")) {
    const skinLink = document.createElement("link");
    skinLink.rel = "stylesheet";
    skinLink.href = "/assets/dgames-game-skin.css?v=20261011";
    skinLink.dataset.dgamesSkin = "true";
    skinLink.addEventListener("load", () => {
      window.DGamesUI?._invalidateRects?.();
    });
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
    const ui = window.DGamesUI;
    const energyNode = document.querySelector("#energy");
    if (energyNode) {
      const match = (energyNode.style.width || "").match(/([0-9.]+)/);
      if (match) lastWidth = Math.max(4, Math.min(100, Number(match[1])));
      ui.setText(meterLabel, "ENERGY");
    } else {
      const health = readNumber(["#health", "#hud-health"]);
      if (health !== null && health <= 100) {
        lastWidth = Math.max(4, Math.min(100, health));
        ui.setText(meterLabel, "SHIELD");
      } else {
        const score = readNumber(["#score", "#hud-score", "#s"]);
        lastWidth = score === null ? 68 : 45 + (Math.abs(score) % 55);
        ui.setText(meterLabel, "RUN");
      }
    }
    ui.setStyle(fill, "width", lastWidth + "%");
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
})();
