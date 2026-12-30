<p align="center">
  <img src="assets/ascii-art-text.png" alt="Idle Station" width="557" height="72">
</p>

# Idle Station

**A /tg/station branch independently maintained by the community, building its own lore and rules.**

**English** | [简体中文](README.zh-Hans.md)

> **Status: local-testing release available.** The first Idle Station release package has been published and verified in local testing. Formal production deployment has not been announced; the lore split, strict SFW cleanup, and further localization work remain in progress.

## At a glance

| Item | Detail |
|---|---|
| Project | Idle Station (`Idle13`) |
| Repository | [`IdleStation13/Idle13`](https://github.com/IdleStation13/Idle13) |
| Base | TianGuan13's Space Station 13 codebase (code lineage only) |
| Setting | Idle Station's own lore and rules; TianGuan13's lore will be removed completely |
| Runtime | Stock BYOND (target: 516.1693); **no dmrun** |
| Content | **ERP-free gameplay**; residual upstream code/assets remain; strict SFW cleanup is backlog |
| License | AGPL-3.0 code; CC-BY-SA 3.0 assets (some CC-BY-NC-SA 3.0) |
| Affiliation | Independently community-maintained /tg/station branch; complete split from TianGuan13; not an official TianGuan project |
| Status | Local-testing release available; formal production deployment pending |

## Project resources

- **Wiki (Chinese):** [Idle Station Wiki](https://wiki.infiniteblack.dev) — currently a Chinese TGStation Wiki content snapshot; Idle Station-specific lore, setting, and rules are still being written.
- **Upstream audit:** [overview and per-day reports](https://idlestation13.github.io/Idle13/) · [raw ledger](https://github.com/IdleStation13/Idle13/blob/automation/upstream-audit/docs/upstream-audit/ledger.json) · [reports](https://github.com/IdleStation13/Idle13/tree/automation/upstream-audit/docs/upstream-audit/reports) · [how it works](docs/upstream-audit/README.md)
- **Localization workbench:** [i18n workbench](https://idlestation13.github.io/Idle13/i18n/) — read-only Chinese/English lookup with source locations and static item icons; translation changes still go through `strings/i18n/zh-Hans/` and pull requests. See [tools/localization-workbench/README.md](tools/localization-workbench/README.md).

## What is Idle Station?

Idle Station is a /tg/station branch independently maintained by the community, and is building its own lore and rules. Its current code starts from the Space Station 13 codebase of **TianGuan13**, a Chinese downstream of SPLURT that removed explicit ERP code. It exists because TianGuan13 has announced the closure of its 13 server and a move to **13.5 / dmrun**; Idle Station keeps a Space Station 13 codebase alive on stock BYOND.

Idle Station is a **complete split** from TianGuan13, not a renamed continuation. This means more than removing the 13.5-only dmrun integration and TianGuan-specific identity, sponsorship, and brand elements: TianGuan13's lore will be removed completely, and Idle Station will have its own lore and rules. TianGuan13-derived content is retained **selectively**, not wholesale — gameplay changes, fixes, and Chinese localization are kept only where they fit Idle Station's own design, content boundary, and review rules. The authoritative retention criteria are documented in [AGENTS.md](AGENTS.md). The goal is a stable, self-hostable 13 codebase that can still receive reviewed upstream fixes.

Idle Station is **not** an official successor to TianGuan13. It is independently maintained and is not affiliated with or endorsed by the TianGuan team.

## Why keep 13?

The 13 line is stable, familiar, and still has an active player base. 13.5 / dmrun is under active development and is not currently suitable for our production needs. This is not a judgment on 13.5: if you want to run 13.5, use the upstream project. This branch deliberately targets stock BYOND and does not support dmrun.

We are grateful to the TianGuan team and its contributors for their work on the 13 line, and we wish them success with 13.5. This credit covers code and its authors; it does not mean that Idle Station continues TianGuan13's lore, setting, or identity.

## Independence and attribution

Idle Station is independently maintained. It is **not** maintained, sponsored, or endorsed by:

- the TianGuan13 team;
- SPLURT;
- Bubberstation or Skyrat;
- /tg/station;
- any other upstream project or contributor.

The names *TianGuan*, *SPLURT*, *Bubberstation*, *Skyrat*, and */tg/station* are used only to describe lineage and give credit. We do not use upstream logos as our identity and do not imply endorsement.

The upstream projects are not responsible for this branch. Please report Idle Station bugs and support requests here, not to upstream maintainers. If a problem also exists in upstream, report it there separately.

## Upstream lineage

```text
/tg/station
└─ Bubberstation (TG-derived; SPLURT's parent)
   └─ SPLURT-Station/S.P.L.U.R.T-tg (SPLURT)
      └─ TianguanStation/Tianguan13 (TianGuan13)
         └─ IdleStation13/Idle13 (Idle Station)
```

| Project | Role |
|---|---|
| [/tg/station](https://github.com/tgstation/tgstation) | The original Space Station 13 codebase and the root of this lineage. |
| [Bubberstation](https://github.com/Bubberstation/Bubberstation) | A TG-derived codebase; the parent codebase of SPLURT. |
| [SPLURT-Station/S.P.L.U.R.T-tg](https://github.com/SPLURT-Station/S.P.L.U.R.T-tg) | 18+ downstream of Bubberstation; the direct upstream of TianGuan13 and the source of much of the code, content, and systems found in later forks. |
| [TianguanStation/Tianguan13](https://github.com/TianguanStation/Tianguan13) | TianGuan13, a Chinese downstream of SPLURT. It removes explicit ERP and adds TianGuan modular content. It is the direct **code base** of Idle Station; its lore, setting, and identity are not carried forward. |
| [IdleStation13/Idle13](https://github.com/IdleStation13/Idle13) | This repository: a community-maintained /tg/station branch that selectively retains reviewed TianGuan13-derived gameplay and localization work and is completing a full split from TianGuan13's lore, identity, and rules. |

SPLURT and SPLURT-zh are different projects: **SPLURT is the upstream codebase, while SPLURT-zh is TianGuan13's dedicated Chinese translation branch**. SPLURT-zh is not the parent of TianGuan13 and not an ancestor of Idle Station. It also ports Chinese runtime, tools, and translations from `sernseek/Bubberstation`.

SPLURT is an 18+ codebase and contains explicit adult content. Idle Station does **not** merge SPLURT directly; its direct base is TianGuan13, which has already applied the ERP-free boundary. Translation and runtime changes may be taken from SPLURT-zh after review.

The complete upstream Git history is preserved for attribution and synchronization. History is not rewritten.

## What this branch changes

The following summarizes the v0.1 cleanup work and the longer-term full split. The initial cleanup has produced the first local-testing release; the lore split and strict SFW cleanup remain in progress.

| Area | Idle Station |
|---|---|
| Runtime | Stock BYOND. No dmrun, no 13.5 runtime. |
| Gameplay and localization | Selectively retain TianGuan13-derived gameplay changes, fixes, and Chinese localization that meet the retention criteria in [AGENTS.md](AGENTS.md). Do not carry over TianGuan13 content wholesale. |
| Lore and rules | Idle Station will have its own lore and rules. TianGuan13's lore will be removed completely as part of the full split. |
| Branding and identity | Use Idle Station branding. Remove TianGuan sponsor-only loadout restrictions (eligible items become available to everyone), remove TianGuan-exclusive plushies, the Lanhongqiu private pet, and event prizes, and remove TianGuan Star display, title-page wiki/Afdian links, TianGuan logo, and guide-browser links. |
| Content | Keep the current ERP-free gameplay boundary. Clean up residual upstream code/assets later. |
| Upstream | Selective, reviewed backports. No direct SPLURT merge. |
| License | AGPL-3.0 code; CC-BY-SA/CC-BY-NC-SA assets. No relicensing. |

TianGuan13-derived content is retained selectively, not wholesale. The authoritative rules for what is kept, removed, or flagged for review are in [AGENTS.md](AGENTS.md): reviewed gameplay fixes, QoL, compatibility work, and Chinese localization are eligible to remain; TianGuan13 lore, identity, branding, sponsorship promotion, sponsor-only loadout restrictions, external links, server allowlists, and 13.5/dmrun integration are not. Removal of TianGuan13 lore and the creation of Idle Station's own lore and rules are still planned work.

## Content notice

Idle Station keeps an **ERP-free gameplay boundary**. The current tree still contains some upstream mature/fetish code and assets as **inactive residue**, including vore and carrier references. These are not active player-facing systems in game; they are leftovers in the source tree.

The Git history also contains upstream adult commits. History is preserved; we do not plan to rewrite it. Strict SFW cleanup is a separate later milestone and will apply to the maintained tree unless a clean-history project is created. The current source tree is not fully SFW-clean yet.

Do not add new adult content. If you need a strictly SFW project today, this repository is not it.

## Roadmap

No dates. This is a volunteer project, and the order may change. Idle Station is primarily a maintenance and community project, but completing the split and establishing its own lore and rules are part of its long-term direction.

### Phase 0 — repository and history

- [x] Create an independent organization and repository.
- [x] Fork TianGuan13's 13 line with full upstream history.

### v0.1 — clean 13 core

- [x] Remove `modular_dmrun/` and the dmrun includes from `tgstation.dme`.
- [x] Keep a stock BYOND 516.1693 build working.
- [x] Remove TianGuan sponsor-only loadout restrictions (eligible items become public), remove TianGuan-exclusive plushies, the Lanhongqiu pet, and event prizes, and remove TianGuan Star display.
- [x] Remove TianGuan logo, title-page wiki/Afdian links, and guide-browser links.
- [x] Clear legacy admin, mentor, veteran, and Star player lists, and blank external wiki/rules/Discord/GitHub server links.
- [ ] Selectively retain and review TianGuan13-derived gameplay changes and fixes under the retention policy in [AGENTS.md](AGENTS.md).
- [x] Compile, boot, and smoke-test the resulting server.

### v0.2 — self-hostable

- [x] Publish a server pack repository (manual builds only); first idle-* release package (idle-2026-12-27) published and verified in local testing.
- [x] Add consolidated AGPL notices, credits, and a source-offer link ([NOTICE.md](NOTICE.md), [CREDITS.md](CREDITS.md)).
- [ ] Add CI for stock BYOND compilation, no-dmrun checks, unit tests, and boot smoke tests.
- [x] Add `baseline/` tags and an upstream sync ledger.
- [x] Publish build and packaging documentation.

### v0.3 — community maintenance

- [x] Publish the daily upstream audit ledger and the static audit overview.
- [x] Publish the static localization workbench.
- [x] Publish the Idle Station Wiki (Chinese TGStation Wiki content snapshot).
- [ ] Selectively backport reviewed upstream fixes.
- [ ] Keep Chinese translations and i18n tooling up to date.
- [ ] Publish stable server configuration guidance.
- [ ] Establish an issue and pull-request process.

### Later — complete setting split

- [ ] Remove TianGuan13's lore completely.
- [ ] Write Idle Station's own lore, setting, and server rules.
- [ ] Review remaining TianGuan13-specific content against the retention policy in [AGENTS.md](AGENTS.md).

### Backlog

- [ ] Strict SFW cleanup: remove residual vore, carriers, lewd assets, and related references.
- [ ] Optional internal naming cleanup for TianGuan-prefixed modules.
- [ ] Optional removal of legacy donor/Star infrastructure.

### Out of scope

- 13.5 / dmrun runtime or launcher support.
- Continuing TianGuan13's lore, setting, identity, or branding, or claiming to be its official successor.
- Direct merges from SPLURT or SPLURT-zh.
- Closed-source distribution or license restrictions.

## Development

- **Runtime target:** stock BYOND, currently targeting **BYOND 516.1693**.
- **Entry point:** `tgstation.dme`.
- **Build toolchain:** stock DreamMaker / the project build scripts. dmrun is not required and is not supported.
- **Chinese localization:** runtime in `modular_zh/modules/i18n/`, translations in `strings/i18n/`, tooling in `tools/i18n/`.
- **Server packaging:** manual GitHub Actions builds in [`rrrrrede1/idle13-server-pack`](https://github.com/rrrrrede1/idle13-server-pack); the first Idle Station release package (`idle-2026-12-27`) is published and has passed local testing. Formal production deployment and server naming are pending. Artifact builds are used for validation.

The server runtime is Chinese-first; code identifiers remain English. Translation changes should follow the existing i18n tooling and tests.

## Licensing

This repository is a downstream of AGPL-licensed code. It must remain license-compatible.

| Material | License / terms |
|---|---|
| Game code | **GNU AGPL-3.0**. Code predating the upstream's 2014 license boundary is under **GPLv3**. See [`LICENSE`](LICENSE) and [`GPLv3.txt`](GPLv3.txt). |
| Art, icons, sounds, and other assets | **CC-BY-SA 3.0** unless otherwise noted. Some assets may be **CC-BY-NC-SA 3.0**; those restrict commercial use. |
| TGS DMAPI | MIT, as stated in the upstream files. |
| `sernseek/dmrun` | MIT. This branch does not use or ship the dmrun runtime. |
| New contributions | Code under AGPL-3.0; assets under a compatible CC-BY-SA/CC-BY-NC-SA license with proper attribution. |

Important obligations:

- Keep `LICENSE`, `GPLv3.txt`, upstream copyright notices, and attribution.
- Do not relicense the repository as closed source or as a more restrictive license.
- If you run a modified public server, AGPL §13 requires you to offer the corresponding source to users. The public repository is the source offer for this project.
- Do not remove credits or license notices from assets or source files.
- Do not use CC-BY-NC-SA assets in paid products or paid server perks.
- No warranty is provided.

### ASCII/ANSI wordmark

The wordmark at the top is a character-art rendering of the words *Idle Station*, produced with the TheDraw font **Acidscape2S** via [Text to ASCII Art Generator (TAAG)](https://patorjk.com/software/taag/). The font file itself is not included in this repository.

## Credits

Idle Station exists because of the work of many upstream projects and contributors:

- /tg/station and all of its contributors;
- Skyrat and Bubberstation contributors;
- SPLURT and SPLURT-zh contributors;
- TianGuan13 contributors and the TianGuan community;
- Chinese translation, i18n, and tooling contributors;
- everyone who maintains and tests SS13 forks.

Upstream names and logos remain the property of their respective owners and are used only for factual attribution. See [NOTICE.md](NOTICE.md) for licensing and the source offer, and [CREDITS.md](CREDITS.md) for consolidated credits.

## Contributing

Before contributing, please read [AGENTS.md](AGENTS.md). For large changes, open an issue first.

- Keep `main` on stock BYOND. Do not add dmrun or 13.5-only code.
- Do not add new adult content.
- Do not merge SPLURT or SPLURT-zh directly. Backports must be reviewed and must respect the current content boundary.
- Code contributions are accepted under AGPL-3.0. Asset contributions must be license-compatible and properly credited.
- Preserve upstream attribution and license notices.
- Do not claim to represent TianGuan13 or any upstream project.
- English and Chinese contributions are welcome.
- Be respectful and constructive.

## Links

- [Repository](https://github.com/IdleStation13/Idle13)
- [Issues](https://github.com/IdleStation13/Idle13/issues)
- [Wiki: Idle Station Wiki (Chinese)](https://wiki.infiniteblack.dev)
- [Upstream audit overview](https://idlestation13.github.io/Idle13/)
- [Raw upstream audit ledger](https://github.com/IdleStation13/Idle13/blob/automation/upstream-audit/docs/upstream-audit/ledger.json)
- [Localization workbench](https://idlestation13.github.io/Idle13/i18n/)
- [简体中文 README](README.zh-Hans.md)
- [Project guidelines and retention policy (AGENTS.md)](AGENTS.md)
- [Licensing notice and source offer (NOTICE.md)](NOTICE.md)
- [Credits (CREDITS.md)](CREDITS.md)
- [Upstream: TianGuan13](https://github.com/TianguanStation/Tianguan13)
- [SPLURT-zh (TianGuan13's Chinese translation branch)](https://github.com/sernseek/S.P.L.U.R.T-tg/tree/master)
- [SPLURT](https://github.com/SPLURT-Station/S.P.L.U.R.T-tg)
