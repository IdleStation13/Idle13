# Idle Station / Idle13 — 项目 Agent 指南

本文件是 `C:\Users\ThinkPad\Documents\Idle13project` 工作区的项目级指令。每个新 session 开始工作前，先读本文件，再读取 Todudi 的当前任务状态。不要只依赖聊天摘要或旧提交说明。

本文件同时放在：

- 工作区根：`C:\Users\ThinkPad\Documents\Idle13project\AGENTS.md`
- 仓库内：`C:\Users\ThinkPad\Documents\Idle13project\Idle13\AGENTS.md`

两份内容必须保持一致。DSH 会把相同内容的文件去重，因此放在两处不会重复注入；如果只改一份，后续 session 可能读到旧版本。

---

## 1. 项目目标

**Idle Station（Idle13）** 是一个由社区独立维护、正在建立自身 lore 与规则的 /tg/station 分支，中文优先。

直接基线是 **TianGuan13 的 13 线**。本项目与 TianGuan13 是**完全切割**，不是改名延续：Idle Station 将拥有自己的 lore（背景故事/设定）与规则，TianGuan13 的 lore 将被完全移除。TianGuan13 的内容按本文件的选择性保留要求处理，不整体继承。本项目的目标是：

- 按本文件的选择性保留标准，保留经审核的通用玩法改动、修复、QoL 和中文/本地化支持；
- 移除只服务于 13.5 的 `dmrun` 集成，继续使用原版 BYOND；
- 移除 TianGuan 专属身份、品牌、赞助内容、标题页链接、指南外链，以及 TianGuan13 的 lore/背景故事；
- 建立一个拥有自己 lore 与规则的 Idle Station 项目；
- 提供一个可自托管、可审计、可审查同步上游修复的 13 代码库；
- 维护按日、按批隔离的 TianGuan 上游提交审计台账，服务审查后的回移与清理；
- 逐步清理残留内容并完善许可、来源和 CI。

### 当前首要目标（用户最新要求）

- **尽快产出能开服的 Idle Station 版本。**
- 先去除 **TianGuan 特征**：品牌/名称/logo、赞助与蓝红球宠物、标题页/wiki/Afdian/guide_browser、服务器名单与外部配置、TianGuan Star 的显示和名单限制等。
- **最终目标是完全切割**：Idle Station 将拥有自己的 lore 与规则；TianGuan13 的 lore 将被完全移除，不得把 TianGuan13 的背景故事当作 Idle Station 自己的设定延续。
- **首版进度安排**：为尽快开服，lore 及 lore 绑定玩法可以暂时保留；`[#28]` 延后，不是首个开服版本的 blocker。但这只是临时过渡，不代表放弃完全切割。
- 当前首个可开服版本的阻断项：无；`[#27]` 已完成（首个 idle-* Release `idle-2026-12-27` 本地测试包已发布，用户已确认本地测试无问题）；正式部署/手动改服名待用户执行。lore 清理后续再做，但最终必须完成。
- 天关内容按本文件第 6 节的“TianGuan 内容的选择性保留标准”审查，不整体继承。
- Todudi 已拆分项目：project 1「Idle13 v1」只保留首版任务；中后期任务放到 project 2「Idle13 中后期」；玩家住房与仓库新玩法放到 project 3「Idle13 玩家住房与仓库」。不要把中后期或新玩法任务塞回 v1。

Idle Station 是独立项目，不是 TianGuan13 的官方继任者。Idle Station 与 TianGuan、SPLURT、Bubberstation、Skyrat、`/tg/station` 等上游项目没有隶属关系，也未获得其背书。

### 谱系

```text
/tg/station
└─ Skyrat
   └─ Bubberstation
      └─ SPLURT-Station/S.P.L.U.R.T-tg
         └─ TianguanStation/Tianguan13
            └─ IdleStation13/Idle13
```

**SPLURT-zh（`sernseek/S.P.L.U.R.T-tg`）不是 SPLURT，也不是 TianGuan13 的父项目**。它是 TianGuan13 的专用中文翻译分支，同时移植中文运行时、工具和翻译。不要把 SPLURT-zh 当成 Idle Station 的祖先，也不要把它和 SPLURT 混为一谈。

SPLURT 是 18+ 代码库。Idle Station 不直接合并 SPLURT，也不直接合并 SPLURT-zh；只允许审查后的回移。

---

## 2. 不可违反的约束

### 历史

- 历史策略 **A**：保留完整 Git 历史。
- 不筛选、不改写、不强制推送 `main`。
- 上游历史中包含成人提交；不要声称历史中从未有成人内容。
- 上游版权、许可和来源声明必须保留。

### 运行时

- 目标运行时是 **stock BYOND**，当前目标版本 **516.1693**。
- 不支持、不引入、不恢复 `dmrun` 或 13.5 运行时。
- 不要定义 `DMRUN`。`code/__byond_version_compat.dm` 已有 `#ifdef DMRUN #error` 防误开保护。
- `modular_dmrun/` 已从 `main` 删除；不要再加回来。
- 不添加 13.5 专用启动器、打包逻辑或运行时依赖。

### 内容边界

- 当前游戏内边界是 **ERP-free**。
- `vore`、carriers 等是上游遗留的 **inactive code/asset residue**，不是当前活跃玩法。
- 严格 SFW 清理是后续 backlog（任务 16），不要声称当前源码已经 SFW-clean。
- 不添加新的成人内容；不要将成人内容重新接入玩法。
- 不要用“18+ 项目”来描述当前的 Idle Station 品牌；历史来源需要准确说明。

### 许可

- 游戏代码：**AGPL-3.0**。
- 2014 年上游许可边界之前的代码：**GPLv3**。
- 美术、图标、音效等资源：默认 **CC-BY-SA 3.0**；部分资源可能为 **CC-BY-NC-SA 3.0**。
- TGS DMAPI：MIT。
- `sernseek/dmrun`：MIT，但本项目不使用也不分发其运行时。
- 保留 `LICENSE`、`GPLv3.txt`、上游版权声明和署名。
- 不改闭源、不改成更限制性的许可。
- 公开发布二进制时必须同时提供对应源码；公开仓库是对应的 source offer。
- 不要删除 assets 或源码中的版权和许可声明。
- `NOTICE.md` 和 `CREDITS.md` 已在任务 11 创建；修改许可、来源或附带上游组件时同步维护。

### 上游与发布

- 不直接合并 SPLURT 或 SPLURT-zh。
- 不自动合并上游到生产分支；回移必须经过审查。
- 上游审计只做分类和报告，不自动回移、不自动合并；`KEEP` 仍需人工处理。
- 发布前必须完成 `[#27]` 的所有 blocker。当前首版没有未完成的 blocker；`[#27]` 是 v1 最终任务并已完成；首个 idle-* Release `idle-2026-12-27`（本地测试包）已发布，用户已确认本地测试无问题；正式部署待用户执行。`[#28]`（lore）按最新用户要求首版暂缓，不作为首版 blocker，但最终必须完成 TianGuan13 lore 的完全移除，并建立 Idle Station 自己的 lore 与规则。
- 未获用户明确指示，不发布 Release、不改 Latest、不删除历史 Release。
- 不把主仓库和 pack 仓库的旧上游 URL/镜像当成生产源码。

