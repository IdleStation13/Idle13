#!/usr/bin/env node
/**
 * Build the static Idle Station localization workbench data set.
 *
 * The upstream SPLURT-zh workbench is a React SPA backed by a server-side
 * indexer.  This script produces the equivalent *static* index at build time:
 * no server, no credentials, no runtime API.  GitHub Actions runs it while
 * rendering the Pages site; the output is plain JSON + a vanilla JS page.
 *
 * Data sources:
 *   - strings/i18n/en/*.json and strings/i18n/zh-Hans/*.json
 *   - strings/i18n/scopes.json (key -> /datum/...#var scopes)
 *   - strings/i18n/tgui-scopes.json / tgui-contexts.json (TGUI label scopes)
 *   - tools/i18n/mt/glossary.zh-Hans.json
 *   - .dm sources (type definition locations) and tgui/packages/tgui (TGUI files)
 *   - *.dmi assets (first frame of the icon_state for obj/mob/area/turf types)
 */

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cropRgba, decodeDmiImage, dmiStates, encodePng, parseDmi } from "./dmi.mjs";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(SCRIPT_DIR, "../..");

const CATEGORY_DEFS = [
  { key: "item", label: "物品道具", code: "OBJ" },
  { key: "clothing", label: "服饰装扮", code: "CL" },
  { key: "weapon", label: "武器弹药", code: "WP" },
  { key: "food", label: "食物饮品", code: "FD" },
  { key: "machinery", label: "机械设备", code: "MC" },
  { key: "structure", label: "建筑家具", code: "ST" },
  { key: "medical", label: "医疗与器官", code: "MD" },
  { key: "mob", label: "生物角色", code: "MOB" },
  { key: "area", label: "房间地图", code: "AR" },
  { key: "tgui", label: "游戏界面 (TGUI)", code: "UI" },
  { key: "system", label: "系统与提示", code: "SYS" },
];

// Namespace ordering used for the default listing.  Mirrors the order a
// translator usually cares about (areas/mobs first, then the big obj/datum
// catalogs, then TGUI and misc).  All other namespaces follow alphabetically.
const PREFERRED_NAMESPACES = [
  "area",
  "mob",
  "obj",
  "datum",
  "tgui",
  "strings",
  "client",
  "atom",
  "turf",
  "_root",
  "manual",
  "blanks",
];

const KIND_LABELS = {
  "": "属性",
  name: "名称",
  desc: "描述",
  proper_name: "专名",
  suffix: "后缀",
  prefix: "前缀",
  title: "标题",
  examine: "检查文本",
  desc_controls: "操作说明",
};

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
    const value = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : "true";
    out[key] = value;
  }
  return out;
}

function usage() {
  console.log(`Usage: node tools/localization-workbench/build.mjs [options]

Builds a fully static localization workbench into --out.

Options:
  --root DIR       Repository root (default: repo containing this script)
  --out DIR        Output directory (default: tools/localization-workbench/dist)
  --repo OWNER/R   GitHub repository for source links (default: IdleStation13/Idle13)
  --ref REF        Git ref used in source links (default: main)
  --commit SHA     Commit shown in the UI (default: GITHUB_SHA or "local")
  --site DIR       Static front-end directory (default: tools/localization-workbench/site)
  --chunk-chars N  Approximate JSON characters per entry chunk (default: 1500000)
  --no-tgui-scan   Skip the fallback exact-text scan of TGUI files
  --no-icons       Skip DMI static icon extraction
  --require-icons  Fail the build if no static icon frames were extracted
  --help           Show this help
`);
}

function parseJsonText(text, what) {
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new Error(`无法解析 JSON（${what}）：${error.message}`);
  }
}

function readJson(file) {
  return parseJsonText(fs.readFileSync(file, "utf8"), file);
}

function toPosix(value) {
  return value.split(path.sep).join("/");
}

function relativePosix(root, file) {
  return toPosix(path.relative(root, file));
}

function walkFiles(dir, matcher, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, matcher, out);
    } else if (matcher(entry.name, full)) {
      out.push(full);
    }
  }
  return out;
}

function addLocation(map, key, file, line) {
  if (!map.has(key)) map.set(key, []);
  const list = map.get(key);
  const previous = list[list.length - 1];
  if (!previous || previous[0] !== file || previous[1] !== line) list.push([file, line]);
}

function lineMapFromJsonSource(text) {
  const map = new Map();
  const lines = text.split(/\r?\n/);
  const re = /^\s*("(?:[^"\\]|\\.)*")\s*:/;
  for (let i = 0; i < lines.length; i++) {
    const match = re.exec(lines[i]);
    if (!match) continue;
    let key;
    try {
      key = JSON.parse(match[1]);
    } catch {
      continue;
    }
    if (!map.has(key)) map.set(key, i + 1);
  }
  return map;
}

function parseScope(scope) {
  const hash = scope.indexOf("#");
  const typePart = hash >= 0 ? scope.slice(0, hash) : scope;
  const suffix = hash >= 0 ? scope.slice(hash + 1) : "";
  if (typePart === "") {
    // Global proc scope, e.g. "#toggle_id_ctf()".
    return { typeKey: `#${suffix}`, suffix: "", procName: suffix.endsWith("()") ? suffix.slice(0, -2) : null };
  }
  return { typeKey: typePart, suffix, procName: null };
}

