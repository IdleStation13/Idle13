# Credits

Idle Station is built on the work of many upstream projects and contributors. This file is a consolidated credit document; the complete Git history and per-file copyright/license notices are the authoritative record. See [`NOTICE.md`](NOTICE.md) for licensing and the source offer.

## Upstream projects

- **/tg/station** — the original Space Station 13 codebase and the root of this lineage. Contributors past and present.
- **Skyrat** — intermediate upstream in the lineage. Contributors past and present.
- **Bubberstation** — TG-derived upstream and parent codebase of SPLURT. Contributors past and present.
- **SPLURT-Station/S.P.L.U.R.T-tg (SPLURT)** — 18+ upstream; source of much of the code, content, and systems inherited by later forks. Contributors past and present. Idle Station does not merge SPLURT directly.
- **TianguanStation/Tianguan13 (TianGuan13)** — direct codebase of Idle Station; source of gameplay changes, fixes, and Chinese localization retained after review. Its lore, setting, and identity are not carried forward. Contributors past and present.
- **SPLURT-zh** (`sernseek/S.P.L.U.R.T-tg`) — TianGuan13's dedicated Chinese translation branch. It is not SPLURT, not the parent of TianGuan13, and not an ancestor of Idle Station. It is a source of Chinese runtime, tooling, and translations that may be reviewed and backported. Contributors past and present.

## Localization, runtime, and tooling

- Contributors to the Chinese runtime (`modular_zh/modules/i18n/`), translation files (`strings/i18n/`), terminology/glossary, and tooling (`tools/i18n/`).
- Upstream Chinese localization work ported or referenced from SPLURT-zh and `sernseek/Bubberstation`.
- Contributors to the upstream audit automation (`tools/upstream-audit/`, `docs/upstream-audit/`).

## Assets, audio, and third-party components

- Artists, spriters, sound designers, musicians, and other asset contributors. Per-file license/credit files and in-tree notices remain authoritative; see `icons/`, `sound/`, `config/`, and other asset directories.
- Contributors to TGS DMAPI, licensed under MIT; see [`code/modules/tgs/LICENSE`](code/modules/tgs/LICENSE).
- Contributors to tgui and other bundled libraries and tools; see each directory's license and README files.

## Idle Station contributors

- Idle Station maintainers and contributors: 13-line maintenance, cleanup, documentation, packaging, localization, and upstream review.
- Because the full Git history is preserved, the commit history is the most complete list of individual contributors.

## License and attribution references

- [`NOTICE.md`](NOTICE.md) — license summary, content boundary, source offer, and upstream lineage.
- [`LICENSE`](LICENSE) — AGPL-3.0.
- [`GPLv3.txt`](GPLv3.txt) — GPLv3 for code predating the upstream's 2014 license boundary.
- Per-file license and credit notices throughout the repository remain in effect.