---

## 3. 仓库与路径

| 对象 | 路径 / URL |
|---|---|
| 工作区根 | `C:\Users\ThinkPad\Documents\Idle13project` |
| 生产仓库 | `C:\Users\ThinkPad\Documents\Idle13project\Idle13` |
| 生产仓库 GitHub | `IdleStation13/Idle13` |
| Pack 仓库本地克隆 | `C:\Users\ThinkPad\Documents\default workspace\_tmp\packrepo` |
| Pack 工作副本 | `C:\Users\ThinkPad\Documents\default workspace\tianguan13-actions` |
| Pack GitHub | `rrrrrede1/idle13-server-pack`（旧名 `tianguan13-server-pack` 会重定向） |
| 上游 TianGuan13 | `TianguanStation/Tianguan13` |
| 真 SPLURT 上游 | `SPLURT-Station/S.P.L.U.R.T-tg` |
| SPLURT-zh | `sernseek/S.P.L.U.R.T-tg`（TianGuan13 中文翻译分支，不是父项目） |
| 零差异参考镜像 | `rrrrrede1/Tianguan13` |
| 上游审计数据 | `automation/upstream-audit` 分支：`docs/upstream-audit/ledger.json`、`docs/upstream-audit/reports/` |

> Pack 仓库实际 owner 是 `rrrrrede1`，不是组织 `IdleStation13`。

### Git 基线

- 当前生产远端：`origin` = `git@github.com:IdleStation13/Idle13.git`。
- 基线标签：`baseline/tianguan-2026-12-25` → `35cc6f56676d84506d31e00ad7f24023ac327ea8`。
- 基线标签是上游参考点，不是 Release。
- 当前 `main` 已包含 dmrun 移除（`c2c87e61`）、README 勾选（`02ab514b`）、上游审计系统（PR #2）、每日 UTC schedule（PR #3）以及 v1 清理（#8–#15）。
- `main` 已包含 v1 清理提交 `6fb038e2`（fast-forward 合自 `release/v1`）、release 文档记录，以及 README/AGENTS/NOTICE 身份与 BYOND 术语修正（`ff040668`）；此前 PR #2 合并提交 `9763ea65`、PR #3 合并提交 `0a675964`。
- 2026-12-27 审计/CI 进展：`24a6d288` 台账自动标记已回移；`54ff63a9` GitHub Pages 静态审计站点 + 禁用 30 个上游残留 workflow；`f1d6ea8c` Issue 自动关闭；`591790a1` 关闭规则调整；`1a627ef6` 显式 `handled` 标记与继承历史规则；审计/CI 逻辑截至 `1a627ef6`（后续文档提交以 git log 为准）。
- 当前仓库历史很长，本地是 shallow + partial clone + sparse-checkout。不要在没有确认网络和空间的情况下做全量 clone。

### 本地 sparse-checkout

本地工作区当前包含：

```text
/**/*.dm
/**/*.dme
/**/*.dmi
/config/**
/tgui/**
/tools/**
/strings/**
/README*
/LICENSE*
/NOTICE*
/CREDITS*
/AGENTS.md
/.github/workflows
/docs/upstream-audit
/html/changelogs/localization/**
/interface/**
/modular_skyrat/modules/title_screen/icons/**
```

这意味着：

- `GPLv3.txt`、`assets/ascii-art-text.png` 等可能存在于 `HEAD` 但本地文件不一定存在；用 `git ls-tree` / `git show` 核实，不要用 `Test-Path` 直接判定仓库里没有。
- 本地缺图标、音效、地图等完整资源，不能仅凭本地 sparse 工作区做完整编译验证。
- 需要完整构建时，使用 pack 仓库的手动 GitHub Actions 流水线，或在完整 checkout 中构建。
- 不要把 `modular_dmrun`、assets 等被 sparse 排除导致的“本地不存在”误判为仓库删除。

### GitHub CLI 与凭据

- 当前机器已安装 `gh`：`C:\Program Files\GitHub CLI\gh.exe`。
- `gh auth status` 已登录 `rrrrrede1`，凭据在 Windows keyring。
- `gh` 不一定在 DSH 子进程的 PATH 中；使用完整路径或先加入 PATH。
- 不要要求用户再配一个 PAT；Pack 的构建、发布使用本仓库 `GITHUB_TOKEN`。
- 不要将 token 写入仓库、脚本、命令行历史或 AGENTS.md。

### Pack / 镜像 / CT124 当前状态

- CT124 已关闭；旧的 `scripts/tianguan-sync.sh` 已删除。
- Pack 不再监听 `repository_dispatch` 或 tag 推送。
- Pack 只有两条**手动** workflow：
  - `package-windows.yml` — Idle Station，手动 `workflow_dispatch`
  - `package-splurt-windows.yml` — SPLURT，保留，手动
- 自动同步 workflow 已删除；**不要重新引入 `SYNC_TOKEN`/PAT 需求**。
- 零差异镜像 `rrrrrede1/Tianguan13` 需要时在 GitHub 页面手动 **Sync fork**；不会自动同步，也不会触发构建。
- Pack 源码是 `IdleStation13/Idle13`，不是旧的 TianGuan 镜像。
- Pack 当前已有首个 Idle Station Release：`idle-2026-12-27`（本地测试包；默认服务器名 `Idle Station 本地测试服`）；旧 5 条 `server-*` 是历史归档。
- 保留 SPLURT workflow 和 `launcher_splurt/`；不要删除。

### 上游审计系统

- 入口：`.github/workflows/upstream-audit.yml`。
- 触发：
  - `schedule`：每天 `0 0 * * *` UTC，即北京时间 08:00；审计前一个 UTC 自然日。
  - `workflow_dispatch`：`date`（UTC，留空=昨天）、`force`、`dry_run`。
- 模型与凭据：阿里云百炼 OpenAI-compatible API，`deepseek-v4.1-flash`；密钥是 `DASHSCOPE_API_KEY` secret，绝不写入仓库。
- 代码与策略：
  - `tools/upstream-audit/audit.py` — 候选筛选、分批、API 调用、报告与 ledger；含 `--sync-applied`。
  - `tools/upstream-audit/day_status.py` — 日级完成/自动关闭规则（继承历史边界、handled 标记、全 REMOVE）。
  - `tools/upstream-audit/render_site.py` — 从 ledger 生成 GitHub Pages 静态站点。
  - `tools/upstream-audit/sync_issues.py` — 按日状态自动关闭 `[上游审计]` Issue。
  - `tools/upstream-audit/mark_handled.py` — 写入单个提交的显式 `handled=DONE` 标记。
  - `tools/upstream-audit/POLICY.md` — 分类规则。
  - `tools/upstream-audit/SCHEMA.json` — 输出 JSON Schema。
  - `docs/upstream-audit/README.md` — 使用说明。
