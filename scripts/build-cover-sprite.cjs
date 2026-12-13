#!/usr/bin/env node
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const ASSETS_DIR = path.join(PUBLIC_DIR, "assets");
const COVERS_DIR = path.join(ASSETS_DIR, "covers");
const HOME_JS_PATH = path.join(ASSETS_DIR, "dgames-home.js");
const HOME_CSS_PATH = path.join(ASSETS_DIR, "dgames-home.css");
const HAPTICS_JS_PATH = path.join(PUBLIC_DIR, "haptics.js");
const INDEX_HTML_PATH = path.join(PUBLIC_DIR, "index.html");

const TILE_WIDTH = 640;
const TILE_HEIGHT = 420;
const EXPECTED_VIEWBOX = `0 0 ${TILE_WIDTH} ${TILE_HEIGHT}`;

function sha256Short(content) {
  return crypto.createHash("sha256").update(content).digest("hex").slice(0, 8);
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function namespaceSvgIds(innerSvg, slug) {
  const ids = new Set();
  for (const match of innerSvg.matchAll(/\bid="([^"]+)"/g)) {
    ids.add(match[1]);
  }
  if (ids.size === 0) return innerSvg;

  let result = innerSvg;
  for (const id of ids) {
    const prefixed = `${slug}-${id}`;
    const escaped = escapeRegExp(id);
    result = result
      .replace(new RegExp(`\\bid="${escaped}"`, "g"), `id="${prefixed}"`)
      .replace(new RegExp(`url\\(#${escaped}\\)`, "g"), `url(#${prefixed})`)
      .replace(new RegExp(`href="#${escaped}"`, "g"), `href="#${prefixed}"`)
      .replace(
        new RegExp(`\\baria-labelledby="([^"]*\\b)${escaped}(\\b[^"]*)"`, "g"),
        `aria-labelledby="$1${prefixed}$2"`,
      );
  }
  return result;
}

function buildSprite() {
  const files = fs
    .readdirSync(COVERS_DIR)
    .filter((f) => f.endsWith(".svg"))
    .sort();

  if (files.length === 0) {
    throw new Error(`No SVG cover files found in ${COVERS_DIR}`);
  }

  const views = [];
  const tiles = [];

  files.forEach((file, index) => {
    const slug = file.replace(/\.svg$/, "");
    const raw = fs.readFileSync(path.join(COVERS_DIR, file), "utf8").trim();

    const openTagMatch = raw.match(/^<svg\b([^>]*)>/i);
    const closeTagMatch = raw.match(/<\/svg>\s*$/i);
    if (!openTagMatch || !closeTagMatch) {
      throw new Error(`Invalid SVG structure in ${file}`);
    }

    const attrs = openTagMatch[1];
    const viewBoxMatch = attrs.match(/\bviewBox="([^"]+)"/);
    if (!viewBoxMatch || viewBoxMatch[1].trim() !== EXPECTED_VIEWBOX) {
      throw new Error(
        `Unexpected viewBox in ${file}: got "${viewBoxMatch ? viewBoxMatch[1] : "none"}", expected "${EXPECTED_VIEWBOX}"`,
      );
    }

    const innerRaw = raw
      .slice(openTagMatch[0].length, raw.length - closeTagMatch[0].length)
      .trim();
    const inner = namespaceSvgIds(innerRaw, slug);
    const y = index * TILE_HEIGHT;

    views.push(
      `<view id="${slug}" viewBox="0 ${y} ${TILE_WIDTH} ${TILE_HEIGHT}"/>`,
    );
    tiles.push(
      `<svg x="0" y="${y}" width="${TILE_WIDTH}" height="${TILE_HEIGHT}" viewBox="${EXPECTED_VIEWBOX}">${inner}</svg>`,
    );
  });

  const spriteSvg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE_WIDTH}" height="${TILE_HEIGHT}" viewBox="${EXPECTED_VIEWBOX}">` +
    views.join("") +
    tiles.join("") +
    `</svg>\n`;

  // Verify zero duplicate IDs in generated sprite sheet
  const seenIds = new Set();
  for (const match of spriteSvg.matchAll(/\bid="([^"]+)"/g)) {
    const id = match[1];
    if (seenIds.has(id)) {
      throw new Error(`Duplicate id="${id}" detected in generated sprite sheet`);
    }
    seenIds.add(id);
  }

  const spriteHash = sha256Short(spriteSvg);
  const spriteFilename = `covers-sprite.${spriteHash}.svg`;
  const spritePath = path.join(ASSETS_DIR, spriteFilename);
  const spriteUrl = `/assets/${spriteFilename}`;

  // Remove stale sprite sheet files
  for (const existing of fs.readdirSync(ASSETS_DIR)) {
    if (/^covers-sprite\.[a-f0-9]+\.svg$/.test(existing) && existing !== spriteFilename) {
      fs.unlinkSync(path.join(ASSETS_DIR, existing));
    }
  }

  fs.writeFileSync(spritePath, spriteSvg, "utf8");

  // Update GAMES cover URLs in public/assets/dgames-home.js
  const slugSet = new Set(files.map((f) => f.replace(/\.svg$/, "")));
  let homeJs = fs.readFileSync(HOME_JS_PATH, "utf8");
  let jsReplacements = 0;
  homeJs = homeJs.replace(
    /\/assets\/(?:covers\/([a-z0-9-]+)\.svg|covers-sprite\.[a-f0-9]+\.svg#([a-z0-9-]+))/g,
    (match, legacySlug, spriteSlug) => {
      const slug = legacySlug || spriteSlug;
      if (!slugSet.has(slug)) {
        throw new Error(`Unknown cover slug "${slug}" referenced in dgames-home.js`);
      }
      jsReplacements += 1;
      return `${spriteUrl}#${slug}`;
    },
  );
  if (jsReplacements === 0) {
    throw new Error("No cover references found in public/assets/dgames-home.js");
  }
  fs.writeFileSync(HOME_JS_PATH, homeJs, "utf8");

  // Compute version hashes for home CSS & JS assets
  const cssHash = sha256Short(fs.readFileSync(HOME_CSS_PATH));
  const jsHash = sha256Short(homeJs);
  const hapticsHash = sha256Short(fs.readFileSync(HAPTICS_JS_PATH));

  // Update public/index.html sprite hero URL and versioned asset query strings
  let indexHtml = fs.readFileSync(INDEX_HTML_PATH, "utf8");
  indexHtml = indexHtml
    .replace(
      /(<img\s+id="featured-image"\s+src=")[^"]+(")/,
      `$1${spriteUrl}#arcade-tic-tac-toe$2`,
    )
    .replace(
      /\/assets\/dgames-home\.css(?:\?v=[a-f0-9]+)?/g,
      `/assets/dgames-home.css?v=${cssHash}`,
    )
    .replace(
      /\/assets\/dgames-home\.js(?:\?v=[a-f0-9]+)?/g,
      `/assets/dgames-home.js?v=${jsHash}`,
    )
    .replace(
      /\/haptics\.js(?:\?v=[a-f0-9]+)?/g,
      `/haptics.js?v=${hapticsHash}`,
    );
  fs.writeFileSync(INDEX_HTML_PATH, indexHtml, "utf8");

  console.log(
    `Built ${spriteFilename} (${files.length} covers, ${Buffer.byteLength(spriteSvg)} bytes, ${jsReplacements} GAMES entries updated).`,
  );
}

buildSprite();
