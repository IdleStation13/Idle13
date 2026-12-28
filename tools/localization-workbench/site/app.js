(() => {
  "use strict";

  const FLAG_UNTRANSLATED = 1;
  const FLAG_SAME_AS_EN = 2;
  const FLAG_HAS_SOURCE = 4;
  const FLAG_APPROX_SOURCE = 8;

  const DEFAULT_STATE = {
    tab: "entries",
    q: "",
    cat: "all",
    ns: "all",
    kind: "all",
    status: "all",
    sort: "default",
    page: 1,
    entry: null,
    gq: "",
    gpage: 1,
  };

  const VALID_TABS = new Set(["entries", "glossary", "about"]);
  const VALID_CATS = new Set(["all"]);
  const VALID_NS = new Set(["all"]);
  const VALID_KINDS = new Set(["all", "name", "desc", "proper", "proc", "other", "none"]);
  const VALID_STATUS = new Set(["all", "translated", "untranslated", "same", "source", "nosource"]);
  const VALID_SORTS = new Set(["default", "en", "zh", "source"]);

  const state = { ...DEFAULT_STATE };
  const $ = (id) => document.getElementById(id);

  let manifest = null;
  let dict = null;
  let glossary = [];
  let glossarySearch = [];
  let entries = [];
  let hays = [];
  let idToIndex = new Map();
  let namespaces = [];
  let categories = [];
  let pageSize = 48;
  let glossaryPageSize = 60;
  let currentFiltered = [];
  let currentFilterKey = "";
  let orderCache = new Map();
  let renderTimer = null;
  let toastTimer = null;
  let activeDetailIndex = -1;
  let initialEntryId = null;

  const els = {
    loading: $("loading"),
    loadingTitle: $("loading-title"),
    loadingText: $("loading-text"),
    loadingBar: $("loading-bar-fill"),
    content: $("content"),
    stats: $("stats"),
    tabs: $("tabs"),
    entriesView: $("view-entries"),
    glossaryView: $("view-glossary"),
    aboutView: $("view-about"),
    searchInput: $("search-input"),
    glossaryInput: $("glossary-input"),
    categoryChips: $("category-chips"),
    nsFilter: $("ns-filter"),
    kindFilter: $("kind-filter"),
    statusFilter: $("status-filter"),
    sortFilter: $("sort-filter"),
    resultSummary: $("result-summary"),
    pagerTop: $("pager-top"),
    pagerBottom: $("pager-bottom"),
    grid: $("entry-grid"),
    emptyState: $("empty-state"),
    glossarySummary: $("glossary-summary"),
    glossaryPagerTop: $("glossary-pager-top"),
    glossaryPagerBottom: $("glossary-pager-bottom"),
    glossaryBody: $("glossary-body"),
    aboutBody: $("about-body"),
    detail: $("detail-dialog"),
    detailEyebrow: $("detail-eyebrow"),
    detailTitle: $("detail-title"),
    detailBody: $("detail-body"),
    detailClose: $("detail-close"),
    toast: $("toast"),
    footerInfo: $("footer-info"),
    repoLink: $("repo-link"),
  };

  // ------------------------------------------------------------------
  // Small helpers
  // ------------------------------------------------------------------
  const ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);
  }
  function tick() {
    return new Promise((resolve) => setTimeout(resolve, 0));
  }
  function debounceRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(() => render(), 170);
  }
  function parseTokens(query) {
    const tokens = [];
    const text = String(query || "").trim();
    if (!text) return tokens;
    const re = /"([^"]+)"|(\S+)/g;
    let match;
    while ((match = re.exec(text)) !== null) {
      const token = (match[1] || match[2] || "").toLowerCase();
      if (token) tokens.push(token);
    }
    return tokens;
  }
  function highlight(text, tokens) {
    const value = String(text ?? "");
    if (!tokens || tokens.length === 0 || !value) return esc(value);
    const lower = value.toLowerCase();
    const ranges = [];
    for (const token of tokens) {
      if (!token) continue;
      let from = 0;
      while (from <= lower.length) {
        const index = lower.indexOf(token, from);
        if (index < 0) break;
        ranges.push([index, index + token.length]);
        from = index + Math.max(1, token.length);
      }
    }
    if (ranges.length === 0) return esc(value);
    ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const merged = [];
    for (const range of ranges) {
      const last = merged[merged.length - 1];
      if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
      else merged.push([...range]);
    }
    let out = "";
    let cursor = 0;
    for (const [start, end] of merged) {
      out += esc(value.slice(cursor, start));
      out += `<mark>${esc(value.slice(start, end))}</mark>`;
      cursor = end;
    }
    out += esc(value.slice(cursor));
    return out;
  }
  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 1800);
  }
  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "readonly");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    if (!ok) throw new Error("copy failed");
  }
  function setLoading(text, ratio) {
    els.loadingText.textContent = text;
    els.loadingBar.style.width = `${Math.max(0, Math.min(100, ratio))}%`;
  }
  async function fetchJson(url) {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}：${url}`);
    return response.json();
  }

  // ------------------------------------------------------------------
  // URL state
  // ------------------------------------------------------------------
  function readUrlState() {
    const params = new URLSearchParams(location.search);
    const stateFromUrl = { ...DEFAULT_STATE };
    const tab = params.get("tab");
    if (tab && VALID_TABS.has(tab)) stateFromUrl.tab = tab;
    for (const key of ["q", "gq"]) {
      const value = params.get(key);
      if (value) stateFromUrl[key] = value;
    }
    for (const key of ["cat", "ns", "kind", "status", "sort"]) {
      const value = params.get(key);
      if (value) stateFromUrl[key] = value;
    }
    for (const key of ["page", "gpage"]) {
      const value = Number(params.get(key));
      if (Number.isInteger(value) && value > 0) stateFromUrl[key] = value;
    }
    const entry = params.get("entry");
    if (entry) stateFromUrl.entry = entry;
    return stateFromUrl;
  }
  function sanitizeState() {
    if (!VALID_TABS.has(state.tab)) state.tab = "entries";
    if (!VALID_CATS.has(state.cat)) state.cat = "all";
    if (!VALID_NS.has(state.ns)) state.ns = "all";
    if (!VALID_KINDS.has(state.kind)) state.kind = "all";
    if (!VALID_STATUS.has(state.status)) state.status = "all";
    if (!VALID_SORTS.has(state.sort)) state.sort = "default";
    if (!Number.isInteger(state.page) || state.page < 1) state.page = 1;
    if (!Number.isInteger(state.gpage) || state.gpage < 1) state.gpage = 1;
    if (state.entry) state.tab = "entries";
  }
  function updateUrl() {
    const params = new URLSearchParams();
    if (state.tab !== "entries") params.set("tab", state.tab);
    if (state.q) params.set("q", state.q);
    if (state.cat !== "all") params.set("cat", state.cat);
    if (state.ns !== "all") params.set("ns", state.ns);
    if (state.kind !== "all") params.set("kind", state.kind);
    if (state.status !== "all") params.set("status", state.status);
    if (state.sort !== "default") params.set("sort", state.sort);
    if (state.page > 1) params.set("page", String(state.page));
    if (state.tab === "entries" && state.entry) params.set("entry", state.entry);
    if (state.tab === "glossary") {
      if (state.gq) params.set("gq", state.gq);
      if (state.gpage > 1) params.set("gpage", String(state.gpage));
    }
    const query = params.toString();
    const url = `${location.pathname}${query ? `?${query}` : ""}${location.hash}`;
    history.replaceState(null, "", url);
  }
  function syncControls() {
    if (!manifest) return;
    if (els.searchInput.value !== state.q) els.searchInput.value = state.q;
    if (els.glossaryInput.value !== state.gq) els.glossaryInput.value = state.gq;
    els.nsFilter.value = state.ns;
    els.kindFilter.value = state.kind;
    els.statusFilter.value = state.status;
    els.sortFilter.value = state.sort;
    for (const button of els.tabs.querySelectorAll(".tab")) {
      button.classList.toggle("active", button.dataset.tab === state.tab);
    }
    for (const chip of els.categoryChips.querySelectorAll(".chip")) {
      chip.classList.toggle("active", chip.dataset.cat === state.cat);
    }
  }

  // ------------------------------------------------------------------
  // Load and index
  // ------------------------------------------------------------------
  async function load() {
    Object.assign(state, readUrlState());
    try {
      setLoading("读取数据清单……", 5);
      manifest = await fetchJson("data/manifest.json");
      namespaces = manifest.namespaces || [];
      categories = manifest.categories || [];
      pageSize = manifest.pageSize || 48;
      glossaryPageSize = manifest.glossaryPageSize || 60;
      initialEntryId = state.entry;
      for (const ns of namespaces) VALID_NS.add(ns.key);
      for (const cat of categories) VALID_CATS.add(cat.key);
      sanitizeState();

      const version = encodeURIComponent(manifest.buildId || Date.now());
      setLoading("读取字典与术语表……", 14);
      const [dictData, glossaryData] = await Promise.all([
        fetchJson(`data/${manifest.dict}?v=${version}`),
        fetchJson(`data/${manifest.glossary}?v=${version}`),
      ]);
      dict = dictData;
      glossary = glossaryData;
      glossarySearch = glossary.map(([term, zh]) => `${term} ${zh}`.toLowerCase());

      setLoading("加载词条分片……", 20);
      let completed = 0;
      const totalChunks = manifest.chunks.length;
      const chunkArrays = await Promise.all(
        manifest.chunks.map(async (name) => {
          const chunk = await fetchJson(`data/${name}?v=${version}`);
          completed++;
          setLoading(
            `加载词条分片 ${completed} / ${totalChunks} · ${chunk.length.toLocaleString()} 条`,
            20 + (completed / totalChunks) * 60,
          );
          return chunk;
        }),
      );
      entries = chunkArrays.flat();
      setLoading("构建搜索索引……", 84);
      await tick();
      buildSearchData();
      setLoading("渲染界面……", 96);
      await tick();

      initUi();
      syncControls();
      setLoading("完成", 100);
      els.loading.classList.remove("error");
      els.loading.hidden = true;
      els.content.hidden = false;
      render();
      if (state.entry) {
        const index = idToIndex.get(state.entry);
        if (index !== undefined) {
          openDetail(index, { updateUrl: false });
        } else {
          state.entry = null;
          updateUrl();
        }
      }
    } catch (error) {
      console.error(error);
      els.loading.classList.add("error");
      els.loadingTitle.textContent = "加载失败";
      els.loadingText.textContent = String(error && error.message ? error.message : error);
      els.loadingBar.style.width = "0";
    }
  }

  function buildSearchData() {
    hays = new Array(entries.length);
    idToIndex = new Map();
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const ns = namespaces[entry[3]];
      const cat = categories[entry[4]];
      const parts = [entry[0], entry[1], entry[2], ns.key, cat.label, cat.key];
      const scopes = entry[5];
      if (scopes) {
        for (let j = 0; j < scopes.length; j += 2) {
          const type = dict.types[scopes[j]];
          if (type) {
            parts.push(type[0]);
            for (const location of type[1] || []) {
              parts.push(dict.files[location[0]]);
            }
          }
          parts.push(dict.suffixes[scopes[j + 1]] || "");
        }
      }
      if (entry[8] >= 0) parts.push(dict.files[entry[8]]);
      hays[i] = parts.join("\u001f").toLowerCase();
      idToIndex.set(`${ns.key}:${entry[0]}`, i);
    }
  }

  // ------------------------------------------------------------------
  // Entry helpers
  // ------------------------------------------------------------------
  function kindKeyOf(entry) {
    const scopes = entry[5];
    if (!scopes || scopes.length === 0) return "none";
    const suffix = dict.suffixes[scopes[1]] || "";
    if (suffix === "name") return "name";
    if (suffix === "desc") return "desc";
    if (suffix === "proper_name") return "proper";
    if (suffix.endsWith("()")) return "proc";
    if (suffix === "") return "none";
    return "other";
  }
  function kindLabelOf(entry) {
    const kind = kindKeyOf(entry);
    if (kind === "none") return "";
    if (kind === "name") return "名称";
    if (kind === "desc") return "描述";
    if (kind === "proper") return "专名";
    if (kind === "proc") return "过程";
    if (kind === "other") {
      const scopes = entry[5];
      return dict.suffixes[scopes[1]] || "";
    }
    return kind;
  }
  function scopeSummary(entry) {
    const scopes = entry[5];
    if (!scopes || scopes.length === 0) return "";
    const names = [];
    for (let j = 0; j < scopes.length; j += 2) {
      const type = dict.types[scopes[j]];
      if (!type) continue;
      if (!names.includes(type[0])) names.push(type[0]);
    }
    if (names.length === 0) return "";
    return names.length > 1 ? `${names[0]}  +${names.length - 1}` : names[0];
  }
  function sourceText(entry) {
    if (entry[8] < 0) return "";
    const file = dict.files[entry[8]];
    return entry[9] > 0 ? `${file}:${entry[9]}` : file;
  }
  function spriteUrlOf(entry) {
    const spriteId = entry[11];
    if (spriteId === undefined || spriteId < 0) return "";
    const sprites = dict.sprites;
    return sprites && sprites[spriteId] ? sprites[spriteId] : "";
  }
  function badgesHtml(entry, extraClass = "") {
    const flags = entry[10];
    let out = "";
    if (flags & FLAG_UNTRANSLATED) out += '<span class="badge danger">未翻译</span>';
    if (flags & FLAG_SAME_AS_EN) out += '<span class="badge warn">= 英文</span>';
    if (flags & FLAG_APPROX_SOURCE) out += '<span class="badge approx">≈ 源码</span>';
    return out ? `<span class="badges ${extraClass}">${out}</span>` : "";
  }
  function entryIdOf(entry) {
    return `${namespaces[entry[3]].key}:${entry[0]}`;
  }

  // ------------------------------------------------------------------
  // UI construction
  // ------------------------------------------------------------------
  function initUi() {
    const stats = manifest.stats;
    els.repoLink.href = `https://github.com/${manifest.repo}`;
    const sourcePercent = stats.entries ? Math.round((stats.hasSource / stats.entries) * 100) : 0;
    const statCards = [
      [
        "索引词条",
        stats.entries.toLocaleString(),
        `${stats.namespaces} 个命名空间 · ${(stats.entriesWithSprites ?? 0).toLocaleString()} 条含图标`,
      ],
      [
        "已翻译 / 未翻译",
        `${stats.translated.toLocaleString()} / ${stats.untranslated.toLocaleString()}`,
        `与英文相同 ${stats.sameAsEn.toLocaleString()} 条`,
      ],
      ["规范术语", stats.glossary.toLocaleString(), `保留英文 ${stats.glossaryKeepEnglish.toLocaleString()} 条`],
      [
        "源码位置",
        `${stats.hasSource.toLocaleString()} · ${sourcePercent}%`,
        `DM 类型 ${stats.dmTypesLocated}/${stats.dmTypes} · TGUI ${stats.tguiTypesLocated}/${stats.tguiTypes}`,
      ],
    ];
    els.stats.innerHTML = statCards
      .map(
        ([label, value, sub]) =>
          `<div class="stat"><div class="stat-label">${esc(label)}</div><div class="stat-value">${esc(value)}</div><div class="stat-sub">${esc(sub)}</div></div>`,
      )
      .join("");

    const tabDefs = [
      ["entries", `翻译文本校对 (${stats.entries.toLocaleString()})`],
      ["glossary", `规范术语表 (${stats.glossary.toLocaleString()})`],
      ["about", "关于本页"],
    ];
    els.tabs.innerHTML = tabDefs
      .map(([key, label]) => `<button type="button" class="tab" data-tab="${key}">${esc(label)}</button>`)
      .join("");

    els.categoryChips.innerHTML = [
      `<button type="button" class="chip" data-cat="all">全部词条<span class="count">${stats.entries.toLocaleString()}</span></button>`,
      ...categories.map(
        (cat) =>
          `<button type="button" class="chip" data-cat="${esc(cat.key)}">${esc(cat.label)}<span class="count">${cat.count.toLocaleString()}</span></button>`,
      ),
    ].join("");

    els.nsFilter.innerHTML =
      `<option value="all">全部命名空间 (${stats.namespaces})</option>` +
      namespaces
        .map(
          (ns) =>
            `<option value="${esc(ns.key)}">${esc(ns.label)} · ${ns.count.toLocaleString()} 条${ns.untranslated ? ` · 未译 ${ns.untranslated.toLocaleString()}` : ""}</option>`,
        )
        .join("");

    // Event listeners (registered once).
    els.searchInput.addEventListener("input", () => {
      state.q = els.searchInput.value;
      state.page = 1;
      debounceRender();
    });
    els.searchInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        clearTimeout(renderTimer);
        render();
      }
    });
    els.glossaryInput.addEventListener("input", () => {
      state.gq = els.glossaryInput.value;
      state.gpage = 1;
      debounceRender();
    });
    for (const select of [els.nsFilter, els.kindFilter, els.statusFilter, els.sortFilter]) {
      select.addEventListener("change", () => {
        state.ns = els.nsFilter.value;
        state.kind = els.kindFilter.value;
        state.status = els.statusFilter.value;
        state.sort = els.sortFilter.value;
        state.page = 1;
        render();
      });
    }
    els.categoryChips.addEventListener("click", (event) => {
      const button = event.target.closest("[data-cat]");
      if (!button) return;
      state.cat = button.dataset.cat;
      state.page = 1;
      render();
    });
    els.tabs.addEventListener("click", (event) => {
      const button = event.target.closest("[data-tab]");
      if (!button) return;
      switchTab(button.dataset.tab);
    });
    for (const pager of [els.pagerTop, els.pagerBottom]) {
      pager.addEventListener("click", (event) => {
        const button = event.target.closest("[data-page]");
        if (!button || button.disabled) return;
        state.page = Number(button.dataset.page);
        render();
      });
    }
    for (const pager of [els.glossaryPagerTop, els.glossaryPagerBottom]) {
      pager.addEventListener("click", (event) => {
        const button = event.target.closest("[data-gpage]");
        if (!button || button.disabled) return;
        state.gpage = Number(button.dataset.gpage);
        render();
      });
    }
    els.grid.addEventListener("click", (event) => {
      const card = event.target.closest("[data-index]");
      if (!card) return;
      openDetail(Number(card.dataset.index));
    });
    els.grid.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const card = event.target.closest("[data-index]");
      if (!card) return;
      event.preventDefault();
      openDetail(Number(card.dataset.index));
    });
    els.glossaryBody.addEventListener("click", (event) => {
      const button = event.target.closest("[data-term]");
      if (!button) return;
      searchEntriesForTerm(button.dataset.term || "");
    });
    els.detailClose.addEventListener("click", () => closeDetail());
    els.detail.addEventListener("close", () => {
      const wasOpen = activeDetailIndex >= 0 || state.entry;
      activeDetailIndex = -1;
      if (state.entry) {
        state.entry = null;
        if (wasOpen) updateUrl();
      }
    });
    els.detail.addEventListener("click", (event) => {
      if (event.target === els.detail) closeDetail();
    });
    els.detailBody.addEventListener("click", onDetailClick);
    window.addEventListener("keydown", (event) => {
      if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const target = event.target;
        const tag = target && target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (target && target.isContentEditable)) return;
        if (els.detail.open) return;
        event.preventDefault();
        if (state.tab !== "entries") switchTab("entries");
        els.searchInput.focus();
        els.searchInput.select();
      }
    });
    els.footerInfo.textContent = `Idle Station 本地化校对台 · 构建于 ${formatTime(manifest.generatedAt)} · commit ${manifest.commit.slice(0, 12)}`;
  }

  function formatTime(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString("zh-CN", { hour12: false });
  }

  function switchTab(tab) {
    if (state.tab === tab) return;
    if (state.entry) {
      state.entry = null;
      if (els.detail.open) closeDetail();
    }
    state.tab = tab;
    syncControls();
    render();
  }

  function searchEntriesForTerm(term) {
    state.tab = "entries";
    state.q = term;
    state.cat = "all";
    state.ns = "all";
    state.kind = "all";
    state.status = "all";
    state.sort = "default";
    state.page = 1;
    state.entry = null;
    if (els.detail.open) closeDetail();
    syncControls();
    render();
  }

  // ------------------------------------------------------------------
  // Entry filtering and rendering
  // ------------------------------------------------------------------
  function compareStrings(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function getOrder(sort) {
    if (sort === "default") return null;
    if (orderCache.has(sort)) return orderCache.get(sort);
    const indices = entries.map((_, index) => index);
    if (sort === "source") {
      const keys = entries.map((entry) => {
        if (entry[8] < 0) return "\uffff";
        return `${dict.files[entry[8]]}\u0000${String(entry[9] || 0).padStart(6, "0")}`;
      });
      indices.sort((a, b) => compareStrings(keys[a], keys[b]) || a - b);
    } else {
      const field = sort === "en" ? 1 : 2;
      const keys = entries.map((entry) => String(entry[field] || "").toLowerCase());
      indices.sort((a, b) => compareStrings(keys[a], keys[b]) || a - b);
    }
    orderCache.set(sort, indices);
    return indices;
  }
  function computeFiltered() {
    const catId = state.cat === "all" ? -1 : categories.findIndex((cat) => cat.key === state.cat);
    const nsId = state.ns === "all" ? -1 : namespaces.findIndex((ns) => ns.key === state.ns);
    const tokens = parseTokens(state.q);
    const order = getOrder(state.sort);
    const result = [];
    const status = state.status;
    const visit = (index) => {
      const entry = entries[index];
      if (catId >= 0 && entry[4] !== catId) return;
      if (nsId >= 0 && entry[3] !== nsId) return;
      if (state.kind !== "all" && kindKeyOf(entry) !== state.kind) return;
      const flags = entry[10];
      if (status === "translated" && flags & FLAG_UNTRANSLATED) return;
      if (status === "untranslated" && !(flags & FLAG_UNTRANSLATED)) return;
      if (status === "same" && !(flags & FLAG_SAME_AS_EN)) return;
      if (status === "source" && !(flags & FLAG_HAS_SOURCE)) return;
      if (status === "nosource" && flags & FLAG_HAS_SOURCE) return;
      if (tokens.length > 0) {
        const hay = hays[index];
        for (const token of tokens) {
          if (!hay.includes(token)) return;
        }
      }
      result.push(index);
    };
    if (order) {
      for (const index of order) visit(index);
    } else {
      for (let index = 0; index < entries.length; index++) visit(index);
    }
    return result;
  }
  function filterKey() {
    return [state.q, state.cat, state.ns, state.kind, state.status, state.sort].join("\u001f");
  }
  function cardHtml(index, tokens) {
    const entry = entries[index];
    const ns = namespaces[entry[3]];
    const cat = categories[entry[4]];
    const kindLabel = kindLabelOf(entry);
    const typeLabel = scopeSummary(entry);
    const src = sourceText(entry);
    const spriteUrl = spriteUrlOf(entry);
    const zh = entry[10] & FLAG_UNTRANSLATED
      ? '<span class="missing">（未翻译）</span>'
      : highlight(entry[2], tokens);
    const sprite = spriteUrl
      ? `<div class="sprite has-sprite"><img src="./${esc(spriteUrl)}" alt="" loading="lazy" decoding="async"></div>`
      : `<div class="sprite cat-${esc(cat.key)}" aria-hidden="true">${esc(cat.code)}</div>`;
    return `<article class="card" data-index="${index}" tabindex="0" role="button" aria-label="查看词条 ${esc(entry[0])}">
      ${sprite}
      <div class="card-main">
        <div class="card-top">
          <span class="ns">${esc(ns.label)}</span>
          ${kindLabel ? `<span class="kind">${esc(kindLabel)}</span>` : ""}
          <span class="key">${highlight(entry[0], tokens)}</span>
          ${badgesHtml(entry)}
        </div>
        <div class="zh">${zh}</div>
        <div class="en">${highlight(entry[1], tokens)}</div>
        <div class="meta">
          ${typeLabel ? `<span class="type" title="${esc(typeLabel)}">${highlight(typeLabel, tokens)}</span>` : ""}
          ${src ? `<span class="src" title="${esc(src)}">源码 ${highlight(src, tokens)}</span>` : ""}
        </div>
      </div>
    </article>`;
  }
  function pagerHtml(kind, page, pageCount) {
    const attr = kind === "gpage" ? "data-gpage" : "data-page";
    const label = kind === "gpage" ? "gpage" : "page";
    return `<button type="button" ${attr}="${Math.max(1, page - 1)}" ${page <= 1 ? "disabled" : ""}>上一页</button>
      <span class="page-info">${page} / ${pageCount}</span>
      <button type="button" ${attr}="${Math.min(pageCount, page + 1)}" ${page >= pageCount ? "disabled" : ""}>下一页</button>`;
  }
  function renderEntries() {
    const mask = state.sort;
    const key = `${filterKey()}\u001e${mask}`;
    if (key !== currentFilterKey) {
      currentFiltered = computeFiltered();
      currentFilterKey = key;
    }
    const tokens = parseTokens(state.q);
    const total = currentFiltered.length;
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    if (state.page > pageCount) state.page = pageCount;
    if (state.page < 1) state.page = 1;
    const start = (state.page - 1) * pageSize;
    const slice = currentFiltered.slice(start, start + pageSize);
    const filterBits = [];
    if (state.q) filterBits.push(`搜索 “${esc(state.q)}”`);
    if (state.cat !== "all") filterBits.push(categories.find((cat) => cat.key === state.cat)?.label || state.cat);
    if (state.ns !== "all") filterBits.push(state.ns);
    els.resultSummary.innerHTML = `<strong>${total.toLocaleString()}</strong> 条匹配 · 共 ${entries.length.toLocaleString()} 条 · 第 ${state.page} / ${pageCount} 页${filterBits.length ? ` · ${filterBits.join(" · ")}` : ""}`;
    els.grid.innerHTML = slice.map((index) => cardHtml(index, tokens)).join("");
    els.emptyState.hidden = total !== 0;
    const pager = pagerHtml("page", state.page, pageCount);
    els.pagerTop.innerHTML = pager;
    els.pagerBottom.innerHTML = pager;
    els.pagerTop.hidden = total === 0;
    els.pagerBottom.hidden = total === 0;
  }

  function renderGlossary() {
    const tokens = parseTokens(state.gq);
    let matched = [];
    if (tokens.length === 0) {
      matched = glossary.map((_, index) => index);
    } else {
      for (let index = 0; index < glossary.length; index++) {
        const hay = glossarySearch[index];
        let ok = true;
        for (const token of tokens) {
          if (!hay.includes(token)) {
            ok = false;
            break;
          }
        }
        if (ok) matched.push(index);
      }
    }
    const total = matched.length;
    const pageCount = Math.max(1, Math.ceil(total / glossaryPageSize));
    if (state.gpage > pageCount) state.gpage = pageCount;
    if (state.gpage < 1) state.gpage = 1;
    const start = (state.gpage - 1) * glossaryPageSize;
    const slice = matched.slice(start, start + glossaryPageSize);
    els.glossarySummary.innerHTML = `<strong>${total.toLocaleString()}</strong> 条术语 · 第 ${state.gpage} / ${pageCount} 页${state.gq ? ` · 搜索 “${esc(state.gq)}”` : ""}`;
    els.glossaryBody.innerHTML = slice
      .map((index) => {
        const [term, zh, keepEnglish] = glossary[index];
        return `<tr>
          <td class="term">${highlight(term, tokens)}</td>
          <td class="zh">${highlight(zh, tokens)}</td>
          <td>${keepEnglish ? '<span class="badge warn">保留英文</span>' : ""}</td>
          <td class="actions"><button type="button" class="mini-btn" data-term="${esc(term)}">查词条</button></td>
        </tr>`;
      })
      .join("");
    const pager = pagerHtml("gpage", state.gpage, pageCount);
    els.glossaryPagerTop.innerHTML = pager;
    els.glossaryPagerBottom.innerHTML = pager;
  }

  function renderAbout() {
    const stats = manifest.stats;
    const sourcePercent = stats.entries ? ((stats.hasSource / stats.entries) * 100).toFixed(1) : "0.0";
    const dmPercent = stats.dmTypes ? ((stats.dmTypesLocated / stats.dmTypes) * 100).toFixed(1) : "0.0";
    const tguiPercent = stats.tguiTypes ? ((stats.tguiTypesLocated / stats.tguiTypes) * 100).toFixed(1) : "0.0";
    const rows = [
      ["词条总数", stats.entries.toLocaleString()],
      ["已翻译 / 未翻译", `${stats.translated.toLocaleString()} / ${stats.untranslated.toLocaleString()}`],
      ["与英文原文相同", stats.sameAsEn.toLocaleString()],
      ["含静态物品图标", `${(stats.entriesWithSprites ?? 0).toLocaleString()} 条`],
      ["图标帧 / 图标源文件", `${(stats.sprites ?? 0).toLocaleString()} / ${(stats.spriteIconFiles ?? 0).toLocaleString()}`],
      ["图标 PNG 体积", `${((stats.spriteBytes ?? 0) / 1024 / 1024).toFixed(1)} MiB`],
      ["有源码位置", `${stats.hasSource.toLocaleString()}（${sourcePercent}%）`],
      ["其中近似匹配", stats.approximateSource.toLocaleString()],
      ["DM / 全局过程类型", `${stats.dmTypesLocated.toLocaleString()} / ${stats.dmTypes.toLocaleString()}（${dmPercent}%）`],
      ["TGUI 组件", `${stats.tguiTypesLocated.toLocaleString()} / ${stats.tguiTypes.toLocaleString()}（${tguiPercent}%）`],
      ["命名空间 / 分类", `${stats.namespaces} / ${stats.categories}`],
      ["规范术语", `${stats.glossary.toLocaleString()}（保留英文 ${stats.glossaryKeepEnglish.toLocaleString()}）`],
      [".dm 源文件", stats.dmFiles.toLocaleString()],
      ["TGUI 源文件", stats.tguiFiles.toLocaleString()],
      ["分片数 / JSON 体积", `${stats.chunks} / ${(stats.entriesJsonBytes / 1024 / 1024).toFixed(1)} MiB`],
      ["生成时间", formatTime(manifest.generatedAt)],
      ["commit", manifest.commit || "unknown"],
      ["构建 ID", manifest.buildId],
    ];
    els.aboutBody.innerHTML = `
      <div class="panel">
        <h2>这个页面是什么</h2>
        <p>这是 Idle Station 的<strong>静态只读</strong>本地化校对台：在浏览器里中英互查、查看词条 key、DM 类型路径、源码定义位置与译文 JSON 位置。它由 GitHub Actions 在构建 Pages 站点时生成，不依赖后端服务或个人令牌。</p>
        <p>上游参考：<a href="https://spacestation14cn.com/feedback/i18n" target="_blank" rel="noreferrer">SPLURT-zh 游戏汉化术语与词条众包校对台</a>。上游是 React 单页应用 + 服务端索引/审阅 API；这里把“查词条、查术语、定位源码”做成静态数据 + 纯前端页面，把“审阅、修订历史、生成 PR”留给 GitHub 本身。</p>
      </div>
      <div class="panel">
        <h2>数据与定位方法</h2>
        <ul>
          <li><strong>词条与译文：</strong>读取 <code>strings/i18n/en/*.json</code> 与 <code>strings/i18n/zh-Hans/*.json</code>。未翻译 = 中文目录缺少该 key；与英文相同 = 中文值等于英文原文（通常是保留项）。</li>
          <li><strong>DM 路径与源码：</strong>读取 <code>strings/i18n/scopes.json</code> 得到 <code>/datum/...#var</code> 作用域；扫描仓库中的 <code>.dm</code> 文件，定位类型/全局过程定义所在文件和行号。卡片上的“源码”是类型定义位置，详情里列出全部作用域与候选位置。</li>
          <li><strong>TGUI：</strong>优先使用 <code>strings/i18n/tgui-scopes.json</code> 与 <code>tgui-contexts.json</code> 解析界面组件文件；匹配不到条目时，用英文原文在 TGUI 源文件中做精确文本扫描，标记为“≈ 源码”。</li>
          <li><strong>物品图标：</strong>构建时解析 <code>.dmi</code> 的 <code>zTXt</code> 状态网格，按类型继承链解析 <code>icon</code> / <code>icon_state</code> / <code>base_icon_state</code>，提取每个 state 的首帧并编码为独立静态 PNG（<code>sprites/</code>）。前端只加载这些静态图片，不调用服务器；无匹配的条目仍显示分类缩写占位。</li>
          <li><strong>术语表：</strong>读取 <code>tools/i18n/mt/glossary.zh-Hans.json</code>；详情中的“匹配术语”按英文原文做词边界匹配，仅用于提示。</li>
          <li><strong>源码链接：</strong>指向 <code>${esc(manifest.repo)}</code> 的 <code>${esc(manifest.ref)}</code> 分支对应文件；行号来自当前构建快照。</li>
        </ul>
      </div>
      <div class="panel">
        <h2>本次构建</h2>
        <table class="stat-table">${rows
          .map(([label, value]) => `<tr><td>${esc(label)}</td><td>${esc(value)}</td></tr>`)
          .join("")}</table>
        <div class="about-links">
          <a class="btn primary" href="https://github.com/${esc(manifest.repo)}/tree/${esc(manifest.ref)}/tools/localization-workbench" target="_blank" rel="noreferrer">查看工具源码</a>
          <a class="btn" href="https://github.com/${esc(manifest.repo)}/edit/${esc(manifest.ref)}/strings/i18n/zh-Hans/area.json" target="_blank" rel="noreferrer">在 GitHub 编辑译文</a>
          <a class="btn" href="https://github.com/${esc(manifest.repo)}/issues" target="_blank" rel="noreferrer">反馈问题</a>
        </div>
      </div>
      <div class="panel">
        <h2>使用提示</h2>
        <ul>
          <li>搜索支持中文、英文、key、DM 路径和源码文件路径，空格分隔多个词时为 AND 搜索；引号可包含空格短语。</li>
          <li>点击词条卡片打开详情：可复制 key / 译文 / JSON 行 / Patch，或跳到 GitHub 对应文件。</li>
          <li>术语表的“查词条”会切回词条页并把该术语作为搜索词。</li>
          <li>本页不保存或提交任何修改；校对后请直接编辑 <code>strings/i18n/zh-Hans/</code> 并提交 PR。</li>
          <li>按 <code>/</code> 聚焦搜索框，按 <code>Esc</code> 关闭词条详情。</li>
        </ul>
      </div>`;
  }

  function render() {
    if (!manifest) return;
    syncControls();
    const tab = state.tab;
    els.entriesView.hidden = tab !== "entries";
    els.glossaryView.hidden = tab !== "glossary";
    els.aboutView.hidden = tab !== "about";
    if (tab === "entries") renderEntries();
    else if (tab === "glossary") renderGlossary();
    else renderAbout();
    updateUrl();
  }

  // ------------------------------------------------------------------
  // Detail dialog
  // ------------------------------------------------------------------
  function blobUrl(file, line) {
    const ref = String(manifest.ref).split("/").map(encodeURIComponent).join("/");
    const encodedFile = String(file).split("/").map(encodeURIComponent).join("/");
    return `https://github.com/${manifest.repo}/blob/${ref}/${encodedFile}${line ? `#L${line}` : ""}`;
  }
  function editUrl(file) {
    const ref = String(manifest.ref).split("/").map(encodeURIComponent).join("/");
    const encodedFile = String(file).split("/").map(encodeURIComponent).join("/");
    return `https://github.com/${manifest.repo}/edit/${ref}/${encodedFile}`;
  }
  function githubSearchUrl(text) {
    const cleaned = String(text || "").replace(/\s+/g, " ").trim().slice(0, 160);
    return `https://github.com/search?q=${encodeURIComponent(`repo:${manifest.repo} "${cleaned}"`)}&type=code`;
  }
  function matchGlossary(english) {
    const lower = String(english || "").toLowerCase();
    if (!lower) return [];
    const found = [];
    for (let i = 0; i < glossary.length; i++) {
      const term = glossary[i][0];
      if (term.length < 2) continue;
      const needle = term.toLowerCase();
      let from = 0;
      while (from <= lower.length) {
        const index = lower.indexOf(needle, from);
        if (index < 0) break;
        const before = index === 0 || !/[a-z0-9]/i.test(lower[index - 1]);
        const after = index + needle.length >= lower.length || !/[a-z0-9]/i.test(lower[index + needle.length]);
        if (before && after) {
          found.push({ term, zh: glossary[i][1], keepEnglish: glossary[i][2] });
          break;
        }
        from = index + 1;
      }
      if (found.length >= 40) break;
    }
    found.sort((a, b) => b.term.length - a.term.length);
    return found;
  }
  function locationLink(file, line, label) {
    const text = line > 0 ? `${file}:${line}` : file;
    return `<a class="loc-link" href="${esc(blobUrl(file, line))}" target="_blank" rel="noreferrer">${highlight(text, [])}</a>`;
  }
  function scopeSectionHtml(entry, tokens) {
    const scopes = entry[5];
    if (!scopes || scopes.length === 0) {
      return `<p class="summary">这个 key 没有 DM 类型 / TGUI 组件作用域信息（常见于地图文本、手写词条，或只能按英文原文反查的词条）。</p>`;
    }
    const items = [];
    for (let j = 0; j < scopes.length; j += 2) {
      const type = dict.types[scopes[j]];
      const suffix = dict.suffixes[scopes[j + 1]] || "";
      if (!type) continue;
      const typeName = type[0];
      const isTgui = typeName.startsWith("tgui:");
      const suffixLabel = suffix
        ? suffix === "name"
          ? "名称"
          : suffix === "desc"
            ? "描述"
            : suffix === "proper_name"
              ? "专名"
              : suffix
        : "";
      const locations = type[1] || [];
      const locHtml = locations.length
        ? locations
            .map(([fileId, line]) => locationLink(dict.files[fileId], line, ""))
            .join(" ")
        : '<span class="summary">（未定位到源码）</span>';
      items.push(`<li>
        <span class="tag">${isTgui ? "TGUI" : "DM"}</span>
        <span class="scope-path">${highlight(typeName, tokens)}${suffixLabel ? ` <span class="tag">${esc(suffixLabel)}</span>` : ""}</span>
        ${locHtml}
      </li>`);
    }
    return `<ul class="loc-list">${items.join("")}</ul>`;
  }
  function actionsHtml(entry) {
    return `<div class="detail-actions">
      <button type="button" class="btn" data-copy="key">复制 key</button>
      <button type="button" class="btn" data-copy="en">复制英文</button>
      <button type="button" class="btn" data-copy="zh">复制译文</button>
      <button type="button" class="btn" data-copy="jsonline">复制 JSON 行</button>
      <button type="button" class="btn" data-copy="patch">复制 Patch JSON</button>
    </div>`;
  }
  function openDetail(index, options = {}) {
    if (index < 0 || index >= entries.length) return;
    const entry = entries[index];
    const ns = namespaces[entry[3]];
    const cat = categories[entry[4]];
    const tokens = parseTokens(state.q);
    const flags = entry[10];
    const untranslated = !!(flags & FLAG_UNTRANSLATED);
    const kindLabel = kindLabelOf(entry);
    const sources = sourceText(entry);
    activeDetailIndex = index;
    state.entry = entryIdOf(entry);
    if (options.updateUrl !== false) updateUrl();

    els.detailEyebrow.textContent = `${ns.label}${kindLabel ? ` · ${kindLabel}` : ""} · ${cat.label}`;
    els.detailTitle.textContent = entry[0];
    const matchedGlossary = matchGlossary(entry[1]);
    const glossaryHtml = matchedGlossary.length
      ? `<div class="glossary-match">${matchedGlossary
          .map(
            (item) =>
              `<button type="button" class="term-chip" data-term="${esc(item.term)}"><strong>${highlight(item.term, tokens)}</strong> → ${highlight(item.zh, tokens)}${item.keepEnglish ? ' <span class="tag">保留英文</span>' : ""}</button>`,
          )
          .join("")}</div>`
      : '<p class="summary">未在规范术语表中匹配到词条。</p>';
    const zhFile = ns.zhFile;
    const enFile = ns.enFile;
    const zhLoc = entry[6] > 0 ? `${zhFile}:${entry[6]}` : zhFile;
    const enLoc = entry[7] > 0 ? `${enFile}:${entry[7]}` : enFile;
    const sourceLine = sources
      ? `<div class="kv"><dt>主源码位置</dt><dd>${locationLink(dict.files[entry[8]], entry[9] || 0, "")}</dd></div>`
      : "";
    let sourceBlock = "";
    if (sources) {
      const kind = entry[5] ? (dict.types[entry[5][0]][0].startsWith("tgui:") ? "TGUI 组件文件" : "DM 类型定义") : "英文原文匹配";
      sourceBlock = `<div class="detail-section">
        <h3>文件位置</h3>
        ${sourceLine}
        <div class="kv"><dt>位置类型</dt><dd>${esc(kind)}${flags & FLAG_APPROX_SOURCE ? "（近似，按英文原文匹配）" : ""}</dd></div>
        <h3>作用域与源码</h3>
        ${scopeSectionHtml(entry, tokens)}
        <h3>译文与英文目录</h3>
        <div class="kv">
          <dt>中文目录</dt><dd>${locationLink(zhFile, entry[6], "")}</dd>
          <dt>英文目录</dt><dd>${locationLink(enFile, entry[7], "")}</dd>
        </div>
        <div class="about-links">
          <a class="btn primary" href="${esc(editUrl(zhFile))}" target="_blank" rel="noreferrer">在 GitHub 编辑译文</a>
          <a class="btn" href="${esc(blobUrl(zhFile, entry[6]))}" target="_blank" rel="noreferrer">打开译文文件</a>
          <a class="btn" href="${esc(githubSearchUrl(entry[1]))}" target="_blank" rel="noreferrer">在源码中搜索英文</a>
        </div>
      </div>`;
    } else {
      sourceBlock = `<div class="detail-section">
        <h3>文件位置</h3>
        <p class="summary">没有定位到源码文件。该词条可能是地图文本、手写词条或未解析出作用域的字符串。</p>
        <h3>作用域与源码</h3>
        ${scopeSectionHtml(entry, tokens)}
        <h3>译文与英文目录</h3>
        <div class="kv">
          <dt>中文目录</dt><dd>${locationLink(zhFile, entry[6], "")}</dd>
          <dt>英文目录</dt><dd>${locationLink(enFile, entry[7], "")}</dd>
        </div>
        <div class="about-links">
          <a class="btn primary" href="${esc(editUrl(zhFile))}" target="_blank" rel="noreferrer">在 GitHub 编辑译文</a>
          <a class="btn" href="${esc(githubSearchUrl(entry[1]))}" target="_blank" rel="noreferrer">在源码中搜索英文</a>
        </div>
      </div>`;
    }
    const scopeSummaryTypes = (entry[5] || [])
      .filter((_, offset) => offset % 2 === 0)
      .map((typeId) => dict.types[typeId]?.[0])
      .filter(Boolean);
    els.detailBody.innerHTML = `
      <div class="detail-badges">${badgesHtml(entry)}</div>
      <div class="detail-text">
        <div class="label">中文译文</div>
        <div class="zh-big">${untranslated ? '<span class="summary">（未翻译）</span>' : highlight(entry[2], tokens)}</div>
      </div>
      <div class="detail-text">
        <div class="label">英文原文</div>
        <div class="en-big">${highlight(entry[1], tokens)}</div>
      </div>
      <div class="detail-grid">
        <div class="detail-section">
          <h3>基本信息</h3>
          <dl class="kv">
            <dt>key</dt><dd>${highlight(entry[0], tokens)}</dd>
            <dt>命名空间</dt><dd>${esc(ns.label)}</dd>
            <dt>分类</dt><dd>${esc(cat.label)}</dd>
            <dt>属性</dt><dd>${esc(kindLabel || "—")}</dd>
            <dt>状态</dt><dd>${untranslated ? "未翻译" : flags & FLAG_SAME_AS_EN ? "与英文相同" : "已翻译"}</dd>
            <dt>操作</dt><dd>${actionsHtml(entry)}</dd>
          </dl>
        </div>
        <div class="detail-section">
          <h3>匹配术语</h3>
          ${glossaryHtml}
        </div>
      </div>
      ${sourceBlock}
      <div class="detail-nav">
        <button type="button" class="btn" data-nav="prev" ${navDisabled(index, -1)}>上一条</button>
        <button type="button" class="btn" data-nav="next" ${navDisabled(index, 1)}>下一条</button>
      </div>
      <div class="summary" style="margin-top:8px">作用域：${esc(scopeSummaryTypes.join(" · ") || "—")}</div>`;
    if (!els.detail.open) {
      if (typeof els.detail.showModal === "function") els.detail.showModal();
      else els.detail.setAttribute("open", "open");
    }
    els.detailBody.scrollTop = 0;
  }
  function navDisabled(index, delta) {
    const list = currentFiltered.length ? currentFiltered : (currentFiltered = computeFiltered());
    const position = list.indexOf(index);
    if (position < 0) return "disabled";
    const target = position + delta;
    return target < 0 || target >= list.length ? "disabled" : "";
  }
  function closeDetail() {
    if (els.detail.open) els.detail.close();
    activeDetailIndex = -1;
    if (state.entry) {
      state.entry = null;
      updateUrl();
    }
  }
  function onDetailClick(event) {
    const button = event.target.closest("[data-copy], [data-term], [data-nav]");
    if (!button) return;
    if (button.dataset.term !== undefined) {
      searchEntriesForTerm(button.dataset.term || "");
      return;
    }
    if (button.dataset.nav && activeDetailIndex >= 0) {
      const list = currentFiltered.length ? currentFiltered : computeFiltered();
      const position = list.indexOf(activeDetailIndex);
      if (position < 0) return;
      const target = position + (button.dataset.nav === "prev" ? -1 : 1);
      if (target >= 0 && target < list.length) openDetail(list[target]);
      return;
    }
    const action = button.dataset.copy;
    if (!action || activeDetailIndex < 0) return;
    const entry = entries[activeDetailIndex];
    const ns = namespaces[entry[3]];
    let text = "";
    let label = "";
    if (action === "key") {
      text = entry[0];
      label = "key";
    } else if (action === "en") {
      text = entry[1];
      label = "英文原文";
    } else if (action === "zh") {
      text = entry[2];
      label = "中文译文";
    } else if (action === "jsonline") {
      text = `${JSON.stringify(entry[0])}: ${JSON.stringify(entry[2])},`;
      label = "JSON 行";
    } else if (action === "patch") {
      const types = (entry[5] || [])
        .filter((_, offset) => offset % 2 === 0)
        .map((typeId) => dict.types[typeId]?.[0])
        .filter(Boolean);
      text = JSON.stringify(
        {
          file: ns.zhFile,
          key: entry[0],
          en: entry[1],
          zh: entry[2],
          namespace: ns.key,
          types,
          source: sourceText(entry) || null,
        },
        null,
        2,
      );
      label = "Patch JSON";
    }
    if (!text && action !== "zh") return;
    copyText(text)
      .then(() => toast(`已复制${label}`))
      .catch(() => toast("复制失败"));
  }

  // ------------------------------------------------------------------
  // Start
  // ------------------------------------------------------------------
  load();
})();