- 候选范围：`TianGuan main - SPLURT master`，只取 2026-11-16 之后、非 merge 的提交，按 UTC committer date 分日。包含 sernseek 直接提交、PR 合并提交和非上游 PR 作者提交；排除上游来源和纯上游 merge。已经在 IdleStation 中的提交不排除，用文件存在性启发式标记 `ALREADY_APPLIED` / `PARTIAL` / `REMOVED` / `NOT_APPLIED` / `UNKNOWN`。
- 分批：最多 5 个提交或约 45k 字符一批；模型只看到当前批的 commit 信息和受限 diff，**不接收日报、ledger、其他日期或完整历史**。
- 分类：`KEEP` / `REMOVE` / `KEEP_FLAG` / `REVIEW`；与 lore 无关的天关功能模块用 `KEEP_FLAG` 暂留。
- 输出：`automation/upstream-audit` 分支的 `docs/upstream-audit/ledger.json` 与 `reports/`，以及每个审计日的 GitHub Issue。Issues 已开启；如果关闭，workflow 会保留分支报告而不失败。Issue 正文/日报中的提交标题会把裸 `#NNN` 改写为 `TianguanStation/Tianguan13#NNN`，避免 GitHub 自动链接到 IdleStation 本仓库 Issue。
- 自动任务只审计前一天 UTC，不会自动补齐历史缺口。历史日期必须手动 `workflow_dispatch` 按天触发。workflow 有 concurrency 组，多个运行会串行；不要一次性排队大量 dispatch，pending run 可能被后续排队取消。
- 已回移自动标记：`.github/workflows/upstream-applied.yml` 在 `push main`（或手动 `workflow_dispatch`，inputs：`base`、`head`、`dry_run`）时扫描新提交，按 direct-history、`cherry-pick -x` 标记、同 subject + patch-id 识别回移，在 ledger 条目写 `applied` 对象并把 `history_status` 置为 `ALREADY_APPLIED`，同时刷新受影响日报。与每日审计共用 `upstream-audit` concurrency；只改 `automation/upstream-audit` 台账分支，不改源码、不自动合并、不调用模型。台账/审计工具、docs、AGENTS 与 workflow 改动已加入 `package-linux-server.yml` 的 `paths-ignore`，不会触发 Linux 服务端包构建。
- 静态查看页：`.github/workflows/upstream-pages.yml` 用 `tools/upstream-audit/render_site.py` 从 ledger 生成静态站点并部署 GitHub Pages（https://idlestation13.github.io/Idle13/）：`index.html` 总览与最新台账、`days/YYYY-MM-DD.html` 每日详情与完成状态、`commits.html` 全部提交筛选、`ledger.json` 原件。触发：Upstream Audit / Upstream Applied Ledger / Upstream Audit Handled `workflow_run` 完成后、手动、每 6 小时兜底；Pages 源为 GitHub Actions。Issue 保留为历史审计快照，完成状态以 Pages/ledger 为准。总览含 Issue 自动关闭列，每日页显示当前可关闭/保持开启及原因。同一 Pages 还挂载 `i18n/` 本地化校对台（见第 6 节“本地化 / 翻译”）。
- Issue 自动关闭与显式处理标记：`.github/workflows/upstream-issues.yml` 在 Upstream Audit / Upstream Applied Ledger / Upstream Audit Handled 完成后、手动、每 6 小时兜底运行；按 `tools/upstream-audit/day_status.py`。审计日 `< 2026-12-26` 为继承历史，`history_status` 启发式不能当作已处理。完成规则：显式 `handled=DONE` 标记让任意提交在所有日期/结论下最终完成（真正测试成功，重审保留）；否则 KEEP 仅 `ALREADY_APPLIED` 或 applied 记录才算完成（PARTIAL/REMOVED 不算）；KEEP_FLAG/REMOVE/REVIEW 必须显式标记，即使有 applied 记录也不算最终完成；当天全 REMOVE 即使未应用也关闭；其余需当天全部完成。显式标记：在对应 `[上游审计] YYYY-MM-DD` Issue 评论 `/handled <sha前缀> [DONE] [备注]`（sha 前缀 7–40 位唯一匹配，如 `/handled ff5c6fb DONE`；需仓库写权限），或手动运行 `.github/workflows/upstream-handled.yml`（inputs：`sha`、`note`）；写入 ledger 的 `handled` 对象并刷新日报/Pages/Issue；之前关闭的 Issue 不自动重开。
- CI 精简（2026-12-27）：只保留 `package-linux-server.yml`、`test-r2.yml`、`upstream-audit.yml`、`upstream-applied.yml`、`upstream-pages.yml`、`upstream-issues.yml`、`upstream-handled.yml`；其余上游残留 workflow（ci_suite 及其复用/依赖、autowiki、compile_changelogs、discord、labeler、stale、test_merge_bot、tgs_test、update_tgs_dmapi、upstream_sync、generate_documentation 等）已改名为 `.yml.disabled`。不要恢复无用上游 CI；需要旧 dmdoc 时再单独评估。
- 不使用 Pullfrog；直接调用 OpenAI-compatible API 是为了严格按批隔离上下文并避免额外 GitHub App/OIDC 依赖。
- 当前首版阶段只优先处理 TianGuan 特征（品牌/赞助/标题页/外链/服务器名单/TianGuan Star）；审计 `REMOVE` 里的 lore 项属于任务 28 的后续范围，不要现在全量执行。

---

## 4. 2026-12-27 当前进展

这些是写本文件时的状态；新 session 必须重新查询 Git 和 Todudi，不要盲信这一节。

- **用户最新目标**：尽快产出能开服的版本；先移除 TianGuan 特征；lore 首版暂留，`[#28]` 延后且不再是首版 blocker。**最终必须完全切割**：彻底移除 TianGuan13 lore，Idle Station 建立自己的 lore 与规则；TianGuan13 内容按本文件选择性保留。

- 生产仓库：
  - `main` 已包含 v1 清理提交 `6fb038e2`（fast-forward 合自 `release/v1`）、release 文档记录，以及 README/AGENTS/NOTICE 身份与 BYOND 术语修正（`ff040668`）。
  - PR #2 合并提交 `9763ea65`：手动按日审计、分批、ledger、Issue。
  - PR #3：每日 UTC 00:00 schedule，日期口径改为 UTC。
  - 之前的 `c2c87e61`（删除 `modular_dmrun/`）和 `02ab514b`（README 勾选）仍在历史中。
  - `main` 当前包含 `.github/workflows/upstream-audit.yml`、`upstream-applied.yml`、`upstream-pages.yml`、`upstream-issues.yml`、`upstream-handled.yml`，以及 `tools/upstream-audit/audit.py`、`day_status.py`、`render_site.py`、`sync_issues.py`、`mark_handled.py` 与 `docs/upstream-audit/`；审计/CI 逻辑截至 `1a627ef6`（后续文档提交以 git log 为准）。
  - 本地当前 `release/v1` 与 `main` 均已包含 v1 清理提交 `6fb038e2`、release 文档记录及 README/AGENTS/NOTICE 身份与 BYOND 术语修正（`ff040668`）；任务 11 文档已提交；任务 8 已完成并验证（54c59671，pack run 51998471717）；任务 9 已完成并验证（ebeaba2d，pack run 52002253811；pack 仓库 a210887）；任务 10/54 已完成并验证（8f0c0e0f，pack run 52005265384）；任务 15 已完成并验证（cd95004a，pack run 52080262355）；任务 27 已完成：首个 idle-* Release `idle-2026-12-27` 已发布（pack run 52084639792，本地测试包），用户已确认本地测试无问题；两份 AGENTS 内容一致，README 中英文同步。
