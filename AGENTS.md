# Idle Station 贡献者与代码代理指南

本文件面向为 Idle Station（`IdleStation13/Idle13`）提交代码、文档、翻译或资源的贡献者与代码代理。它只描述公开协作规范；本地维护者的内部记录不属于本仓库，也不应提交到本仓库。

开始工作前，请先阅读 [README.md](README.md)、本文件、[.github/CONTRIBUTING.md](.github/CONTRIBUTING.md) 以及相关的 [.github/guides/](.github/guides/) 文档。

## 项目定位

Idle Station 是一个由社区独立维护的 /tg/station 分支，目标是建立自己的 lore 与规则，中文优先。

- 直接代码基线是 TianGuan13 的 13 线；Idle Station 与 TianGuan13 是**完全切割**关系，不是改名延续。
- 与 TianGuan13、SPLURT、Bubberstation、Skyrat、`/tg/station` 等上游没有隶属关系，也未获得其背书。
- 目标运行时是原版 BYOND，当前目标版本 **516.1693**。
- 当前游戏内边界是 **ERP-free**；上游遗留的成人/恋物代码与资源属于未启用残留，严格 SFW 清理仍在后续计划中。
- 不新增成人内容；当前不把 Idle Station 宣传为 18+ 项目，也不要声称历史中从未有成人内容。
- 服务端默认中文，代码标识符保持英文。

## 不可违反的许可与署名要求

- 游戏代码：**AGPL-3.0**；早于上游 2014 年许可分界的旧代码：**GPLv3**。
- 美术、图标、音效等资源：默认 **CC-BY-SA 3.0**；部分可能为 **CC-BY-NC-SA 3.0**，以文件级声明为准。
- TGS DMAPI：MIT。
- 不得删除或改写 `LICENSE`、`GPLv3.txt`、`NOTICE.md`、`CREDITS.md`，以及源码和资源中的版权、许可与署名声明。
- 不得改为闭源或更严格的许可。
- 公开发布二进制时必须同时提供对应源码；本公开仓库是项目的 source offer。修改许可、来源或附带的上游组件时，同步维护 [NOTICE.md](NOTICE.md) 与 [CREDITS.md](CREDITS.md)。
- 新贡献代码按 AGPL-3.0 接受；资源必须许可兼容并保留署名。
- 上游名称与 logo 只用于事实性谱系和署名，不得用作 Idle Station 的身份标识，也不得暗示获得背书。

## 运行时与内容边界

- 只支持原版 BYOND。不要引入、恢复或定义 `dmrun`，不要添加 13.5 专用启动器、打包逻辑或运行时依赖。
- 不直接合并 SPLURT 或 SPLURT-zh；上游改动只能经审查后回移，并遵守当前内容边界。
- 保持 ERP-free 的游戏内边界，不新增成人内容，也不要把成人内容重新接入玩法。
- 当前源码树中还可能存在未启用的上游残留；不要声称源码已经严格 SFW-clean。

## 上游内容取舍标准

**原则：TianGuan13 的内容是选择性保留，不是整体继承；最终目标是完全移除 TianGuan13 的 lore，并建立 Idle Station 自己的 lore 与规则。**

保留候选（必须经过审查，并符合 Idle Station 的设计、内容边界和规则）：

- 通用玩法改动、bug fix、平衡/RQoL/QoL、管理工具和兼容补丁；
- 中文运行时、中文翻译、i18n 工具和本地化支持；
- 不依赖 TianGuan13 的 lore 或身份的通用修复和功能；
- 来源与许可允许、且清理后不会把 TianGuan13 的设定带入 Idle Station 的内容。

移除或回退：

- TianGuan13 的 lore、lore 绑定内容，以及 UAR 阵营及相关引用；
- 只服务于 TianGuan13 背景的设定修改；清理时注意区分上游原本就存在的引用，不要机械删光；
- TianGuan13 的专属身份、品牌/名称/logo、赞助内容、蓝红球宠物、天关专属玩偶与活动奖品；
- 标题页/wiki/Afdian/guide_browser 等 TianGuan13 外链、服务器名单与外部配置；
- TianGuan Star 的玩家可见显示与名单/职业门槛限制；
- 13.5 专用的 `dmrun` 集成和运行时依赖。

混合内容（例如 `modular_tianguan/`）：

- 不得整目录删除，也不得整体保留；按逐项审查或已有的上游审计记录处理；
- 保留项说明保留理由；移除项要避免误删通用玩法与修复；
- 暂不确定的内容标记为待审，不要静默保留 TianGuan13 的 lore 或身份。

历史与署名：

- 保留完整上游 Git 历史、上游版权/许可声明和事实性谱系署名；这些不等于保留 TianGuan13 的 lore、设定或品牌。
- 不要声称 Idle Station 是天关13 或其他上游项目的官方继任者。
- 逐项审计结果和完整分类说明见 [上游审计说明](docs/upstream-audit/README.md) 与 [审计策略](tools/upstream-audit/POLICY.md)。

## 协作流程