function isProcSuffix(suffix) {
  return typeof suffix === "string" && suffix.endsWith("()");
}

function kindOfEntry(entry, suffixes) {
  const scopes = entry[5];
  if (!scopes || scopes.length === 0) return "";
  const suffix = suffixes[scopes[1]] || "";
  if (suffix === "name") return "name";
  if (suffix === "desc") return "desc";
  if (suffix === "proper_name") return "proper";
  if (isProcSuffix(suffix)) return "proc";
  if (suffix === "") return "none";
  return suffix;
}

function categorize(entry, nsKey, typeKeys) {
  const hay = `${nsKey} ${typeKeys.join(" ")} ${entry.key}`.toLowerCase();
  const has = (re) => re.test(hay);
  if (nsKey === "tgui") return "tgui";
  if (nsKey === "area" || /^\/area\//.test(hay)) return "area";
  if (nsKey === "mob" || /^\/mob\//.test(hay)) return "mob";
  if (has(/weapon|ballistic|projectile|ammo|magazine|grenade|explosive|bomb|sword|knife|melee|\bgun\b/)) return "weapon";
  if (has(/clothing|uniform|suit|hat|mask|shoes|glove|armor|armour|neck|ears|eyes|backpack|belt|cloak|costume|dress|jumpsuit/)) return "clothing";
  if (has(/food|drink|reagent|consumable|kitchen|beverage|booze|alcohol|seed|plant|condiment|snack|meal|flavor/)) return "food";
  if (has(/medical|medicine|surgery|organ|health|disease|limb|blood|virus|wound|bodypart|implant|chem/)) return "medical";
  if (has(/machine|machinery|computer|circuit|engine|\bpipe|tool|device|console|terminal|generator|sensor|vending|\bapc\b|smes/)) return "machinery";
  if (has(/structure|wall|window|\bdoor\b|table|chair|furniture|rack|turf|floor|\bbed\b|locker|closet|crate|barricade|grille/)) return "structure";
  if (nsKey === "obj" || /^\/obj\//.test(hay)) return "item";
  return "system";
}

function resolveTguiCandidates(comp, tguiByRel, tguiByBase) {
  const clean = comp.replace(/^tgui:/, "").replace(/^\/+/, "").replace(/\.(tsx?|jsx?)$/, "");
  const exact = tguiByRel.get(clean);
  const candidates = exact ? [...exact] : [];
  if (!exact) {
    const base = clean.split("/").pop();
    const baseList = tguiByBase.get(base) || [];
    candidates.push(...baseList);
  }
  const unique = [...new Set(candidates)];
  unique.sort((a, b) => {
    const score = (value) => {
      let n = 0;
      if (value.endsWith(".tsx")) n += 30;
      else if (value.endsWith(".jsx")) n += 20;
      else n += 10;
      if (value.includes("/interfaces/")) n += 8;
      if (!/(^|\/)index\.(tsx?|jsx?)$/.test(value)) n += 2;
      if (/\.(test|spec)\./.test(value)) n -= 100;
      if (clean.includes("/") && value.includes(`/${clean}.`)) n += 100;
      return n;
    };
    return score(b) - score(a) || a.localeCompare(b);
  });
  return unique;
}

function buildAhoCorasick(patterns) {
  const children = [new Map()];
  const fail = [0];
  const output = [[]];
  for (let i = 0; i < patterns.length; i++) {
    const pattern = patterns[i];
    let node = 0;
    for (let j = 0; j < pattern.length; j++) {
      const ch = pattern[j];
      let next = children[node].get(ch);
      if (next === undefined) {
        next = children.length;
        children[node].set(ch, next);
        children.push(new Map());
        fail.push(0);
        output.push([]);
      }
      node = next;
    }
    output[node].push(i);
  }
  const queue = [];
  for (const [, node] of children[0]) {
    queue.push(node);
    fail[node] = 0;
  }
  for (let q = 0; q < queue.length; q++) {
    const node = queue[q];
    for (const [ch, next] of children[node]) {
      let f = fail[node];
      while (f !== 0 && !children[f].has(ch)) f = fail[f];
      fail[next] = children[f].has(ch) ? children[f].get(ch) : 0;
      if (output[fail[next]].length) output[next].push(...output[fail[next]]);
      queue.push(next);
    }
  }
  return { children, fail, output };
}

function scanAhoCorasick(patterns, files, root, onMatch) {
  if (patterns.length === 0 || files.length === 0) return;
  const automaton = buildAhoCorasick(patterns);
  const { children, fail, output } = automaton;
  for (const file of files) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    let node = 0;
    let line = 1;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === "\n") line++;
      while (node !== 0 && !children[node].has(ch)) node = fail[node];
      node = children[node].has(ch) ? children[node].get(ch) : 0;
      if (output[node].length) {
        for (const patternId of output[node]) onMatch(patternId, file, line);
      }
    }
  }
}

