# RTS Overlay · Offline AoE2 companion

A local browser guide for practicing build orders in Age of Empires II: Definitive Edition. Pick an opening, follow the resource allocations, and step through instructions manually or with an independent clock.

**Review build on security-hardening.** Start with [installation and controls](INSTALL.md) and [verification status](DEVELOPMENT_STATUS.md). From a reviewed checkout open `offline/index.html`, or extract the purpose-built offline ZIP and open its `index.html`. No game access, network connection, admin privileges or native installer required.

- Eight original practice guides from 1v1 to 4v4, with editable team advice for two to four players
- Resource symbol picker, editor, raw JSON review, favorites, print view and [AoE2 file exchange](FORMAT.md)
- Manual controls, adjustable practice clock, age and worker targets, visual reminders, timing comparison and local completion log
- Compact and expanded layouts, configurable appearance and optional Document Picture-in-Picture

Use Back up and Restore to transfer custom guides together, or Export to share one. Local storage may be temporary. Keep game focus limitations in mind. Check event rules before competitive use.

## Build and verify

Use Node 22+ for tests and Python 3.12 for the review workflow. Neither ships with the guide.

```sh
node --test tests/*.test.js
python3 -B -m unittest discover -s tests -p '*_test.py' -v
python3 tools/package.py
```

The ZIP, adjacent SHA-256 file and embedded SPDX SBOM are described in [the test plan](TEST_PLAN.md). See [security reporting](SECURITY.md), [assessment and inventory](SECURITY_ASSESSMENT.md), [threat model](THREAT_MODEL.md), [architecture and decisions](ARCHITECTURE.md), [roadmap](ROADMAP.md) and [change log](Changelog.md).

## Scope and credit

Based on [CraftySalamander/RTS_Overlay](https://github.com/CraftySalamander/RTS_Overlay) under [GNU GPL v3](LICENSE). The multi-game implementation and Python release tooling are historical material. This branch retires the old HTML entry. For upstream history see [the original documentation](https://github.com/CraftySalamander/RTS_Overlay/blob/65daf98060bfbef0fdffb28868c7e425e2ed4888/Readme.md). Do not distribute the repository ZIP or old executables as this build. Never grant antivirus exclusions.

The original RTS Overlay used assets under Microsoft's [Game Content Usage Rules](https://www.xbox.com/en-us/developers/rules). Legacy artwork remains in the repository and is excluded from the offline archive. RTS Overlay is independent and is not endorsed by or affiliated with Microsoft or the respective game publishers.
