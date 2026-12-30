# RTS Overlay architecture

## Baseline inspected before execution

On 2026-12-28 the fork had only master. Both [hydeb](https://github.com/hydeb/RTS_Overlay/commit/65daf98060bfbef0fdffb28868c7e425e2ed4888) and [CraftySalamander](https://github.com/CraftySalamander/RTS_Overlay/commit/65daf98060bfbef0fdffb28868c7e425e2ed4888) pointed to 65daf98060bfbef0fdffb28868c7e425e2ed4888, tree 5e36acefd7330b07163426b028922fd6c82251bf. The last ten commits include AoE4 and AoE2 content updates following 2.14 release preparation, editor, tooltip and resize changes. version.json says 2.16.0. Fork release list empty.

GitHub's recursive tree was complete. 3,688 entries include 296 directories, 3,327 WebPs, a GIF and an ICO, 46 Python files, seven scripts for the browser, one HTML document, stylesheet and web manifest, documentation and configuration. No executable mode, symlinks, submodules, checked-in native binaries, Actions workflows, package manager lifecycle hooks or service worker. Reviewed file inventory and obtained the nonempty text sources at the pinned commit with Git blob identity checks. Media inventory only, no claim of verifying individual artwork rights or binary release provenance. GPLv3 text in LICENSE. The upstream Readme documents Microsoft game assets and third-party rights. Keep those assets out of this distribution.

* Web entry docs/index.html loads classic scripts and CSS from disk or a static host. select_game_function.js dispatches to AoE2, AoE4, AoM, SC2 and WC3 adapters. rts_overlay.js manages URL-based remote API selection, text/drop/visual editing, @ image references, localStorage library and fuzzy selection, JSON and print export, manual progression, estimated or explicit timings, window shortcuts and popup/Document PiP rendering. AoE2 uses a 1.608 clock factor. A manifest alone does not cache the site. Same code on macOS and Windows, with window stacking and keyboard focus subject to the browser/OS. No game connection required.
* Native entry python/main_aoe2.py and four sibling launchers use game-specific adapters and common PyQt5 windows, local settings and build files, keyboard and mouse listeners, topmost placement and hotkey configuration. utilities/prepare_release.py shells out to Nuitka on Windows, bundles Python, data and icons and can delete build directories and make ZIPs. Separate conversion/PDF utilities. No native code, install scripts, hooks or upstream browser implementation executed for this assessment.

## Decision 001 · Separate browser entry point

Keep the existing AoE2 contract and adapt the timing algorithms. Replace the coupled string-based HTML, URL import, global UI state and generated child documents at the trust boundary. Retrofitting a sanitizer into every editor, search result, print and overlay path across five games is difficult to audit. Keep the original source for migration, retire the old HTML entry in this branch and package only offline/. Other games remain outside this build. This tradeoff prioritizes a small verifiable AoE2 build over feature parity. Never host the repository root as a site.

Local file → bounded UTF-8 JSON → Orders.parse → known fields → text nodes and fixed icons. The same checks apply to the editor and restored orders. UI selection and independent practice clock drive one view. The browser owns window placement and local persistence. Export through user-initiated Blob downloads. No service, account, telemetry, CDN, game APIs or native bridge.

## Decision 002 · Window model

Use a normal tab, compact mode and progressive Document Picture-in-Picture. A separate window may be moved to a second display. Browser windows cannot guarantee click-through, global hotkeys, transparent desktop compositing or stacking above exclusive fullscreen. A PWA adds origin, deployment and stale cache concerns without solving those limits. Reconsider Tauri with system WebView only after verified usability problems. Require signed Windows and notarized macOS packages, no shell, hooks, automatic updates or arbitrary IPC. Do not inherit Python packaging or ship an embedded browser for this scope.

## Decision 003 · Portable local library

Use an array of the same normalized orders used for individual downloads. Check total bytes before decoding, frame each object in the original input and run the single-guide parser so duplicate keys stay detectable. Reject invalid collections before preview. Require confirmation to merge new names. Keep history, favorites, team notes and preferences out of the backup. This preserves interoperability without an archive extractor or filesystem permission.

Keep the last validated raw storage value for a best-effort conflict check. When a stored collection is unreadable or differs from that value, retain session changes and warn the user to export. Browser local storage offers no atomic compare-and-set. Edits in two simultaneous writers can still race.

## Decision 004 · Verify local Safari and backup recovery

Use the installed Safari driver without changing settings. On the [Intel macOS 26.7.3 runner](https://github.com/hydeb/RTS_Overlay/actions/runs/52558952119/job/162620753671), a WebDriver file navigation returned a non-file document without the guide markup. Run the full interaction suite on unchanged package assets over loopback in that case. Require a separate ordinary Safari launch from disk on the disposable Mac. A failure after the driver reaches the guide markup fails the check.

The test server binds to an ephemeral IPv4 loopback port, validates Host, serves an exact in-memory list of assets and accepts one fixed outcome at a random path. The local probes use temporary copies of the diagnostic and entry HTML with a test script appended to each head. The app scripts, assets and CSP remain unchanged. All test data is synthetic. Only the test copies can report a result. No server, receipt, test data or reporting hooks enter either ZIP. Keep manual download prompts and game layering as physical release checks.

## Decision 005 · Keep progress when editing

An edit carries the original row indices in a temporary parallel array through insert, move and delete. These numbers never enter saved or imported JSON. After validation and storage checks, the editor remaps the active row and recorded arrival times while keeping the same clock and its running state. A missing row falls forward then back. Raw JSON review matches unchanged rows by normalized content and occurrence, with a positional fallback for modified rows. Unrelated guides still start from zero. The Compact and floating editors reuse the same draft dialog.

## v0.2 team coordination

The standalone team.js catalog maps fixed numeric requests to display text. The player enters the roster and target. The picker excludes known allies. The team parser reuses the build parser's structural and text checks. app.js renders drafts and imported previews with the existing dialog, also in the floating panel. Only an explicit save or import replaces the plan. The countdown reads the existing clock. A local pin is independent of the shared file.

The preview has a separate rts.offline.v02. storage prefix. No automatic migration or new dependency, permission, service or game integration is needed. Use existing library and settings exports to transfer selected data.

## Decision · optional visible counter recognition for v0.3

Use a browser-selected video-only window via getDisplayMedia or a local PNG. No new dependency, service, game API, game process access, input automation, browser extension or CSP relaxation. Window permission is optional and scoped to a session. Browsers that cannot attest to window capture can use screenshots. Keep the existing manual guide usable without permissions.

reader.js owns the session, user boxes, preview and estimates. digits.js segments bright pixels and compares normalized glyphs against locally rendered fonts and optional labeled examples. The guide passes the current build step to the reader. No reading writes to the build, clock, team or settings. Preview storage uses rts.offline.v03. Independently test visual recognition on real HUD layouts. The synthetic sample only verifies the pipeline.
