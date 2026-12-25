<p align="center">
  <img src="assets/ascii-art-text.png" alt="Idle Station" width="557" height="72">
</p>

# Idle Station

**An independent, community-maintained continuation of the BYOND 13 line.**

**English** | [简体中文](README.zh-Hans.md)

> **Status: pre-release.** This repository is being cleaned up and documented. Do not deploy it to production yet.

## At a glance

| Item | Detail |
|---|---|
| Project | Idle Station (`Idle13`) |
| Repository | [`IdleStation13/Idle13`](https://github.com/IdleStation13/Idle13) |
| Base | TianGuan13's BYOND 13 line |
| Runtime | Stock BYOND 13 (target: 516.1693); **no dmrun** |
| Content | **ERP-free gameplay**; residual upstream code/assets remain; strict SFW cleanup is backlog |
| License | AGPL-3.0 code; CC-BY-SA 3.0 assets (some CC-BY-NC-SA 3.0) |
| Affiliation | Independent; not an official TianGuan project |
| Status | Pre-release / cleanup in progress |

## What is Idle Station?

Idle Station is a community-maintained continuation of the Space Station 13 **BYOND 13** line. It is based on the 13 codebase of **TianGuan13**, a Chinese downstream of SPLURT that removed explicit ERP code. It exists because TianGuan13 has announced the closure of its 13 server and a move to **13.5 / dmrun**; Idle Station keeps the 13 line alive on stock BYOND.

This is a preservation and maintenance branch, not a new game. The goal is to keep TianGuan13's gameplay changes and bug fixes, remove the 13.5-only dmrun integration and TianGuan-specific identity, and provide a stable, self-hostable 13 codebase that can still be synced with reviewed upstream fixes.

Idle Station is **not** an official successor to TianGuan13. It is independently maintained and is not affiliated with or endorsed by the TianGuan team.

## Why keep 13?

The 13 line is stable, familiar, and still has an active player base. 13.5 / dmrun is under active development and is not currently suitable for our production needs. This is not a judgment on 13.5: if you want to run 13.5, use the upstream project. This branch deliberately targets stock BYOND 13 and does not support dmrun.

We are grateful to the TianGuan team for their work on the 13 line and wish them success with 13.5.

## Independence and attribution

Idle Station is independently maintained. It is **not** maintained, sponsored, or endorsed by:

- the TianGuan13 team;
- SPLURT;
- Bubberstation or Skyrat;
- /tg/station;
- any other upstream project or contributor.

The names *TianGuan*, *SPLURT*, *Bubberstation*, *Skyrat*, and */tg/station* are used only to describe lineage and give credit. We do not use upstream logos as our identity and do not imply endorsement.

The upstream projects are not responsible for this fork. Please report Idle Station bugs and support requests here, not to upstream maintainers. If a problem also exists in upstream, report it there separately.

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
| [TianguanStation/Tianguan13](https://github.com/TianguanStation/Tianguan13) | TianGuan13, a Chinese downstream of SPLURT. It removes explicit ERP and adds TianGuan modular content. This is the direct base of Idle Station. |
| [IdleStation13/Idle13](https://github.com/IdleStation13/Idle13) | This repository: an independent 13-line continuation of TianGuan13. |

SPLURT and SPLURT-zh are different projects: **SPLURT is the upstream codebase, while SPLURT-zh is TianGuan13's dedicated Chinese translation branch**. SPLURT-zh is not the parent of TianGuan13 and not an ancestor of Idle Station. It also ports Chinese runtime, tools, and translations from `sernseek/Bubberstation`.

SPLURT is an 18+ codebase and contains explicit adult content. Idle Station does **not** merge SPLURT directly; its direct base is TianGuan13, which has already applied the ERP-free boundary. Translation and runtime changes may be taken from SPLURT-zh after review.

The complete upstream Git history is preserved for attribution and synchronization. History is not rewritten.

## What this fork changes

The following is the v0.1 target. Cleanup is still in progress.

| Area | Idle Station |
|---|---|
| Runtime | Stock BYOND 13. No dmrun, no 13.5 runtime. Remove `modular_dmrun/` and dmrun includes. |
| Gameplay | Keep TianGuan13's gameplay changes, fixes, and Chinese localization. |
| Branding | Use Idle Station branding. Remove TianGuan sponsor loadouts, the Lanhongqiu private pet, TianGuan Star display, title-page wiki/Afdian links, TianGuan logo, and guide-browser links. |
| Content | Follow TianGuan13's ERP-free gameplay boundary. Clean up residual upstream code/assets later. |
| Upstream | Selective, reviewed backports. No direct SPLURT merge. |
| License | AGPL-3.0 code; CC-BY-SA/CC-BY-NC-SA assets. No relicensing. |

## Content notice

Idle Station follows **TianGuan13's ERP-free gameplay boundary**. The current tree still contains some upstream mature/fetish code and assets as **inactive residue**, including vore and carrier references. These are not active player-facing systems in game; they are leftovers in the source tree.

The Git history also contains upstream adult commits. History is preserved; we do not plan to rewrite it. Strict SFW cleanup is a separate later milestone and will apply to the maintained tree unless a clean-history project is created. The current source tree is not fully SFW-clean yet.

Do not add new adult content. If you need a strictly SFW project today, this repository is not it.

## Roadmap

No dates. This is a volunteer project, and the order may change. The branch is primarily a preservation and maintenance effort; it does not promise a large new gameplay roadmap.

### Phase 0 — split complete

- [x] Create an independent organization and repository.
- [x] Fork TianGuan13's 13 line with full upstream history.

### v0.1 — clean 13 core

- [x] Remove `modular_dmrun/` and the dmrun includes from `tgstation.dme`.
- [x] Keep a stock BYOND 516.1693 build working.
- [ ] Remove TianGuan sponsor loadouts, the Lanhongqiu pet, and TianGuan Star display.
- [ ] Remove TianGuan logo, title-page wiki/Afdian links, and guide-browser links.
- [ ] Keep TianGuan13's gameplay changes and fixes.
- [x] Compile, boot, and smoke-test the resulting server.

### v0.2 — self-hostable

- [ ] Publish a server pack repository.
- [ ] Add consolidated AGPL notices, credits, and a source-offer link.
- [ ] Add CI for stock BYOND compilation, no-dmrun checks, unit tests, and boot smoke tests.
- [ ] Add `baseline/` tags and an upstream sync ledger.
- [ ] Publish build and packaging documentation.

### v0.3 — community maintenance

- [ ] Selectively backport reviewed upstream fixes.
- [ ] Keep Chinese translations and i18n tooling up to date.
- [ ] Publish stable server configuration guidance.
- [ ] Establish an issue and pull-request process.

### Backlog

- [ ] Strict SFW cleanup: remove residual vore, carriers, lewd assets, and related references.
- [ ] Optional internal naming cleanup for TianGuan-prefixed modules.
- [ ] Optional removal of legacy donor/Star infrastructure.

### Out of scope

- 13.5 / dmrun runtime or launcher support.
- Official TianGuan branding or an official-successor claim.
- Direct merges from SPLURT or SPLURT-zh.
- Closed-source distribution or license restrictions.

## Development

- **Runtime target:** stock BYOND 13, currently targeting **BYOND 516.1693**.
- **Entry point:** `tgstation.dme`.
- **Build toolchain:** stock DreamMaker / the project build scripts. dmrun is not required and is not supported.
- **Chinese localization:** runtime in `modular_zh/modules/i18n/`, translations in `strings/i18n/`, tooling in `tools/i18n/`.
- **No production server pack yet.** Build and packaging instructions will be published with v0.2.

The server runtime is Chinese-first; code identifiers remain English. Translation changes should follow the existing i18n tooling and tests.

## Licensing

This repository is a downstream of AGPL-licensed code. It must remain license-compatible.

| Material | License / terms |
|---|---|
| Game code | **GNU AGPL-3.0**. Code predating the upstream's 2014 license boundary is under **GPLv3**. See [`LICENSE`](LICENSE) and [`GPLv3.txt`](GPLv3.txt). |
| Art, icons, sounds, and other assets | **CC-BY-SA 3.0** unless otherwise noted. Some assets may be **CC-BY-NC-SA 3.0**; those restrict commercial use. |
| TGS DMAPI | MIT, as stated in the upstream files. |
| `sernseek/dmrun` | MIT. This fork does not use or ship the dmrun runtime. |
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

Upstream names and logos remain the property of their respective owners and are used only for factual attribution. A consolidated `NOTICE` / `CREDITS` record will be added as part of v0.2.

## Contributing

This project is in its cleanup phase. For large changes, please open an issue first.

- Keep `main` on stock BYOND 13. Do not add dmrun or 13.5-only code.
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
- [简体中文 README](README.zh-Hans.md)
- [Upstream: TianGuan13](https://github.com/TianguanStation/Tianguan13)
- [SPLURT-zh (TianGuan13's Chinese translation branch)](https://github.com/sernseek/S.P.L.U.R.T-tg/tree/master)
- [SPLURT](https://github.com/SPLURT-Station/S.P.L.U.R.T-tg)