function safeNumber(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function decodeDmString(raw) {
  if (raw === "null") return null;
  if (raw.startsWith('"')) {
    try {
      return JSON.parse(raw);
    } catch {
      return raw.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
    }
  }
  return raw.slice(1, -1).replace(/\\'/g, "'").replace(/\\\\/g, "\\");
}

function setTypeVar(map, type, name, value) {
  if (!map.has(type)) map.set(type, {});
  map.get(type)[name] = value;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    usage();
    return;
  }
  const root = path.resolve(options.root || DEFAULT_ROOT);
  const outDir = path.resolve(options.out || path.join(SCRIPT_DIR, "dist"));
  const siteDir = path.resolve(options.site || path.join(SCRIPT_DIR, "site"));
  const repo = options.repo || "IdleStation13/Idle13";
  const ref = options.ref || "main";
  const commit = options.commit || process.env.GITHUB_SHA || "local";
  const chunkChars = safeNumber(options["chunk-chars"], 1_500_000);
  const scanTgui = options["no-tgui-scan"] !== "true";
  const iconsEnabled = options["no-icons"] !== "true";
  const requireIcons = options["require-icons"] === "true";

  if (outDir === root || outDir === path.parse(outDir).root || outDir === siteDir) {
    throw new Error(`拒绝写入危险输出目录：${outDir}`);
  }
  if (!fs.existsSync(siteDir)) throw new Error(`找不到静态前端目录：${siteDir}`);

  const i18nRoot = path.join(root, "strings", "i18n");
  const enDir = path.join(i18nRoot, "en");
  const zhDir = path.join(i18nRoot, "zh-Hans");
  const scopesPath = path.join(i18nRoot, "scopes.json");
  const tguiScopesPath = path.join(i18nRoot, "tgui-scopes.json");
  const tguiContextsPath = path.join(i18nRoot, "tgui-contexts.json");
  const glossaryPath = path.join(root, "tools", "i18n", "mt", "glossary.zh-Hans.json");

  for (const required of [enDir, zhDir, scopesPath, glossaryPath]) {
    if (!fs.existsSync(required)) throw new Error(`缺少构建输入：${required}`);
  }

  console.log(`[workbench] root=${root}`);
  console.log(`[workbench] out=${outDir}`);

  // ------------------------------------------------------------------
  // 1. Load catalogs and source metadata
  // ------------------------------------------------------------------
  const scopesRaw = readJson(scopesPath);
  const tguiScopesRaw = fs.existsSync(tguiScopesPath) ? readJson(tguiScopesPath) : {};
  const tguiContextsRaw = fs.existsSync(tguiContextsPath) ? readJson(tguiContextsPath) : {};
  const glossaryRaw = readJson(glossaryPath);

  const scopesByKey = new Map();
  const knownTypes = new Set();
  const globalProcNames = new Set();
  const pseudoProcNameByTypeKey = new Map();

  for (const [key, list] of Object.entries(scopesRaw)) {
    const parsed = [];
    for (const rawScope of list || []) {
      const scope = parseScope(String(rawScope));
      parsed.push(scope);
      if (scope.typeKey.startsWith("#")) {
        const procName = scope.procName;
        if (procName) {
          globalProcNames.add(procName);
          pseudoProcNameByTypeKey.set(scope.typeKey, procName);
        }
      } else {
        knownTypes.add(scope.typeKey);
      }
    }
    if (parsed.length) scopesByKey.set(key, parsed);
  }

  // English label -> TGUI component scopes (only "tgui:" values).
  const tguiEnglishScopes = new Map();
  const addTguiScope = (english, scope) => {
    if (typeof scope !== "string" || !scope.startsWith("tgui:")) return;
    const comp = scope.slice(5).trim();
    if (!comp) return;
    if (!tguiEnglishScopes.has(english)) tguiEnglishScopes.set(english, new Set());
    tguiEnglishScopes.get(english).add(comp);
    knownTypes.add(`tgui:${comp}`);
  };
  for (const [english, list] of Object.entries(tguiScopesRaw)) {
    for (const scope of list || []) addTguiScope(english, scope);
  }
  for (const value of Object.values(tguiContextsRaw)) {
    if (!value || typeof value !== "object") continue;
    for (const scope of value.scopes || []) addTguiScope(value.source, scope);
  }

  // ------------------------------------------------------------------
  // 2. Scan DM source for type definitions and global procs
  // ------------------------------------------------------------------
  console.log("[workbench] scanning .dm files for type definitions...");
  const dmFiles = walkFiles(root, (name) => name.endsWith(".dm")).sort();
  const typeLocations = new Map();
  const procLocations = new Map();
  const typeVars = new Map();
  for (const typeKey of knownTypes) typeLocations.set(typeKey, []);
  for (const file of dmFiles) {
    const rel = relativePosix(root, file);
    const text = fs.readFileSync(file, "utf8");
    if (!text.includes("/")) continue;
    const lines = text.split(/\r?\n/);
    let currentType = null;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.charCodeAt(0) === 47) {
        const tokenMatch = /^\/[A-Za-z0-9_/]+/.exec(line);
        if (!tokenMatch) {
          currentType = null;
          continue;
        }
        const token = tokenMatch[0];
        const rest = line.slice(token.length);
        const boundary = rest === "" || rest.startsWith("{") || rest.startsWith("//") || /^\s+/.test(rest);
        const isTypeDefinition =
          boundary &&
          !token.includes("/proc/") &&
          !token.includes("/var/") &&
          !token.includes("/verb/");
        currentType = isTypeDefinition ? token : null;
        if (boundary && knownTypes.has(token)) addLocation(typeLocations, token, rel, i + 1);
        if (token.startsWith("/proc/") && rest.startsWith("(")) {
          const procName = token.slice("/proc/".length);
          if (globalProcNames.has(procName)) addLocation(procLocations, procName, rel, i + 1);
        }
        continue;
      }
      if (!currentType) continue;
      if (line.length === 0) continue;
      const indent = (/^[ \t]*/.exec(line)[0] || "").replace(/\t/g, "    ").length;
      if (indent === 0) {
        if (line.startsWith("//") || line.startsWith("#")) continue;
        currentType = null;
        continue;
      }
      if (indent > 4) continue;
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("//")) continue;
      let match = /^icon\s*=\s*('(?:[^'\\]|\\.)*'|null)\s*(?:\/\/.*)?$/.exec(trimmed);
      if (match) {
        setTypeVar(typeVars, currentType, "icon", decodeDmString(match[1]));
        continue;
      }
      match = /^icon_state\s*=\s*("(?:[^"\\]|\\.)*"|null)\s*(?:\/\/.*)?$/.exec(trimmed);
      if (match) {
        setTypeVar(typeVars, currentType, "icon_state", decodeDmString(match[1]));
        continue;
      }
      match = /^base_icon_state\s*=\s*("(?:[^"\\]|\\.)*"|null)\s*(?:\/\/.*)?$/.exec(trimmed);
      if (match) setTypeVar(typeVars, currentType, "base_icon_state", decodeDmString(match[1]));
    }
  }
  for (const [typeKey, procName] of pseudoProcNameByTypeKey) {
    typeLocations.set(typeKey, procLocations.get(procName) || []);
  }
  let locatedTypes = 0;
  for (const [typeKey, locs] of typeLocations) {
    if (!typeKey.startsWith("tgui:") && locs.length > 0) locatedTypes++;
  }
  console.log(
    `[workbench] ${dmFiles.length} .dm files, ${typeLocations.size - [...typeLocations.keys()].filter((k) => k.startsWith("tgui:")).length} DM/global types, ${locatedTypes} located`,
  );

  // ------------------------------------------------------------------
  // 3. TGUI component -> file resolution
  // ------------------------------------------------------------------
  const tguiRoot = path.join(root, "tgui", "packages", "tgui");
  const tguiFilePaths = walkFiles(tguiRoot, (name) => /\.(tsx?|jsx?)$/.test(name)).sort();
  const tguiFiles = tguiFilePaths.map((file) => relativePosix(root, file));
  const tguiByRel = new Map();
  const tguiByBase = new Map();
  for (const full of tguiFilePaths) {
    const rel = relativePosix(root, full);
    const sub = toPosix(path.relative(tguiRoot, full)).replace(/\.(tsx?|jsx?)$/, "");
    const base = sub.split("/").pop();
    if (!tguiByRel.has(sub)) tguiByRel.set(sub, []);
    tguiByRel.get(sub).push(rel);
    if (!tguiByBase.has(base)) tguiByBase.set(base, []);
    tguiByBase.get(base).push(rel);
  }
  const tguiComponentCache = new Map();
  const tguiTextCache = new Map();
  const resolveComponent = (comp) => {
    if (tguiComponentCache.has(comp)) return tguiComponentCache.get(comp);
    const files = resolveTguiCandidates(comp, tguiByRel, tguiByBase);
    tguiComponentCache.set(comp, files);
    if (!typeLocations.has(`tgui:${comp}`)) typeLocations.set(`tgui:${comp}`, []);
    const locs = typeLocations.get(`tgui:${comp}`);
    for (const file of files) {
      if (!locs.some(([f]) => f === file)) locs.push([file, 0]);
    }
    return files;
  };
  for (const english of tguiEnglishScopes.keys()) {
    for (const comp of tguiEnglishScopes.get(english)) resolveComponent(comp);
  }
  const getTguiText = (file) => {
    if (!tguiTextCache.has(file)) {
      const full = path.join(root, file);
      tguiTextCache.set(file, fs.existsSync(full) ? fs.readFileSync(full, "utf8") : "");
    }
    return tguiTextCache.get(file);
  };
  const findTguiExactLocation = (english, comps) => {
    if (english.length < 2 || english.includes("\n")) return null;
    let fallback = null;
    let checkedComponents = 0;
    for (const comp of comps) {
      if (checkedComponents >= 20) break;
      checkedComponents++;
      const files = resolveComponent(comp).slice(0, 6);
      for (const file of files) {
        if (!fallback) fallback = { file, line: 0 };
        const text = getTguiText(file);
        let index = text.indexOf(english);
        if (index < 0) {
          const trimmed = english.trim();
          if (trimmed !== english && trimmed.length >= 2) index = text.indexOf(trimmed);
        }
        if (index >= 0) {
          let line = 1;
          for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++;
          return { file, line };
        }
      }
    }
    return fallback;
  };

  // ------------------------------------------------------------------
  // 4. Load catalogs, build intermediate entries
  // ------------------------------------------------------------------
  console.log("[workbench] loading translation catalogs...");
  const allEnFiles = fs.readdirSync(enDir).filter((name) => name.endsWith(".json")).sort();
  const preferred = new Map(PREFERRED_NAMESPACES.map((ns, index) => [ns, index]));
  const orderedFiles = allEnFiles
    .map((file) => ({ file, ns: file.slice(0, -5) }))
    .sort((a, b) => {
      const ai = preferred.has(a.ns) ? preferred.get(a.ns) : 10_000;
      const bi = preferred.has(b.ns) ? preferred.get(b.ns) : 10_000;
      return ai - bi || a.ns.localeCompare(b.ns);
    });

  const namespaces = [];
  const entries = [];
  const nsFileLines = new Map();
  let totalEnBytes = 0;
  let totalZhBytes = 0;
  let extraZhKeys = 0;
  let missingZhFiles = 0;

  for (const { ns } of orderedFiles) {
    const enPath = path.join(enDir, `${ns}.json`);
    const zhPath = path.join(zhDir, `${ns}.json`);
    const enText = fs.readFileSync(enPath, "utf8");
    totalEnBytes += Buffer.byteLength(enText);
    const zhExists = fs.existsSync(zhPath);
    const zhText = zhExists ? fs.readFileSync(zhPath, "utf8") : "";
    if (zhExists) totalZhBytes += Buffer.byteLength(zhText);
    else missingZhFiles++;
    const enObj = parseJsonText(enText, enPath);
    const zhObj = zhExists ? parseJsonText(zhText, zhPath) : {};
    const enLines = lineMapFromJsonSource(enText);
    const zhLines = zhExists ? lineMapFromJsonSource(zhText) : new Map();
    const nsId = namespaces.length;
    const namespaceRecord = {
      id: nsId,
      key: ns,
      label: ns,
      enFile: `strings/i18n/en/${ns}.json`,
      zhFile: `strings/i18n/zh-Hans/${ns}.json`,
      count: 0,
      translated: 0,
      untranslated: 0,
      sameAsEn: 0,
    };
    namespaces.push(namespaceRecord);
    nsFileLines.set(ns, { enLines, zhLines });

    for (const key of Object.keys(enObj)) {
      const en = String(enObj[key]);
      const hasZh = Object.prototype.hasOwnProperty.call(zhObj, key);
      const zh = hasZh ? String(zhObj[key]) : "";
      const untranslated = !hasZh || zh === "";
      const sameAsEn = !untranslated && zh === en;
      namespaceRecord.count++;
      if (untranslated) namespaceRecord.untranslated++;
      else namespaceRecord.translated++;
      if (sameAsEn) namespaceRecord.sameAsEn++;
      entries.push({
        key,
        en,
        zh,
        nsId,
        nsKey: ns,
        zhLine: untranslated ? 0 : zhLines.get(key) || 0,
        enLine: enLines.get(key) || 0,
        untranslated,
        sameAsEn,
        rawScopes: scopesByKey.get(key) || [],
        tguiComps: [],
        scopePairs: [],
        typeKeys: [],
        catKey: "system",
        source: null,
        approxSource: false,
      });
    }
    for (const key of Object.keys(zhObj)) {
      if (!Object.prototype.hasOwnProperty.call(enObj, key)) extraZhKeys++;
    }
  }
  console.log(
    `[workbench] ${entries.length} entries in ${namespaces.length} namespaces (${(totalEnBytes / 1024 / 1024).toFixed(1)} MiB en, ${(totalZhBytes / 1024 / 1024).toFixed(1)} MiB zh)`,
  );

  // Cross-catalog lookup: the same English label may exist in a DM catalog
  // with source scopes while also being merged into the TGUI catalog (DM
  // labels merged via tgui-catalog.mjs).
  const dmEnglishScopes = new Map();
  for (const entry of entries) {
    if (entry.nsKey === "tgui" || entry.rawScopes.length === 0) continue;
    if (!dmEnglishScopes.has(entry.en)) dmEnglishScopes.set(entry.en, new Map());
    const map = dmEnglishScopes.get(entry.en);
    for (const scope of entry.rawScopes) {
      map.set(`${scope.typeKey}\u0000${scope.suffix}`, scope);
    }
  }

  // Assign scopes to entries.  TGUI component scopes win; otherwise try the
  // DM label cross-map for TGUI entries.
  for (const entry of entries) {
    if (entry.nsKey === "tgui") {
      const comps = tguiEnglishScopes.get(entry.en);
      if (comps && comps.size > 0) {
        entry.tguiComps = [...comps];
        entry.scopePairs = entry.tguiComps.map((comp) => ({ typeKey: `tgui:${comp}`, suffix: "" }));
      } else {
        const dm = dmEnglishScopes.get(entry.en);
        if (dm) entry.scopePairs = [...dm.values()];
      }
    } else {
      entry.scopePairs = entry.rawScopes;
    }
    entry.typeKeys = [...new Set(entry.scopePairs.map((scope) => scope.typeKey))];

    // Primary source location.
    if (entry.nsKey === "tgui" && entry.tguiComps.length > 0) {
      // The TGUI component files are the authoritative source for these.
      const exact = findTguiExactLocation(entry.en, entry.tguiComps);
      if (exact) entry.source = exact;
      else {
        const firstFile = resolveComponent(entry.tguiComps[0])[0];
        if (firstFile) entry.source = { file: firstFile, line: 0 };
      }
    } else {
      for (const scope of entry.scopePairs) {
        const locs = typeLocations.get(scope.typeKey);
        if (locs && locs.length > 0) {
          entry.source = { file: locs[0][0], line: locs[0][1] };
          break;
        }
      }
    }

    entry.catKey = categorize(entry, entry.nsKey, entry.typeKeys);
  }

  // ------------------------------------------------------------------
  // 5. Fallback TGUI text scan for entries still without a source file
  // ------------------------------------------------------------------
  if (scanTgui) {
    console.log("[workbench] scanning TGUI sources for unmatched entries...");
    const patterns = [];
    const patternEntries = [];
    for (const entry of entries) {
      if (entry.nsKey !== "tgui" || entry.source) continue;
      if (entry.en.length < 2 || entry.en.length > 200 || entry.en.includes("\n")) continue;
      patterns.push(entry.en);
      patternEntries.push(entry);
    }
    const matched = new Array(patterns.length).fill(null);
    scanAhoCorasick(patterns, tguiFiles, root, (patternId, file, line) => {
      if (!matched[patternId]) matched[patternId] = { file, line };
    });
    let filled = 0;
    for (let i = 0; i < patterns.length; i++) {
      if (!matched[i]) continue;
      patternEntries[i].source = matched[i];
      patternEntries[i].approxSource = true;
      filled++;
    }
    console.log(`[workbench] TGUI text scan matched ${filled} / ${patterns.length} remaining entries`);
  }

  // ------------------------------------------------------------------
  // 6. Static item icons: resolve type icon vars and extract DMI frames
  // ------------------------------------------------------------------
  const iconNamespaces = new Set(["obj", "mob", "area", "turf"]);
  const typeSpriteKey = new Map();
  const spriteBuffers = new Map();
  let dmiFilesFound = 0;
  if (iconsEnabled) {
    console.log("[workbench] resolving static item icons...");
    const dmiByLower = new Map();
    for (const full of walkFiles(root, (name) => name.toLowerCase().endsWith(".dmi")).sort()) {
      const rel = relativePosix(root, full);
      dmiByLower.set(rel.toLowerCase(), rel);
    }
    dmiFilesFound = dmiByLower.size;
    const candidateTypes = new Set();
    const isProcEntry = (entry) => {
      const first = entry.scopePairs[0];
      return !first || first.suffix.endsWith("()");
    };
    for (const entry of entries) {
      if (!iconNamespaces.has(entry.nsKey) || isProcEntry(entry)) continue;
      for (const scope of entry.scopePairs) {
        if (scope.typeKey.startsWith("/")) candidateTypes.add(scope.typeKey);
      }
    }
    const resolveTypeVar = (type, name) => {
      let current = type;
      while (current && current !== "/") {
        const record = typeVars.get(current);
        if (record && Object.prototype.hasOwnProperty.call(record, name)) return record[name];
        const slash = current.lastIndexOf("/");
        if (slash <= 0) break;
        current = current.slice(0, slash);
      }
      return undefined;
    };
    const byIcon = new Map();
    for (const type of candidateTypes) {
      const iconRaw = resolveTypeVar(type, "icon");
      if (typeof iconRaw !== "string" || !iconRaw || iconRaw.includes("[")) continue;
      const iconPath = iconRaw.replace(/\\/g, "/");
      const actualIcon = dmiByLower.get(iconPath.toLowerCase());
      if (!actualIcon) continue;
      const candidates = [];
      for (const name of ["icon_state", "base_icon_state"]) {
        const value = resolveTypeVar(type, name);
        if (typeof value === "string" && !value.includes("[") && !candidates.includes(value)) candidates.push(value);
      }
      if (!candidates.includes("")) candidates.push("");
      if (!byIcon.has(actualIcon)) byIcon.set(actualIcon, new Map());
      byIcon.get(actualIcon).set(type, candidates);
    }
    let decodedFiles = 0;
    for (const [icon, typeMap] of byIcon) {
      let parsed;
      let info;
      let image;
      try {
        parsed = parseDmi(fs.readFileSync(path.join(root, icon)));
        info = dmiStates(parsed);
        if (!info) continue;
        image = decodeDmiImage(parsed);
        decodedFiles++;
      } catch (error) {
        console.warn(`[workbench] skip icon ${icon}: ${error.message}`);
        continue;
      }
      const statesToBuffers = new Map();
      for (const [type, candidates] of typeMap) {
        let chosen = null;
        for (const state of candidates) {
          if (info.states.has(state)) {
            chosen = state;
            break;
          }
        }
        if (chosen === null) continue;
        const key = `${icon}\u0000${chosen}`;
        if (!spriteBuffers.has(key)) {
          if (!statesToBuffers.has(chosen)) {
            const state = info.states.get(chosen);
            const x = (state.index % info.cols) * info.cellWidth;
            const y = Math.floor(state.index / info.cols) * info.cellHeight;
            const cell = cropRgba(image, x, y, info.cellWidth, info.cellHeight);
            statesToBuffers.set(chosen, encodePng(info.cellWidth, info.cellHeight, cell));
          }
          spriteBuffers.set(key, statesToBuffers.get(chosen));
        }
        typeSpriteKey.set(type, key);
      }
    }
    for (const entry of entries) {
      if (!iconNamespaces.has(entry.nsKey) || isProcEntry(entry)) continue;
      for (const scope of entry.scopePairs) {
        const key = typeSpriteKey.get(scope.typeKey);
        if (key) {
          entry.spriteKey = key;
          break;
        }
      }
    }
    console.log(
      `[workbench] DMI files=${dmiByLower.size}, candidate types=${candidateTypes.size}, decoded=${decodedFiles}, sprite frames=${spriteBuffers.size}`,
    );
    if (requireIcons && spriteBuffers.size === 0) {
      throw new Error("未提取到任何静态图标：请确认 checkout 包含 *.dmi 文件（--require-icons）");
    }
  } else if (requireIcons) {
    throw new Error("--require-icons 不能与 --no-icons 同时使用");
  }

  const spriteKeys = [...spriteBuffers.keys()].sort();
  const spriteIdByKey = new Map(spriteKeys.map((key, index) => [key, index]));
  const spriteUrls = spriteKeys.map((key) => {
    const hash = createHash("sha1").update(key).digest("hex").slice(0, 20);
    return `sprites/${hash.slice(0, 2)}/${hash}.png`;
  });

  // ------------------------------------------------------------------
  // 7. Build type/suffix dictionaries and compact entries
  // ------------------------------------------------------------------
  const referencedTypeKeys = new Set();
  const suffixSet = new Set([""]);
  for (const entry of entries) {
    for (const scope of entry.scopePairs) {
      referencedTypeKeys.add(scope.typeKey);
      suffixSet.add(scope.suffix);
    }
  }
  const typeKeys = [...referencedTypeKeys].sort();
  const typeIdByKey = new Map(typeKeys.map((key, index) => [key, index]));
  const suffixKeys = [...suffixSet].sort((a, b) => (a === "" ? -1 : b === "" ? 1 : a.localeCompare(b)));
  const suffixIdByKey = new Map(suffixKeys.map((key, index) => [key, index]));

  const fileSet = new Set();
  for (const namespace of namespaces) {
    fileSet.add(namespace.enFile);
    fileSet.add(namespace.zhFile);
  }
  for (const typeKey of typeKeys) {
    for (const [file] of typeLocations.get(typeKey) || []) fileSet.add(file);
  }
  for (const entry of entries) {
    if (entry.source) fileSet.add(entry.source.file);
  }
  const fileKeys = [...fileSet].sort();
  const fileIdByPath = new Map(fileKeys.map((file, index) => [file, index]));
  const types = typeKeys.map((typeKey) => {
    const locs = (typeLocations.get(typeKey) || []).map(([file, line]) => [fileIdByPath.get(file), line]);
    return [typeKey, locs];
  });
  const categories = CATEGORY_DEFS.map((def, index) => ({ id: index, ...def, count: 0 }));
  const categoryIdByKey = new Map(CATEGORY_DEFS.map((def, index) => [def.key, index]));

  let translated = 0;
  let untranslatedCount = 0;
  let sameAsEnCount = 0;
  let hasSourceCount = 0;
  let approximateSourceCount = 0;
  let entriesWithSprites = 0;
  const compactEntries = [];

  for (const entry of entries) {
    const scopes = [];
    for (const scope of entry.scopePairs) {
      const typeId = typeIdByKey.get(scope.typeKey);
      const suffixId = suffixIdByKey.get(scope.suffix);
      if (typeId === undefined || suffixId === undefined) continue;
      scopes.push(typeId, suffixId);
    }
    const categoryId = categoryIdByKey.get(entry.catKey) ?? categoryIdByKey.get("system");
    categories[categoryId].count++;
    let flags = 0;
    if (entry.untranslated) {
      flags |= 1;
      untranslatedCount++;
    } else {
      translated++;
    }
    if (entry.sameAsEn) {
      flags |= 2;
      sameAsEnCount++;
    }
    let fileId = -1;
    let line = 0;
    if (entry.source && fileIdByPath.has(entry.source.file)) {
      fileId = fileIdByPath.get(entry.source.file);
      line = entry.source.line || 0;
      flags |= 4;
      hasSourceCount++;
      if (entry.approxSource) {
        flags |= 8;
        approximateSourceCount++;
      }
    }
    let spriteId = -1;
    if (entry.spriteKey) {
      const found = spriteIdByKey.get(entry.spriteKey);
      if (found !== undefined) {
        spriteId = found;
        entriesWithSprites++;
      }
    }
    const namespace = namespaces[entry.nsId];
    compactEntries.push([
      entry.key,
      entry.en,
      entry.zh,
      entry.nsId,
      categoryId,
      scopes.length ? scopes : null,
      entry.zhLine,
      entry.enLine,
      fileId,
      line,
      flags,
      spriteId,
    ]);
    void namespace;
  }

  // ------------------------------------------------------------------
  // 7. Chunk entries and write output
  // ------------------------------------------------------------------
  console.log("[workbench] writing output...");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  fs.cpSync(siteDir, outDir, { recursive: true });
  for (let index = 0; index < spriteKeys.length; index++) {
    const target = path.join(outDir, spriteUrls[index]);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, spriteBuffers.get(spriteKeys[index]));
  }
  const dataDir = path.join(outDir, "data");
  fs.mkdirSync(dataDir, { recursive: true });

  const chunks = [];
  let current = [];
  let currentChars = 0;
  const flushChunk = () => {
    if (current.length === 0) return;
    chunks.push(current);
    current = [];
    currentChars = 0;
  };
  for (const entry of compactEntries) {
    const serialized = JSON.stringify(entry);
    if (current.length > 0 && currentChars + serialized.length > chunkChars) flushChunk();
    current.push(entry);
    currentChars += serialized.length + 1;
  }
  flushChunk();

  const chunkNames = [];
  let entriesJsonBytes = 0;
  chunks.forEach((chunk, index) => {
    const name = `entries-${String(index).padStart(3, "0")}.json`;
    const text = JSON.stringify(chunk);
    fs.writeFileSync(path.join(dataDir, name), text);
    entriesJsonBytes += Buffer.byteLength(text);
    chunkNames.push(name);
  });

  const dict = {
    files: fileKeys,
    types,
    suffixes: suffixKeys,
    kindLabels: KIND_LABELS,
    sprites: spriteUrls,
  };
  fs.writeFileSync(path.join(dataDir, "dict.json"), JSON.stringify(dict));

  const glossary = Object.keys(glossaryRaw)
    .sort((a, b) => a.localeCompare(b, "en"))
    .map((term) => {
      const zh = String(glossaryRaw[term] ?? "");
      return [term, zh, term === zh];
    });
  fs.writeFileSync(path.join(dataDir, "glossary.json"), JSON.stringify(glossary));

  const tguiTypeCount = typeKeys.filter((key) => key.startsWith("tgui:")).length;
  const tguiLocatedTypes = typeKeys.filter(
    (key) => key.startsWith("tgui:") && (typeLocations.get(key) || []).length > 0,
  ).length;
  const generatedAt = new Date().toISOString();
  const buildId = `${String(commit).slice(0, 12)}-${Date.now().toString(36)}`;
  const stats = {
    entries: compactEntries.length,
    translated,
    untranslated: untranslatedCount,
    sameAsEn: sameAsEnCount,
    hasSource: hasSourceCount,
    approximateSource: approximateSourceCount,
    namespaces: namespaces.length,
    categories: categories.length,
    glossary: glossary.length,
    glossaryKeepEnglish: glossary.filter((item) => item[2]).length,
    files: fileKeys.length,
    types: typeKeys.length,
    dmTypes: typeKeys.filter((key) => !key.startsWith("tgui:")).length,
    dmTypesLocated: typeKeys.filter(
      (key) => !key.startsWith("tgui:") && (typeLocations.get(key) || []).length > 0,
    ).length,
    tguiTypes: tguiTypeCount,
    tguiTypesLocated: tguiLocatedTypes,
    dmFiles: dmFiles.length,
    tguiFiles: tguiFiles.length,
    entriesJsonBytes,
    enBytes: totalEnBytes,
    zhBytes: totalZhBytes,
    missingZhFiles,
    extraZhKeys,
    chunks: chunks.length,
    sprites: spriteKeys.length,
    entriesWithSprites,
    spriteIconFiles: new Set(spriteKeys.map((key) => key.split("\u0000")[0])).size,
    spriteBytes: [...spriteBuffers.values()].reduce((sum, buffer) => sum + buffer.length, 0),
    dmiFiles: dmiFilesFound,
  };
  const manifest = {
    schema: 1,
    buildId,
    generatedAt,
    commit: String(commit),
    repo,
    ref,
    stats,
    namespaces,
    categories,
    chunks: chunkNames,
    dict: "dict.json",
    glossary: "glossary.json",
    pageSize: 48,
    glossaryPageSize: 60,
  };
  fs.writeFileSync(path.join(dataDir, "manifest.json"), JSON.stringify(manifest));

  console.log(
    `[workbench] wrote ${compactEntries.length} entries in ${chunkNames.length} chunks (${(entriesJsonBytes / 1024 / 1024).toFixed(1)} MiB JSON); ` +
      `${hasSourceCount} with source (${approximateSourceCount} approximate); ${types.length} types (${stats.dmTypesLocated}/${stats.dmTypes} DM located, ${tguiLocatedTypes}/${tguiTypeCount} TGUI located); ` +
      `${entriesWithSprites} entries with static icons (${spriteKeys.length} frames, ${stats.spriteIconFiles} DMI files)`,
  );
  console.log(`[workbench] output: ${outDir}`);
  console.log(`[workbench] stats: ${JSON.stringify({ ...stats, enBytes: undefined, zhBytes: undefined })}`);
}

try {
  main();
} catch (error) {
  console.error(`[workbench] ERROR: ${error.stack || error}`);
  process.exitCode = 1;
}