- 上游审计：
  - 已覆盖 2026-11-16 到 2026-12-26 共 32 个有提交日期、291 个候选提交、32 个审计 Issue；分类汇总 KEEP 134 / REMOVE 51 / KEEP_FLAG 47 / REVIEW 59。
  - 9 个空日期无提交：11.23、11.26、12.02、12.06、12.08、12.09、12.10、12.13、12.16。
  - 2026-12-26 已审计；除用户手动回移 `ff5c6fb9`（本地 `fa5ab172`，ledger `applied`）外，其余 13 个仍未应用。
  - GitHub Pages 静态查看页已上线：https://idlestation13.github.io/Idle13/（GitHub Actions 部署；`index.html`、`days/YYYY-MM-DD.html`、`commits.html`、`ledger.json`；`workflow_run` 触发构建部署，手动与每 6 小时兜底）。
  - Issue 自动关闭与显式标记规则见第 3 节；当前 32 个审计 Issue 中 6 个关闭（11-16、11-18、11-24、11-25、11-29、12-17），26 个开启；2026-12-27 曾把旧关闭的 19 个全部重开后再按新规则重关，并删除历史 25 条 bot 评论（0 条残留）。
  - 数据在 `automation/upstream-audit` 分支，不在 `main`；Issues 已开启。
