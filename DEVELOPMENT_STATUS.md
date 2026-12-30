# Engineering handoff · 2026-12-29

## v0.3 HUD preview · separate from earlier drafts

Based on PR #2 at 419f9cc. The preview reads user-selected visible counters for private practice. See [reader acceptance](TEST_PLAN.md#v03-reader-acceptance). The next verification is a private match on the M2 with real game pixels and a comparison against Windows. Check screen-sharing shutdown and unreadable frames. No verified real-match accuracy or platform coverage is implied by the synthetic tests.

Preview package SHA-256 `c055abc087fe7bdc1fe4e680f29ac0de3ac6a8a04a23873bc02bb25706cc0cef`.

Local verification passed with 48 Node tests, 17 Python checks, repeatable archives and 41 guide round trips. [Initial reports](verification/browser-results.json) from [the first v0.3 run](https://github.com/hydeb/RTS_Overlay/actions/runs/52672433431) match the preview digest. Windows x64 Chrome, Windows ARM Edge and Ubuntu Chrome passed PNG selection, live synthetic stream changes, rejection of a simulated whole-screen source and shutdown. The HUD screenshot comes from Windows x64 using synthetic numbers. That run's Ubuntu Firefox smoke test covered the guide only. See [PR #3 checks](https://github.com/hydeb/RTS_Overlay/pull/3/checks) for the follow-up sample checks in Firefox and Safari. Require separate real-source and accessibility testing.

## Historical v0.2 preview

The v0.2-team-planning branch starts at af31c6f on PR #1. Keep this branch in draft while the beta is pending. Build from this branch only for preview testing. The new browser storage namespace is separate. The preview introduces manual requests and shared team JSON. No automatic sending, game state access or live synchronization.

RTS-Overlay-Offline.zip SHA-256 `33feedb8a230e8ae3b63dfcd4fbee2e196bc8382b210525848719bed7e6a9b57`. See [preview acceptance](TEST_PLAN.md#v02-preview-acceptance). Verify CI for this exact payload and check a real Steam skirmish, Safari on the M2 and cross-browser plan exchange. The earlier measurements below apply only to the beta.

### Preview verification

- [Nine browser reports](verification/v02-browser-results.json) from the [first preview run](https://github.com/hydeb/RTS_Overlay/actions/runs/52628477483) match the ZIP above. Team file review, import, pinning and Compact passed in Chrome on Intel macOS 15.8.3 and 26.7.3, Windows Server 2025 and Ubuntu, plus Edge on Windows 11 ARM. The new screenshots in the README come from that Windows Server Chrome job. Firefox on Ubuntu ran its existing smoke test only.
- Safari 27.2 on both Intel Macs passed Compact plan save, command search and pinning with the timer paused. The driver used loopback. Local launch and storage recovery used separate instrumented copies. Apple Silicon 15.8, 26 and 27 remained unverified at capture. Do not infer a pass from runner labels or Intel results.
- Local checks passed with Node 24.24.0 (42 tests), Python 3.12.16 (17 checks), 41 round-tripped community builds and repeatable package bytes. The follow-up tests cover superseded reads, malformed UTF-8 and live PiP team controls. See the latest PR checks for the extended suite.

## Historical v0.1.0-beta candidate
 [PR #1](https://github.com/hydeb/RTS_Overlay/pull/1) targets this fork's master branch. Check [the latest run](https://github.com/hydeb/RTS_Overlay/pull/1/checks) and the [physical acceptance checklist](TEST_PLAN.md#physical-acceptance-still-required) before merging or publishing. The offline ZIP is the only release target. See [release notes](RELEASE_NOTES.md).

## Live editing candidate

- RTS-Overlay-Offline.zip contains 140,582 bytes. SHA-256 `c8550d0f01e1cdea1dd67324ef79aa36919d9059f2153d389ea3eef6c7e3f6e2`. Optional Mac diagnostic SHA-256 `528466e5cd5b3ce664ded5263561babf9e8ab9e0938e68daaa62650d8f401177`. Local repeat builds matched and internal checksums passed.
- Edit now opens on the current step and preserves the running or paused clock, progress and manual arrivals. Use [the in-match test](TEST_PLAN.md#in-match-edits) with the new ZIP. New and imported builds still start fresh. Switching folders may isolate storage, so export existing custom builds first.
- The [live-edit payload](https://github.com/hydeb/RTS_Overlay/commit/d2dd10c77f9321ce028993e97ba8daaa70de3ac0) passed 37 Node tests and 17 Python checks. All 41 pinned AoE2 builds (436 steps) round-tripped individually and as a library. The later [browser regression test](https://github.com/hydeb/RTS_Overlay/commit/78a40801615bddb481a34799002a7dd1ff0d0955) adds screenshot capture and checks that cancelling a draft preserves the paused run. The payload and its digest are unchanged.
- [Retained browser measurements](verification/beta-browser-results.json) cover only the tested ZIP above. The reports omit repetitive local request names. Each entry identifies the source job, artifact and JSON filename. The guide screenshot comes from the macOS 26 arm64 job. The Compact panel and editor come from Ubuntu. Captures use a starter guide before synthetic import.

| Tested environment | Result on this archive |
| --- | --- |
| [macOS 15.8.3 arm64](https://github.com/hydeb/RTS_Overlay/actions/runs/52583524982/job/162784744081) | Chrome at 1× and 2×, system WebKit and Safari 27.2 passed. |
| [macOS 26.7.3 arm64](https://github.com/hydeb/RTS_Overlay/actions/runs/52583524982/job/162706330314) | Chrome at 1× and 2×, system WebKit and Safari 27.2 passed. |
| [macOS 26.7.3 Intel](https://github.com/hydeb/RTS_Overlay/actions/runs/52583524982/job/162706330335) | Hosted icon preflight, both Chrome modes and Safari passed. |
| [Windows Server 2025 x64](https://github.com/hydeb/RTS_Overlay/actions/runs/52583524982/job/162706330096) and [Windows 11 Arm64](https://github.com/hydeb/RTS_Overlay/actions/runs/52583524982/job/162706330171) | Chrome and Edge respectively passed the offline suite and running panel edit. |
| [Ubuntu 24.04 x64](https://github.com/hydeb/RTS_Overlay/actions/runs/52606577182/job/162785722972) | Chrome passed cancel, live floating edit and restricted storage. Firefox passed Compact editing and reload. |

Safari used Compact. On these runners the driver did not reach the local markup. macOS opened instrumented local HTML copies for startup and file recovery. The driver exercised the original files via loopback, including a paused edit. Physical game focus, file dialogs, sustained resource use and monitor changes need separate checks. Confirm macOS 27 arm64 and 15 Intel from live CI. Never count an unassigned runner as a pass.

## Prior candidate evidence only

The following results predate live editing. The [previous evidence file](https://github.com/hydeb/RTS_Overlay/blob/1b8f67f0662d970b28d629256f68ff23209d9667/verification/browser-results.json) belongs to that earlier build. Safari passed on [Apple Silicon 15.8.3](https://github.com/hydeb/RTS_Overlay/actions/runs/52558952119/job/162620753812) and [27.0.1](https://github.com/hydeb/RTS_Overlay/actions/runs/52560210909/job/162625158484). The revised Safari check on Apple Silicon 26 remained unassigned.

- Baseline 65daf98060bfbef0fdffb28868c7e425e2ed4888. The offline payload last changed in [c4b36cd](https://github.com/hydeb/RTS_Overlay/commit/c4b36cdb4d61daee8e8686914612f4a1faa9a045). Run [the test plan](TEST_PLAN.md) from this branch. Review [how to open the ZIP](INSTALL.md) and [the file format](FORMAT.md).
- RTS-Overlay-Offline.zip contains 134,358 bytes. SHA-256 `5353736913c32d853f884ac47cca5403cb715cae59e7ef565e014ae9ec779674`. Two local builds matched byte for byte. ZIP integrity, all 12 internal checksums and the adjacent receipt passed. The ZIP includes the GPL text and a payload SPDX inventory. The digest is an unsigned review reference.
- [Source and package CI](https://github.com/hydeb/RTS_Overlay/actions/runs/52528857211/job/162516797924) checked JavaScript syntax, 33 Node tests, ten Python checks, reproducibility, archive integrity and the two hash-pinned test dependencies. OSV returned no matches for Playwright 1.65.2 or greenlet 3.5.6. The added eleventh Python check rejects a stale review digest or browser evidence for a different ZIP. Runtime third-party package count is zero.
- The pinned [RTS Builds](https://github.com/CraftySalamander/rtsbuilds/tree/59f443475d6639709a0711602276b4aea47ccf60/docs/api/builds/aoe2) sample of 41 orders and 436 steps passed individual and combined-library round trips. The checker compared metadata, notes, allocations, villager counts, age and time in seconds. No community guides are distributed.

### Earlier Apple Silicon and Safari investigation

[Attempt 2 on ed1d422](https://github.com/hydeb/RTS_Overlay/actions/runs/52539324559/attempts/2) ended without assigned runners on macOS 15.8, 26 and 27 arm64 and 15 Intel. The same release ZIP passed Chrome on [15.8.3 Intel](https://github.com/hydeb/RTS_Overlay/actions/runs/52538840230/job/162551045607) and [26.7.3 Intel](https://github.com/hydeb/RTS_Overlay/actions/runs/52539324559/job/162552710570). The [Ubuntu diagnostic](https://github.com/hydeb/RTS_Overlay/actions/runs/52539324559/job/162552710541) verified the optional kit with SHA-256 `21f3c21ea492a4711f4f2a76b283cfdd0b2c659fd7f4e032956821990eebe8b5`.

[Apple Silicon 15.8.3](https://github.com/hydeb/RTS_Overlay/actions/runs/52554775232/job/162616488669) passed both Chrome modes, the kit and system WebKit. Safari 27.2 returned a JavaScript error at the first guide assertion there and on [Intel 26.7.3](https://github.com/hydeb/RTS_Overlay/actions/runs/52554775232/job/162616488220). The next test distinguishes driver file navigation from application startup. When the driver cannot load even the static markup, CI requires both a local Safari file check through Launch Services and interaction tests against the extracted bytes on loopback.

[Apple Silicon 26.7.3](https://github.com/hydeb/RTS_Overlay/actions/runs/52554775232/job/162616488698) also passed both Chrome paths, the diagnostic kit and system WebKit, then reproduced the first driver error. On [Intel 26.7.3](https://github.com/hydeb/RTS_Overlay/actions/runs/52558952119/job/162620753671) the updated check confirmed that the driver landed on a non-file document. Safari 27.2 passed the local diagnostic through Launch Services and the separate loopback suite including Compact, editing, reload and synthetic file import. This result predates the new backup recovery test.

CI now requests actual Safari on each assigned Mac and checks local backup recovery in Safari, Firefox and Chrome. It reports the browser, OS, architecture, package digests, storage and window behavior. No change to the standard ZIP or diagnostic kit. Inspect [PR checks](https://github.com/hydeb/RTS_Overlay/pull/1/checks) for the latest Safari result before promotion. Follow the [physical M2 procedure](TEST_PLAN.md#installed-safari) for game focus and file dialogs. A Firefox or WKWebView pass cannot certify Safari.

### Earlier platform evidence

The [previous retry](https://github.com/hydeb/RTS_Overlay/actions/runs/52529651446) ended with no assigned worker on Apple Silicon macOS 26 or Intel macOS 15. Current CI adds Apple Silicon 15.8 and 27, checks the actual OS and architecture and runs visible Chrome at 2× density plus a system WebKit smoke test on Apple Silicon. See the live PR checks for the current results. An unassigned or cancelled job provides no compatibility evidence. The normal review ZIP is unchanged. An optional [Mac diagnostic kit](TEST_PLAN.md#apple-silicon-and-the-m2) adds a separate Mac-Check.html entry and two support files. It requires no installation. Its test results are local to the browser where it runs.

Only successful jobs with the digest above appear here. Check the [live PR status](https://github.com/hydeb/RTS_Overlay/pull/1/checks) before promotion. Each Chromium test opened a fresh extracted ZIP offline, exercised local editing, timers, settings, team notes, inert content, two actual downloads and backup recovery, then opened and closed the overlay. The request monitor observed zero unexpected requests and no browser errors. Edge's built-in download UI is counted separately. Firefox used a narrower WebDriver smoke test.

| Hosted runner | Browser | Window path | Navigation sample |
|---|---|---|---|
| [Ubuntu 24.04 x64](https://github.com/hydeb/RTS_Overlay/actions/runs/52528857211/job/162516798545) | Chrome 158.0.8127.88 | Document PiP | 482 ms |
| [Windows Server 2025 x64](https://github.com/hydeb/RTS_Overlay/actions/runs/52528857211/job/162516798561) | Chrome 159.0.8154.59 | Document PiP | 65 ms |
| [Windows 11 Arm64](https://github.com/hydeb/RTS_Overlay/actions/runs/52528857211/job/162516798258) | Edge 159.0.4402.55 | Document PiP | 703 ms |
| [macOS 26 Intel](https://github.com/hydeb/RTS_Overlay/actions/runs/52528857211/job/162516798285) | Chrome 159.0.8154.59 | Document PiP | 347 ms |
| [macOS 26 Intel visible](https://github.com/hydeb/RTS_Overlay/actions/runs/52528857211/job/162516798285) | Chrome 159.0.8154.59 | Document PiP | 315 ms |
| [Ubuntu 24.04 x64](https://github.com/hydeb/RTS_Overlay/actions/runs/52528857211/job/162516798545) | Firefox 161.0 | Compact | Unmeasured |

See the previous evidence file above. Screenshots from Ubuntu show the desktop and phone layouts, plus Firefox compact mode. The second Linux Chrome profile reported online while test routing blocked non-package requests and sockets. No blocked attempts occurred. Restricted storage, malformed UTF-8 recovery, keyboard focus, reduced motion, a 300 × 230 panel at 2× density and offline reload passed.

The same Linux profile measured 9.6 ms of main-thread CPU in 2.003 seconds running and 2.3 ms in 2.004 seconds paused. Sampled JS heap was 2.85 and 3.02 MB respectively. The renderer process counter reported zero in both intervals and is unsuitable for estimating process CPU. These short observations include instrumentation and cannot establish memory growth, OS-level network behavior or gaming performance.

## Intel macOS 26 investigation

The [prior headed test](https://github.com/hydeb/RTS_Overlay/actions/runs/52445568367/job/162238852496) stalled on the clock. Earlier headless Chrome stalled at the download. On [one hosted VM](https://github.com/hydeb/RTS_Overlay/actions/runs/52527123819/job/162510905390) a standalone AppKit JSON icon request timed out before browser launch. The user icon agent showed 15 consecutive aborts. A [second VM](https://github.com/hydeb/RTS_Overlay/actions/runs/52528125668/job/162514315911) showed 13. A simple agent restart timed out on both. This matches [runner-images #14751](https://github.com/actions/runner-images/issues/14751).

The [first repaired job](https://github.com/hydeb/RTS_Overlay/actions/runs/52528573781/job/162515835823) rendered two AppKit icons after 13 aborts and completed sandboxed headless Chrome. A [second hosted image](https://github.com/hydeb/RTS_Overlay/actions/runs/52528857211/job/162516798285) recorded 14 aborts, recovered, then passed both headless and visible Chrome. Both reports show a focused timer, working downloads, Document PiP, clean shutdown and the pinned SHA-256. The preflight applies a temporary diagnostic setting only to the crashing OS icon agent in a disposable CI login. The browser sandbox and application are unchanged by the recovery. This resolves the observed hosted failure. It cannot establish behavior on a physical Intel Mac.

## What changed and what remains

- Eight starter guides include two new team drills. A player can enter two to four civilizations and roles, generate advice and edit it locally. Six symbol buttons insert upstream resource tags. Manual timing uses recorded step entry and reports the mean absolute difference from visited targets. It excludes automatic transitions.
- Back up and Restore validate complete collections and preview only new names. Unreadable or stale storage leaves library edits in memory with a warning. Keep exports, use one editing tab and review the [remaining storage risks](SECURITY_ASSESSMENT.md). Team notes, history, favorites and settings are separate from guide backups.
- Next, test this digest on the target M2 running macOS 15.8 and a Windows 11 x64 computer during casual borderless play. Record browser versions, monitor scaling, PiP stacking, actual game focus, sleep and resume, network observations, assistive technology and a 30-minute resource trace. Repeat under CrossOver and Parallels where available. Verify the illustrative build timings in practice. See [the physical checklist](TEST_PLAN.md#physical-acceptance-still-required).
- Physical Safari acceptance, Windows 10, native wrappers and other game adapters remain outside verified coverage. Retired browser and Python sources remain excluded from the ZIP. No automatic migration, remote loading, global hooks, publisher signature or tournament approval. See [the roadmap](ROADMAP.md).
