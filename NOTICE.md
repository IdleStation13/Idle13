# NOTICE

Idle Station (`Idle13`) is a /tg/station branch independently maintained by the community. It is not affiliated with, sponsored by, or endorsed by TianGuan13, SPLURT, Bubberstation, Skyrat, /tg/station, or any other upstream project. Idle Station has its own lore and rules; TianGuan13 is a code lineage, not Idle Station's setting.

## License summary

- **Game code:** GNU Affero General Public License v3.0 (AGPL-3.0). See [`LICENSE`](LICENSE).
- **Code predating the upstream's 2014 license boundary:** GNU General Public License v3.0 (GPLv3). See [`GPLv3.txt`](GPLv3.txt).
- **Art, icons, sounds, and other assets:** CC-BY-SA 3.0 unless a file states otherwise; some assets are CC-BY-NC-SA 3.0. Per-file notices and license files are authoritative.
- **TGS DMAPI:** MIT; see [`code/modules/tgs/LICENSE`](code/modules/tgs/LICENSE).
- **sernseek/dmrun:** MIT. Idle Station does not use or ship the dmrun runtime.
- **New contributions:** code under AGPL-3.0; assets under a compatible CC-BY-SA/CC-BY-NC-SA license with proper attribution.

This NOTICE is a consolidated summary. It does not replace `LICENSE`, `GPLv3.txt`, or per-file notices. If this summary conflicts with an applicable license text or file-level notice, the license text or file-level notice controls. Copyright in individual contributions remains with their respective authors. No warranty is provided.

## Content boundary

Idle Station's current gameplay boundary is **ERP-free**. The upstream SPLURT codebase is 18+ and contains explicit adult content; Idle Station does not merge SPLURT directly. The preserved Git history still contains upstream adult commits. Strict SFW cleanup of the maintained tree is tracked separately.

## Source offer (AGPL-3.0 §13)

The source repository is <https://github.com/IdleStation13/Idle13>. If you run a modified version as a network service, AGPL-3.0 §13 requires you to offer users the corresponding source, including your modifications. The public repository is Idle Station's source offer for the project.

For a deployed build, publish the exact commit or tag used to build it together with the repository link. For a binary distribution, include or accompany this NOTICE, `LICENSE`, `GPLv3.txt`, the corresponding source (or the written source offer required by the license), and the applicable third-party notices. Do not distribute binaries without satisfying the corresponding-source obligations.

## Upstream lineage and attribution

Idle Station's code is based on TianGuan13's Space Station 13 codebase. The broader lineage is:

```text
/tg/station
└─ Skyrat
   └─ Bubberstation
      └─ SPLURT-Station/S.P.L.U.R.T-tg
         └─ TianguanStation/Tianguan13
            └─ IdleStation13/Idle13
```

- [/tg/station](https://github.com/tgstation/tgstation): original Space Station 13 codebase and the root of this lineage.
- Skyrat: intermediate upstream in the lineage.
- [Bubberstation](https://github.com/Bubberstation/Bubberstation): TG-derived upstream and parent codebase of SPLURT.
- [SPLURT](https://github.com/SPLURT-Station/S.P.L.U.R.T-tg): 18+ upstream and direct upstream of TianGuan13. Idle Station does not merge SPLURT directly.
- [TianGuan13](https://github.com/TianguanStation/Tianguan13): direct codebase of Idle Station. Its lore, setting, and identity are not carried forward.
- [SPLURT-zh](https://github.com/sernseek/S.P.L.U.R.T-tg/tree/master): TianGuan13's dedicated Chinese translation branch. It is not the parent of TianGuan13 and not an ancestor of Idle Station; its Chinese runtime, tooling, and translations may be reviewed and backported.

The complete upstream Git history is preserved for attribution and synchronization. Upstream names and logos remain the property of their respective owners and are used only for factual attribution. See [`CREDITS.md`](CREDITS.md) for credits.
