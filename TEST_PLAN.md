# Verification and release gates

## Rebuild at a reviewed commit

Use an unprivileged clean checkout and disposable test profile. Verify the commit, inspect workflow and package script changes first. Use Node 22+ and Python 3.12. No npm install, native setup or build hooks.

```sh
for file in offline/*.js; do node --check "$file" || exit 1; done
node --test tests/*.test.js
python3 -B -m unittest discover -s tests -p '*_test.py' -v
python3 tools/package.py
cp dist/RTS-Overlay-Offline.zip first.zip
python3 tools/package.py
cmp first.zip dist/RTS-Overlay-Offline.zip
(cd dist && sha256sum -c RTS-Overlay-Offline.zip.sha256)
```

On macOS use `shasum -a 256 -c`. On Windows compare `Get-FileHash` with the receipt and compare both builds. The candidate test compares a fresh in-memory build with the SHA-256 in DEVELOPMENT_STATUS.md and checks the digests in verification/browser-results.json. On a payload change rebuild first, update that digest and remove stale evidence before recapture. A missing platform result remains a promotion blocker. The package writes a ZIP of 14 text payloads plus SHA256SUMS and SBOM.spdx.json. It normalizes CRLF, orders paths, pins file mode and timestamps and stores entries without compression. SPDX 2.3 includes file hashes and a fixed source epoch. Extract into an empty directory and verify the internal manifest there. Require the same digest from another reviewed build. No signature or independent attestation accompanies this preview.

