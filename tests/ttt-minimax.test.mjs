import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TTT_PATH = path.resolve(__dirname, "../public/arcade/ttt.js");

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

// Reference: exact original unpruned minimax solver from public/arcade/ttt.js
function refWin(p, s) {
  return LINES.find((l) => l.every((i) => s[i] === p));
}
function refFree(s) {
  return s.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
}
function refBest(s) {
  function mm(s, o) {
    if (refWin("O", s)) return 1;
    if (refWin("X", s)) return -1;
    const f = refFree(s);
    if (!f.length) return 0;
    let r = o ? -2 : 2;
    for (const i of f) {
      s[i] = o ? "O" : "X";
      const v = mm(s, !o);
      s[i] = null;
      r = o ? Math.max(r, v) : Math.min(r, v);
    }
    return r;
  }
  let bi = -1, bv = -2;
  for (const i of refFree(s)) {
    s[i] = "O";
    const v = mm(s, false);
    s[i] = null;
    if (v > bv) {
      bv = v;
      bi = i;
    }
  }
  return bi;
}

function makeMockElement() {
  return {
    style: {},
    children: [],
    classList: { add() {}, remove() {}, toggle() {} },
    setAttribute() {},
    appendChild(child) { this.children.push(child); return child; },
    insertBefore(child) { this.children.unshift(child); return child; },
    addEventListener() {},
    querySelector() { return makeMockElement(); },
    querySelectorAll() { return []; },
    remove() {},
    innerHTML: "",
    textContent: "",
  };
}

function loadTttInstance({ countFree = false } = {}) {
  let src = fs.readFileSync(TTT_PATH, "utf8");
  let freeCalls = 0;

  if (countFree) {
    src = src.replace(
      "free = (s) => s.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);",
      "free = (s) => { __onFree(); return s.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0); };"
    );
  }

  src = src.replace(
    "return { destroy() {",
    "return { best, hasWin, tt, destroy() {"
  );

  let factory;
  const ctxObj = {
    ARCADE: {
      define(id, fn) {
        if (id === "tic-tac-toe") factory = fn;
      },
    },
    document: {
      head: makeMockElement(),
      getElementById() { return null; },
      createElement() { return makeMockElement(); },
      createElementNS() { return makeMockElement(); },
    },
    requestAnimationFrame() {},
    setTimeout() { return 0; },
    clearTimeout() {},
    __onFree() { freeCalls++; },
  };

  vm.runInNewContext(src, ctxObj, { filename: TTT_PATH });
  assert.equal(typeof factory, "function", "ARCADE.define should register tic-tac-toe");

  const instance = factory({
    board: makeMockElement(),
    dock: makeMockElement(),
    level: 5,
    store: { get: () => true, set() {} },
    setLevel() {},
    setScore() {},
    actions() {},
    sfx() {},
    hx() {},
    fx: { rectOf: () => ({ x: 0, y: 0 }), burst() {} },
  });

  return {
    ...instance,
    getFreeCalls: () => freeCalls,
    resetFreeCalls: () => { freeCalls = 0; },
  };
}

function enumerateReachableOToMoveBoards() {
  const boards = [];
  const seen = new Set();

  function dfs(b, xTurn) {
    if (refWin("X", b) || refWin("O", b)) return;
    const key = b.map((c) => c || ".").join("") + (xTurn ? "X" : "O");
    if (seen.has(key)) return;
    seen.add(key);

    const hasEmpty = b.some((c) => !c);
    if (!hasEmpty) return;

    if (!xTurn) {
      boards.push(b.slice());
    }

    for (let i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = xTurn ? "X" : "O";
      dfs(b, !xTurn);
      b[i] = null;
    }
  }

  dfs(Array(9).fill(null), true);
  return boards;
}

test("opening moves match reference solver identically", () => {
  const { best, destroy } = loadTttInstance();
  try {
    // Empty board
    const empty = Array(9).fill(null);
    assert.equal(best(empty.slice()), refBest(empty.slice()));

    // All 9 possible first moves by X
    for (let xPos = 0; xPos < 9; xPos++) {
      const board = Array(9).fill(null);
      board[xPos] = "X";
      const copy = board.slice();
      const got = best(copy);
      const expected = refBest(board.slice());
      assert.equal(got, expected, `Mismatch for opening X at ${xPos}`);
      assert.deepEqual(copy, board, `Input board mutated for opening X at ${xPos}`);
    }
  } finally {
    destroy();
  }
});

