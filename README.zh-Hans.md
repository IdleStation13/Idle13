<p align="center">
  <img src="assets/ascii-art-text.png" alt="Idle Station" width="557" height="72">
</p>

# Idle Station

**一个由社区独立维护、正在建立自身 lore 与规则的 /tg/station 分支。**

[English](README.md) | **简体中文**

> **状态：已有可本地测试的发布包。** 首个 Idle Station 发布包已发布并通过本地测试。正式生产部署尚未宣布；lore 切割、严格 SFW 清理和后续本地化工作仍在进行中。

## 项目概览

| 项目 | 说明 |
|---|---|
| 项目名 | Idle Station（`Idle13`） |
| 仓库 | [`IdleStation13/Idle13`](https://github.com/IdleStation13/Idle13) |
| 基础 | 天关13（TianGuan13）的 Space Station 13 代码库（仅代码谱系） |
| 设定 | Idle Station 自己的 lore 与规则；天关13 的 lore 将被完全移除 |
| 运行时 | 原版 BYOND（目标版本：516.1693）；**不使用 dmrun** |
| 内容 | **游戏内 ERP-free**；仍有上游代码/资源残留；严格 SFW 清理列入后续待办 |
| 许可 | 代码 AGPL-3.0；资源 CC-BY-SA 3.0（部分为 CC-BY-NC-SA 3.0） |
| 隶属 | 由社区独立维护的 /tg/station 分支；与天关13 完全切割；不是天关官方项目 |
| 状态 | 已有本地测试发布包；正式生产部署待定 |

## 项目资源

- **Wiki（中文）：** [Idle Station Wiki](https://wiki.infiniteblack.dev) —— 目前是 TGStation 中文 Wiki 的内容快照；Idle Station 自己的 lore、设定与规则仍在编写中。
- **上游审计：** [总览与每日报告](https://idlestation13.github.io/Idle13/) · [原始台账](https://github.com/IdleStation13/Idle13/blob/automation/upstream-audit/docs/upstream-audit/ledger.json) · [日报](https://github.com/IdleStation13/Idle13/tree/automation/upstream-audit/docs/upstream-audit/reports) · [工作方式](docs/upstream-audit/README.md)
- **本地化校对台：** [i18n 工作台](https://idlestation13.github.io/Idle13/i18n/) —— 只读的中英互查，带源码位置和静态物品图标；翻译修订仍通过 `strings/i18n/zh-Hans/` 和 PR 提交。说明见 [tools/localization-workbench/README.md](tools/localization-workbench/README.md)。

## Idle Station 是什么？

Idle Station 是一个由社区独立维护、正在建立自身 lore 与规则的 /tg/station 分支。它的当前代码从天关13（TianGuan13）的 Space Station 13 代码库出发；天关13 是 SPLURT 的中文下游，并移除了显式 ERP 代码。成立背景是：天关13 已宣布关闭其 13 服务器，并将开发重心转向 **13.5 / dmrun**。Idle Station 希望在原版 BYOND 上保留一个 Space Station 13 代码库。

Idle Station 与天关13 是**完全切割**的关系，而不是改名后的延续。这不仅仅是移除只服务于 13.5 的 dmrun 集成，以及天关专属身份、赞助和品牌元素：天关13 的 lore 将被完全移除，Idle Station 将拥有自己的 lore 与规则。对于来自天关13 的内容，本项目**选择性保留**，而不是整体继承——玩法改动、修复和中文界面只在与 Idle Station 自身的设计、内容边界和审核规则相符时才保留。权威的保留标准写在 [AGENTS.md](AGENTS.md)。目标是提供一个稳定、可自托管、仍可接受经审核上游修复的 13 代码库。

Idle Station **不是**天关13 的官方继任项目。它由独立维护者维护，与天关团队没有隶属关系，也未获得其背书。

## 为什么保留 13？

13 线稳定、熟悉，仍有活跃玩家。13.5 / dmrun 正在积极开发中，目前不适合我们的上线需求。这不是对 13.5 的否定：想玩 13.5 的玩家请使用上游项目。本分支明确以原版 BYOND 为目标，不支持 dmrun。

感谢天关团队及其贡献者在 13 线上的工作，也祝 13.5 顺利。这份致谢针对代码及其作者，不代表 Idle Station 延续天关13 的 lore、设定或身份。

## 独立性说明

Idle Station 独立维护，与以下项目或其维护者**没有隶属、赞助或背书关系**：

- 天关13 团队；
- SPLURT；
- Bubberstation、Skyrat；
- /tg/station；
- 其他上游项目或贡献者。

*TianGuan*、*SPLURT*、*Bubberstation*、*Skyrat*、*/tg/station* 等名称只用于说明来源和致谢。我们不使用上游 logo 作为自己的项目标识，也不暗示获得上游认可。

上游项目不对本分支负责。Idle Station 的问题和服务器支持请求请提交到本仓库，不要打扰上游维护者。如果同一个问题也存在于上游，再另行向上游报告。

## 上游谱系

```text
/tg/station
└─ Bubberstation（TG 系；SPLURT 的父代码库）
   └─ SPLURT-Station/S.P.L.U.R.T-tg（SPLURT）
      └─ TianguanStation/Tianguan13（天关13）
         └─ IdleStation13/Idle13（Idle Station）
```

| 项目 | 角色 |
|---|---|
| [/tg/station](https://github.com/tgstation/tgstation) | Space Station 13 的原始代码库，本谱系的根。 |
| [Bubberstation](https://github.com/Bubberstation/Bubberstation) | TG 系代码库，SPLURT 的父代码库。 |
| [SPLURT-Station/S.P.L.U.R.T-tg](https://github.com/SPLURT-Station/S.P.L.U.R.T-tg) | Bubberstation 的 18+ 下游；天关13 的直接上游，也是许多后续分支代码、内容和系统的来源。 |
| [TianguanStation/Tianguan13](https://github.com/TianguanStation/Tianguan13) | 天关13，SPLURT 的中文下游；移除显式 ERP，加入天关模块。它是 Idle Station 的直接**代码基础**；其 lore、设定与身份不会被延续。 |
| [IdleStation13/Idle13](https://github.com/IdleStation13/Idle13) | 本仓库：由社区独立维护的 /tg/station 分支；选择性保留经审核的天关13 玩法与本地化工作，同时正在完成与天关13 lore、身份和规则的完全切割。 |

SPLURT 和 SPLURT-zh 是两个不同的项目：**SPLURT 是上游代码库，SPLURT-zh 是天关13 的专门中文翻译分支**。SPLURT-zh 不是天关13 的父项目，也不是 Idle Station 的祖先。SPLURT-zh 同时从 `sernseek/Bubberstation` 移植中文运行时、工具和译文。

SPLURT 是 18+ 代码库，包含显式成人内容。Idle Station **不直接合并 SPLURT**；它的直接基础是天关13，而天关13 已应用 ERP-free 边界。翻译和运行时改动可以在审核后从 SPLURT-zh 获取。

完整的上游 Git 历史会保留，用于署名和同步；不重写历史。

## 本分支的改动

以下概括 v0.1 的清理工作和更长期的完全切割。初始清理已产出首个可本地测试的发布包；lore 切割和严格 SFW 清理仍在进行中。

| 方面 | Idle Station 的决定 |
|---|---|
| 运行时 | 原版 BYOND；不使用 dmrun、不支持 13.5。 |
| 玩法与本地化 | 按 [AGENTS.md](AGENTS.md) 中的保留标准，选择性保留天关13 的玩法改动、修复和中文界面；不整体继承天关13 内容。 |
| Lore 与规则 | Idle Station 将拥有自己的 lore 与规则；天关13 的 lore 将作为完全切割的一部分被完全移除。 |
| 品牌与身份 | 使用 Idle Station 自己的名称和字标；移除天关赞助者限定配装门槛（符合条件的配装对所有玩家开放）、天关专属玩偶、蓝红球私人宠物、活动奖品、TianGuan Star 显示、标题页天关 wiki/爱发电链接、天关 logo、指南浏览器外链。 |
| 内容 | 保持当前游戏内 ERP-free 边界；残留的上游代码/资源后续清理。 |
| 上游 | 只做审核后的选择性回移；不直接合并 SPLURT。 |
| 许可 | 代码 AGPL-3.0；资源 CC-BY-SA/CC-BY-NC-SA；不改许可。 |

来自天关13 的内容是选择性保留，而不是整体继承。哪些内容保留、移除或标记待审，以 [AGENTS.md](AGENTS.md) 中的权威规则为准：经审核的玩法修复、QoL、兼容工作和中文/本地化可以保留；天关13 的 lore、身份、品牌、赞助宣传、赞助者限定配装门槛、外链、服务器名单和 13.5/dmrun 集成不保留。天关13 lore 的移除以及 Idle Station 自己 lore 与规则的建立，仍属于计划中的工作。

## 内容提示

Idle Station 保持 **游戏内 ERP-free 边界**。当前代码树中仍留有部分上游成人/恋物代码和资源作为**未启用的残留**，包括 vore、carriers 相关引用。它们在游戏内不是启用的玩家可见系统，只是留在源码树里的遗留内容。

Git 历史也包含上游的成人内容提交。历史会保留，我们不计划重写它。严格 SFW 清理是后续独立里程碑；除非另建干净历史的项目，否则它只会作用于维护中的当前代码树。当前源码树尚未完成 SFW 清理。

不要新增成人内容。如果你现在就需要一个严格 SFW 的项目，本仓库不适合。

## 路线图

不设日期。这是志愿维护项目，顺序可能变化。Idle Station 以维护和社区工作为主，但完成切割、建立自己的 lore 与规则是其长期方向的一部分。

### Phase 0 — 仓库与历史

- [x] 创建独立组织和仓库。
- [x] 基于天关13 的 Space Station 13 代码线建立 /tg/station 分支，并保留完整上游历史。

### v0.1 — 清理 13 核心

- [x] 移除 `modular_dmrun/` 和 `tgstation.dme` 中的 dmrun include。
- [x] 保持原版 BYOND 516.1693 可编译。
- [x] 移除天关赞助者限定配装门槛（符合条件的配装对所有玩家开放）、天关专属玩偶、蓝红球宠物和活动奖品，并移除 TianGuan Star 显示。
- [x] 移除天关 logo、标题页 wiki/爱发电链接和指南浏览器链接。
- [x] 清空旧管理员、导师、资深玩家和 TianGuan Star 玩家名单，并将外部 wiki/规则/Discord/GitHub 服务器链接留空。
- [ ] 按 [AGENTS.md](AGENTS.md) 的保留标准，选择性保留并审核天关13 的玩法改动和修复。
- [x] 完成编译、启动和冒烟测试。

### v0.2 — 可自托管

- [x] 发布独立的服务器打包仓库（仅手动构建）；首个 idle-* 发布包（idle-2026-12-27）已发布，并已通过本地测试。
- [x] 补充 AGPL 声明、CREDITS 和源码提供链接（[NOTICE.md](NOTICE.md)、[CREDITS.md](CREDITS.md)）。
- [ ] 增加 CI：原版 BYOND 编译、无 dmrun 检查、单元测试、启动冒烟测试。
- [x] 添加 `baseline/` tag 和上游同步台账。
- [x] 发布构建与打包文档。

### v0.3 — 社区维护

- [x] 发布每日上游审计台账和静态审计总览。
- [x] 发布本地化校对台。
- [x] 发布 Idle Station Wiki（TGStation 中文 Wiki 内容快照）。
- [ ] 选择性回移经过审核的上游修复。
- [ ] 持续更新中文翻译和 i18n 工具。
- [ ] 发布稳定的服务器配置指南。
- [ ] 建立 issue / pull request 流程。

### 后续 — 完全切割设定

- [ ] 完全移除天关13 的 lore。
- [ ] 编写 Idle Station 自己的 lore、设定和服务器规则。
- [ ] 按 [AGENTS.md](AGENTS.md) 的保留标准审查剩余的带天关13 特征的内容。

### 待办（Backlog）

- [ ] 严格 SFW 清理：移除残留的 vore、carriers、lewd 资源和相关引用。
- [ ] 可选：清理带 TianGuan 前缀的内部模块命名。
- [ ] 可选：移除遗留的 donor / Star 基础设施。

### 不在范围内

- 13.5 / dmrun 运行时或启动器支持。
- 延续天关13 的 lore、设定、身份或品牌，或声称自己是其官方继任者。
- 直接合并 SPLURT 或 SPLURT-zh。
- 闭源分发或附加更严格许可。

## 开发与构建

- **运行时目标：** 原版 BYOND，目前目标版本 **BYOND 516.1693**。
- **入口：** `tgstation.dme`。
- **构建工具链：** 原版 DreamMaker / 项目构建脚本。不需要也不支持 dmrun。
- **中文本地化：** 运行时在 `modular_zh/modules/i18n/`，译文在 `strings/i18n/`，工具在 `tools/i18n/`。
- **服务器打包：** 使用 [`rrrrrede1/idle13-server-pack`](https://github.com/rrrrrede1/idle13-server-pack) 中的手动 GitHub Actions 构建；首个 Idle Station 发布包（`idle-2026-12-27`）已发布并通过本地测试，正式部署与服务器名称待定。Artifact 构建用于验证。

服务端默认中文；代码标识符保持英文。翻译改动应遵循现有 i18n 工具和测试流程。

## 许可

本仓库是 AGPL 代码的下游，必须保持许可兼容。

| 材料 | 许可 / 条款 |
|---|---|
| 游戏代码 | **GNU AGPL-3.0**。早于上游 2014 年许可分界的旧代码适用 **GPLv3**。见 [`LICENSE`](LICENSE) 和 [`GPLv3.txt`](GPLv3.txt)。 |
| 美术、图标、音效等资源 | 除非另有说明，否则为 **CC-BY-SA 3.0**。部分资源可能为 **CC-BY-NC-SA 3.0**，会限制商业使用。 |
| TGS DMAPI | MIT，具体见上游文件。 |
| `sernseek/dmrun` | MIT。本分支不使用、不随包分发 dmrun 运行时。 |
| 新贡献 | 代码按 AGPL-3.0；资源必须采用兼容的 CC-BY-SA/CC-BY-NC-SA 许可并正确署名。 |

重要义务：

- 保留 `LICENSE`、`GPLv3.txt`、上游版权声明和署名。
- 不得将本仓库改为闭源或更严格的许可。
- 如果你运行修改后的公开服务器，AGPL §13 要求向用户提供对应源码。本公开仓库即本项目的源码提供地址。
- 不得删除资源或源码文件中的 credits 与许可声明。
- 不得把 CC-BY-NC-SA 资源用于付费产品或付费服务器权益。
- 本仓库按现状提供，不附带担保。

### ASCII/ANSI 字标

顶部字标是用 TheDraw 字体 **Acidscape2S** 经 [Text to ASCII Art Generator (TAAG)](https://patorjk.com/software/taag/) 生成的 *Idle Station* 字符画。仓库不包含字体文件本身。

## 致谢

Idle Station 建立在许多上游项目和贡献者的工作之上：

- /tg/station 及所有贡献者；
- Skyrat、Bubberstation 贡献者；
- SPLURT、SPLURT-zh 贡献者；
- 天关13 贡献者和天关社区；
- 中文翻译、i18n 和工具链贡献者；
- 所有维护和测试 SS13 分支的人。

上游名称和 logo 归各自所有者所有，本仓库只将其用于事实性署名。许可与源码提供说明见 [NOTICE.md](NOTICE.md)，完整致谢见 [CREDITS.md](CREDITS.md)。

## 参与贡献

参与贡献前请先阅读 [AGENTS.md](AGENTS.md)。大改动请先开 issue。

- `main` 保持在原版 BYOND 上；不要加入 dmrun 或 13.5 专用代码。
- 不要新增成人内容。
- 不要直接合并 SPLURT 或 SPLURT-zh；回移必须经过审核，并遵守当前内容边界。
- 代码贡献按 AGPL-3.0 接受；资源贡献必须许可兼容并正确署名。
- 保留上游署名和许可声明。
- 不要声称代表天关13 或任何上游项目。
- 欢迎中文和英文贡献。
- 保持尊重和建设性。

## 链接

- [仓库](https://github.com/IdleStation13/Idle13)
- [Issues](https://github.com/IdleStation13/Idle13/issues)
- [Wiki：Idle Station Wiki（中文）](https://wiki.infiniteblack.dev)
- [上游审计总览](https://idlestation13.github.io/Idle13/)
- [上游审计原始台账](https://github.com/IdleStation13/Idle13/blob/automation/upstream-audit/docs/upstream-audit/ledger.json)
- [本地化校对台](https://idlestation13.github.io/Idle13/i18n/)
- [English README](README.md)
- [项目指南与保留标准（AGENTS.md）](AGENTS.md)
- [许可与源码提供说明（NOTICE.md）](NOTICE.md)
- [致谢（CREDITS.md）](CREDITS.md)
- [上游：天关13](https://github.com/TianguanStation/Tianguan13)
- [SPLURT-zh（天关13 的专门中文翻译分支）](https://github.com/sernseek/S.P.L.U.R.T-tg/tree/master)
- [SPLURT](https://github.com/SPLURT-Station/S.P.L.U.R.T-tg)