Optional interchange regression from a separate local copy of [RTS Builds at 59f4434](https://github.com/CraftySalamander/rtsbuilds/tree/59f443475d6639709a0711602276b4aea47ccf60/docs/api/builds/aoe2) uses `node tools/check_corpus.js /path/to/rtsbuilds/docs/api/builds/aoe2`. Do not run community code. Check field preservation, times in seconds, resource counts and normalized JSON equality. Keep community content outside the distribution.

## Browser checks

Use a fresh CPython 3.12 virtual environment with a current stable Chrome installation. On Windows use the equivalent PowerShell activation and environment syntax. On supported runner architectures install the two test dependencies with the exact hashes.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install --require-hashes --only-binary=:all: -r tests/requirements.txt
python -m pip check
BROWSER_CHANNEL=chrome python tests/browser.py dist/RTS-Overlay-Offline.zip
```

Use `BROWSER_CHANNEL=msedge` for Edge, or set only `CHROMIUM_PATH` to a trusted system binary. All Chromium jobs run headless. Apple Silicon macOS 15.8, 26 and 27 and Intel macOS 26 repeat the same checks in a visible window with `HEADED=1` at an emulated pixel ratio of 2. Both modes preserve the browser sandbox, use fresh profiles and enforce a 150-second watchdog. A hang or failed assertion fails the test. Review result.json and the 1440, 390 and compact screenshots. Geometry checks catch horizontal overflow. There is no approved pixel baseline.

Verify the ZIP hash, zero unexpected requests and no browser errors. Exercise deep links, timing, manual progression, team notes, a resource symbol, saved settings, history, malformed files and inert markup. Compare an actual single-guide download to its matching record in a bulk download. Delete the synthetic guide, preview the backup, merge it, reload and confirm the content and timing target. Distinguish a compact fallback from a real Document PiP round trip.

The first Chromium context emulates offline operation. Its monitor records page requests and WebSockets. After an Edge export it counts browser-owned edge://downloads-hub, edge://fileicon and edge://resources separately. It does not exempt HTTP or HTTPS. The second Linux context reports online, blocks service workers, rejects non-package requests and sockets, denies storage, exercises invalid UTF-8 and reloads offline. It checks focused shortcuts, reduced motion and a 300 × 230 panel at 2× pixel density. CDP samples the renderer over two seconds running and two seconds paused. None of this measures whole-system traffic, extensions or sustained in-game performance.

### Apple Silicon and the M2

CI selects the standard [GitHub images](https://github.com/actions/runner-images) named `macos-15`, `macos-26` and `xcode-27`. Require arm64 and check the product version on the running OS. The Sequoia test requires the 15.8 series. Record the exact version, browser, display ratio and digest in each report. The system WebKit check uses a temporary WKWebView with an ephemeral data store and file read scope limited to the extracted package. It checks local startup, step changes, compact fit, the timer and editing. This covers the system engine only. Safari, physical Retina rendering and actual game focus require separate verification.

To build the separate optional diagnostic kit, run `python3 tools/package_mac_check.py`. It adds Mac-Check.html, check.js and check.css alongside all unmodified guide files. Its manifest, SPDX inventory and ZIP digest differ from the ordinary build. The page exercises the starter guides in the current browser, briefly writes and removes a random test key when allowed, and waits for a user gesture before requesting a floating window. File storage can vary by path. Use the main index.html for your personal builds. Run `python tests/check_page.py` after both builds and the Chromium checks. This tests the kit in a disposable offline profile with normal and denied storage and verifies byte identity of all shared payload files.

For a physical M2, extract into a fresh folder in Finder. Open index.html in an updated Chrome with connectivity off. Confirm eight guides load. Start the timer, advance one step and pause. Open the overlay and verify the clock stays paused. Move the overlay above a windowed practice game on the same desktop. With the game focused, verify guide shortcuts are inactive. Return to the guide and close the floating panel. Confirm the controls return and the same step is selected. If floating windows are restricted, test Compact beside the game. Export a disposable custom guide and reimport in a fresh profile. Keep backups of real guides separate. Record OS and Chrome version, display scaling, game mode and results. Do not apply the hosted Intel workaround to personal Macs.

### Installed Safari

The macOS jobs use [Apple WebDriver](https://developer.apple.com/documentation/webkit/about-webdriver-for-safari) on [preconfigured hosted images](https://github.com/actions/runner-images/blob/main/images/macos/scripts/build/install-safari.sh). No settings changes, browser updates, additional packages or external test site are required. Use a disposable Mac with an already configured driver for automation. The command after building both ZIPs is `python tests/safari.py dist/RTS-Overlay-Offline.zip dist/RTS-Overlay-Mac-Check.zip`. The driver client connects to loopback and requests an isolated Safari session. A missing driver, rejected session or failure to start is a failure of the check, not a passing compatibility result.

Safari first tries file navigation directly. If WebDriver never receives the static guide markup, the same test must pass on unchanged ZIP files served over loopback AND a separate file-based smoke test in ordinary Safari must pass. The fallback is limited to disposable GitHub-hosted Macs. Launch Services opens a temporary copy of the diagnostic page with a test-only observer. After the core checks, a second instrumented local copy of index.html tests recovery. A single navigation to a random, one-use loopback endpoint reports a fixed result of reloaded, session or fail. The server only knows explicitly listed test assets. No folder serving, remote connections, imported personal data or shipped test endpoints. A script or interaction failure in the actual guide cannot be retried as a loopback pass. Check the transport and local_file fields to distinguish the two paths. On any non-hosted machine use the manual procedure below if file navigation is unavailable.

Inspect safari.json for both digests, the actual OS and architecture, Safari version, storage behavior and overlay path. The interaction suite opens the extracted index.html using the recorded transport and checks the guide and CSS, steps, clock advance and pause, the overlay and return, editing, reload or an explicit session-only warning, synthetic JSON import, literal markup and duplicate interception. It also runs Mac-Check.html and returns to the guide. Resource Timing covers reported page resources only. No claim of process-wide network isolation. The same W3C interaction sequence runs in a separate Firefox session on Ubuntu to catch test regressions. Keep the engine-only WKWebView results separate from Safari.

Inspect file_recovery separately from the driver's storage field. The local test imports a synthetic guide, rejects a mixed invalid backup, previews and cancels a partial merge, confirms a second preview and checks that a matching name did not overwrite the existing notes. It requires both guides to survive a reload or an explicit session-only warning. The same test runs in Firefox and in two Chrome profiles, including one with storage denied. No real Finder dialogs or Safari downloads are automated.

On the physical M2, extract the diagnostic ZIP and use Finder → Open With → Safari on Mac-Check.html. Leave the tab visible until it finishes and press Test overlay. If the result is Compact, use the guide next to a windowed game. Open the guide, create a disposable build, export it, then reimport it and confirm the duplicate prompt. Check whether it survives a reload. Actual file selection and download prompts, real display scaling and game focus need this manual check. No developer menus or changes to browser security settings are needed.

### Intel macOS 26 hosted image

See [runner-images issue 14751](https://github.com/actions/runner-images/issues/14751). On GitHub-hosted Intel macOS 26 only, tests/intel_icons.py compiles a temporary AppKit probe and requests the JSON file icon. If the probe times out and launchd reports a crash loop, the test loads a private temporary copy of the OS user-agent definition with Metal diagnostics set to nslog for that service. It verifies two fresh icon requests before Chrome starts. No system files, browser flags, login environment or application files are changed. A clean preflight takes no recovery action. Never run this recovery on personal or persistent machines.

For independent reproduction on a physical Intel Mac, use the same wheel setup and the two commands below. Check timer start and pause, both downloaded files and clean exit. Repeat on macOS 15 Intel or macOS 26 arm64 as a control. If a failure occurs before the application loads, record the browser and OS versions and the failing stage.

```sh
HEADED=0 BROWSER_CHANNEL=chrome python -u tests/browser.py dist/RTS-Overlay-Offline.zip --output browser-results/headless
HEADED=1 BROWSER_CHANNEL=chrome python -u tests/browser.py dist/RTS-Overlay-Offline.zip --output browser-results/visible
```

### Firefox smoke test

With the browser-test environment above and Firefox and geckodriver already installed on a disposable Ubuntu worker, run `python tests/firefox.py dist/RTS-Overlay-Offline.zip dist/RTS-Overlay-Mac-Check.zip`. The W3C WebDriver session uses a temporary profile on an ephemeral loopback port with no privileged browser UI access. Inspect firefox.json and firefox-compact.png. This smoke test covers the local entry, timer, navigation, compact view, editor, persistence and Resource Timing on reload. It does not emulate a disconnected network or establish full parity with the Chromium suite.

## Supply chain and CI

The workflow runs on PRs to master, avoiding duplicate push runs while the PR is open. It uses ordinary hosted runners with read-only contents access. No persisted checkout token, publishing step, repository secrets, privileged pull_request_target, self-hosted runner or shared writable cache. The only artifacts are synthetic screenshots and run metrics retained for five days. Never run code from those artifacts. Review workflow modifications before allowing a contributor's run. The OS images, preinstalled browsers, Node and Python patch versions can change. Action pins refer to checkout, setup-python and upload-artifact. Review their upstream diffs before repinning. Hash-locked test wheels were selected from the FastAPI project's uv.lock for Playwright 1.65.2 and greenlet 3.5.6. Pip verifies wheel bytes, and the separate OSV query sends only their public package names and versions. A missing OSV response fails CI.

The runtime has no third-party package graph. The policy suite checks known HTML sinks, new dependencies, network primitives, local references, CSP and common credential signatures. These are focused tripwires and can miss constructed code, history and new patterns. Keep human review. Consider Gitleaks for history and CodeQL or Semgrep for expanded JS/native paths. A browser-file app has no web backend to probe with ZAP. Revisit OSV-Scanner, Syft and Dependabot with native or packaged dependencies. Do not install the legacy Python dependencies to test this build.

## Physical acceptance still required

1. On Apple Silicon and Windows 11, verify signatures or trusted checksums, extract, disable connectivity and open in a clean profile. Repeat connected with browser developer tools recording requests. Watch for any attempt outside the package. Test blocked storage, invalid UTF-8, repeated import and recovery via exported builds. Compare memory and CPU while paused and running over 30 minutes.
2. Verify keyboard-only navigation, clear focus indicators, screen reader names, dark themes, high contrast, 200% zoom and reduced motion. Check the smallest compact setting, 125–200% DPI, Retina, multiple monitors, PiP close and restore and a monitor disconnect. Verify readable allocation and age changes.
3. Try casual borderless play on Windows and under CrossOver, Wine or Parallels on macOS where available. Verify no key handling while the game has focus. Check background timing, pause, sleep and return to the guide. Do not test in a tournament or change anti-cheat settings.
4. Block promotion for unresolved serious findings, inconsistent hashes, unexpected network use, unexpected permission prompts, unsafe markup rendering, failed tests, broken primary workflows or missing required platform evidence.

## In-match edits

Use a starter guide, advance to step two and start the clock. Open Edit from the floating or Compact view, change the current instruction, wait a few seconds and save. Check the changed text, same step and continuously increasing elapsed time. Pause and repeat on the custom copy. Move the current step up, insert a step before it and then remove the active row. Verify the next surviving step is selected. Remove the last step and verify the previous row is selected. Cancel and try invalid edits. Confirm the original run is untouched. With Auto-step enabled, check that time continues during editing and that conflicting timestamps switch to manual without jumping. Confirm the normal Restart and guide selection actions reset time.

The Chromium CI job edits a running guide in Document PiP when supported. Firefox and Safari check a paused edit in Compact and the local recovery probe verifies the updated note after reload when storage is available. Physical Mac game focus, window placement and the behavior of the dialog when closing a floating panel mid-edit need on-device acceptance.

## v0.2 preview acceptance

1. With a running guide on step 2, add a human and AI on nonconsecutive slots. Assign a cavalry request, enemy slot, rally and fallback. Verify the countdown follows pause, resume and corrections. Change an enemy to an ally and check that the old target cannot remain pinned.
2. Export the draft and review it in a separate browser. Try invalid UTF-8, duplicate keys, an allied target and cancel before accepting a valid plan. Check that builds and elapsed time survive. Verify local names and notes are included only in the team export.
3. Open the briefing and command center in Compact and a floating panel where available. Check keyboard focus, narrow screens, blocked storage and reloading. Confirm the beta profile is untouched.
4. In a private Steam DE match verify actual ally recipients, numeric requests and flare requirements for each supported AI version. Record observed responses separately. A successful browser test only validates the displayed requests.

## v0.3 reader acceptance

- The Chromium suite uses a synthetic PNG and a canvas stream with a mock chooser. Check the six sample readings, correction, live changes, rejected screen source, track shutdown, no calibration writes, and unchanged guide progress. No CI job should open a real desktop chooser.
- On an M2 and on Windows, verify starting the guide never prompts for capture. Decline sharing, then explicitly select a private game window. Confirm only that window, no audio, and immediate release via browser Stop, app Stop, reload and closing the source.
- Compare stockpiles, worker counts and idle readings manually at multiple HUD scales over a practice game. Record errors, unreadable numbers, minimized or frozen frames, CPU and memory use. Test resizing, switching Spaces and stopping from PiP. No supported accuracy claim until real-match measurements exist. Test screenshot fallback in Safari.
