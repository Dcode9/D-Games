(() => {
  const $ = (s) => document.querySelector(s);
  const EMBED = /[?&]embed=1/.test(location.search);
  if (!EMBED && !location.hash) { location.replace("/?section=1p"); return; }
  const hx = (n) => { try { window.haptic && window.haptic(n); } catch (e) {} };
  const S = (inner) => `<svg viewBox="0 0 120 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inner}</svg>`;
  const CATALOG = [
    { id: "tic-tac-toe", title: "Tic Tac Toe", c: "#dfd3fc", d: "#a794dd", file: "ttt.js",
      steps: ["Tap a square to place your X.", "Get three in a row before the computer does.", "Each win makes the computer smarter."],
      art: S('<g stroke="#fffdf8" stroke-width="5" stroke-linecap="round"><path d="M45 25v85M80 25v85M15 52h90M15 82h90"/></g><g stroke="#4a3b86" stroke-width="9" stroke-linecap="round" fill="none"><path d="M20 28l16 16M36 28L20 44"/><path d="M52 58l16 16M68 58L52 74"/></g><circle cx="92" cy="36" r="9" fill="none" stroke="#d4755d" stroke-width="8"/><circle cx="26" cy="96" r="9" fill="none" stroke="#d4755d" stroke-width="8"/>') },
    { id: "snakes", title: "Snakes", c: "#c1ee81", d: "#8fc24a", file: "snakes.js",
      steps: ["Swipe on the board, or use the big arrows below.", "Eat the berries to grow.", "Do not hit the walls or yourself. Speed builds each level."],
      art: S('<path d="M15 120c30 10 50-20 40-40s-30-20-30-40 30-20 50-5" fill="none" stroke="#3f6b2a" stroke-width="20" stroke-linecap="round"/><circle cx="92" cy="40" r="14" fill="#3f6b2a"/><circle cx="88" cy="36" r="4" fill="#fffdf8"/><circle cx="98" cy="36" r="4" fill="#fffdf8"/><circle cx="96" cy="125" r="10" fill="#d4755d"/>') },
    { id: "memory", title: "Memory", c: "#bfe3f2", d: "#7fb7d1", file: "memory.js",
      steps: ["Tap two cards to flip them.", "Matching pairs stay open.", "Clear the board with fewest moves. Boards grow each level."],
      art: S('<g stroke="#2f6f8f" stroke-width="3"><rect x="14" y="22" width="40" height="52" rx="9" fill="#fffdf8"/><rect x="66" y="22" width="40" height="52" rx="9" fill="#2f6f8f"/><rect x="14" y="86" width="40" height="52" rx="9" fill="#2f6f8f"/><rect x="66" y="86" width="40" height="52" rx="9" fill="#fffdf8"/></g><circle cx="34" cy="48" r="11" fill="#d4755d"/><path d="M86 100l12 24H74z" fill="#8fc24a"/>') },
    { id: "whack", title: "Whack-a-Mole", c: "#f7de8a", d: "#d8b948", file: "whack.js",
      steps: ["Moles pop up from the holes. Tap them fast.", "Do not tap the bombs.", "Hit the target score before time runs out."],
      art: S('<ellipse cx="60" cy="118" rx="42" ry="14" fill="#6b4b2a"/><path d="M30 118c0-40 12-62 30-62s30 22 30 62z" fill="#a6784a"/><circle cx="48" cy="82" r="5" fill="#282d26"/><circle cx="72" cy="82" r="5" fill="#282d26"/><ellipse cx="60" cy="96" rx="9" ry="6" fill="#f2a38f"/><path d="M24 30l12 10M96 24L84 36M60 14v14" stroke="#fffdf8" stroke-width="5" stroke-linecap="round"/>') },
    { id: "math", title: "Math Quiz", c: "#f2a38f", d: "#d4755d", file: "math.js",
      steps: ["Solve the sum, tap the right answer.", "The timer bar drains, so be quick.", "Three misses end the round. Sums get harder each level."],
      art: S('<g fill="#fffdf8" font-family="ui-sans-serif,system-ui" font-weight="900" font-size="34" text-anchor="middle"><text x="22" y="50">7</text><text x="52" y="50">×</text><text x="86" y="50">6</text><text x="40" y="100" font-size="40">=</text><text x="80" y="100" font-size="44" fill="#7a2f1d">?</text></g>') },
    { id: "dots-boxes", title: "Dots and Boxes", c: "#d9ecb8", d: "#9cc05a", file: "dots.js",
      steps: ["Tap a gap between two dots to draw a line.", "Close the fourth side of a box to claim it and go again.", "Own more boxes than the computer to win."],
      art: S('<g fill="#3f6b2a"><circle cx="25" cy="40" r="7"/><circle cx="60" cy="40" r="7"/><circle cx="95" cy="40" r="7"/><circle cx="25" cy="80" r="7"/><circle cx="60" cy="80" r="7"/><circle cx="95" cy="80" r="7"/><circle cx="25" cy="120" r="7"/><circle cx="60" cy="120" r="7"/><circle cx="95" cy="120" r="7"/></g><path d="M25 40h35v40H25z" fill="#d4755d" opacity=".85"/><path d="M60 80h35M60 40h35M95 40v40" stroke="#3f6b2a" stroke-width="5" stroke-linecap="round"/>') },
    { id: "2048", title: "2048", c: "#dfd3fc", d: "#a794dd", file: "g2048.js",
      steps: ["Swipe to slide every tile that way.", "Matching numbers merge into one.", "Make the target tile to level up."],
      art: S('<g font-family="ui-sans-serif,system-ui" font-weight="900" text-anchor="middle"><rect x="14" y="20" width="44" height="44" rx="10" fill="#fffdf8"/><text x="36" y="51" font-size="24" fill="#4a3b86">2</text><rect x="62" y="20" width="44" height="44" rx="10" fill="#f7de8a"/><text x="84" y="51" font-size="24" fill="#7a5b1d">4</text><rect x="14" y="70" width="44" height="44" rx="10" fill="#f2a38f"/><text x="36" y="101" font-size="24" fill="#7a2f1d">8</text><rect x="62" y="70" width="44" height="44" rx="10" fill="#a794dd"/><text x="84" y="101" font-size="20" fill="#fffdf8">16</text><rect x="38" y="120" width="44" height="30" rx="9" fill="#fffdf8" opacity=".55"/></g>') },
    { id: "reaction", title: "Reaction Time", c: "#f7cbbd", d: "#d4755d", file: "reaction.js",
      steps: ["Wait for the orb to turn lime.", "Tap it as fast as you can - early taps do not count.", "Beat the average-time target to level up. Bigger levels add fake flashes."],
      art: S('<g stroke="#fffdf8" stroke-width="6" stroke-linecap="round"><path d="M60 12v12M22 34l9 9M98 34l-9 9"/></g><circle cx="60" cy="68" r="34" fill="#c1ee81" stroke="#8fc24a" stroke-width="6"/><text x="60" y="77" font-family="ui-sans-serif,system-ui" font-weight="900" font-size="21" text-anchor="middle" fill="#282d26">TAP</text><path d="M28 126h64" stroke="#fffdf8" stroke-width="7" stroke-linecap="round"/><path d="M42 141h36" stroke="#fffdf8" stroke-width="7" stroke-linecap="round"/>') },
    { id: "hangman", title: "Hangman", c: "#cfe7f5", d: "#7fb7d1", file: "hangman.js",
      steps: ["Guess the hidden word one letter at a time.", "Six wrong letters finish the drawing.", "Words get longer and rarer each level."],
      art: S('<g stroke="#fffdf8" stroke-width="6" stroke-linecap="round" fill="none"><path d="M22 140h40M36 140V30h44M80 30v16"/></g><circle cx="80" cy="58" r="13" fill="none" stroke="#4a3b86" stroke-width="6"/><path d="M80 71v26M80 78l-13 9M80 78l13 9M80 97l-11 18M80 97l11 18" stroke="#4a3b86" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="75" cy="55" r="2.5" fill="#4a3b86"/><circle cx="85" cy="55" r="2.5" fill="#4a3b86"/>') },
    { id: "slide", title: "Slide Puzzle", c: "#f9e7ae", d: "#d8b948", file: "slide.js",
      steps: ["Tap a tile next to the gap to slide it.", "Put every number back in order.", "Boards grow and shuffles deepen each level."],
      art: S('<g><rect x="16" y="18" width="26" height="26" rx="6" fill="#fffdf8"/><rect x="46" y="18" width="26" height="26" rx="6" fill="#fffdf8"/><rect x="76" y="18" width="26" height="26" rx="6" fill="#fffdf8"/><rect x="16" y="48" width="26" height="26" rx="6" fill="#fffdf8"/><rect x="76" y="48" width="26" height="26" rx="6" fill="#fffdf8"/><rect x="16" y="78" width="26" height="26" rx="6" fill="#fffdf8"/><rect x="46" y="78" width="26" height="26" rx="6" fill="#fffdf8"/><rect x="76" y="78" width="26" height="26" rx="6" fill="#fffdf8"/></g><text x="59" y="68" font-family="ui-sans-serif,system-ui" font-weight="900" font-size="18" text-anchor="middle" fill="#7a5b1d">5</text><path d="M59 130v-14m-8 6l8 8 8-8" stroke="#d4755d" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>') },
    { id: "mines", title: "Minesweeper", c: "#d3f29b", d: "#8fc24a", file: "mines.js",
      steps: ["Tap a tile to reveal it. Numbers count nearby mines.", "Long-press or use Flag mode to mark mines.", "Clear every safe tile to win. First tap is always safe."],
      art: S('<g><rect x="20" y="24" width="24" height="24" rx="5" fill="#fffdf8"/><rect x="48" y="24" width="24" height="24" rx="5" fill="#fffdf8"/><rect x="76" y="24" width="24" height="24" rx="5" fill="#6ba032"/><rect x="20" y="52" width="24" height="24" rx="5" fill="#fffdf8"/><rect x="48" y="52" width="24" height="24" rx="5" fill="#f7de8a"/><rect x="76" y="52" width="24" height="24" rx="5" fill="#fffdf8"/><rect x="20" y="80" width="24" height="24" rx="5" fill="#fffdf8"/><rect x="48" y="80" width="24" height="24" rx="5" fill="#fffdf8"/><rect x="76" y="80" width="24" height="24" rx="5" fill="#fffdf8"/></g><path d="M60 66V46l14 5-14 5" fill="#d4755d"/><circle cx="88" cy="36" r="8" fill="#282d26"/><path d="M88 24v-7M100 30l5-5M76 30l-5-5" stroke="#282d26" stroke-width="4" stroke-linecap="round"/>') },
    { id: "simon", title: "Simon", c: "#d9d2f2", d: "#4a3b86", file: "simon.js",
      steps: ["Watch the pads light up and listen.", "Repeat the chain in the same order.", "Chains grow longer and faster every level."],
      art: S('<g stroke="#fffdf8" stroke-width="4"><path d="M60 70 m-36 0 a36 36 0 0 1 36 -36 v36z" fill="#8fc24a"/><path d="M60 70 m36 0 a36 36 0 0 0 -36 -36 v36z" fill="#d4755d"/><path d="M60 70 m-36 0 a36 36 0 0 0 36 36 v-36z" fill="#7fb7d1"/><path d="M60 70 m36 0 a36 36 0 0 1 -36 36 v-36z" fill="#d8b948"/></g><circle cx="60" cy="70" r="14" fill="#fffdf8" stroke="#282d26" stroke-width="4"/>') },
  ];
  const MAXL = 12, reg = {};
  // ---- shared craft: sound, particles, floating text
  let AC = null; const soundOn = () => { try { return localStorage.getItem("dg1p:sound") !== "off"; } catch (e) { return true; } };
  function tone(f, d, type, v, when, slide) { if (!soundOn()) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); const t = AC.currentTime + (when || 0), o = AC.createOscillator(), g = AC.createGain(); o.type = type || "sine"; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v || 0.12, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + 0.02); } catch (e) {} }
  const SFX = {
    tap: () => tone(520, 0.07, "triangle", 0.09), place: () => tone(330, 0.1, "triangle", 0.12, 0, 260), cpu: () => tone(247, 0.12, "triangle", 0.1, 0, 200),
    good: () => { tone(660, 0.1, "sine", 0.1); tone(880, 0.14, "sine", 0.1, 0.07); }, bad: () => tone(180, 0.22, "sawtooth", 0.07, 0, 110),
    flip: () => tone(700, 0.05, "square", 0.04, 0, 900), match: () => { tone(523, 0.1, "sine", 0.1); tone(784, 0.18, "sine", 0.1, 0.08); },
    pop: () => tone(300, 0.09, "sine", 0.14, 0, 640), whack: () => { tone(150, 0.12, "square", 0.1, 0, 70); tone(900, 0.05, "triangle", 0.06); },
    boom: () => tone(90, 0.35, "sawtooth", 0.14, 0, 40), eat: () => tone(600, 0.08, "square", 0.06, 0, 900), die: () => { tone(300, 0.3, "sawtooth", 0.1, 0, 60); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "triangle", 0.11, i * 0.09)), line: () => tone(440, 0.06, "triangle", 0.08, 0, 520),
    box: () => { tone(494, 0.08, "sine", 0.1); tone(740, 0.14, "sine", 0.1, 0.06); },
  };
  function burst(x, y, colors, n, power) { colors = colors || ["#c1ee81", "#f7de8a", "#f2a38f", "#a794dd"]; n = n || 14; power = power || 70;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let i = 0; i < n; i++) { const p = document.createElement("i"); const ang = Math.random() * 6.283, d = power * (0.5 + Math.random()), s = 5 + Math.random() * 7;
      p.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${s}px;height:${s}px;border-radius:${Math.random() < 0.5 ? "50%" : "2px"};background:${colors[i % colors.length]};pointer-events:none;z-index:50;transition:transform .7s cubic-bezier(.1,.7,.3,1),opacity .7s;opacity:1`; document.body.appendChild(p);
      requestAnimationFrame(() => { p.style.transform = `translate(${Math.cos(ang) * d}px,${Math.sin(ang) * d + 24}px) rotate(${Math.random() * 360}deg) scale(.3)`; p.style.opacity = "0"; }); setTimeout(() => p.remove(), 760); } }
  function floatText(t, x, y, color) { const e = document.createElement("b"); e.textContent = t; e.style.cssText = `position:fixed;left:${x}px;top:${y}px;transform:translate(-50%,0);font:900 22px system-ui;color:${color || "#282d26"};text-shadow:0 2px 0 #fffdf8;pointer-events:none;z-index:50;transition:transform .8s cubic-bezier(.2,.8,.2,1),opacity .8s;opacity:1`; document.body.appendChild(e);
    requestAnimationFrame(() => { e.style.transform = "translate(-50%,-46px) scale(1.15)"; e.style.opacity = "0"; }); setTimeout(() => e.remove(), 850); }
  const rectOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const FX = { SFX, burst, floatText, rectOf, tone };

  window.ARCADE = { define(id, fn) { reg[id] = fn; }, hx };
  const K = (id, k) => `dg1p:${id}:${k}`;
  const get = (id, k, d) => { try { const v = localStorage.getItem(K(id, k)); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const set = (id, k, v) => { try { localStorage.setItem(K(id, k), JSON.stringify(v)); } catch (e) {} };

  const grid = $("#grid");
  function renderLobby() {
    grid.innerHTML = "";
    CATALOG.forEach((g, i) => {
      const b = document.createElement("button");
      b.className = "card"; b.type = "button"; b.style.setProperty("--c", g.c); b.style.setProperty("--d", g.d);
      b.style.animationDelay = i * 40 + "ms";
      const lv = get(g.id, "max", get(g.id, "level", 1));
      b.innerHTML = `${g.art}<span class="best">${lv > 1 ? "Lv " + lv : "New"}</span><span class="name">${g.title}</span>`;
      b.onclick = () => { hx("tap"); location.hash = g.id; };
      grid.appendChild(b);
    });
  }

  let cur = null, curDef = null, token = 0;
  const board = $("#board"), dock = $("#dock-body"), kbHint = $("#kb-hint"), srLive = $("#sr-live"), playScreen = $("#play");
  function syncKbFocus() {
    const ae = document.activeElement;
    const on = !!(ae && board.contains(ae) && ae.matches && ae.matches(":focus-visible"));
    playScreen.classList.toggle("kb-focus", on);
  }
  board.addEventListener("focusin", () => requestAnimationFrame(syncKbFocus));
  board.addEventListener("focusout", () => requestAnimationFrame(syncKbFocus));
  document.addEventListener("keydown", () => requestAnimationFrame(syncKbFocus), true);
  document.addEventListener("pointerdown", () => {
    playScreen.classList.remove("kb-focus");
    const ae = document.activeElement;
    if (ae && board.contains(ae) && ae.matches && ae.matches(":focus-visible")) ae.blur();
  }, true);

  let announceRaf = 0;
  function announce(msg) {
    if (!srLive || !msg) return;
    const text = String(msg).replace(/<[^>]*>/g, "").trim();
    if (!text) return;
    cancelAnimationFrame(announceRaf);
    srLive.textContent = "";
    announceRaf = requestAnimationFrame(() => { srLive.textContent = text; });
  }
  function setHint(segments) {
    if (!kbHint) return;
    if (!segments || !segments.length) { kbHint.innerHTML = ""; return; }
    kbHint.innerHTML = segments.map((seg) => `<span>${seg}</span>`).join('<span aria-hidden="true">&middot;</span>');
  }
  function bindActivate(el, onPrimary, onSecondary, opts) {
    let lastHandled = 0, lp = null;
    const longPress = opts && opts.longPress ? opts.longPress : 0;
    const clearLp = () => { if (lp) { clearTimeout(lp); lp = null; } };
    const onPointerDown = (e) => {
      if (el.disabled) return;
      if (e.button === 2 && onSecondary) {
        e.preventDefault();
        lastHandled = performance.now();
        onSecondary(e);
        return;
      }
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      lastHandled = performance.now();
      if (onSecondary && longPress > 0) {
        clearLp();
        lp = setTimeout(() => { lp = null; lastHandled = performance.now(); onSecondary(e); }, longPress);
      } else {
        onPrimary(e);
      }
    };
    const onPointerUp = (e) => {
      if (lp) { clearLp(); lastHandled = performance.now(); onPrimary(e); }
    };
    const onContextMenu = (e) => {
      if (!onSecondary) return;
      e.preventDefault();
      if (performance.now() - lastHandled < 400) return;
      lastHandled = performance.now();
      onSecondary(e);
    };
    const onKeyDown = (e) => {
      if (el.disabled || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Enter" || e.key === " ") {
        if (e.repeat) return;
        e.preventDefault();
        lastHandled = performance.now();
        onPrimary(e);
      } else if (onSecondary && (e.key === "f" || e.key === "F" || e.key === "ContextMenu")) {
        if (e.repeat) return;
        e.preventDefault();
        lastHandled = performance.now();
        onSecondary(e);
      }
    };
    const onClick = (e) => {
      if (el.disabled) return;
      if (performance.now() - lastHandled < 600) return;
      onPrimary(e);
    };
    el.addEventListener("pointerdown", onPointerDown);
    if (onSecondary && longPress > 0) {
      el.addEventListener("pointerup", onPointerUp);
      el.addEventListener("pointerleave", clearLp);
      el.addEventListener("pointercancel", clearLp);
    }
    if (onSecondary) el.addEventListener("contextmenu", onContextMenu);
    el.addEventListener("keydown", onKeyDown);
    el.addEventListener("click", onClick);
    return () => {
      clearLp();
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("pointerleave", clearLp);
      el.removeEventListener("pointercancel", clearLp);
      el.removeEventListener("contextmenu", onContextMenu);
      el.removeEventListener("keydown", onKeyDown);
      el.removeEventListener("click", onClick);
    };
  }
  function rovingGrid(container, opts) {
    const o = opts || {};
    const sel = o.selector || "button";
    let activeEl = null;
    const getRows = () => {
      if (typeof o.rows === "function") return o.rows().filter((r) => r && r.length);
      const items = [...container.querySelectorAll(sel)];
      if (!items.length) return [];
      const cols = Math.max(1, o.cols || items.length);
      const rows = [];
      for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
      return rows;
    };
    const getFlat = () => getRows().flat();
    const setActive = (el) => {
      const items = getFlat();
      if (!items.length) return null;
      const target = items.includes(el) ? el : items[0];
      items.forEach((it) => it.setAttribute("tabindex", it === target ? "0" : "-1"));
      activeEl = target;
      return target;
    };
    const findRC = (rows, el) => {
      for (let r = 0; r < rows.length; r++) {
        const c = rows[r].indexOf(el);
        if (c >= 0) return [r, c];
      }
      return [0, 0];
    };
    const onFocusIn = (e) => {
      const item = e.target && e.target.closest ? e.target.closest(sel) : null;
      if (item && container.contains(item)) setActive(item);
    };
    const onKeyDown = (e) => {
      if (e.altKey || e.metaKey) return;
      const key = e.key;
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) return;
      const rows = getRows();
      if (!rows.length) return;
      const curItem = (e.target && e.target.closest ? e.target.closest(sel) : null) || activeEl || rows[0][0];
      let [r, c] = findRC(rows, curItem);
      if (key === "ArrowRight") {
        c = Math.min(rows[r].length - 1, c + 1);
      } else if (key === "ArrowLeft") {
        c = Math.max(0, c - 1);
      } else if (key === "ArrowDown") {
        if (r < rows.length - 1) { r++; c = Math.min(rows[r].length - 1, c); }
      } else if (key === "ArrowUp") {
        if (r > 0) { r--; c = Math.min(rows[r].length - 1, c); }
      } else if (key === "Home") {
        if (e.ctrlKey) { r = 0; c = 0; } else { c = 0; }
      } else if (key === "End") {
        if (e.ctrlKey) { r = rows.length - 1; c = rows[r].length - 1; } else { c = rows[r].length - 1; }
      }
      e.preventDefault();
      const next = rows[r][c];
      if (next) {
        setActive(next);
        next.focus();
        if (o.onFocus) o.onFocus(next, r, c);
      }
    };
    container.addEventListener("focusin", onFocusIn);
    container.addEventListener("keydown", onKeyDown);
    const refresh = (idx) => {
      const items = getFlat();
      if (!items.length) return;
      let target = null;
      if (typeof idx === "number") target = items[Math.max(0, Math.min(items.length - 1, idx))];
      else if (activeEl && items.includes(activeEl)) target = activeEl;
      else target = items[Math.max(0, Math.min(items.length - 1, o.initialIndex || 0))];
      setActive(target);
    };
    const focus = (idx) => {
      const items = getFlat();
      if (!items.length) return;
      const target = typeof idx === "number" ? items[Math.max(0, Math.min(items.length - 1, idx))] : (activeEl && items.includes(activeEl) ? activeEl : items[0]);
      setActive(target);
      target && target.focus();
    };
    refresh(o.initialIndex || 0);
    return {
      refresh,
      focus,
      destroy() {
        container.removeEventListener("focusin", onFocusIn);
        container.removeEventListener("keydown", onKeyDown);
      },
    };
  }
  const A11Y = { bindActivate, rovingGrid, announce, setHint };

  function show(which) { $("#lobby").classList.toggle("is-active", which === "lobby"); $("#play").classList.toggle("is-active", which === "play"); }
  function stop() { if (curDef && curDef.destroy) { try { curDef.destroy(); } catch (e) {} } curDef = null; board.innerHTML = ""; dock.innerHTML = ""; setHint([]); playScreen.classList.remove("kb-focus"); }
  function progress(p) { const lb = $("#loadbar"); lb.hidden = p >= 1; lb.firstElementChild.style.width = p * 100 + "%"; }
  function loadScript(file) {
    return new Promise((res, rej) => {
      const s = document.createElement("script"); s.src = "/arcade/" + file; s.onload = res; s.onerror = () => rej(new Error("load"));
      document.head.appendChild(s);
    });
  }
  function ctxFor(g) {
    const ctx = {
      id: g.id, board, dock, hx, fx: FX, a11y: A11Y, sfx: (n) => { const f = SFX[n]; f && f(); },
      level: get(g.id, "level", 1),
      setLevel(n) { ctx.level = n; set(g.id, "level", n); if (n > get(g.id, "max", 1)) set(g.id, "max", n); $("#g-level").textContent = "Lv " + n; },
      jump(d) { const n = Math.max(1, Math.min(MAXL, get(g.id, "level", 1) + d)); set(g.id, "level", n); if (n > get(g.id, "max", 1)) set(g.id, "max", n); hx("tap"); start(g); },
      setScore(t) { $("#g-score").textContent = t; },
      store: { get: (k, d) => get(g.id, k, d), set: (k, v) => set(g.id, k, v) },
      say(msg, sub, opts) { dock.innerHTML = `<div class="msg">${msg}</div>${sub ? `<div class="sub">${sub}</div>` : ""}`; if (!(opts && opts.quiet)) announce(msg); },
      actions(msg, sub, btns) {
        ctx.say(msg, sub, { quiet: true });
        announce(msg + (sub ? ". " + sub : ""));
        const row = document.createElement("div"); row.className = "lvlrow";
        [["\u25BC Easier", -1], ["\u25B2 Harder", 1]].forEach(([t, d]) => { const e = document.createElement("button"); e.type = "button"; e.className = "btn alt small"; e.textContent = t; e.setAttribute("aria-label", d > 0 ? "Skip to a harder level" : "Go to an easier level"); e.onclick = () => ctx.jump(d); row.appendChild(e); });
        btns.forEach((b) => { const e = document.createElement("button"); e.type = "button"; e.className = "btn" + (b.alt ? " alt" : ""); e.textContent = b.label; e.onclick = () => { hx("tap"); b.fn(); }; dock.appendChild(e); });
        dock.appendChild(row);
      },
      restart: () => start(g, false),
    };
    return ctx;
  }
  async function start(g, firstTime) {
    const my = ++token;
    stop();
    $("#g-title").textContent = g.title; $("#g-score").textContent = "0";
    $("#g-level").textContent = "Lv " + get(g.id, "level", 1);
    progress(0.15);
    try {
      if (!reg[g.id]) await loadScript(g.file);
      if (my !== token) return;
      progress(0.7);
      await new Promise((r) => requestAnimationFrame(r));
      if (my !== token) return;
      curDef = reg[g.id](ctxFor(g)) || {};
      progress(1);
    } catch (e) {
      progress(1); dock.innerHTML = '<div class="msg">Could not load this game.</div>';
      const b = document.createElement("button"); b.className = "btn"; b.textContent = "Try again"; b.onclick = () => start(g); dock.appendChild(b);
    }
  }
  function intro(g, then) {
    const el = $("#intro"); $("#intro-art").style.setProperty("--c", g.c); $("#intro-art").style.setProperty("--d", g.d);
    $("#intro-art").innerHTML = g.art; $("#intro-title").textContent = g.title;
    $("#intro-steps").innerHTML = g.steps.map((s) => `<li>${s}</li>`).join("");
    el.hidden = false;
    $("#intro-go").onclick = () => { el.hidden = true; hx("tap"); then(); };
  }
  const DIFFS = [["Easy", 1], ["Medium", 3], ["Hard", 6], ["Expert", 9]];
  function setup(g, then) {
    const el = $("#setup"), cur = get(g.id, "level", 1), max = get(g.id, "max", 1); let pick = cur;
    const draw = () => {
      el.innerHTML = `<div class="intro-card"><h3>${g.title}</h3>` +
        (max > 1 ? `<button class="btn big" id="su-cont" type="button">Continue &middot; Level ${cur}</button><p class="muted">Your best so far: Level ${max}</p>` : "") +
        `<p class="lab">Choose difficulty</p><div class="seg" role="group" aria-label="Difficulty">${DIFFS.map(([n, l]) => `<button type="button" class="${pick === l ? "on" : ""}" data-l="${l}">${n}</button>`).join("")}</div>` +
        `<p class="lab">Or start at any level</p><div class="step"><button type="button" id="su-m" aria-label="Lower level">&minus;</button><b>Level ${pick}</b><button type="button" id="su-p" aria-label="Higher level">+</button></div>` +
        `<button class="btn ${max > 1 ? "alt" : ""} big" id="su-go" type="button">${max > 1 ? "Start at Level " + pick : "Play"}</button>` +
        `<button type="button" class="btn alt small" id="su-snd" style="margin-top:12px">Sound: ${soundOn() ? "On" : "Off"}</button><details class="save"><summary>Progress saved on this device</summary><p class="muted">Back up your levels as a code and restore them on another device.</p><textarea id="su-code" rows="3" aria-label="Backup code" placeholder="Paste a backup code here"></textarea><div class="two"><button type="button" class="btn alt small" id="su-exp">Copy my code</button><button type="button" class="btn alt small" id="su-imp">Restore code</button></div><p id="su-msg" class="muted"></p></details></div>`;
      el.querySelectorAll(".seg button").forEach((b) => (b.onclick = () => { pick = +b.dataset.l; hx("select"); draw(); }));
      $("#su-m").onclick = () => { pick = Math.max(1, pick - 1); hx("tap"); draw(); };
      $("#su-p").onclick = () => { pick = Math.min(MAXL, pick + 1); hx("tap"); draw(); };
      const go = (l) => { set(g.id, "level", l); if (l > get(g.id, "max", 1)) set(g.id, "max", l); el.hidden = true; hx("tap"); then(); };
      $("#su-go").onclick = () => go(pick);
      if ($("#su-cont")) $("#su-cont").onclick = () => go(cur);
      $("#su-snd").onclick = () => { try { localStorage.setItem("dg1p:sound", soundOn() ? "off" : "on"); } catch (e) {} hx("tap"); SFX.tap(); draw(); };
      $("#su-exp").onclick = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith("dg1p:")) o[k] = localStorage.getItem(k); } const code = btoa(unescape(encodeURIComponent(JSON.stringify(o)))); $("#su-code").value = code; try { navigator.clipboard.writeText(code); $("#su-msg").textContent = "Copied. Keep it somewhere safe."; } catch (e) { $("#su-msg").textContent = "Select and copy the code above."; } };
      $("#su-imp").onclick = () => { try { const o = JSON.parse(decodeURIComponent(escape(atob($("#su-code").value.trim())))); Object.keys(o).filter((k) => k.startsWith("dg1p:")).forEach((k) => localStorage.setItem(k, o[k])); $("#su-msg").textContent = "Restored."; setTimeout(() => { setup(g, then); }, 500); } catch (e) { $("#su-msg").textContent = "That code did not work."; } };
    };
    el.hidden = false; draw();
  }
  function route() {
    const id = location.hash.slice(1), g = CATALOG.find((x) => x.id === id);
    $("#intro").hidden = true; $("#setup").hidden = true;
    if (!g) { if (EMBED) { parent.postMessage({ type: "dgames:home" }, location.origin); return; } token++; stop(); cur = null; show("lobby"); renderLobby(); return; }
    cur = g; show("play"); stop();
    $("#g-title").textContent = g.title;
    const go = () => setup(g, () => start(g));
    if (!get(g.id, "seen", false)) { set(g.id, "seen", true); intro(g, go); } else go();
  }
  $("#back").onclick = () => { if (EMBED) parent.postMessage({ type: "dgames:home" }, location.origin); else location.href = "/?section=1p"; };
  $("#g-restart").onclick = () => cur && start(cur);
  $("#g-help").onclick = () => { if (!cur) return; token++; stop(); intro(cur, () => start(cur)); };
  $("#g-level").onclick = () => { if (!cur) return; token++; stop(); setup(cur, () => start(cur)); };
  window.addEventListener("hashchange", route);
  route();
})();
