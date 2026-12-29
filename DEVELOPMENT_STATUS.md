# Engineering handoff · 2026-12-28

**Review build.** The extracted AoE2 companion is the only supported candidate on security-hardening. Master, upstream, hosted pages, access controls and release channels are unchanged. No claim of tournament approval or perfect security.

## Reproduce this artifact

- Upstream and master baseline 65daf98060bfbef0fdffb28868c7e425e2ed4888. Offline payload last changed at [a8a17c6](https://github.com/hydeb/RTS_Overlay/commit/a8a17c698b88518d32cb37d7443359ec20e699a8). Use the [test plan](TEST_PLAN.md) from this branch. CI/test-only changes and documentation do not change that payload.
- RTS-Overlay-Offline.zip · 115,248 bytes · SHA-256 `f5be2584b3b80253cb882e8d12a6480ea66ee98eb2ce26d9cb06fc25650790f2`. The checked-out source and CI rebuilds agree. Two consecutive builds compared byte-for-byte. The adjacent checksum, 12 embedded checksums, archive integrity and explicit contents passed. Review SPDX and the readable browser sources inside. This digest is a review reference, not a signed attestation.
- [Source and package checks](https://github.com/hydeb/RTS_Overlay/actions/runs/52442675424/job/162229356021) passed. 17 Node tests cover parsing, clocks, preferences, sample allocations, local state and a DOM double. Eight Python tests cover packaging, integrity and static policy. Online OSV checks in CI returned no matches for Playwright 1.65.2 and greenlet 3.5.6. There are no third-party runtime packages in the ZIP. Legacy native dependencies have not received a complete transitive scan.
- All 41 AoE2 orders (436 steps) from [RTS Builds](https://github.com/CraftySalamander/rtsbuilds/tree/59f443475d6639709a0711602276b4aea47ccf60/docs/api/builds/aoe2) passed local import, normalized export and re-import. The checker also compared all original top-level metadata, times, villager counts, ages, notes and allocations. No community content was bundled. In a local Node 24.24.0 sample, 100 warm passes parsing the 41 files in memory took 3.12 ms median and 4.37 ms p95 per corpus. These exclude disk, rendering and browser overhead.

## Platform evidence

Each linked browser job used a fresh headless profile and the same extracted ZIP under file URLs with network emulation offline. Checks included 1440 and 390 px views, manual and timed movement, pause/reset, editing, local reload, settings, history, import failure and recovery, literal markup, export, duplicate names and overlay return. The request monitor observed zero unexpected requests or browser errors in the passes below. Edge's download UI produced 44 local edge-scheme requests after the explicit export. An [earlier check](https://github.com/hydeb/RTS_Overlay/actions/runs/52442492145/job/162228721863) failed on these. The revised monitor reports the three browser-owned hosts separately and continues to reject any HTTP(S) request. No process-wide network capture was performed.

| Hosted runner | Browser | Window path | Navigation |
|---|---|---|---|
| [macOS 26 Apple Silicon](https://github.com/hydeb/RTS_Overlay/actions/runs/52442675424/job/162229355856) | Chrome 159.0.8154.59 | Document PiP | 1021 ms |
| [macOS 15 Intel](https://github.com/hydeb/RTS_Overlay/actions/runs/52442492145/job/162228721887) | Chrome 159.0.8154.59 | Document PiP | 198 ms |
| [Windows 11 Arm64](https://github.com/hydeb/RTS_Overlay/actions/runs/52442675424/job/162229355276) | Edge 159.0.4402.55 | Document PiP | 304 ms |
| [Windows Server 2025 x64](https://github.com/hydeb/RTS_Overlay/actions/runs/52442675424/job/162229355851) | Chrome 159.0.8154.59 | Document PiP | 65 ms |
| [Ubuntu 24.04 x64](https://github.com/hydeb/RTS_Overlay/actions/runs/52442675424/job/162229356018) | Chrome 158.0.8127.88 | Document PiP | 441 ms |

For machine-readable samples see [the captured browser results](verification/browser-results.json). The Intel macOS 15 pass is from a previous matrix before the Edge-only monitoring correction. The older run as a whole failed the Edge check described above. The [Intel macOS 26 job](https://github.com/hydeb/RTS_Overlay/actions/runs/52442675424/job/162229355748) produced the correct archive and then timed out in the browser test. A [diagnostic run](https://github.com/hydeb/RTS_Overlay/actions/runs/52444398641/job/162235049921) reached the Blob export and hung during teardown before receipt of the download. Its status remains unverified. CI retains both Intel targets with stage logging and a 150 second browser watchdog. Review the latest PR checks before promotion.

Navigation values are single CI samples. The reported JavaScript heap was bucketed to 10,000,000 bytes. This is not total process memory. Screenshots show the desktop, phone and compact views. Windows screenshot review led to a narrower control row and taller compact default. Timing and user gestures were exercised headlessly. Window stacking above a game, mouse focus, hardware DPI, sleep and long-run resource consumption still need physical validation.

## Changes and remaining work

- The import boundary, inert text rendering, network restrictions, local editor, manual guide and timed mode, compact layout, Document PiP, settings and practice storage are implemented. See [installation](INSTALL.md), [security assessment](SECURITY_ASSESSMENT.md) and [architecture](ARCHITECTURE.md).
- This branch retires the previous multi-game HTML entry. Its code and the native source remain for review and are blocked from the distribution. The offline guide replaces artwork tokens with text labels. It omits remote loading, the image palette, automatic migration of old libraries, bulk export, other games, native global shortcuts and the old popup implementation. A full checkout is not the offline ZIP.
- Headless success does not validate Windows 11 x64, Windows 10, an M4 specifically, Safari, Firefox, CrossOver, Wine or Parallels. Test a Mac and Windows 11 x64 while playing locally before any broad release. Verify PiP layering, keyboard focus, connected network traces, assistive technology and performance as described in TEST_PLAN.md. Use a second display if fullscreen obscures PiP.
- Keep the PR in draft. No automatic updates or publisher signing. Continue with [ROADMAP.md](ROADMAP.md) after primary device evidence and UI review. Recheck the ZIP hash on every payload change.
