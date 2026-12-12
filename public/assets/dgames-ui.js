(() => {
  if (!window.DGamesInput) {
    const INTERACTIVE_SELECTOR =
      'button, a[href], input, select, textarea, [role="button"]';

    const isActivationKey = (event) => {
      if (!event || event.altKey || event.ctrlKey || event.metaKey)
        return false;
      return (
        event.key === "Enter" ||
        event.key === " " ||
        event.key === "Spacebar" ||
        event.code === "Space"
      );
    };

    const isInteractiveElement = (node) =>
      !!(
        node &&
        node.nodeType === 1 &&
        typeof node.closest === "function" &&
        node.closest(INTERACTIVE_SELECTOR)
      );

    const shouldYieldToFocusedControl = (event) => {
      if (!isActivationKey(event)) return false;
      return (
        isInteractiveElement(document.activeElement) ||
        isInteractiveElement(event.target)
      );
    };

    const bindControlButton = (element, options = {}) => {
      if (!element) return () => {};
      const {
        onPress,
        onRelease,
        repeat = 0,
        repeatDelay = 200,
        activeClass = "",
        stopPropagation = false,
        capture = true,
      } = options;

      const isHold = typeof onRelease === "function" || repeat > 0;
      const isNativeButton = element.tagName === "BUTTON";
      let pointerActive = false;
      let keyActive = false;
      let activePointerId = null;
      let suppressNextClick = false;
      let suppressTimer = 0;
      let repeatTimeout = 0;
      let repeatInterval = 0;
      let flashTimer = 0;
      let clickReleaseTimer = 0;

      const clearTimers = () => {
        if (repeatTimeout) {
          window.clearTimeout(repeatTimeout);
          repeatTimeout = 0;
        }
        if (repeatInterval) {
          window.clearInterval(repeatInterval);
          repeatInterval = 0;
        }
      };

      const clearSuppressLater = () => {
        if (suppressTimer) window.clearTimeout(suppressTimer);
        suppressTimer = window.setTimeout(() => {
          suppressNextClick = false;
          suppressTimer = 0;
        }, 80);
      };

      const setActiveVisual = (on) => {
        if (!activeClass) return;
        if (flashTimer) {
          window.clearTimeout(flashTimer);
          flashTimer = 0;
        }
        element.classList.toggle(activeClass, on);
      };

      const flashActiveVisual = () => {
        if (!activeClass) return;
        setActiveVisual(true);
        flashTimer = window.setTimeout(() => {
          element.classList.remove(activeClass);
          flashTimer = 0;
        }, 90);
      };

      const startRepeat = (event) => {
        clearTimers();
        if (repeat > 0 && typeof onPress === "function") {
          repeatTimeout = window.setTimeout(() => {
            repeatInterval = window.setInterval(() => {
              onPress(event, true);
            }, repeat);
          }, repeatDelay);
        }
      };

      const releaseHold = (event) => {
        const wasActive = pointerActive || keyActive;
        pointerActive = false;
        keyActive = false;
        activePointerId = null;
        clearTimers();
        if (clickReleaseTimer) {
          window.clearTimeout(clickReleaseTimer);
          clickReleaseTimer = 0;
        }
        setActiveVisual(false);
        if (wasActive && typeof onRelease === "function") {
          onRelease(event);
        }
      };

      const onPointerDown = (event) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        event.preventDefault();
        if (stopPropagation) event.stopPropagation();
        if (capture && typeof element.setPointerCapture === "function") {
          try {
            element.setPointerCapture(event.pointerId);
          } catch (_) {}
        }
        suppressNextClick = true;
        if (suppressTimer) {
          window.clearTimeout(suppressTimer);
          suppressTimer = 0;
        }
        setActiveVisual(true);
        if (isHold) {
          const alreadyActive = pointerActive || keyActive;
          pointerActive = true;
          activePointerId = event.pointerId;
          if (!alreadyActive && typeof onPress === "function") {
            onPress(event, false);
          }
          startRepeat(event);
        } else if (typeof onPress === "function") {
          onPress(event, false);
        }
      };

      const onPointerEnd = (event) => {
        if (
          event.type === "pointerleave" &&
          typeof event.buttons === "number" &&
          event.buttons !== 0
        ) {
          return;
        }
        if (
          activePointerId !== null &&
          event.pointerId !== undefined &&
          event.pointerId !== activePointerId &&
          event.type !== "lostpointercapture"
        ) {
          return;
        }
        if (suppressNextClick) clearSuppressLater();
        if (isHold) {
          if (pointerActive) releaseHold(event);
        } else {
          setActiveVisual(false);
        }
      };

      const onKeyDown = (event) => {
        if (!isActivationKey(event)) return;
        suppressNextClick = false;
        if (suppressTimer) {
          window.clearTimeout(suppressTimer);
          suppressTimer = 0;
        }
        if (isHold) {
          event.preventDefault();
          event.stopPropagation();
          if (event.repeat || keyActive) return;
          const alreadyActive = pointerActive || keyActive;
          keyActive = true;
          setActiveVisual(true);
          if (!alreadyActive && typeof onPress === "function") {
            onPress(event, false);
          }
          startRepeat(event);
        } else if (!isNativeButton) {
          event.preventDefault();
          event.stopPropagation();
          if (event.repeat) return;
          flashActiveVisual();
          if (typeof onPress === "function") onPress(event, false);
        }
      };

      const onKeyUp = (event) => {
        if (!isHold || !keyActive || !isActivationKey(event)) return;
        event.preventDefault();
        event.stopPropagation();
        releaseHold(event);
      };

      const onClick = (event) => {
        if (suppressNextClick) {
          suppressNextClick = false;
          if (suppressTimer) {
            window.clearTimeout(suppressTimer);
            suppressTimer = 0;
          }
          return;
        }
        if (isHold) {
          if (pointerActive || keyActive) return;
          flashActiveVisual();
          if (typeof onPress === "function") onPress(event, false);
          if (typeof onRelease === "function") {
            if (clickReleaseTimer) window.clearTimeout(clickReleaseTimer);
            clickReleaseTimer = window.setTimeout(() => {
              clickReleaseTimer = 0;
              onRelease(event);
            }, 90);
          }
        } else {
          flashActiveVisual();
          if (typeof onPress === "function") onPress(event, false);
        }
      };

      const onBlur = (event) => {
        if (isHold && (pointerActive || keyActive)) releaseHold(event);
        else setActiveVisual(false);
      };

      const onVisibilityChange = (event) => {
        if (document.hidden && isHold && (pointerActive || keyActive)) {
          releaseHold(event);
        }
      };

      element.addEventListener("pointerdown", onPointerDown);
      element.addEventListener("pointerup", onPointerEnd);
      element.addEventListener("pointercancel", onPointerEnd);
      element.addEventListener("lostpointercapture", onPointerEnd);
      element.addEventListener("pointerleave", onPointerEnd);
      element.addEventListener("keydown", onKeyDown);
      element.addEventListener("keyup", onKeyUp);
      element.addEventListener("click", onClick);
      element.addEventListener("blur", onBlur);
      window.addEventListener("blur", onBlur);
      document.addEventListener("visibilitychange", onVisibilityChange);

      return () => {
        releaseHold();
        if (suppressTimer) window.clearTimeout(suppressTimer);
        if (flashTimer) window.clearTimeout(flashTimer);
        element.removeEventListener("pointerdown", onPointerDown);
        element.removeEventListener("pointerup", onPointerEnd);
        element.removeEventListener("pointercancel", onPointerEnd);
        element.removeEventListener("lostpointercapture", onPointerEnd);
        element.removeEventListener("pointerleave", onPointerEnd);
        element.removeEventListener("keydown", onKeyDown);
        element.removeEventListener("keyup", onKeyUp);
        element.removeEventListener("click", onClick);
        element.removeEventListener("blur", onBlur);
        window.removeEventListener("blur", onBlur);
        document.removeEventListener("visibilitychange", onVisibilityChange);
      };
    };

    window.DGamesInput = Object.freeze({
      isActivationKey,
      isInteractiveElement,
      shouldYieldToFocusedControl,
      bindControlButton,
    });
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
})();
