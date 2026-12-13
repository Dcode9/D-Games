(() => {
  if (window.__DGAMES_CHROME__) return;
  window.__DGAMES_CHROME__ = true;

  // Shared mute state + Web Audio guard installed before inline game scripts run.
  const MUTE_KEY = "dgames-muted";
  const ARCADE_SOUND_KEY = "dg1p:sound";
  const readMuted = () => {
    try {
      const v = localStorage.getItem(MUTE_KEY);
      if (v === "1" || v === "true") return true;
      if (v === "0" || v === "false") return false;
      return localStorage.getItem(ARCADE_SOUND_KEY) === "off";
    } catch {
      return false;
    }
  };
  const writeMuted = (val) => {
    try {
      localStorage.setItem(MUTE_KEY, val ? "1" : "0");
      localStorage.setItem(ARCADE_SOUND_KEY, val ? "off" : "on");
    } catch {}
  };
  let muted = readMuted();

  const trackedContexts = new Set();
  const masterByContext = new WeakMap();
  const masterByDest = new WeakMap();
  const nativeResumeByContext = new WeakMap();

  const safeSuspend = (ctx) => {
    try {
      if (ctx && ctx.state !== "closed" && typeof ctx.suspend === "function") {
        const p = ctx.suspend();
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
    } catch {}
  };
  const safeResume = (ctx) => {
    try {
      if (ctx && ctx.state === "suspended") {
        const fn = nativeResumeByContext.get(ctx) || ctx.resume;
        if (typeof fn === "function") {
          const p = fn.call(ctx);
          if (p && typeof p.catch === "function") p.catch(() => {});
        }
      }
    } catch {}
  };
  const applyContextMute = (ctx, isMuted) => {
    const master = masterByContext.get(ctx);
    if (master && master.gain) {
      try {
        master.gain.setValueAtTime(isMuted ? 0 : 1, ctx.currentTime || 0);
      } catch {
        try {
          master.gain.value = isMuted ? 0 : 1;
        } catch {}
      }
    }
    if (isMuted) safeSuspend(ctx);
    else safeResume(ctx);
  };

  // Route AudioNode connections targeting ctx.destination through a guarded master GainNode.
  const NativeAudioNode = window.AudioNode;
  const nativeConnect =
    NativeAudioNode && NativeAudioNode.prototype && NativeAudioNode.prototype.connect;
  if (typeof nativeConnect === "function") {
    NativeAudioNode.prototype.connect = function guardedConnect(target, ...rest) {
      const master = target && masterByDest.get(target);
      if (master && this !== master) {
        nativeConnect.call(this, master, ...rest);
        return target;
      }
      return nativeConnect.call(this, target, ...rest);
    };
  }

  const wrapAudioContext = (NativeAC) => {
    if (typeof NativeAC !== "function") return NativeAC;
    function GuardedAudioContext(...args) {
      const ctx = Reflect.construct(NativeAC, args);
      const nativeResume = typeof ctx.resume === "function" ? ctx.resume : null;
      const nativeClose = typeof ctx.close === "function" ? ctx.close : null;
      if (nativeResume) nativeResumeByContext.set(ctx, nativeResume);
      trackedContexts.add(ctx);

      try {
        if (typeof ctx.createGain === "function" && ctx.destination) {
          const master = ctx.createGain();
          master.gain.value = muted ? 0 : 1;
          if (typeof nativeConnect === "function") {
            nativeConnect.call(master, ctx.destination);
          } else {
            master.connect(ctx.destination);
          }
          masterByContext.set(ctx, master);
          masterByDest.set(ctx.destination, master);
        }
      } catch {}

      try {
        Object.defineProperty(ctx, "resume", {
          configurable: true,
          writable: true,
          value() {
            if (muted) {
              safeSuspend(ctx);
              return Promise.resolve();
            }
            if (!nativeResume) return Promise.resolve();
            try {
              const p = nativeResume.call(ctx);
              if (p && typeof p.catch === "function") {
                return p.catch(() => {});
              }
              return p;
            } catch {
              return Promise.resolve();
            }
          },
        });
      } catch {}

      if (nativeClose) {
        try {
          Object.defineProperty(ctx, "close", {
            configurable: true,
            writable: true,
            value() {
              trackedContexts.delete(ctx);
              if (ctx.destination) masterByDest.delete(ctx.destination);
              try {
                const p = nativeClose.call(ctx);
                if (p && typeof p.catch === "function") {
                  return p.catch(() => {});
                }
                return p;
              } catch {
                return Promise.resolve();
              }
            },
          });
        } catch {}
      }

      if (muted) safeSuspend(ctx);
      return ctx;
    }
    GuardedAudioContext.prototype = NativeAC.prototype;
    return GuardedAudioContext;
  };

  const NativeAC = window.AudioContext;
  const NativeWebkitAC = window.webkitAudioContext;
  if (typeof NativeAC === "function") {
    const WrappedAC = wrapAudioContext(NativeAC);
    window.AudioContext = WrappedAC;
    if (NativeWebkitAC === NativeAC) {
      window.webkitAudioContext = WrappedAC;
    } else if (typeof NativeWebkitAC === "function") {
      window.webkitAudioContext = wrapAudioContext(NativeWebkitAC);
    }
  } else if (typeof NativeWebkitAC === "function") {
    window.webkitAudioContext = wrapAudioContext(NativeWebkitAC);
  }

  const SOUND_ICON_ON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  const SOUND_ICON_OFF =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>';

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
    '<button class="dg-btn" type="button" data-action="mute" aria-label="Mute sound" aria-pressed="false"><span class="dg-btn-label"><span class="dg-btn-glyph" data-mute-glyph></span><span data-mute-label>SND</span></span></button>',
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

  const muteBtn = root.querySelector('[data-action="mute"]');
  const muteGlyph = root.querySelector("[data-mute-glyph]");
  const muteLabel = root.querySelector("[data-mute-label]");

  const renderChromeMute = () => {
    if (!muteBtn) return;
    if (muteGlyph) muteGlyph.innerHTML = muted ? SOUND_ICON_OFF : SOUND_ICON_ON;
    if (muteLabel) muteLabel.textContent = muted ? "MUTE" : "SND";
    muteBtn.classList.toggle("is-muted", muted);
    muteBtn.setAttribute("aria-pressed", String(muted));
    muteBtn.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
  };

  let syncingSoundBtn = false;
  const syncSoundBtn = () => {
    const btn = document.getElementById("soundBtn");
    if (!btn) return;
    const wantOn = !muted;
    const currentOn = btn.getAttribute("aria-pressed") === "true";
    if (currentOn !== wantOn) {
      syncingSoundBtn = true;
      try {
        btn.click();
      } finally {
        syncingSoundBtn = false;
      }
    }
    btn.textContent = "SND " + (wantOn ? "ON" : "OFF");
    btn.setAttribute("aria-pressed", String(wantOn));
    btn.setAttribute("aria-label", wantOn ? "Mute sound" : "Unmute sound");
  };

  const applyMuted = (nextMuted, { syncLocal = true } = {}) => {
    muted = Boolean(nextMuted);
    trackedContexts.forEach((ctx) => applyContextMute(ctx, muted));
    renderChromeMute();
    if (syncLocal) syncSoundBtn();
  };

  const setMuted = (
    nextMuted,
    { persist = true, broadcast = true, syncLocal = true } = {},
  ) => {
    muted = Boolean(nextMuted);
    if (persist) writeMuted(muted);
    applyMuted(muted, { syncLocal });
    if (broadcast && window.parent && window.parent !== window) {
      try {
        window.parent.postMessage(
          { type: "dgames:mute", muted },
          window.location.origin,
        );
      } catch {}
    }
  };

  const bindSoundBtn = () => {
    const btn = document.getElementById("soundBtn");
    if (!btn) return;
    syncSoundBtn();
    btn.addEventListener("click", () => {
      if (syncingSoundBtn) return;
      const isOn = btn.getAttribute("aria-pressed") === "true";
      btn.setAttribute("aria-label", isOn ? "Mute sound" : "Unmute sound");
      setMuted(!isOn, { persist: true, broadcast: true, syncLocal: false });
    });
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindSoundBtn, { once: true });
  } else {
    queueMicrotask(bindSoundBtn);
  }

  renderChromeMute();

  window.addEventListener("message", (event) => {
    if (
      event.origin === window.location.origin &&
      event.data &&
      event.data.type === "dgames:mute"
    ) {
      applyMuted(Boolean(event.data.muted));
    }
  });
  window.addEventListener("storage", (event) => {
    if (
      event.key === MUTE_KEY ||
      event.key === ARCADE_SOUND_KEY ||
      event.key === null
    ) {
      applyMuted(readMuted());
    }
  });

  root.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.action;
      if (action === "home") home();
      if (action === "mute") setMuted(!muted);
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
})();