- 大改动请先开 issue 说明范围；常规修复可以直接提 PR。
- 贡献者不要直接向 `main` 推送；改动通过 pull request 提交。
- 不要 force-push、不要重写已推送历史、不要删除 `baseline/` tag。上游 Git 历史用于署名和同步，必须保留。
- 一次 PR 聚焦一个可审查的主题；提交信息写清改了什么、为什么。
- 修改前先读目标文件；遵循“先读后改”。不要顺手扩大到无关的品牌、翻译或玩法。
- 完成改动前运行相关检查；涉及编译、启动的改动说明验证方式。不要声称没有实际执行过的验证。
- 玩家或管理员可见的改动必须按 [本地化更新日志说明](html/changelogs/localization/README.md) 写游戏内更新日志。
- 不要提交 token、密码、密钥、凭据或本机路径；不要把内部运维记录、私有设计文档或个人笔记写进仓库。

## Git 收尾与文档更新

- 开始实现前只检查相关仓库的状态、当前分支与必要的历史。保留工作区已有改动；不要为“干净”擅自 stash、reset、checkout 或 clean。一个可独立验收的交付用一个短期主题分支；不要每改一行建分支，也不要把已合入旧分支（包括历史 `release/v1`）当新工作基线。并行工作才使用独立 worktree，同一工作树不要并发切分支。
- 按任务范围修改和验证；提交、推送、合并、发布是不同动作，只执行被授权的部分。不得把无关改动、临时文件或秘密带入提交。不 force-push、不改写已推送历史。贡献者通过 PR 提交；维护者的本地授权不自动延伸为发布授权。
- 收尾必须报告：**状态；仓库与分支及核验范围；改动与提交（未提交写原因）；实际执行的验证与未测项；更新的文档或无需更新的原因；未推送/未合并/待清理的 Git 状态；待人工验收或授权项。** 构建、smoke、人工测试分开表述，不把未验证写成完成。
- 收尾时核对本次受影响文档。README 只写长期项目介绍、使用/构建入口、对外限制、许可和链接；任务清单、完成勾选、commit 列表、CI run 和临时部署进度不写进 README。任务状态在对应管理工具或 issue 中维护，不要求所有文档互相复制。
- 删除已有本地/远端分支需明确授权；即便获授权，也仅清理本任务拥有、已确认无独有提交的已合并分支。先核对目标历史和分支归属，不用 `-D` 掩盖未合并，不删受保护 tag、保存台账的自动化分支、未合并工作或其他人的 worktree。清理自己创建的临时 worktree 前确认无待处理改动。

## 目录与模块约定

- Idle Station 自有的新模块放在 `modular_idle/modules/<module_name>/`，详见 [modular_idle/README.md](modular_idle/README.md)。不要把 Idle Station 自有的新内容放进 `modular_tianguan/`、`modular_zubbers/` 或其他上游模块目录。
- 模块通常使用 `code/` 存放 `.dm` 文件，资源放在模块自己的 `icons/`、`sound/` 等目录，并附公开的 `readme.md`。
- 所有 `.dm` 文件都需要在 [tgstation.dme](tgstation.dme) 中通过 `#include` 注册；放在现有模块块之后，遵循文件中的 `// END_INCLUDE` 边界。
- 尽量不直接修改上游模块文件；需要覆盖行为时，沿用仓库已有的模块覆盖方式（如 `master_files`）。
- 若模块包含图标、音效、地图、JSON、HTML 等运行时资源，确认打包脚本和 CI 的资源清单会将其带入发布包。
- 不要删除 `strings/i18n`、`modular_zh`、`tools/i18n` 等本地化系统，除非任务明确要求。

## 上游审计与回移

- 上游审计每天审计前一个 UTC 日，只生成分类、报告和台账，不自动回移、不自动合并。
- 分类为 `KEEP`、`REMOVE`、`KEEP_FLAG`、`REVIEW`；`KEEP` 仍需人工实现并验证，其他分类按审计规则处理。
- 审计总览见 [GitHub Pages 审计站](https://idlestation13.github.io/Idle13/)，原始数据和日报位于自动化分支；使用说明见 [docs/upstream-audit/README.md](docs/upstream-audit/README.md)。
- 不要为了“同步上游”直接合并上游仓库；回移必须逐项审查并保留上游署名。

## 本地化与翻译

- 翻译源在 `strings/i18n/zh-Hans/`，运行时在 `modular_zh/modules/i18n/`，工具在 `tools/i18n/`。
- 术语表在 `tools/i18n/mt/glossary.zh-Hans.json`；新增术语先查术语表。
- 不要机械批量替换同形异义或来源不同的词条；先做术语级审计。
- 不要运行 `tools/i18n` 中会回退当前中文注入状态的命令（例如 `verbs --revert`），除非任务明确要求。
- 只读的本地化校对台见 [本地化工作台](https://idlestation13.github.io/Idle13/i18n/)；修订仍通过 `strings/i18n/zh-Hans/` 和 pull request 提交。

## 工具与资源

- 项目 Wiki（中文）：[wiki.infiniteblack.dev](https://wiki.infiniteblack.dev)
- 上游审计总览：[idlestation13.github.io/Idle13](https://idlestation13.github.io/Idle13/)
- 原始审计台账：[automation/upstream-audit 的 ledger.json](https://github.com/IdleStation13/Idle13/blob/automation/upstream-audit/docs/upstream-audit/ledger.json)
- 本地化校对台：[idlestation13.github.io/Idle13/i18n](https://idlestation13.github.io/Idle13/i18n/)
- 贡献流程：[.github/CONTRIBUTING.md](.github/CONTRIBUTING.md)
- 开发指南：[.github/guides/](.github/guides/)
- 项目概览、许可与源码提供：[README.md](README.md)、[NOTICE.md](NOTICE.md)、[CREDITS.md](CREDITS.md)
