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
    resumeSuspendedAudio();
  };
  const setStandby = () => {
    root.querySelector("[data-status]").textContent = "STANDBY";
    root.querySelector("[data-sub]").textContent =
      "WINDOW UNFOCUSED · RESUME INPUT";
  };

  // Shared visibility lifecycle runtime for standalone games.
  const trackedAudio = new Set();
  const suspendedByHide = new Set();
  const registerAudioContext = (ac) => {
    if (ac && typeof ac.suspend === "function") trackedAudio.add(ac);
    return ac;
  };
  const suspendActiveAudio = () => {
    trackedAudio.forEach((ac) => {
      if (ac.state === "running") {
        suspendedByHide.add(ac);
        ac.suspend().catch(() => {});
      }
    });
  };
  const resumeSuspendedAudio = () => {
    if (document.hidden || !suspendedByHide.size) return;
    suspendedByHide.forEach((ac) => {
      if (ac.state === "suspended") ac.resume().catch(() => {});
    });
    suspendedByHide.clear();
  };

  const wrapAudioCtor = (key) => {
    const Orig = window[key];
    if (!Orig || Orig.__dgTracked) return;
    try {
      class TrackedAudioContext extends Orig {
        constructor(...args) {
          super(...args);
          registerAudioContext(this);
        }
      }
      TrackedAudioContext.__dgTracked = true;
      window[key] = TrackedAudioContext;
    } catch (_) {}
  };
  wrapAudioCtor("AudioContext");
  wrapAudioCtor("webkitAudioContext");

  const loops = new Set();
  const timers = new Set();
  const handlers = new Set();
  let hiddenAt = document.hidden ? performance.now() : 0;

  const createLoop = (fn) => {
    let rafId = 0;
    let wanted = false;
    const tick = (ts) => {
      rafId = 0;
      if (!wanted || document.hidden) return;
      fn(ts);
      if (wanted && !document.hidden && !rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    const api = {
      start() {
        wanted = true;
        if (!document.hidden && !rafId) {
          rafId = window.requestAnimationFrame(tick);
        }
      },
      stop() {
        wanted = false;
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      isRunning() {
        return wanted && !document.hidden;
      },
      _onHide() {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      _onShow() {
        if (wanted && !document.hidden && !rafId) {
          rafId = window.requestAnimationFrame(tick);
        }
      },
    };
    loops.add(api);
    return api;
  };

  const createTimer = () => {
    let nextId = 1;
    let paused = !!document.hidden;
    const pending = new Map();
    const schedule = (id, entry) => {
      entry.startedAt = performance.now();
      entry.nativeId = window.setTimeout(() => {
        pending.delete(id);
        entry.fn();
      }, Math.max(0, entry.remaining));
    };
    const api = {
      setTimeout(fn, ms) {
        const id = nextId++;
        const entry = {
          fn,
          remaining: Math.max(0, Number(ms) || 0),
          startedAt: performance.now(),
          nativeId: 0,
        };
        pending.set(id, entry);
        if (!paused && !document.hidden) schedule(id, entry);
        return id;
      },
      clearTimeout(id) {
        const entry = pending.get(id);
        if (!entry) return;
        if (entry.nativeId) window.clearTimeout(entry.nativeId);
        pending.delete(id);
      },
      sleep(ms) {
        return new Promise((resolve) => {
          api.setTimeout(() => resolve(true), ms);
        });
      },
      pause() {
        if (paused) return;
        paused = true;
        const now = performance.now();
        pending.forEach((entry) => {
          if (entry.nativeId) {
            window.clearTimeout(entry.nativeId);
            entry.nativeId = 0;
            entry.remaining = Math.max(0, entry.remaining - (now - entry.startedAt));
          }
        });
      },
      resume() {
        if (!paused || document.hidden) return;
        paused = false;
        pending.forEach((entry, id) => {
          if (!entry.nativeId) schedule(id, entry);
        });
      },
      clearAll() {
        pending.forEach((entry) => {
          if (entry.nativeId) window.clearTimeout(entry.nativeId);
        });
        pending.clear();
      },
    };
    timers.add(api);
    return api;
  };

  const register = (opts) => {
    const entry = opts || {};
    handlers.add(entry);
    return () => handlers.delete(entry);
  };

  window.DGamesLifecycle = {
    createLoop,
    createTimer,
    register,
    registerAudioContext,
  };

  updateMeter();
  const meterTimer = embedded ? null : window.setInterval(updateMeter, 900);

  window.addEventListener("pointerdown", setReady, { passive: true });
  window.addEventListener("keydown", setReady, { passive: true });
  window.addEventListener("blur", setStandby);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hiddenAt = performance.now();
      setStandby();
      suspendActiveAudio();
      loops.forEach((l) => l._onHide());
      timers.forEach((t) => t.pause());
      handlers.forEach((h) => {
        try {
          if (!h.isActive || h.isActive()) h.onPause?.({ reason: "hidden" });
        } catch (_) {}
      });
    } else {
      const hiddenMs = hiddenAt ? Math.max(0, performance.now() - hiddenAt) : 0;
      hiddenAt = 0;
      setReady();
      updateMeter();
      timers.forEach((t) => t.resume());
      handlers.forEach((h) => {
        try {
          h.onResume?.({ reason: "visible", hiddenMs });
        } catch (_) {}
      });
      loops.forEach((l) => l._onShow());
    }
  });

  window.addEventListener(
    "pagehide",
    () => {
      window.clearInterval(meterTimer);
      loops.forEach((l) => l.stop());
      timers.forEach((t) => t.clearAll());
      handlers.clear();
    },
    { once: true },
  );
})();
