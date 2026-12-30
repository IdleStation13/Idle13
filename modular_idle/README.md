# modular_idle

Top-level namespace for modular content maintained by Idle Station itself, alongside the existing upstream module trees (`modular_skyrat`, `modular_zubbers`, `modular_zzplurt`, `modular_tianguan`, `modular_zh`). This directory currently contains only this README; modules are added when they are ready.

## English

### Purpose

`modular_idle/` is for Idle Station's own new modules. It keeps Idle Station-specific work separate from upstream module directories and from TianGuan13's module tree.

### Layout

```text
modular_idle/
└─ modules/
   └─ <module_name>/
      ├─ code/
      ├─ icons/       # optional
      ├─ sound/       # optional
      ├─ other data/  # optional
      └─ readme.md
```

### Conventions

- Use `modular_idle/modules/<module_name>/` for each module. Use clear, lowercase snake_case names.
- Keep modules self-contained. Do not put Idle Station's own new modules inside `modular_tianguan/` or another upstream module directory.
- Register every `.dm` file in `tgstation.dme` with an `#include` in the modular include section, following the existing module ordering and keeping the `// END_INCLUDE` boundary.
- Prefer the repository's existing override conventions (for example, `master_files`) over editing upstream module source files directly.
- Add a public `readme.md` to each module describing its purpose, behavior, configuration, and asset attribution/license.
- Runtime assets such as icons, sounds, maps, JSON, and HTML are read from disk in some cases. Make sure the packaging/deploy scripts and CI resource lists include them so they ship with server packages.
- Player- or admin-visible changes need an in-game changelog entry under `html/changelogs/localization/` following [its README](../html/changelogs/localization/README.md).
- Follow the repository [AGENTS.md](../AGENTS.md), [.github/CONTRIBUTING.md](../.github/CONTRIBUTING.md), license, and content-boundary rules. The runtime target is stock BYOND; do not add dmrun or 13.5-only code, and do not add new adult content.
- Do not commit private notes, internal task records, or unpublished design documents to this directory.

## 简体中文

### 用途

`modular_idle/` 用于存放 Idle Station 自己的新模块，使其与上游模块目录以及天关13 的模块树分开。

### 目录结构

```text
modular_idle/
└─ modules/
   └─ <module_name>/
      ├─ code/
      ├─ icons/       # 可选
      ├─ sound/       # 可选
      ├─ 其他数据/     # 可选
      └─ readme.md
```

### 约定

- 每个模块放在 `modular_idle/modules/<module_name>/` 下，名称使用清晰的小写下划线命名。
- 模块应尽量自包含。不要把 Idle Station 自己的新模块放进 `modular_tianguan/` 或其他上游模块目录。
- 所有 `.dm` 文件都需要在 `tgstation.dme` 的模块 include 区通过 `#include` 注册，遵循现有模块顺序，并保留 `// END_INCLUDE` 边界。
- 需要覆盖已有行为时，优先沿用仓库已有的覆盖方式（例如 `master_files`），不要直接修改上游模块源文件。
- 每个模块应有一份公开的 `readme.md`，说明用途、行为、配置以及资源的署名/许可。
- 图标、音效、地图、JSON、HTML 等运行时资源有些会从磁盘读取；确认打包/部署脚本和 CI 的资源清单会包含它们，确保发布包中不会缺失。
- 玩家或管理员可见的改动需要按 [更新日志说明](../html/changelogs/localization/README.md) 在 `html/changelogs/localization/` 下写游戏内更新日志。
- 遵循仓库的 [AGENTS.md](../AGENTS.md)、[.github/CONTRIBUTING.md](../.github/CONTRIBUTING.md)、许可和内容边界规则。运行时目标为原版 BYOND；不要加入 dmrun 或 13.5 专用代码，不要新增成人内容。
- 不要把私有笔记、内部任务记录或未公开的设计文档提交到这个目录。