- 本地化校对台（2026-12-28）：
  - 已上线 https://idlestation13.github.io/Idle13/i18n/ ，与上游审计站共用 Pages；commit c1868b42（初始）、6eaa49e5（浅色 GitHub 风格）、ef9725ff（物品图标全静态化），部署 run 52289647337 success。
  - 141,206 词条；38,437 条含静态物品图标、13,306 个 PNG 帧、1,593 个 DMI 文件、图标 PNG 约 4.6 MiB；121,749 条有源码位置（86.2%）。
  - 静态只读，无修订建议/审阅/PR；详见第 6 节“本地化 / 翻译”与 [#62]、[#63]。
- 验证构建：
  - 首个 Release：`idle-2026-12-27`（本地测试包，pack run 52084639792，source main / 6fb038e2）；Build tgui & tgfont、Compile DM、资源审计、真实启动 smoke 全部通过；资产含 `Idle13-Server-6fb038e2-win64.zip`、`Idle13-Source-6fb038e2.zip`、`SHA256SUMS.txt`。
  - 更早的 Artifact 验证：Run `51830026944`，来源 commit `c2c87e61`，BYOND 516.1693；当时只做 Artifact 验证，未发布 Release。
- Pack：
  - 仓库已改名为 `rrrrrede1/idle13-server-pack`。
  - README/launcher/docs 完成 Idle Station 迁移。
  - 当前 pack `main`：`39c9469`（README 身份与 BYOND 术语修正；此前 `a210887` 为大厅标题背景与资源清单更新）。
  - 构建只手动触发；没有自动同步、没有 PAT。
- 任务状态要点（必须重新拉取 Todudi）：
  - Todudi 已拆分项目：project 1「Idle13 v1」只保留首版任务与已完成历史；project 2「Idle13 中后期」承接中后期任务；project 3「Idle13 玩家住房与仓库」承接玩家住房/仓库新玩法。project 2/3 全部不阻塞 v1。
  - project 1：当前没有未完成的 v1 blocker；`[#27]` 为 v1 最终任务并已完成；首个 idle-* Release `idle-2026-12-27`（本地测试包）已发布，用户已确认本地测试无问题；正式部署/手动改服名待用户执行；`[#8]`、`[#9]`、`[#10]`（含子任务 #54）、`[#15]` 已完成并验证；`[#11]` 已完成；`[#6]` 已完成但仅限 runtime 移除（彻底清理见 `[#43]`）。
  - project 1 已完成：5、6、7、8、9、10、11、12、14、15、17–24、26、27、39–42（14/39–42 为上游审计系统；26 首次构建；27 为 v1 最终发布与用户本地测试确认；11 为 NOTICE/CREDITS + README/AGENTS；10 含子任务 54）。
  - project 2：`[#13]` CI、`[#16]` 严格 SFW、`[#25]` 旧 Release、`[#28]` lore 完全切割（30–34）、`[#29]` 翻译统一（35–38）、`[#43]` 彻底移除 dmrun、`[#44]` SPLURT 独立上游审计与审核回移（48–50）、`[#45]` TianGuan 13 最终快照/上游策略（51–53）、`[#46]` 本地化独立维护、`[#47]` Idle Station 自有 lore/设定/规则（子任务 55–56、61）等均未完成；已完成 `[#57]` 台账合并自动标记、`[#58]` GitHub Pages 静态查看页、`[#59]` 精简上游残留 CI、`[#60]` Issue 自动关闭与显式标记、`[#62]` 本地化校对台与 `[#63]` 静态物品图标；`[#61]` Wiki 平台快照/工具已完成，CT136 自托管 MediaWiki 已导入 TGStation 中文 Wiki 全量快照（2026-12-30；12,709 页 / 9,004 图片，主页面 `Main Page`），Miraheze 备用路径未开始。
  - project 3（2026-12-29 新增）：玩家住房与仓库新玩法；`[#65]` 设计阶段，子任务 `[#66]` 固定传送入口：互联中继与中央指挥部到站；关联前置 `[#64]`（模块资源打包，进行中）。设计文档 `docs/design/player-housing-warehouse.md`（工作区，未提交 Git）。
  - `[#25]` 已移至 project 2；`[#27]` 完成后阻塞已解除（旧 `server-*` Release 可处理）。
  - `[#28]` 首版可暂留 lore、不阻塞 v1，但最终必须完成完全切割；`[#29]` 未设为 blocker。
- 已知文档不一致：
  - 暂无已知的 README 旧状态；NOTICE.md/CREDITS.md 已随任务 11 补齐，README Credits/v0.2 与 AGENTS 许可说明同步更新。
  - 以 AGENTS 和 Todudi 为准；发现新的文档漂移要记录并修正。

---

## 5. Todudi 跟踪方式

Todudi 目前有三个项目：
- **Idle13 v1**（`project_id = 1`）：首版任务已全部完成；最终任务 `[#27]` 已完成并经用户本地测试确认。
- **Idle13 中后期**（`project_id = 2`）：首版之后的中期/后期任务，不阻塞 v1。
- **Idle13 玩家住房与仓库**（`project_id = 3`）：独立的新玩法项目，承接持久化住房/仓库与固定传送入口；不阻塞 v1。

所有长期任务、状态、依赖和阻塞都写到 Todudi，不要只留在聊天里；中后期工作不要再塞回 project 1，新玩法工作也不要塞回 project 1/2。

### 每次 session 开始

1. 读取本文件。
2. 调用 `mcp__tududi__list_tasks`，分别查看 `project_id = 1`（v1）、`project_id = 2`（中后期）和 `project_id = 3`（玩家住房与仓库）的任务。
3. 对准备处理的任务调用 `mcp__tududi__get_task`，确认备注、状态、阻塞关系和最近更新。
4. `git status --short`、`git log -3 --oneline`，确认当前分支和工作区。
5. 如任务涉及外部仓库（pack），先在其目录执行对应 Git 检查。

### 更新规则

- 任务完成后用 `mcp__tududi__update_task` 更新 `status` 和 `note`。
- note 里写明：改动/测试结果、commit、GitHub run/URL、是否有未提交或待人工步骤。
- 发现新工作拆成 `mcp__tududi__add_subtask`，不要在备注里堆成一长段。
- 依赖用 `mcp__tududi__create_task_relation`（`blocked_by`/`blocks`）表达。
- v1（project 1）只放首版必须做的事；中后期任务放 project 2「Idle13 中后期」；新玩法任务放 project 3「Idle13 玩家住房与仓库」。不要新增到 v1。
- 只有真正完成的任务才标记完成；以实际代码/验证/文档/提交结果为准，不要把“部分完成”记成完成（例如 #6 仅完成 runtime 清理，彻底清理在 #43）。
- 任务编号在本文件里是快照；实际操作前以 Todudi 当前结果为准。

### 当前关键任务

| ID | 项目 | 任务 | 状态/说明 |
|---|---|---|---|
| 6 | v1 | 移除 dmrun 运行时模块与 include | 已完成（仅 runtime；彻底清理见 #43） |
| 7 | v1 | stock BYOND 编译/启动验证 | 已完成，run 51830026944 |
| 8 | v1 | 取消赞助者配装限制、移除天关专属玩偶/蓝红球/活动奖品 | 已完成（54c59671，pack run 51998471717）；通用配装物品保留并对所有人开放 |
| 9 | v1 | 去除标题页/logo/天关 wiki/Afdian/guide_browser | 已完成（ebeaba2d，pack run 52002253811；pack a210887） |
| 10 | v1 | 清理服务器名单与外部配置 | 已完成（8f0c0e0f，pack run 52005265384）；含子任务 #54 |
| 11 | v1 | 添加 AGPL NOTICE/CREDITS 并重写 README/AGENTS | 已完成（NOTICE/CREDITS 已创建；README/AGENTS 已更新并提交） |
| 12 | v1 | 将 pack 改造为 Idle Station 专用 | 已完成 |
| 14 | v1 | 上游同步与审计台账 | 已完成；PR #2/#3；历史回填后 2026-12-26 已审计，共 32 天 / 291 提交 / 32 Issue |
| 15 | v1 | 处理 TianGuan Star | 已完成（cd95004a，pack run 52080262355）；职业/物种 Star 门槛与可见显示已移除；时间/经验/导师门槛保留；等级后端保留但未启用 |
| 23 | v1 | 停用 CT124/移除自动同步 | 已完成 |
| 26 | v1 | 首次 Idle Station 构建/启动验证 | 已完成 |
| 27 | v1 | v1 最终任务：产出首个可开服版本 / 发布首个 `idle-*` Release | 已完成；首个 Release `idle-2026-12-27`（本地测试包）已发布，用户确认本地测试无问题；正式部署/改服名待用户执行；lore `[#28]` 首版不再阻塞（最终仍须完全切割） |
| 13 | 中后期 | 建立 stock BYOND CI 与 no-dmrun 检查 | 未开始；project 2 |
| 16 | 中后期 | 严格 SFW 清理 | backlog；project 2 |
| 25 | 中后期 | 处理旧 Release | #27 完成后阻塞已解除；未开始；project 2 |
| 28 | 中后期 | 移除 TianGuan13 lore / 完全切割 | 首版暂缓不阻塞，最终必须完成；子任务 30–34；project 2 |
| 29 | 中后期 | 统一游戏内中文译名 | 未开始；子任务 35–38；project 2 |
| 39 | v1 | 审计范围与分类策略 | 已完成 |
| 40 | v1 | 审计 bot（阿里云 DeepSeek） | 已完成；PR #2/#3；每天 00:00 UTC |
| 41 | v1 | 按日历史回填与增量 | 已完成；历史回填后 2026-12-26 已审计，共 32 天 / 291 提交 / 32 Issue |
| 42 | v1 | 阿里云百炼 API Key | 已完成；`DASHSCOPE_API_KEY` secret |
| 43 | 中后期 | 彻底移除 dmrun：残留文件、配置、测试与死钩子 | 新增；未开始；project 2 |
| 44 | 中后期 | SPLURT 独立上游审计与审核回移通道 | 新增；未开始；子任务 48–50；project 2 |
| 45 | 中后期 | 上游策略：TianGuan 13 最终快照与 SPLURT 审核回移 | 新增；未开始；子任务 51–53；project 2 |
| 46 | 中后期 | 本地化独立维护：不依赖天关 13 翻译同步 | 新增；未开始；project 2 |
| 47 | 中后期 | Idle Station 自有 lore、设定与服务器规则 | 新增；未开始；子任务 55–56；project 2 |
| 54 | v1 | 清理剩余 TianGuan wiki 外链（SOP 书、AntagInfoRules、config） | 已完成（8f0c0e0f，pack run 52005265384） |
| 55 | 中后期 | 补写 Idle Station 自有 wiki、服务器规则与官方链接（回填空 URL） | #47 子任务；未开始；project 2 |
| 56 | 中后期 | 补写 Idle Station 各部门 SOP 手册内容（回填 SOP 书链接） | #47 子任务；未开始；project 2 |
| 57 | 中后期 | 上游台账：合并到 main 后自动标记已回移 commit（CI） | 已完成（24a6d288）；push main/workflow_dispatch 写 applied |
| 58 | 中后期 | 上游审计：基于台账生成 GitHub Pages 静态查看页并自动更新 | 已完成（54ff63a9）；Pages https://idlestation13.github.io/Idle13/ |
| 59 | 中后期 | 清理未使用的上游残留 CI workflow | 已完成（54ff63a9）；30 个改名为 .yml.disabled |
| 60 | 中后期 | 上游审计：Issue 自动关闭与 Pages 日状态 | 已完成（f1d6ea8c/591790a1/1a627ef6）；6 关闭 26 开启，显式 handled 标记 |
| 61 | 中后期 | Wiki 平台与 TGStation 中文 Wiki 内容快照（自托管 MediaWiki 优先，Miraheze 备用） | #47 子任务；进行中：快照/工具完成（工作区，未提交 Git）；CT136 MediaWiki 1.47.2 已导入 TGStation 中文 Wiki 全量快照（2026-12-30；源 12,709 页 / 9,004 图片；目标 12,710 页 / 688 文章，主页面 `Main Page`；TgstationCompat 1.0.0），Miraheze 备用路径未开始 |
| 62 | 中后期 | 本地化校对台：中英互查 + 源码位置 + GitHub Pages 静态站 | 已完成（c1868b42/6eaa49e5）；Pages https://idlestation13.github.io/Idle13/i18n/；含子任务 #63 |
| 63 | 中后期 | 本地化校对台：物品图标全静态化（DMI 首帧 PNG） | 已完成（ef9725ff）；38,437 条含图标、13,306 帧、1,593 DMI、4.6 MiB；run 52289647337 |
| 65 | 玩家住房 | 玩家住房与仓库：持久化单间住所（设计阶段） | 进行中；project 3；入口子任务 #66；设计文档未提交 |
| 66 | 玩家住房 | 固定传送入口：互联中继与中央指挥部到站 | 计划中；project 3；#65 子任务 |

### Todudi 标题与界面规则（2026-12-29 最新）

- 所有 Todudi 任务标题统一使用 `[#<id>]` 前缀；当前 ID 范围 5–66。引用任务时用 `[#8]`、`[#27]`、`[#44]`、`[#60]` 这种形式。
- 项目拆分：project 1「Idle13 v1」任务已全部完成；`[#27]` 是 v1 最终任务（`[#12]` 的子任务）并已完成。project 2「Idle13 中后期」显示中后期任务（#13、#16、#28、#29、#43–#47 等）；project 3「Idle13 玩家住房与仓库」显示 [#65]（#66 为其子任务；#64 仍在 project 2）。
- 项目主列表默认只显示顶层未完成任务（`task_show_completed=false`）；已完成任务和子任务默认不显示。`[#17]`–`[#27]` 属于 `[#12]`；`[#30]`–`[#34]` 属于 `[#28]`；`[#35]`–`[#38]` 属于 `[#29]`；`[#39]`–`[#42]` 属于 `[#14]`/`[#40]`；`[#48]`–`[#50]` 属于 `[#44]`；`[#51]`–`[#53]` 属于 `[#45]`；`[#54]` 属于 `[#10]`；`[#55]`–`[#56]` 属于 `[#47]`；`[#61]` 属于 `[#47]`；`[#62]` 属于 `[#46]`；`[#63]` 属于 `[#62]`；`[#66]` 属于 `[#65]`。
- v1 blockers：无；首个 idle-* Release `idle-2026-12-27`（本地测试包）已发布，用户已确认本地测试无问题，v1 完成；正式部署待用户执行；`[#28]` 首版暂缓不阻塞。project 2/3 的任务不阻塞 v1。

---

## 6. 日常工作流

### 变更前

- 读目标文件再编辑；遵循“先读后改”。
- 确认任务/范围，不要顺手扩大到无关品牌、翻译或玩法。
- 先确认任务属于 v1（project 1）、中后期（project 2）还是玩家住房与仓库新玩法（project 3）：v1 只放首版必须做的事；中后期/新玩法任务分别放对应项目，不要塞回 v1。
- v1 首版任务统一在 `release/v1` 集成分支完成，按任务提交；验证后再合并回 `main`。不要为每个小任务单独开分支。
- 其他大改动才使用独立分支，不直接污染 `main`。
- 工作区根 AGENTS 和仓库 AGENTS 修改后保持完全一致。
- 不要把 `modular_tianguan/` 整个目录当作“全是垃圾”删除。里面同时有玩法修复、QoL、管理工具、兼容补丁和天关 lore；必须按任务 28 审计分类。
- 不要删除 `strings/i18n`、`modular_zh`、`tools/i18n` 等本地化系统，除非任务明确要求。

### 提交 / 推送

- 用户明确要求提交或推送时，才执行 `git commit` / `git push`。
- 提交前检查 `git diff --cached`、`git status`，不要误带未跟踪 secret/临时文件。
- 生产仓库和 pack 仓库是独立仓库，提交信息分别写；不要混在一起。
- 不 force-push、不改写已推送历史、不删除受保护基线 tag。
- 不自动合并上游、不自动合并 PR 到 `main`。
- 大改动完成并验证后，在 Todudi 中记录 commit；未提交时明确写“未提交”。

### 许可

- 维护 AGPL/GPLv3/CC 声明和上游署名。
- 发二进制前确认 source offer；不要分发只有二进制的包。
- 不要删除或重写上游版权头。
- `NOTICE.md`/`CREDITS.md` 已创建；修改许可、来源或附带上游组件时同步维护，发布二进制前确认 source offer。

### 内容与品牌

- 不新增成人内容。
- 当前不把 Idle Station 标记为 18+ 产品；历史来源仍需准确说明。
- **完全切割**：Idle Station 将拥有自己的 lore 与规则；TianGuan13 的 lore 最终必须完全移除。移除 TianGuan 品牌时保留事实性谱系/署名，但事实性署名不等于保留 TianGuan13 lore、设定或身份。
- 首版已完成 TianGuan 特征清理（品牌、赞助、标题页/外链、服务器名单与配置、TianGuan Star 显示/名单与职业门槛）；lore 首版可暂留，任务 28 延后，但最终必须完成，暂缓不等于放弃。
- 赞助者/捐赠者相关：保留原本仅赞助者/捐赠者可用的通用配装物品，移除 `donator_only`/`donator_tier`/`ckeywhitelist` 限制使其对所有玩家开放；蓝红球相关赞助者专属、天关专属玩偶与活动奖品类天关特殊内容直接移除。
- 翻译统一（任务 29）先做术语表与审计，不要机械批量替换导致同形异义误伤。

#### TianGuan 内容的选择性保留标准

**原则：TianGuan13 内容是选择性保留，不是整体继承；最终完全切割。**

保留候选（必须经审查，符合 Idle Station 自己的设计、内容边界和规则）：

- 通用玩法改动、bug fix、平衡/RQoL/QoL、管理工具和兼容补丁；
- 中文运行时、中文翻译、i18n 工具和本地化支持；
- 不依赖 TianGuan13 lore/身份的通用修复和功能；
- 来源和许可允许、且清理后不把 TianGuan13 设定带入 Idle Station 的内容。

移除或回退：

- TianGuan13 的 lore 与 lore 绑定内容；UAR 阵营及全部引用；
- 天关特有的 SolFed/Heliostatic/世界社会主义共和国/静日/天关大星云/列热/血日等背景修改；其中上游原有的 SolFed 等引用在任务 28 中区分后保留，不机械删光；
- TianGuan 专属身份、品牌/名称/logo、赞助与蓝红球宠物、标题页/wiki/Afdian/guide_browser 外链、服务器名单与外部配置、TianGuan Star 的显示和名单限制；
- 13.5 专用 `dmrun` 集成和运行时依赖。

混合提交/模块（例如 `modular_tianguan/`）：

- 不得整目录删除，也不得整体保留；按任务 28 和上游审计台账逐项审查；
- 保留项要说明保留理由；移除项要避免误删通用玩法/修复；暂不确定的用 `KEEP_FLAG` 或 `REVIEW` 标记，不静默保留 TianGuan13 lore/身份。

历史与许可：

- 保留完整 Git 历史、上游版权/许可声明和事实性谱系署名；这些不等于保留 TianGuan13 lore 或品牌。
- 首版可以暂时保留 lore 以避免阻塞开服，但必须在后续任务 28 中完成 TianGuan13 lore 的完全移除，并建立 Idle Station 自己的 lore 与规则。

### 本地化 / 翻译

- 运行时：`modular_zh/modules/i18n/`。
- 翻译源：`strings/i18n/zh-Hans/`（当前约 60 个 JSON 文件）。
- 工具：`tools/i18n/`。
- 术语表：`tools/i18n/mt/glossary.zh-Hans.json`。
- 已有检测：`node tools/i18n/consistency.mjs --baseline tools/i18n/consistency-baseline.txt`。
- 当前已知：332 组分叉，基线 242，新增 119；其中部分是同形异义，需人工判断。
- `Maraschino Liqueur` 例子：`datum.b589ede5fc156f17` → 马拉斯奇诺利口酒；`datum.e6cfdeac890da6c9` → 达尔马齐亚原味黑樱桃利口酒；现有同源检测抓不到，需要术语级审计。
- 不要运行 `tools/i18n` 的 `verbs --revert`；当前源码本身就是中文注入状态，revert 会把仓库打回英文。
- 玩家/管理员可见改动需要按 `html/changelogs/localization/` 的规则写更新日志；不要沿用旧 TianGuan 指令提交到 TianGuan13-splurt 或 SPLURT-zh。
- 静态校对台：`tools/localization-workbench/`（`build.mjs`、`dmi.mjs`、`check.mjs`、`site/`）。读取 `strings/i18n/en`、`zh-Hans`、`scopes.json`、`tgui-scopes.json`、`tgui-contexts.json`、术语表、`.dm`/TGUI 源码与 `.dmi` 图标，生成静态 JSON 分片和图标首帧 PNG（`sprites/`）；支持中文/英文/key/DM 路径/源码文件互查，详情显示作用域、类型定义位置、译文 JSON 行号与 GitHub 链接，卡片显示 `obj`/`mob`/`area`/`turf` 非过程词条的静态物品图标。页面只读，修订仍走 `strings/i18n/zh-Hans/` + PR；上游 SPLURT-zh 校对台是 React + 服务端 API，本工具不依赖后端/令牌/登录。
- 校对台地址：https://idlestation13.github.io/Idle13/i18n/ ，与上游审计站共用 Pages artifact，由 `.github/workflows/upstream-pages.yml` 构建（本地验证：`node tools/localization-workbench/build.mjs --out <dir>` 后运行 `node tools/localization-workbench/check.mjs --site <dir> --root .`；CI 使用 `--require-icons` 并 checkout `/**/*.dmi`）。

### 构建 / 验证

本地 sparse 工作区不足以做完整编译。使用 pack 的手动流水线：

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" workflow run package-windows.yml `
  --repo rrrrrede1/idle13-server-pack `
  -f ref=<branch-or-sha>
```

- `release_tag` 留空：只上传 Artifact，适合验证。
- 只有任务 27 的所有 blocker 完成，且用户明确要发布时，才填写 `idle-*` release tag。
- 不要把 `sync-zero-diff.yml` 加回来；不要重新引入 PAT。
- 保留 SPLURT workflow。
- 验证至少关注：`Compile DM`、资源审计、真实启动 smoke；如有 DM 兼容错误再评估 `patch-compile.ps1`。

### 上游审计

- 自动任务：每天 UTC 00:00（北京时间 08:00）由 `.github/workflows/upstream-audit.yml` 审计前一个 UTC 日；只在 `main` 生效。
- 手动历史日：
  ```powershell
  & "C:\Program Files\GitHub CLI\gh.exe" workflow run upstream-audit.yml `
    --repo IdleStation13/Idle13 --ref main -f date=2026-12-26
  ```
- 只预览、不推送分支/不建 Issue：
  ```powershell
  & "C:\Program Files\GitHub CLI\gh.exe" workflow run upstream-audit.yml `
    --repo IdleStation13/Idle13 --ref main -f date=2026-12-26 -f dry_run=true
  ```
- `force=true` 会重新审计已有提交；默认跳过 ledger 中已有结果的提交。
- 一次只触发一个日期并等待完成；workflow concurrency 会串行，但一次排太多 dispatch 可能让 pending run 被取消。回填脚本见会话记录或按日期顺序执行。
- 查看结果：
  - GitHub Issues（每个审计日一个 `[上游审计] YYYY-MM-DD`）
  - `automation/upstream-audit` 分支的 `docs/upstream-audit/ledger.json` 和 `reports/`
- 自动任务只审计前一天；不自动补历史缺口。2026-12-26 已审计，以后继续由每日 schedule 审计前一天 UTC。
- 11.25 第一次运行曾卡住，取消后重试成功；遇到单次卡住先检查 run log，再取消并重试该日期。
- 查看完成状态与 Issue 自动关闭：Pages 站点、`automation/upstream-audit` 的 ledger/日报；继承历史（`audit_date < 2026-12-26`）的 REMOVE/REVIEW/KEEP_FLAG 需要显式 `/handled <sha前缀> [DONE] [备注]` 标记（或手动运行 `upstream-handled.yml`），才能算最终完成。

### Pack / Release

- Pack 源码：`IdleStation13/Idle13`。
- Pack 仓库：`rrrrrede1/idle13-server-pack`；本地克隆和 working copy 分别见第 3 节。
- 已有首个 Idle Station Release：`idle-2026-12-27`（本地测试包）；旧 `server-*` 为历史归档。
- 不自动同步 `rrrrrede1/Tianguan13`；手动 Sync fork。
- 后续正式发布、再发布、切换 Latest 或改写旧 Release 标题仍需用户明确要求。
- 不删除旧 `server-*` Release；它们要保留为历史归档，后续在任务 25 处理。

---

## 7. 常见陷阱

- **把 SPLURT-zh 当 SPLURT 父项目**：错误。SPLURT-zh 是 TianGuan13 的中文翻译分支。
- **以为 `main` 已完全去品牌**：错误。v1 清理已合并到 `main`，但仍保留 TianGuan13 lore、旧 `server-*` Release 与待清理模块；`[#28]` 只是暂缓，最终必须完全切割。
- **以为 lore 清理仍是首版 blocker**：错误。用户最新决定首版可暂留 lore；`[#28]` 后续再做。**但以为暂缓等于放弃也是错误的**：最终必须完全移除 TianGuan13 lore，并建立 Idle Station 自己的 lore 与规则。
- **以为选择性保留等于整体继承 TianGuan13**：错误。只保留经审核、符合 Idle Station 设计/内容边界/规则的玩法、修复、QoL、兼容补丁和本地化；TianGuan13 lore、身份、品牌、赞助等不保留。标准见第 6 节。
- **以为 TianGuan Star 属于“lore 暂留”可以保留显示**：错误。`[#15]` 已完成：职业/物种门槛与玩家可见 Star 显示已移除，名单为空；后续不要恢复 TianGuan Star。
- **以为 NOTICE/CREDITS 只是可选附件**：错误。它们是公开二进制发布与 AGPL 源码提供说明的一部分；修改许可、来源或附带上游组件时必须同步更新。
- **把中后期或新玩法任务加回 v1 项目**：错误。project 1 只保留首版任务，project 2 承接中后期，project 3 承接玩家住房与仓库新玩法；v1 最终任务是 #27。
- **以为 #6 已完成就等于 dmrun 彻底清理完**：错误。#6 只移除 runtime 模块与 include；彻底清理见 #43（含残留 README/dmrun.json/测试/死钩子）。
- **把 README 旧句 “No production server pack yet” 当成事实**：该旧句已在本次 README 更新中移除；Pack 仓库已有首个 `idle-*` Release（`idle-2026-12-27`，本地测试包），但不是正式部署版；以 Todudi 和 pack 目录为准。
- **以为 pack 有自动同步**：错误。CT124 已关闭，自动同步 workflow 已删除；零差异镜像手动 Sync fork。
- **以为 pack 需要 PAT**：错误。只手动构建，不需要 `SYNC_TOKEN`。
- **以为打包需要 `dmrun`**：错误。目标 stock BYOND 516.1693。
- **以为 `modular_dmrun/` 还在**：已删除；不要再引入。
- **本地 `Test-Path` 判定仓库没有某文件**：sparse checkout 可能没检出；用 `git ls-tree`/`git show`。
- **删除 `modular_tianguan` 全部内容**：会连带删掉玩法/RQoL/修复；任务 28 要先审计。
- **把翻译分叉机械统一**：存在同形异义和不同英文源；先术语表、后报告、后门禁。
- **在未获确认时发布 Release**：不允许；当前已有本地测试包 `idle-2026-12-27`；后续正式发布或重新发布仍需用户明确要求。
- **把 `git clone --no-checkout` 临时仓库留在工作区**：VS Code 会把空工作树显示成数万条“暂存删除”。审计脚本在系统临时目录运行；本地测试完必须清理，不要放在 `Idle13project\_tmp`。
- **以为 schedule 能补历史**：schedule 只审计前一个 UTC 日；历史日期要手动按天 `workflow_dispatch`。
- **一次排多个审计 dispatch**：concurrency 组会串行，pending run 可能被后续排队取消；要等一个完成再触发下一个。
- **把审计 `history_status` 当精确证据**：目前是文件存在性启发式，不是 patch 完全比对；`audit_date < 2026-12-26` 的 `ALREADY_APPLIED` / `PARTIAL` / `REMOVED` 只是 fork 继承历史与模块删除的结果，不能当作用户已处理；REMOVE / REVIEW / KEEP_FLAG 需要显式 `handled=DONE`。
- **再次引入 Pullfrog**：当前审计是直接调用 OpenAI-compatible API；不要为了“agent 平台”再增加 GitHub App/OIDC。
- **删除 `automation/upstream-audit` 分支**：它保存 ledger 和报告；不要当作临时分支删掉。
- **以为审计能自动改代码**：它只生成分类/报告/Issue，不自动回移、不自动合并。
- **AGENTS 两份内容漂移**：工作区根和仓库内 `AGENTS.md` 必须保持完全一致；修改后同步并提交，新 session 以磁盘文件为准。

---

## 8. 每次 session 的检查清单

```text
[ ] 读 AGENTS.md（根目录和仓库内版本一致）
[ ] Todudi 拉取 Idle13 v1（project_id=1）、Idle13 中后期（project_id=2）与 Idle13 玩家住房与仓库（project_id=3）任务，并确认任务归属
[ ] 读相关任务 note/blocked_by，确认要做什么
[ ] git status / git log 确认分支和未提交改动
[ ] 判断文件是否被 sparse 排除
[ ] 如涉及上游审计：查看 automation/upstream-audit 分支 ledger、最近 Issue、schedule 状态
[ ] 明确当前任务是否 Release blocker、是否涉及许可/历史/成人内容
[ ] 改动后记录测试/构建证据
[ ] 清理本地临时 clone（尤其 --no-checkout），不要留在工作区
[ ] 更新 Todudi 状态；只有用户要求才提交/推送
```

---

## 9. 关键项目规则速查

- 目标：**Space Station 13 / BYOND，中文优先，stock BYOND 516.1693**。
- 不使用：**dmrun、13.5、CT124、自动镜像同步、PAT**。
- 保留：**完整历史、上游署名、SPLURT workflow、旧 Release 归档、经审核选择性保留的玩法/修复/本地化**。
- 不直接合并：**SPLURT / SPLURT-zh**。
- #8/#9/#10/#15（含 #54）已完成，v1 blockers 清零；首个 idle-* Release `idle-2026-12-27`（本地测试包）已发布，用户已确认本地测试无问题，v1 完成；正式部署待用户执行。自有 wiki/规则/SOP 内容回填见 #55/#56（project 2）。
- 内容策略：**TianGuan 内容选择性保留（标准见第 6 节），不整体继承**。
- 完全切割：**Idle Station 将拥有自己的 lore 与规则；TianGuan13 lore 最终必须完全移除。首版暂留 lore、任务 28 延后且不阻塞首版，但暂缓不等于放弃；翻译统一（29）也未设为 blocker**。
- 发布：**已发布首个 idle-* Release `idle-2026-12-27`（本地测试包），用户已确认本地测试无问题，v1 完成；正式部署/改服名待用户执行，后续发布需用户明确要求**。
- Todudi：**project 1「Idle13 v1」只保留首版任务，最终任务 `[#27]`；中后期任务在 project 2「Idle13 中后期」；玩家住房与仓库新玩法在 project 3「Idle13 玩家住房与仓库」（当前 [#65]、子任务 [#66]）**。
- dmrun：**#6 只完成 runtime 移除；彻底清理在 #43（中后期）**。
- 上游审计：**每天 00:00 UTC 自动审计前一天；数据在 `automation/upstream-audit`；只报告不合并**。
- 审计页面/关闭：**Pages https://idlestation13.github.io/Idle13/；Issue 仅在当天全部完成或全 REMOVE 时自动关闭；继承历史（<2026-12-26）的 KEEP_FLAG/REMOVE/REVIEW 必须显式 `/handled <sha> [DONE] [备注]` 才算最终完成；已关闭 Issue 不自动重开**。
- 本地化校对台：**`tools/localization-workbench/` 静态只读站，Pages `/Idle13/i18n/`；中英/key/DM 路径/源码互查 + 静态物品图标（DMI 首帧 PNG，obj/mob/area/turf 非过程词条），修订直接改 `strings/i18n/zh-Hans/` 发 PR，不走站内投稿**。
- 跟踪：**Todudi 是任务状态唯一来源**。
