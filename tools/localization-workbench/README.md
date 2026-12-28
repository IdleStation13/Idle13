# Idle Station 本地化校对台（静态版）

上游 SPLURT-zh 的「[游戏汉化术语与词条众包校对台](https://spacestation14cn.com/feedback/i18n)」是 React 单页应用 + 服务端索引/审阅 API。本项目需要一个能**中英文互查、看到词条 key / DM 路径 / 具体源码文件位置**的工具，并托管在 GitHub Pages 上；因此这里做的是**构建时生成数据的纯静态版本**：

- 页面：`tools/localization-workbench/site/`（原生 HTML/CSS/JS，无外部依赖、无 CDN）。
- 数据：`build.mjs` 在 GitHub Actions 中从仓库读取词条、术语表、`scopes.json` 和 DM/TGUI 源码后生成 JSON 分片。
- 部署：由 `.github/workflows/upstream-pages.yml` 与上游审计站一起发布到 GitHub Pages，地址为 `https://idlestation13.github.io/Idle13/i18n/`。
- 只读：不收集投稿、不做服务端审阅/PR 回传；修订请直接编辑 `strings/i18n/zh-Hans/` 并发起 PR。

## 上游校对台（调研记录）

调研时间：2026-12-28。目标站点：<https://spacestation14cn.com/feedback/i18n>（天关站反馈与治理中心的一部分）。

### 前端

- 是一个 Vite 构建的 React 单页应用，页面由 `/feedback/assets/index-*.js` 与 `index-*.css` 驱动；界面文字为中文，整体是深色主题。
- 页面主标签页：`翻译文本校对`、`规范术语表`、`修正审阅队列`、`修订与备注`、`回传 GitHub PR`。
- 词条卡片展示分类、`namespace · 属性`、中文译文、英文原文、key、DM 类型路径（如 `/area/ruin/space/has_grav/bubbers/persistance/sci`）和物品贴图；详情面板额外显示 `source_file`（如 `code/game/area/areas/ruins/space.dm:14`）。
- 搜索框支持中文译文、英文原文、key、DM 路径；筛选包括命名空间、分类、属性（`var_kind`）、是否有图标/修正建议/修订历史/备注等。

### 后端 API（非静态）

前端调用的接口基址是 `/feedback/api`，包括：

| 接口 | 用途 |
|---|---|
| `GET /i18n/meta` | 索引状态：`source_commit`、`indexed_at`、词条/术语/贴图数量、命名空间列表 |
| `GET /i18n/entries` | 分页查询词条（`q` / `namespace` / `category` / `var_kind` / `filter`） |
| `GET /i18n/entry?id=...` | 词条详情，含 `dm_types`、`scopes`、`source_file`、`sprite_url`、`matched_glossary` |
| `GET /i18n/glossary` | 术语表分页查询 |
| `GET/POST /i18n/suggestions` | 提交修正建议、投票、审阅（批准/驳回） |
| `GET/POST /i18n/notes`、`/i18n/revisions` | 校对备注与修订历史 |
| `GET/POST /i18n/batches`、`/i18n/batches/create-pr` | 打包已批准的修正并创建 GitHub PR |

调研时 `/i18n/meta` 返回 `source_commit: 06486e877af`、`indexed_at: 2026-11-21T11:15:07Z`、`total_entries: 142226`、`total_glossary: 2599`、`total_sprites: 10178`、`entries_with_sprites: 30813`。可见数据由服务端从 SPLURT-zh 仓库索引：

- 词条来自 `strings/i18n/en/*.json` 与 `zh-Hans` 目录；key 的生成规则见 `tools/i18n/src/keys.rs`：`<namespace>.<BLAKE3 前 64 位>`，仅由英文模板内容决定（TGUI、地图文本等部分目录是原文字符串 key）。
- `scopes.json` 提供 `key -> /type#var` 作用域；`tgui-scopes.json` / `tgui-contexts.json` 提供 TGUI 组件作用域；`source_file` 是服务端索引器定位到的源码位置。
- 术语来自 `tools/i18n/mt/glossary.zh-Hans.json`；图标来自 `.dmi` 贴图索引（服务端 `sprite` API）。
- 审阅、投票、备注、GitHub App 创建 PR 都依赖后端、登录会话和 GitHub 凭据，**无法在纯静态页面里照搬**。

### 本项目的静态实现

| 上游能力 | 静态版实现 |
|---|---|
| 中英/英文/key/DM 路径搜索 | 构建时把所有词条打进 13 个 JSON 分片，浏览器一次性载入后在内存中做 AND 搜索；支持中文、英文、key、`/area/...` 类型路径和源码文件名 |
| 词条卡片 + 详情 | 原生 JS 渲染；详情含中文/英文、key、作用域、类型定义位置、译文/英文 JSON 行号、GitHub 文件链接、可复制的 JSON 行/Patch |
| DM 类型路径 | 来自 `strings/i18n/scopes.json` 的 `scopes`（`/type#var`） |
| 源码文件位置 | 扫描所有 `.dm` 文件，定位类型/全局过程定义；主源码位置显示在卡片，全部作用域位置显示在详情 |
| 术语表 | 读取 `glossary.zh-Hans.json`，支持搜索、保留英文标记、点击“查词条”跳回词条搜索 |
| TGUI 界面文本 | 优先使用 `tgui-scopes.json` / `tgui-contexts.json` 映射到组件文件；未覆盖的条目再用英文原文在 TGUI 源文件中做精确扫描（标记 `≈` 近似匹配） |
| 物品图标 | **构建时静态提取**：扫描 `.dmi` 的 zTXt 状态网格，按类型继承链解析 `icon` / `icon_state` / `base_icon_state`，把每个 state 的首帧编码为独立 PNG 写入 `sprites/`；前端只加载这些静态图片，不调用服务器。仅 `obj` / `mob` / `area` / `turf` 的非过程词条，未匹配的条目显示分类缩写占位 |
| 修正建议 / 审阅队列 / 修订历史 / 自动 PR | **未实现**；页面只读，改动走 GitHub PR |
| 登录与权限 | 不需要 |

### 数据与覆盖（2026-12-28 本地构建）

- 词条 141,206 条，60 个命名空间；已翻译 140,133，未翻译 1,073，与英文相同 1,197。
- 规范术语 2,608 条。
- 有源码位置 121,749 条（86.2%）；其中 981 条为 TGUI 英文原文近似匹配。
- DM / 全局过程类型 44,796 / 45,494 定位到定义（98.5%）；TGUI 组件 816 / 816 解析到文件。
- 静态物品图标：38,437 条词条（`obj` / `mob` / `area` / `turf` 的非过程词条）；13,306 个独立 PNG 帧，来自 1,593 个 `.dmi` 文件，PNG 合计约 4.6 MiB。
- 词条 JSON 共 13 个分片、约 21.6 MiB（GitHub Pages 会对 JSON 做 gzip；本地 HTTP 服务可能未压缩）。

“源码位置”说明：

- DM 词条的主位置是**类型定义所在行**，详情列出作用域和全部候选位置；不是每个字符串字面量的精确行号（字符串可能由 proc/继承/宏生成）。可用“在 GitHub 搜索英文”进一步找字面量。
- TGUI 词条在组件文件中精确命中英文时给出组件文件及行号；只解析到组件文件时行号为 0（链接不带行号）；`≈` 表示英文原文在 TGUI 文件中出现、但未必是该 key 的权威来源。
- 找不到源码的条目（地图文本、手写词条、宏生成的类型等）会明确显示没有定位，而不是编造位置。

“物品图标”说明：

- 图标解析按 DM 类型的父路径逐级继承 `icon` 与 `icon_state`（必要时回退 `base_icon_state`），并在 DMI 元数据里确认 state 存在；只取该 state 的第一帧和第一方向，输出普通 PNG。
- 过程（`proc()` 后缀）词条、地图/手写文本以及运行时动态计算 `icon_state` 的变体可能没有图标或只显示代表图标；卡片会回退为分类缩写占位。
- 图标帧是构建时从仓库 `.dmi` 生成的静态文件（`sprites/<hash前两位>/<hash>.png`），不依赖运行时 API 或服务器。

## 本地使用

在本仓库根目录（`Idle13`）执行：

```bash
# 本地 sparse-checkout 若没有图标素材，先补齐 DMI 文件：
# git sparse-checkout add '/**/*.dmi'

# 生成到 tools/localization-workbench/dist/（默认，已在 .gitignore 中忽略）
node tools/localization-workbench/build.mjs --commit "$(git rev-parse --short HEAD)" --ref main

# 或生成到任意目录
node tools/localization-workbench/build.mjs \
  --out /tmp/localization-workbench \
  --commit "$(git rev-parse --short HEAD)" \
  --repo IdleStation13/Idle13 \
  --ref main
```

本地预览（任选其一）：

```bash
python3 -m http.server 8765 --directory tools/localization-workbench/dist
# 或
npx serve tools/localization-workbench/dist
```

然后打开 `http://127.0.0.1:8765/`。注意默认 `dist/` 已在 `tools/localization-workbench/.gitignore` 中忽略；不要提交生成产物。

可选参数：

- `--root DIR`：仓库根目录（默认是包含本脚本的仓库）。
- `--out DIR`：输出目录（默认 `tools/localization-workbench/dist`）。
- `--repo OWNER/REPO`、`--ref REF`：源码/译文链接指向的仓库与分支（默认 `IdleStation13/Idle13`、`main`）。
- `--commit SHA`：页面显示的 commit（GitHub Actions 传 `GITHUB_SHA`）。
- `--chunk-chars N`：分片 JSON 字符数上限（默认 1,500,000）。
- `--no-tgui-scan`：跳过低覆盖率的 TGUI 英文原文扫描。
- `--no-icons`：跳过 DMI 静态图标提取（只生成无图标版本）。
- `--require-icons`：若没有成功提取任何图标帧则构建失败（Pages CI 使用，防止漏 checkout `.dmi`）。
- 自检：`node tools/localization-workbench/check.mjs --site <dir> --root . [--require-icons]`；会校验每个图标 PNG 文件存在且统计一致。

## 部署与集成

`.github/workflows/upstream-pages.yml` 已把本工具接入现有 Pages 部署：

1. checkout 仓库的 i18n 数据、工具、DM/TGUI 源码与 `.dmi` 图标素材；
2. 用 `tools/upstream-audit/render_site.py` 渲染上游审计站到 `site/`；
3. 用 `tools/localization-workbench/build.mjs --require-icons` 渲染校对台到 `site/i18n/`，并由 `check.mjs --require-icons` 校验；
4. 上传并部署同一个 Pages artifact。

触发：上游审计 workflow 完成（`workflow_run`）、手动 `workflow_dispatch`、每 6 小时定时兜底；此外 `main` 上 `strings/i18n/**`、`tools/i18n/**`、`tools/localization-workbench/**`、`tgui/packages/tgui/**`、`**/*.dm`、`**/*.dme`、`**/*.dmi` 变更时自动重建。上游审计站导航中新增“本地化校对台”入口。

## 关键文件

- `tools/localization-workbench/build.mjs`：构建脚本（无 npm 依赖）。
- `tools/localization-workbench/dmi.mjs`：纯 Node 的 DMI/PNG 解析与首帧 PNG 编码模块。
- `tools/localization-workbench/site/`：页面源码（`index.html`、`style.css`、`app.js`、`favicon.svg`）。
- `tools/localization-workbench/check.mjs`：对构建结果做自检（统计、搜索、示例词条、图标文件）。
- `tools/localization-workbench/.gitignore`：忽略 `dist/`。
- `strings/i18n/en/*.json`、`strings/i18n/zh-Hans/*.json`：词条数据入口。
- `strings/i18n/scopes.json`、`tgui-scopes.json`、`tgui-contexts.json`：作用域元数据。
- `tools/i18n/mt/glossary.zh-Hans.json`：术语表。

## 许可与来源

页面与构建脚本是 Idle Station 项目内新增的静态工具；读取的词条/译文/术语沿用仓库本身的许可与上游署名（代码 AGPL-3.0，资源 CC-BY-SA 3.0，部分 CC-BY-NC-SA 3.0）。上游校对台仅作为功能与交互参考，未复制其代码或资源。
