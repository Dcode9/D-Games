(() => {
  const GAMES = [
    {
      id: "tic-tac-toe",
      title: "Tic Tac Toe",
      category: "classic",
      genre: "Strategy",
      tag: "Mini",
      desc: "Beat a computer that gets sharper every time you win.",
      img: "/assets/covers/arcade-tic-tac-toe.svg",
      url: "/arcade/?embed=1#tic-tac-toe",
      time: "1-3 min",
      players: "1",
      mini: true,
    },
    {
      id: "snakes",
      title: "Snakes",
      category: "arcade",
      genre: "Classic",
      tag: "Mini",
      desc: "Swipe to steer, eat berries, outgrow your own tail. Speeds up as you go.",
      img: "/assets/covers/arcade-snakes.svg",
      url: "/arcade/?embed=1#snakes",
      time: "2-5 min",
      players: "1",
      mini: true,
    },
    {
      id: "memory",
      title: "Memory",
      category: "puzzle",
      genre: "Memory",
      tag: "Mini",
      desc: "Flip cards and find the pairs. Every cleared board is bigger.",
      img: "/assets/covers/arcade-memory.svg",
      url: "/arcade/?embed=1#memory",
      time: "2-5 min",
      players: "1",
      mini: true,
    },
    {
      id: "whack",
      title: "Whack-a-Mole",
      category: "action",
      genre: "Reflex",
      tag: "Mini",
      desc: "Tap the moles, skip the bombs. Faster every level.",
      img: "/assets/covers/arcade-whack.svg",
      url: "/arcade/?embed=1#whack",
      time: "1-3 min",
      players: "1",
      mini: true,
    },
    {
      id: "math",
      title: "Math Quiz",
      category: "puzzle",
      genre: "Brain",
      tag: "Mini",
      desc: "Beat the timer bar. Sums get harder as you climb.",
      img: "/assets/covers/arcade-math.svg",
      url: "/arcade/?embed=1#math",
      time: "2-4 min",
      players: "1",
      mini: true,
    },
    {
      id: "dots-boxes",
      title: "Dots and Boxes",
      category: "puzzle",
      genre: "Strategy",
      tag: "Mini",
      desc: "Close boxes against the computer on bigger and bigger boards.",
      img: "/assets/covers/arcade-dots-boxes.svg",
      url: "/arcade/?embed=1#dots-boxes",
      time: "3-8 min",
      players: "1",
      mini: true,
    },
    {
      id: "2048",
      title: "2048",
      category: "puzzle",
      genre: "Numbers",
      tag: "Mini",
      desc: "Swipe, merge, chase the target tile. Bigger boards up top.",
      img: "/assets/covers/arcade-2048.svg",
      url: "/arcade/?embed=1#2048",
      time: "3-8 min",
      players: "1",
      mini: true,
    },
    {
      id: "reaction",
      title: "Reaction Time",
      category: "action",
      genre: "Reflex",
      tag: "Mini",
      desc: "Tap the instant the orb turns lime. Dodge the fake flashes.",
      img: "/assets/covers/arcade-reaction.svg",
      url: "/arcade/?embed=1#reaction",
      time: "1-3 min",
      players: "1",
      mini: true,
    },
    {
      id: "hangman",
      title: "Hangman",
      category: "classic",
      genre: "Words",
      tag: "Mini",
      desc: "Guess the word before the drawing finishes. Words get rarer.",
      img: "/assets/covers/arcade-hangman.svg",
      url: "/arcade/?embed=1#hangman",
      time: "2-4 min",
      players: "1",
      mini: true,
    },
    {
      id: "slide",
      title: "Slide Puzzle",
      category: "puzzle",
      genre: "Brain",
      tag: "Mini",
      desc: "Slide the numbers home. Bigger grids, deeper shuffles.",
      img: "/assets/covers/arcade-slide.svg",
      url: "/arcade/?embed=1#slide",
      time: "2-6 min",
      players: "1",
      mini: true,
    },
    {
      id: "mines",
      title: "Minesweeper",
      category: "puzzle",
      genre: "Strategy",
      tag: "Mini",
      desc: "Read the numbers, dodge the mines, clear the board.",
      img: "/assets/covers/arcade-mines.svg",
      url: "/arcade/?embed=1#mines",
      time: "2-6 min",
      players: "1",
      mini: true,
    },
    {
      id: "simon",
      title: "Simon",
      category: "puzzle",
      genre: "Memory",
      tag: "Mini",
      desc: "Watch, listen, repeat. Chains grow longer and faster.",
      img: "/assets/covers/arcade-simon.svg",
      url: "/arcade/?embed=1#simon",
      time: "2-5 min",
      players: "1",
      mini: true,
    },
    {
      id: "imposter",
      title: "Imposter",
      category: "classic",
      genre: "Party",
      tag: "Social",
      desc: "Pass the phone, trade clues, and catch the one player who doesn't know the secret word.",
      img: "/assets/covers/imposter.svg",
      url: "/imposter/",
      players: "party",
      time: "5–12 min",
    },
    {
      id: "kite-run",
      title: "Kite Run",
      category: "arcade",
      genre: "Skill",
      tag: "Wind",
      desc: "Ride the gusts, steer your kite through gates, and stretch every flight.",
      img: "/assets/covers/kite-run.svg",
      url: "/kite-run/",
      time: "2–6 min",
    },
    {
      id: "letter-loom",
      title: "Letter Loom",
      category: "classic",
      genre: "Typing",
      tag: "Words",
      desc: "Weave each target word before the thread snaps; longer words arrive as your streak grows.",
      img: "/assets/covers/letter-loom.svg",
      url: "/letter-loom/",
      time: "2–5 min",
    },
    {
      id: "flockkeeper",
      title: "Flockkeeper",
      category: "arcade",
      genre: "Herding",
      tag: "Strategy",
      desc: "Guide a flock through the meadow gate while a fox and gusting wind disrupt your route.",
      img: "/assets/covers/flockkeeper.svg",
      url: "/flockkeeper/",
      time: "3–7 min",
    },
    {
      id: "pulse-memory",
      title: "Pulse Memory",
      category: "classic",
      genre: "Memory",
      tag: "Recall",
      desc: "Watch the pulse, then repeat the pattern as the grid grows and your streak gets longer.",
      img: "/assets/covers/pulse-memory.svg",
      url: "/pulse-memory/",
      time: "2–6 min",
    },
    {
      id: "circuit-stitch",
      title: "Circuit Stitch",
      category: "puzzle",
      genre: "Logic",
      tag: "Rotate",
      desc: "Rotate the wire tiles until power travels from the source to the target in as few moves as possible.",
      img: "/assets/covers/circuit-stitch.svg",
      url: "/circuit-stitch/",
      time: "2–7 min",
    },
    {
      id: "parcel-sort",
      title: "Parcel Sort",
      category: "arcade",
      genre: "Sorting",
      tag: "Streak",
      desc: "Read each parcel and route it to the matching bay before the belt carries it away.",
      img: "/assets/covers/parcel-sort.svg",
      url: "/parcel-sort/",
      time: "2–6 min",
    },
    {
      id: "echo-drift",
      title: "Echo Drift",
      category: "arcade",
      genre: "Arcade",
      tag: "Fast",
      desc: "Chain echoes, dodge pulse hazards, and keep the signal alive.",
      img: "/assets/covers/echo-drift.svg",
      url: "/echo-drift/",
      time: "2–5 min",
    },
    {
      id: "neon-tetris",
      title: "Neon Tetris",
      category: "puzzle",
      genre: "Puzzle",
      tag: "Classic",
      desc: "Drop, rotate, clear. Clean rules and endless score chasing.",
      img: "/assets/covers/neon-tetris.svg",
      url: "/neon-tetris/",
      time: "3–10 min",
    },
    {
      id: "neon-breakout",
      title: "Neon Breakout",
      category: "arcade",
      genre: "Arcade",
      tag: "Classic",
      desc: "Read the bounce, break the wall, build the combo.",
      img: "/assets/covers/neon-breakout.svg",
      url: "/neon-breakout/",
      time: "2–6 min",
    },
    {
      id: "cyber-road",
      title: "Cyber Road",
      category: "action",
      genre: "Racing",
      tag: "Run",
      desc: "Hold the line, thread the hazards, and push the distance.",
      img: "/assets/covers/cyber-road.svg",
      url: "/cyber-road/",
      time: "1–4 min",
    },
    {
      id: "neon-galaxy",
      title: "Neon Galaxy",
      category: "action",
      genre: "Shooter",
      tag: "Waves",
      desc: "Clear hostile waves and turn pressure into score.",
      img: "/assets/covers/neon-galaxy.svg",
      url: "/neon-galaxy/",
      time: "3–8 min",
    },
    {
      id: "tower-of-hue",
      title: "Tower of Hue",
      category: "puzzle",
      genre: "Puzzle",
      tag: "Precision",
      desc: "Place every block cleanly and build the tallest stack.",
      img: "/assets/covers/tower-of-hue.svg",
      url: "/tower-of-hue/",
      time: "2–5 min",
    },
    {
      id: "orbit-guard",
      title: "Orbit Guard",
      category: "action",
      genre: "Defense",
      tag: "Shield",
      desc: "Rotate your shield and keep the core safe under pressure.",
      img: "/assets/covers/orbit-guard.svg",
      url: "/orbit-guard/",
      time: "2–6 min",
    },
    {
      id: "ripple-reaction",
      title: "Ripple Reaction",
      category: "puzzle",
      genre: "Puzzle",
      tag: "Chain",
      desc: "Turn one ripple into a full-field cascade.",
      img: "/assets/covers/ripple-reaction.svg",
      url: "/ripple-reaction/",
      time: "1–4 min",
    },
    {
      id: "snake",
      title: "Neon Snake",
      category: "classic",
      genre: "Classic",
      tag: "Classic",
      desc: "Route the turns, grow the chain, beat your best.",
      img: "/assets/covers/neon-snake.svg",
      url: "/snake/",
      time: "2–7 min",
    },
    {
      id: "3xo",
      title: "3XO",
      category: "classic",
      genre: "Strategy",
      tag: "Table",
      desc: "A three-player board duel built for quick rematches.",
      img: "/assets/covers/3xo.svg",
      url: "/3xo.html",
      players: "3",
      time: "3–8 min",
    },
  ];
  const ALBUMS = [
    {
      title: "One more round",
      category: "arcade",
      glyph: "↻",
      desc: "Quick reflexes. Big little wins.",
    },
    {
      title: "Find your focus",
      category: "puzzle",
      glyph: "✳",
      desc: "Slow down. Think it through.",
    },
    {
      title: "Chase the rush",
      category: "action",
      glyph: "↗",
      desc: "Space battles & close calls.",
    },
  ];
  const UPCOMING = [
    {
      title: "Mini Metro",
      status: "Design notes",
      desc: "Route-building concept. Not playable yet.",
    },
    {
      title: "Rise Up",
      status: "Empty prototype",
      desc: "A work-in-progress slot. Not playable yet.",
    },
  ];
  function readFavorites() {
    try {
      const value = JSON.parse(
        localStorage.getItem("dgames-favorites") || "[]",
      );
      return Array.isArray(value)
        ? [...new Set(value)].filter((id) => GAMES.some((g) => g.id === id))
        : [];
    } catch {
      return [];
    }
  }

  function readRecent() {
    try {
      const v = JSON.parse(localStorage.getItem("dgames-recent") || "[]");
      return Array.isArray(v) ? v.filter((id) => GAMES.some((g) => g.id === id)).slice(0, 6) : [];
    } catch {
      return [];
    }
  }
  const playersOf = (g) => g.players || "1";
  const PLAYER_WORDS = (g) =>
    playersOf(g) === "1" ? "1 player solo single" : "multiplayer party friends " + playersOf(g) + " players";
  function levelOf(g) {
    if (!g.mini) return 0;
    try {
      return Number(JSON.parse(localStorage.getItem("dg1p:" + g.id + ":max")) || JSON.parse(localStorage.getItem("dg1p:" + g.id + ":level")) || 0);
    } catch {
      return 0;
    }
  }
  const ICONS = {
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m12 4 2.6 5.3 5.9.9-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.9L12 4Z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m9 6 9 6-9 6z"/></svg>',
    arrow:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m7 7 10 10M17 7 7 17"/></svg>',
    fullscreen:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 4H4v4M16 4h4v4M20 16v4h-4M4 16v4h4"/></svg>',
  };
  const icon = (name) => ICONS[name] || "";
  const state = {
    view: "home",
    category: "all",
    players: "all",
    search: "",
    featuredIndex: 0,
    recent: readRecent(),
    favorites: readFavorites(),
    modalGame: null,
    lastFocus: null,
  };
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const gameById = (id) => GAMES.find((game) => game.id === id);
  const esc = (value) =>
    String(value).replace(
      /[&<>"']/g,
      (ch) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[ch],
    );

  function saveFavorites() {
    try {
      localStorage.setItem("dgames-favorites", JSON.stringify(state.favorites));
    } catch {
      toast("Saving is unavailable in this browser.");
    }
  }
  function isFavorite(id) {
    return state.favorites.includes(id);
  }
  function toast(message) {
    const el = $("#toast");
    el.textContent = message;
    el.classList.add("is-visible");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove("is-visible"), 1500);
  }
  function dailyGame() {
    if (!GAMES.length) return null;
    const now = new Date();
    const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24));
    return GAMES[dayOfYear % GAMES.length];
  }
  function filteredGames() {
    const query = state.search.toLowerCase();
    return GAMES.filter(
      (game) =>
        (state.category === "all" || game.category === state.category) &&
        (state.players === "all" ||
          (state.players === "1" ? playersOf(game) === "1" : playersOf(game) !== "1")) &&
        (!query ||
          [game.title, game.genre, game.desc, game.tag, game.category, PLAYER_WORDS(game)].some(
            (value) => value.toLowerCase().includes(query),
          )),
    );
  }
  const SECTIONS = [
    ["Solo mini-games", "Quick one-player rounds that get harder as you climb.", (g) => playersOf(g) === "1" && g.mini],
    ["Arcade & action", "Reflexes, rhythm and high scores.", (g) => playersOf(g) === "1" && !g.mini && ["arcade", "action"].includes(g.category)],
    ["Puzzle & brain", "Slow down and think it through.", (g) => playersOf(g) === "1" && !g.mini && g.category === "puzzle"],
    ["Classics", "Old favourites, freshly painted.", (g) => playersOf(g) === "1" && !g.mini && g.category === "classic"],
    ["Multiplayer & party", "Pass the phone or gather the table.", (g) => playersOf(g) !== "1"],
  ];
  function createCard(game, i) {
    const lv = levelOf(game);
    return (
      '<article class="dg-game-card" style="--i:' +
      ((i || 0) % 12) +
      '" data-game-id="' +
      esc(game.id) +
      '"><button class="dg-game-launch" type="button" aria-label="Play ' +
      esc(game.title) +
      '">' +
      '<div class="dg-game-art"><img src="' +
      esc(game.img) +
      '" alt="" width="640" height="420" loading="lazy" decoding="async">' +
      (lv > 1 ? '<span class="dg-lv">Lv ' + lv + "</span>" : "") +
      '<span class="dg-players">' +
      (playersOf(game) === "1" ? "1P" : playersOf(game) === "party" ? "Party" : playersOf(game) + "P") +
      "</span>" +
      '<div class="dg-game-hover" aria-hidden="true"><span>' +
      icon("play") +
      "</span></div></div>" +
      '<div class="dg-game-copy"><h3>' +
      esc(game.title) +
      '</h3><div class="dg-game-meta"><span>' +
      esc(game.genre) +
      '</span><span aria-hidden="true">·</span><span>' +
      esc(game.time) +
      '</span><span class="dg-game-tag">' +
      esc(game.tag) +
      "</span></div></div></button>" +
      '<button class="dg-save-btn ' +
      (isFavorite(game.id) ? "is-on" : "") +
      '" type="button" aria-pressed="' +
      isFavorite(game.id) +
      '" aria-label="' +
      (isFavorite(game.id) ? "Remove saved " : "Save ") +
      esc(game.title) +
      '">' +
      icon("star") +
      "</button></article>"
    );
  }
  function emptyState(title, copy, showAction) {
    return (
      '<div class="dg-empty" style="grid-column:1/-1;"><div><strong>' +
      esc(title) +
      "</strong><p>" +
      esc(copy) +
      "</p>" +
      (showAction
        ? '<button type="button" class="dg-empty-btn" data-clear-filters>Clear filters</button>'
        : "") +
      "</div></div>"
    );
  }
  function wireCards(root) {
    $$(".dg-game-card", root).forEach((card) => {
      const id = card.dataset.gameId;
      $(".dg-game-launch", card).addEventListener("click", () => openGame(id));
      $(".dg-save-btn", card).addEventListener("click", (event) =>
        toggleFavorite(id, event),
      );
    });
  }
  function renderGames() {
    const list = filteredGames();
    const solo = GAMES.filter((g) => playersOf(g) === "1" && g.mini);
    $("#home-solo-grid").innerHTML = solo.map(createCard).join("");
    $("#home-games-grid").innerHTML = GAMES.filter((g) => !g.mini).slice(0, 6).map(createCard).join("");
    const recent = state.recent.map(gameById).filter(Boolean);
    $("#recent-section").hidden = !recent.length;
    $("#home-recent-grid").innerHTML = recent.map(createCard).join("");
    const filtered = state.category !== "all" || state.players !== "all" || state.search;
    const sec = $("#all-games-sections"), flat = $("#all-games-grid");
    if (!filtered) {
      flat.hidden = true;
      sec.hidden = false;
      let n = 0;
      sec.innerHTML = SECTIONS.map(([title, desc, test]) => {
        const items = list.filter(test);
        if (!items.length) return "";
        return (
          '<section class="dg-section dg-group"><div class="dg-section-header"><div><h2>' + esc(title) + '</h2><p class="dg-group-desc">' + esc(desc) + '</p></div><span class="dg-result-count">' + items.length + '</span></div><div class="dg-game-grid">' +
          items.map((g) => createCard(g, n++)).join("") + "</div></section>"
        );
      }).join("");
    } else {
      sec.hidden = true;
      sec.innerHTML = "";
      flat.hidden = false;
      flat.innerHTML = list.length
        ? list.map(createCard).join("")
        : emptyState("Nothing here yet", "Try another search, genre or player count.", true);
    }
    ["#home-recent-grid", "#home-solo-grid", "#home-games-grid", "#all-games-sections", "#all-games-grid"].forEach((q) => wireCards($(q)));
    $("#result-count").textContent = list.length + " " + (list.length === 1 ? "game" : "games");
    $("#plays-count").textContent = GAMES.length;
    $("#saved-count").textContent = state.favorites.length;
  }
  function renderFavorites() {
    const list = state.favorites.map(gameById).filter(Boolean);
    $("#favorites-count").textContent = list.length + " saved";
    $("#saved-count").textContent = list.length;
    $("#favorites-grid").innerHTML = list.length
      ? list.map(createCard).join("")
      : emptyState(
          "Nothing saved",
          "Tap the star on any game to keep it here.",
        );
    wireCards($("#favorites-grid"));
  }
  function renderFeatured() {
    const game = GAMES[state.featuredIndex % GAMES.length];
    const art = $(".dg-featured-art"), copy = $(".dg-featured-copy");
    const apply = () => {
      $("#featured-image").src = game.img;
      $("#featured-image").alt = game.title + " artwork";
      $("#featured-title").textContent = game.title;
      $("#featured-desc").textContent = game.desc;
      $("#featured-genre").textContent = game.genre + " \u2022 " + (playersOf(game) === "1" ? "1 player" : "Multiplayer");
      $("#featured-time").textContent = game.time;
      $("#featured-tag").textContent = game.mini ? "Mini" : game.tag;
      $("#featured-play").dataset.gameId = game.id;
      art.classList.remove("is-swap");
      copy.classList.remove("is-swap");
    };
    if (renderFeatured.started) {
      art.classList.add("is-swap");
      copy.classList.add("is-swap");
      setTimeout(apply, 180);
    } else apply();
    renderFeatured.started = true;
  }
  function startRotation() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let paused = false;
    const f = $(".dg-featured");
    f.addEventListener("pointerenter", () => (paused = true));
    f.addEventListener("pointerleave", () => (paused = false));
    setInterval(() => {
      if (paused || state.view !== "home" || state.modalGame || document.hidden) return;
      state.featuredIndex = (state.featuredIndex + 1) % GAMES.length;
      renderFeatured();
    }, 6500);
  }
  const VALID_VIEWS = new Set(["home", "plays", "favorites", "upcoming"]);
  const VALID_CATEGORIES = new Set(["all", "arcade", "puzzle", "action", "classic"]);
  const VALID_PLAYERS = new Set(["all", "1", "multi"]);
  const CATEGORY_LABELS = {
    arcade: "Arcade",
    puzzle: "Puzzle",
    action: "Action",
    classic: "Classic",
  };
  let searchUrlTimer = null;

  function parseRoute(search) {
    const params = new URLSearchParams(search);
    const rawSection = params.get("section");
    const rawView = params.get("view");
    const rawCategory = params.get("category");
    const rawPlayers = params.get("players");
    const rawQuery = (params.get("q") || "").trim();
    const rawGame = params.get("game");

    let view = VALID_VIEWS.has(rawView) ? rawView : "home";
    let category = VALID_CATEGORIES.has(rawCategory) ? rawCategory : "all";
    let players = VALID_PLAYERS.has(rawPlayers) ? rawPlayers : "all";
    let query = rawQuery;

    if (rawSection === "1p") {
      if (!rawView || !VALID_VIEWS.has(rawView)) view = "plays";
      if (!rawPlayers || !VALID_PLAYERS.has(rawPlayers)) players = "1";
    }

    if (view === "home" && (category !== "all" || players !== "all" || query)) {
      view = "plays";
    }
    if (view !== "plays") {
      category = "all";
      players = "all";
      query = "";
    }

    const game = rawGame && gameById(rawGame) ? rawGame : null;
    return { view, category, players, search: query, game };
  }

  function buildRouteUrl(route) {
    const params = new URLSearchParams();
    if (route.view && route.view !== "home") params.set("view", route.view);
    if (route.view === "plays") {
      if (route.category && route.category !== "all") params.set("category", route.category);
      if (route.players && route.players !== "all") params.set("players", route.players);
      if (route.search) params.set("q", route.search);
    }
    if (route.game) params.set("game", route.game);
    const qs = params.toString();
    return qs ? "/?" + qs : "/";
  }

  function currentRoute() {
    return {
      view: state.view,
      category: state.category,
      players: state.players,
      search: state.search,
      game: state.modalGame ? state.modalGame.id : null,
    };
  }

  function updateDocumentTitle() {
    if (state.modalGame) {
      document.title = state.modalGame.title + " — D'Games";
      return;
    }
    if (state.view === "home") {
      document.title = "D'Games";
    } else if (state.view === "plays") {
      const parts = [];
      if (state.category !== "all" && CATEGORY_LABELS[state.category]) {
        parts.push(CATEGORY_LABELS[state.category]);
      }
      if (state.players === "1") parts.push("1 Player");
      else if (state.players === "multi") parts.push("Multiplayer");
      document.title = (parts.length ? parts.join(" · ") + " Games" : "Games") + " — D'Games";
    } else if (state.view === "favorites") {
      document.title = "Saved — D'Games";
    } else {
      document.title = "Upcoming — D'Games";
    }
  }

  function cancelPendingSearchUrl() {
    if (searchUrlTimer) {
      clearTimeout(searchUrlTimer);
      searchUrlTimer = null;
    }
  }

  function flushPendingSearchUrl() {
    if (!searchUrlTimer) return;
    clearTimeout(searchUrlTimer);
    searchUrlTimer = null;
    syncHistory("replace");
  }

  function syncHistory(mode, opts = {}) {
    const url = buildRouteUrl(currentRoute());
    const modalFromPortal =
      opts.modalFromPortal !== undefined
        ? Boolean(opts.modalFromPortal)
        : Boolean(history.state && history.state.modalFromPortal && state.modalGame);
    const nextState = { dgRoute: true, modalFromPortal };
    updateDocumentTitle();
    const currentUrl = location.pathname + location.search;
    if (mode === "push") {
      if (url !== currentUrl) {
        history.pushState(nextState, "", url);
      } else {
        history.replaceState(nextState, "", url);
      }
    } else {
      history.replaceState(nextState, "", url);
    }
  }

  function syncFilterControls() {
    $$("[data-category]").forEach((button) =>
      button.classList.toggle("is-active", button.dataset.category === state.category),
    );
    $$("[data-players]").forEach((b) =>
      b.classList.toggle("is-active", b.dataset.players === state.players),
    );
    const input = $("#search-input");
    if (input.value !== state.search) input.value = state.search;
    $("#search-clear").hidden = !state.search;
  }

  function applyViewUI(view, shouldScroll) {
    state.view = view;
    $$(".dg-view").forEach((panel) =>
      panel.classList.toggle("is-active", panel.id === "view-" + view),
    );
    $$("[data-view]").forEach((button) =>
      button.classList.toggle("is-active", button.dataset.view === view),
    );
    $("#page-title").textContent =
      view === "home"
        ? "Home"
        : view === "plays"
          ? "Games"
          : view === "favorites"
            ? "Saved"
            : "Upcoming";
    if (shouldScroll) window.scrollTo({ top: 0, behavior: "instant" });
    if (view === "favorites") renderFavorites();
  }

  function setIframeLocation(url) {
    const frame = $("#game-iframe");
    try {
      if (frame.contentWindow) {
        frame.contentWindow.location.replace(url);
        return;
      }
    } catch {}
    frame.src = url;
  }

  function ensureIframeBlank() {
    const frame = $("#game-iframe");
    try {
      if (frame.contentWindow && frame.contentWindow.location.href !== "about:blank") {
        frame.contentWindow.location.replace("about:blank");
      }
    } catch {
      frame.src = "about:blank";
    }
  }

  function setPlayers(value) {
    if (!VALID_PLAYERS.has(value)) return;
    cancelPendingSearchUrl();
    state.players = value;
    const viewChanged = state.view !== "plays";
    if (viewChanged) applyViewUI("plays", true);
    syncFilterControls();
    renderGames();
    syncHistory("push", { modalFromPortal: false });
  }
  function renderAlbums() {
    $("#albums-grid").innerHTML = ALBUMS.map(
      (album) =>
        '<button type="button" class="dg-album" data-collection="' +
        album.category +
        '"><div class="dg-album-icon" aria-hidden="true">' +
        album.glyph +
        "</div><h3>" +
        esc(album.title) +
        "</h3><span>" +
        GAMES.filter((g) => g.category === album.category).length +
        " games · " +
        esc(album.desc) +
        "</span></button>",
    ).join("");
    $$("[data-collection]").forEach((button) =>
      button.addEventListener("click", () => {
        clearSearch();
        setCategory(button.dataset.collection);
      }),
    );
  }
  function clearSearch() {
    cancelPendingSearchUrl();
    state.search = "";
    $("#search-input").value = "";
    $("#search-clear").hidden = true;
  }
  function upcomingMarkup(limit) {
    return UPCOMING.slice(0, limit)
      .map(
        (item) =>
          '<article class="dg-upcoming-card"><div class="dg-upcoming-art"></div><div><span class="dg-upcoming-status">' +
          esc(item.status) +
          "</span><h3>" +
          esc(item.title) +
          "</h3><p>" +
          esc(item.desc) +
          "</p></div></article>",
      )
      .join("");
  }
  function renderUpcoming() {
    $("#upcoming-grid").innerHTML = upcomingMarkup(UPCOMING.length);
    $("#home-upcoming-grid").innerHTML = upcomingMarkup(2);
  }
  function setCategory(category) {
    if (!VALID_CATEGORIES.has(category)) return;
    cancelPendingSearchUrl();
    state.category = category;
    const viewChanged = state.view !== "plays";
    if (viewChanged) applyViewUI("plays", true);
    syncFilterControls();
    renderGames();
    syncHistory("push", { modalFromPortal: false });
  }
  function setView(view) {
    if (!VALID_VIEWS.has(view)) return;
    cancelPendingSearchUrl();
    if (view !== "plays") {
      state.category = "all";
      state.players = "all";
      state.search = "";
      syncFilterControls();
      renderGames();
    }
    applyViewUI(view, true);
    syncHistory("push", { modalFromPortal: false });
  }
  function toggleFavorite(id, event) {
    event?.stopPropagation();
    state.favorites = isFavorite(id)
      ? state.favorites.filter((value) => value !== id)
      : [id, ...state.favorites];
    saveFavorites();
    renderGames();
    renderFavorites();
    $(
      '[data-game-id="' + id + '"] .dg-save-btn',
      $("#view-" + state.view),
    )?.focus({ preventScroll: true });
    toast(isFavorite(id) ? "Saved" : "Removed");
  }
  function openGameModal(id, opts = {}) {
    const game = gameById(id);
    if (!game) return false;
    state.recent = [id, ...state.recent.filter((v) => v !== id)].slice(0, 6);
    try {
      localStorage.setItem("dgames-recent", JSON.stringify(state.recent));
    } catch {}
    state.modalGame = game;
    state.lastFocus = document.activeElement;
    if (opts.pushHistory) {
      syncHistory("push", { modalFromPortal: true });
    }
    $("#modal-title").textContent = game.title;
    $("#modal-genre").textContent = game.genre + " · " + game.time;
    $("#player-status").textContent = "Loading your game...";
    $("#player-status").hidden = false;
    $("#game-iframe").title = game.title;
    setIframeLocation(game.url);
    $("#game-modal").classList.add("is-open");
    document.body.classList.add("modal-open");
    $(".dg-app").inert = true;
    $("#modal-close").focus();
    clearTimeout(loadTimer);
    loadTimer = setTimeout(() => {
      if (state.modalGame) {
        $("#player-status").textContent =
          "Still loading? Use Restart above to try again.";
        $("#player-status").hidden = false;
      }
    }, 15000);
    return true;
  }
  function openGame(id) {
    flushPendingSearchUrl();
    openGameModal(id, { pushHistory: true });
  }
  function closeGameModal() {
    $(".dg-app").inert = false;
    clearTimeout(loadTimer);
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    $("#game-modal").classList.remove("is-open");
    setIframeLocation("about:blank");
    document.body.classList.remove("modal-open");
    const focusTarget = state.lastFocus;
    state.lastFocus = null;
    state.modalGame = null;
    renderGames();
    if (focusTarget && focusTarget.focus)
      focusTarget.focus({ preventScroll: true });
  }
  function closeGame() {
    if (!state.modalGame) return;
    const openedFromPortal = Boolean(history.state && history.state.modalFromPortal);
    closeGameModal();
    if (openedFromPortal) {
      history.back();
    } else {
      syncHistory("replace", { modalFromPortal: false });
    }
  }
  function reloadGame() {
    if (!state.modalGame) return;
    const targetUrl = state.modalGame.url;
    setIframeLocation("about:blank");
    requestAnimationFrame(() => {
      if (state.modalGame) setIframeLocation(targetUrl);
    });
  }
  function applyRoute(route, opts = {}) {
    cancelPendingSearchUrl();
    const viewChanged = opts.force || route.view !== state.view;
    const filtersChanged =
      opts.force ||
      route.category !== state.category ||
      route.players !== state.players ||
      route.search !== state.search;

    state.category = route.category;
    state.players = route.players;
    state.search = route.search;

    if (filtersChanged) {
      syncFilterControls();
      renderGames();
    }
    if (viewChanged) {
      applyViewUI(route.view, !opts.initial);
    }

    if (route.game) {
      if (!state.modalGame || state.modalGame.id !== route.game) {
        openGameModal(route.game);
      }
    } else if (state.modalGame) {
      closeGameModal();
    } else {
      ensureIframeBlank();
    }

    updateDocumentTitle();
  }
  function toggleFullscreen() {
    const modal = $("#game-modal");
    if (!document.fullscreenElement)
      modal.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  }
  function bindSearch() {
    const input = $("#search-input"),
      shell = $("#search-shell");
    $("#search-toggle").addEventListener("click", () => {
      const open = shell.classList.toggle("is-open");
      $("#search-toggle").setAttribute("aria-expanded", String(open));
      if (open) requestAnimationFrame(() => input.focus());
    });
    $("#search-clear").addEventListener("click", () => {
      cancelPendingSearchUrl();
      input.value = "";
      state.search = "";
      $("#search-clear").hidden = true;
      renderGames();
      syncHistory("replace", { modalFromPortal: false });
      input.focus();
    });
    input.addEventListener("input", (event) => {
      state.search = event.target.value.trim();
      $("#search-clear").hidden = !state.search;
      const switchedToPlays = Boolean(state.search && state.view !== "plays");
      if (switchedToPlays) {
        applyViewUI("plays", true);
      }
      renderGames();
      cancelPendingSearchUrl();
      if (switchedToPlays) {
        syncHistory("push", { modalFromPortal: false });
      } else {
        searchUrlTimer = setTimeout(() => {
          searchUrlTimer = null;
          syncHistory("replace", { modalFromPortal: false });
        }, 200);
      }
    });
  }
  function bindNavigation() {
    $(".dg-brand")?.addEventListener("click", (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      event.preventDefault();
      if (state.modalGame) closeGameModal();
      setView("home");
    });
    $$("[data-view]").forEach((button) =>
      button.addEventListener("click", () => setView(button.dataset.view)),
    );
    $$("[data-category]").forEach((button) =>
      button.addEventListener("click", () =>
        setCategory(button.dataset.category),
      ),
    );
    $$("[data-players]").forEach((b) => b.addEventListener("click", () => setPlayers(b.dataset.players)));
    $$("[data-players-action]").forEach((b) => b.addEventListener("click", () => setPlayers(b.dataset.playersAction)));
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && !/input|textarea/i.test(document.activeElement.tagName) && !state.modalGame) {
        e.preventDefault();
        $("#search-shell").classList.add("is-open");
        $("#search-input").focus();
      }
    });
    $('[data-view-action="plays"]')?.addEventListener("click", () =>
      setView("plays"),
    );
    $('[data-view-action="upcoming"]')?.addEventListener("click", () =>
      setView("upcoming"),
    );
    $("#surprise-play").addEventListener("click", () =>
      openGame(GAMES[Math.floor(Math.random() * GAMES.length)].id),
    );
    $("#featured-play").addEventListener("click", () =>
      openGame($("#featured-play").dataset.gameId),
    );
    $("#modal-close").addEventListener("click", closeGame);
    $("#modal-reload").addEventListener("click", reloadGame);
    $("#modal-fullscreen").addEventListener("click", toggleFullscreen);
    $("#game-modal").addEventListener("click", (event) => {
      if (event.target === $("#game-modal")) closeGame();
    });
    document.addEventListener("click", (event) => {
      if (event.target.closest("[data-clear-filters]")) {
        cancelPendingSearchUrl();
        state.search = "";
        state.category = "all";
        state.players = "all";
        syncFilterControls();
        renderGames();
        syncHistory("push", { modalFromPortal: false });
      }
    });
    window.addEventListener("popstate", () => {
      const route = parseRoute(location.search);
      applyRoute(route);
      const canonical = buildRouteUrl(route);
      if (canonical !== location.pathname + location.search) {
        syncHistory("replace");
      }
    });
  }
  let loadTimer;
  const frame = $("#game-iframe");
  frame.addEventListener("load", () => {
    if (!state.modalGame) {
      ensureIframeBlank();
      return;
    }
    clearTimeout(loadTimer);
    $("#player-status").hidden = true;
    frame.contentWindow?.focus();
    try {
      frame.contentDocument.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeGame();
      });
    } catch {}
  });
  window.addEventListener("message", (event) => {
    if (
      event.source === frame.contentWindow &&
      event.origin === location.origin &&
      event.data?.type === "dgames:home"
    )
      closeGame();
  });
  document.addEventListener("keydown", (event) => {
    if (state.modalGame && event.key === "Tab") {
      const buttons = $$("button", $("#game-modal"));
      if (event.shiftKey && document.activeElement === buttons[0]) {
        event.preventDefault();
        buttons.at(-1).focus();
      } else if (!event.shiftKey && document.activeElement === frame) {
        event.preventDefault();
        buttons[0].focus();
      }
    }

    if (event.key === "Escape") {
      if ($("#game-modal").classList.contains("is-open")) closeGame();
      else if ($("#search-shell").classList.contains("is-open")) {
        $("#search-shell").classList.remove("is-open");
        $("#search-toggle").setAttribute("aria-expanded", "false");
      }
    }
  });
  document.addEventListener("fullscreenchange", () => {
    const btn = $("#modal-fullscreen"),
      active = !!document.fullscreenElement;
    btn.innerHTML = active
      ? icon("close")
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 4H4v4M16 4h4v4M20 16v4h-4M4 16v4h4"/></svg>';
    btn.setAttribute(
      "aria-label",
      active ? "Exit fullscreen" : "Enter fullscreen",
    );
  });
  renderFeatured();
  renderGames();
  renderFavorites();
  renderAlbums();
  renderUpcoming();
  bindSearch();
  bindNavigation();
  startRotation();
  const initialRoute = parseRoute(location.search);
  applyRoute(initialRoute, { force: true, initial: true });
  syncHistory("replace", { modalFromPortal: false });
})();
