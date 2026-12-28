#!/usr/bin/env node
/**
 * Consistency checks for a built localization workbench.
 *
 * Usage:
 *   node tools/localization-workbench/check.mjs --site tools/localization-workbench/dist --root .
 *
 * The checks intentionally avoid a browser: they validate the generated JSON
 * against the repository catalogs and source files, plus a few known searches
 * that exercise the same fields the front-end search index contains.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(SCRIPT_DIR, "../..");

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    if (key === "help") {
      out.help = true;
      continue;
    }
    out[key] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : "true";
  }
  return out;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
}

function fail(message) {
  console.error(`CHECK FAILED: ${message}`);
  process.exit(1);
}

function assert(condition, message) {
  if (!condition) fail(message);
}

function lineMap(text) {
  const map = new Map();
  const lines = text.split(/\r?\n/);
  const re = /^\s*("(?:[^"\\]|\\.)*")\s*:/;
  for (let i = 0; i < lines.length; i++) {
    const match = re.exec(lines[i]);
    if (!match) continue;
    try {
      const key = JSON.parse(match[1]);
      if (!map.has(key)) map.set(key, i + 1);
    } catch {
      // ignore malformed lines
    }
  }
  return map;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log("Usage: node tools/localization-workbench/check.mjs [--site DIR] [--root DIR] [--require-icons]");
    return;
  }
  const root = path.resolve(options.root || DEFAULT_ROOT);
  const site = path.resolve(options.site || path.join(SCRIPT_DIR, "dist"));
  const dataDir = path.join(site, "data");
  const manifest = readJson(path.join(dataDir, "manifest.json"));
  const dict = readJson(path.join(dataDir, manifest.dict));
  const glossary = readJson(path.join(dataDir, manifest.glossary));
  const chunks = manifest.chunks.map((name) => readJson(path.join(dataDir, name)));
  const entries = chunks.flat();
  const stats = manifest.stats;

  assert(entries.length === stats.entries, `entry count mismatch: ${entries.length} vs ${stats.entries}`);
  assert(new Set(entries.map((entry) => `${entry[3]}:${entry[0]}`)).size === entries.length, "duplicate entry ids");
  assert(manifest.categories.reduce((sum, cat) => sum + cat.count, 0) === entries.length, "category counts mismatch");
  assert(manifest.namespaces.reduce((sum, ns) => sum + ns.count, 0) === entries.length, "namespace counts mismatch");
  assert(glossary.length === stats.glossary, "glossary count mismatch");
  assert(glossary.some(([term, zh]) => term === "Persistence" && zh === "坚毅号"), "glossary sample Persistence missing");

  let translated = 0;
  let untranslated = 0;
  let same = 0;
  let hasSource = 0;
  let approximate = 0;
  let withSprite = 0;
  const sprites = Array.isArray(dict.sprites) ? dict.sprites : [];
  assert(sprites.length === (stats.sprites ?? 0), "sprite count mismatch");
  if (options["require-icons"] === "true") assert(sprites.length > 0, "no static icons were built (--require-icons)");
  for (const entry of entries) {
    const [key, en, zh, nsId, catId, scopes, zhLine, enLine, srcFileId, srcLine, flags, spriteId] = entry;
    assert(typeof key === "string" && key.length > 0, "empty key");
    assert(typeof en === "string", "non-string en");
    assert(typeof zh === "string", "non-string zh");
    assert(nsId >= 0 && nsId < manifest.namespaces.length, `bad namespace id for ${key}`);
    assert(catId >= 0 && catId < manifest.categories.length, `bad category id for ${key}`);
    if (scopes) {
      assert(Array.isArray(scopes) && scopes.length % 2 === 0, `bad scopes for ${key}`);
      for (let i = 0; i < scopes.length; i += 2) {
        assert(scopes[i] >= 0 && scopes[i] < dict.types.length, `bad type id for ${key}`);
        assert(scopes[i + 1] >= 0 && scopes[i + 1] < dict.suffixes.length, `bad suffix id for ${key}`);
      }
    }
    assert(srcFileId === -1 || (srcFileId >= 0 && srcFileId < dict.files.length), `bad source file id for ${key}`);
    assert(srcLine >= 0, `bad source line for ${key}`);
    assert((flags & 4) === (srcFileId >= 0 ? 4 : 0), `has-source flag mismatch for ${key}`);
    if (flags & 1) {
      untranslated++;
      assert(zh === "", `untranslated entry has text: ${key}`);
      assert(zhLine === 0, `untranslated entry has zh line: ${key}`);
    } else {
      translated++;
      assert(zh.length > 0, `translated entry has no text: ${key}`);
      assert(zhLine > 0, `translated entry has no zh line: ${key}`);
    }
    assert(enLine > 0, `missing en catalog line for ${key}`);
    if (flags & 2) {
      same++;
      assert(zh === en, `same-as-en flag mismatch for ${key}`);
    }
    if (flags & 4) hasSource++;
    if (flags & 8) {
      approximate++;
      assert(flags & 4, `approximate without source for ${key}`);
    }
    assert(Number.isInteger(spriteId) && spriteId >= -1, `bad sprite id for ${key}`);
    if (spriteId >= 0) {
      assert(spriteId < sprites.length, `sprite id out of range for ${key}`);
      withSprite++;
    }
  }
  assert(translated === stats.translated, "translated stat mismatch");
  assert(untranslated === stats.untranslated, "untranslated stat mismatch");
  assert(same === stats.sameAsEn, "same-as-en stat mismatch");
  assert(hasSource === stats.hasSource, "has-source stat mismatch");
  assert(approximate === stats.approximateSource, "approximate-source stat mismatch");
  assert(withSprite === (stats.entriesWithSprites ?? 0), "entries-with-sprites stat mismatch");

  // Verify every generated sprite file exists and is contained in the output.
  let spriteBytes = 0;
  for (const url of sprites) {
    assert(typeof url === "string" && !url.startsWith("/") && !url.includes(".."), `unsafe sprite URL: ${url}`);
    const full = path.resolve(site, url);
    assert(full.startsWith(site + path.sep), `sprite escapes output dir: ${url}`);
    assert(fs.existsSync(full), `sprite file missing: ${url}`);
    spriteBytes += fs.statSync(full).size;
  }
  assert(spriteBytes === (stats.spriteBytes ?? 0), "sprite bytes stat mismatch");
  if (sprites.length > 0) {
    const pngSignature = fs.readFileSync(path.resolve(site, sprites[0])).subarray(0, 8);
    assert(
      pngSignature.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
      "sprite file is not a PNG",
    );
  }

  // Verify catalog line numbers are exact for every entry.
  const lineMaps = new Map();
  for (const ns of manifest.namespaces) {
    const enText = fs.readFileSync(path.join(root, ns.enFile), "utf8");
    const zhText = fs.readFileSync(path.join(root, ns.zhFile), "utf8");
    lineMaps.set(ns.id, { en: lineMap(enText), zh: lineMap(zhText) });
  }
  for (const entry of entries) {
    const { en: enLines, zh: zhLines } = lineMaps.get(entry[3]);
    assert(enLines.get(entry[0]) === entry[7], `wrong en catalog line for ${entry[0]}`);
    if (entry[6] > 0) assert(zhLines.get(entry[0]) === entry[6], `wrong zh catalog line for ${entry[0]}`);
  }

  // Verify primary source locations against actual source files.
  let checkedSourceLines = 0;
  const fileCache = new Map();
  const linesOf = (file) => {
    if (!fileCache.has(file)) fileCache.set(file, fs.readFileSync(path.join(root, file), "utf8").split(/\r?\n/));
    return fileCache.get(file);
  };
  for (const entry of entries) {
    if (!(entry[10] & 4)) continue;
    const file = dict.files[entry[8]];
    const full = path.join(root, file);
    assert(fs.existsSync(full), `source file missing: ${file}`);
    if (entry[9] > 0) {
      const lines = linesOf(file);
      assert(entry[9] <= lines.length, `source line out of range: ${file}:${entry[9]}`);
      const lineText = lines[entry[9] - 1];
      const matchingTypes = [];
      if (entry[5]) {
        for (let i = 0; i < entry[5].length; i += 2) {
          const type = dict.types[entry[5][i]];
          if ((type[1] || []).some(([fileId, line]) => fileId === entry[8] && (line === entry[9] || line === 0))) {
            matchingTypes.push(type[0]);
          }
        }
      }
      if (matchingTypes.length > 0) {
        for (const typeName of matchingTypes) {
          if (typeName.startsWith("/")) {
            assert(
              lineText.startsWith(typeName) || lineText.includes(typeName),
              `source line is not type definition: ${file}:${entry[9]} (${typeName})`,
            );
            checkedSourceLines++;
          }
        }
      } else if (entry[10] & 8) {
        const needle = entry[1].trim();
        if (needle && needle.length >= 2) assert(lineText.includes(needle), `approximate source line misses english: ${file}:${entry[9]}`);
        checkedSourceLines++;
      } else {
        fail(`source location does not belong to any scope: ${file}:${entry[9]} (${entry[0]})`);
      }
    }
  }

  // Exercise the same haystack idea as the front end on a few known queries.
  const haystacks = entries.map((entry) => {
    const parts = [
      entry[0],
      entry[1],
      entry[2],
      manifest.namespaces[entry[3]].key,
      manifest.categories[entry[4]].label,
      manifest.categories[entry[4]].key,
    ];
    const scopes = entry[5];
    if (scopes) {
      for (let i = 0; i < scopes.length; i += 2) {
        const type = dict.types[scopes[i]];
        parts.push(type[0], dict.suffixes[scopes[i + 1]] || "");
        for (const [fileId] of type[1] || []) parts.push(dict.files[fileId]);
      }
    }
    if (entry[8] >= 0) parts.push(dict.files[entry[8]]);
    return parts.join("\u001f").toLowerCase();
  });
  const search = (query) => {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    return entries.filter((_, index) => tokens.every((token) => haystacks[index].includes(token)));
  };
  const sample = search("Persistence Science");
  assert(sample.length >= 1, "search sample English missing");
  const sampleZh = search("坚毅号科学部");
  assert(sampleZh.some((entry) => entry[0] === sample[0][0]), "search sample Chinese missing");
  const samplePath = search("/area/ruin/space/has_grav/bubbers/persistance/sci");
  assert(samplePath.length >= 1, "search sample DM path missing");
  const sampleKey = search("area.008347003d191228");
  assert(sampleKey.length === 1, "search sample key missing");
  const sampleSource = search("modular_zubbers/maps/offstation/persistence/area.dm");
  assert(sampleSource.length >= 1, "search sample source path missing");
  const sampleGallery = search("tgui").length;
  assert(sampleGallery > 0, "TGUI entries missing");

  console.log(
    JSON.stringify(
      {
        ok: true,
        site,
        entries: entries.length,
        translated,
        untranslated,
        sameAsEn: same,
        hasSource,
        approximateSource: approximate,
        sourceLinesChecked: checkedSourceLines,
        sprites: sprites.length,
        entriesWithSprites: withSprite,
        spriteBytes,
        chunks: manifest.chunks.length,
        types: dict.types.length,
        files: dict.files.length,
        glossary: glossary.length,
        samples: {
          persistenceScience: sample.length,
          chinese: sampleZh.length,
          dmPath: samplePath.length,
          key: sampleKey.length,
          sourcePath: sampleSource.length,
          tgui: sampleGallery,
        },
      },
      null,
      2,
    ),
  );
}

try {
  main();
} catch (error) {
  console.error(error.stack || error);
  process.exit(1);
}