test("all reachable mid-game and end-game O-to-move boards match reference solver identically", () => {
  const boards = enumerateReachableOToMoveBoards();
  assert.ok(boards.length > 1000, `Expected >1000 reachable boards, got ${boards.length}`);

  // Forward order on a single persistent transposition table
  const inst1 = loadTttInstance();
  try {
    for (const board of boards) {
      const copy = board.slice();
      const got = inst1.best(copy);
      const expected = refBest(board.slice());
      assert.equal(got, expected, `Mismatch on board ${JSON.stringify(board)}`);
      assert.deepEqual(copy, board, `Input board mutated on ${JSON.stringify(board)}`);
    }
    assert.ok(inst1.tt.size > 0, "Transposition table should be populated");
  } finally {
    inst1.destroy();
  }

  // Reverse order on a fresh persistent transposition table (exercises bounded entries with different windows)
  const inst2 = loadTttInstance();
  try {
    for (let i = boards.length - 1; i >= 0; i--) {
      const board = boards[i];
      const copy = board.slice();
      const got = inst2.best(copy);
      const expected = refBest(board.slice());
      assert.equal(got, expected, `Reverse-order mismatch on board ${JSON.stringify(board)}`);
      assert.deepEqual(copy, board, `Input board mutated on reverse-order ${JSON.stringify(board)}`);
    }
  } finally {
    inst2.destroy();
  }
});

test("full boards and pre-won boards return -1 without mutating input", () => {
  const { best, destroy } = loadTttInstance();
  try {
    const cases = [
      // Full draw board
      ["X", "O", "X", "X", "O", "O", "O", "X", "X"],
      // Full board with X win
      ["X", "X", "X", "O", "O", "X", "O", "X", "O"],
      // Pre-won by X with empty cells remaining
      ["X", "X", "X", "O", "O", null, null, null, null],
      // Pre-won by O with empty cells remaining
      ["O", "O", "O", "X", "X", null, null, null, null],
      // Diagonal pre-win by X
      ["X", "O", null, null, "X", "O", null, null, "X"],
    ];

    for (const board of cases) {
      const copy = board.slice();
      assert.equal(best(copy), -1, `Expected -1 for terminal board ${JSON.stringify(board)}`);
      assert.deepEqual(copy, board, `Terminal board should not be mutated: ${JSON.stringify(board)}`);
    }
  } finally {
    destroy();
  }
});

test("best(s) makes zero free(s) allocations during search", () => {
  const { best, getFreeCalls, resetFreeCalls, destroy } = loadTttInstance({ countFree: true });
  try {
    resetFreeCalls();
    for (let xPos = 0; xPos < 9; xPos++) {
      const board = Array(9).fill(null);
      board[xPos] = "X";
      best(board);
    }
    assert.equal(getFreeCalls(), 0, "best(s) must not call free(s) during search");
  } finally {
    destroy();
  }
});

test("opening move search achieves >25x speedup and sub-millisecond warm median runtime", () => {
  const openings = [0, 1, 4].map((xPos) => {
    const b = Array(9).fill(null);
    b[xPos] = "X";
    return b;
  });

  function median(values) {
    const sorted = values.slice().sort((a, b) => a - b);
    const mid = sorted.length >> 1;
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  // Warm up V8 JIT for baseline
  for (const b of openings) refBest(b.slice());

  const baseTimes = [];
  for (let run = 0; run < 9; run++) {
    const b = openings[run % openings.length];
    const t0 = performance.now();
    refBest(b.slice());
    baseTimes.push(performance.now() - t0);
  }
  const baseMedianMs = median(baseTimes);

  // Measure cold optimized run (fresh transposition table per opening)
  const coldTimes = [];
  for (const b of openings) {
    const inst = loadTttInstance();
    const t0 = performance.now();
    inst.best(b.slice());
    coldTimes.push(performance.now() - t0);
    inst.destroy();
  }
  const coldMedianMs = median(coldTimes);

  // Measure warm optimized runs (persistent transposition table across calls)
  const inst = loadTttInstance();
  try {
    for (const b of openings) inst.best(b.slice());
    const warmTimes = [];
    for (let run = 0; run < 90; run++) {
      const b = openings[run % openings.length];
      const t0 = performance.now();
      inst.best(b.slice());
      warmTimes.push(performance.now() - t0);
    }
    const warmMedianMs = median(warmTimes);
    const speedup = baseMedianMs / warmMedianMs;

    console.log(
      `Minimax opening benchmark: baseline=${baseMedianMs.toFixed(3)}ms, ` +
      `cold=${coldMedianMs.toFixed(3)}ms, warm=${warmMedianMs.toFixed(4)}ms, ` +
      `speedup=${speedup.toFixed(1)}x`
    );

    assert.ok(warmMedianMs < 1.0, `Expected sub-millisecond warm median, got ${warmMedianMs.toFixed(4)}ms`);
    assert.ok(speedup > 25, `Expected >25x warm speedup over baseline, got ${speedup.toFixed(1)}x`);
  } finally {
    inst.destroy();
  }
});
