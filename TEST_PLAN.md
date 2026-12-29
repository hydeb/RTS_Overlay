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

On macOS use `shasum -a 256 -c`. On Windows compare `Get-FileHash` with the receipt and compare both builds. The package writes a ZIP of 11 text payloads plus SHA256SUMS and SBOM.spdx.json. It normalizes CRLF, orders paths, pins file mode and timestamps and stores entries without compression. SPDX 2.3 includes file hashes and a fixed source epoch. Extract into an empty directory and verify the internal manifest there. Require the same digest from another reviewed build. No signature or independent attestation accompanies this preview.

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

Use `BROWSER_CHANNEL=msedge` for Edge, or set only `CHROMIUM_PATH` to a trusted system binary. The macOS 26 Intel job sets HEADED=1 to exercise the download in a normal browser window. Other jobs are headless. The same assertions and sandbox apply. Never disable the browser sandbox. Review browser-results/result.json and the 1440, 390 and compact screenshots. Verify the ZIP hash, zero unexpected requests and no page errors, opening with a deep link, timing, manual progression, local saves, settings, import/export, inert markup and duplicate handling. Separate a compact fallback result from actual Document PiP. Screenshots support human review and geometry assertions. There is no approved pixel baseline. The browser context is offline during this exercise. The monitor records page requests and WebSockets. After an Edge export it counts browser-owned edge://downloads-hub, edge://fileicon and edge://resources separately. It does not exempt HTTP or HTTPS. It cannot attest to OS traffic, browser background services or extensions.

## Supply chain and CI

The workflow runs on PRs to master, avoiding duplicate push runs while the PR is open. It uses ordinary hosted runners with read-only contents access. No persisted checkout token, publishing step, repository secrets, privileged pull_request_target, self-hosted runner or shared writable cache. The only artifacts are synthetic screenshots and run metrics retained for five days. Never run code from those artifacts. Review workflow modifications before allowing a contributor's run. The OS images, preinstalled browsers, Node and Python patch versions can change. Action pins refer to checkout, setup-python and upload-artifact. Review their upstream diffs before repinning. Hash-locked test wheels were selected from the FastAPI project's uv.lock for Playwright 1.65.2 and greenlet 3.5.6. Pip verifies wheel bytes, and the separate OSV query sends only their public package names and versions. A missing OSV response fails CI.

The runtime has no third-party package graph. The policy suite checks known HTML sinks, new dependencies, network primitives, local references, CSP and common credential signatures. These are focused tripwires and can miss constructed code, history and new patterns. Keep human review. Consider Gitleaks for history and CodeQL or Semgrep for expanded JS/native paths. A browser-file app has no web backend to probe with ZAP. Revisit OSV-Scanner, Syft and Dependabot with native or packaged dependencies. Do not install the legacy Python dependencies to test this build.

## Physical acceptance still required

1. On Apple Silicon and Windows 11, verify signatures or trusted checksums, extract, disable connectivity and open in a clean profile. Repeat connected with browser developer tools recording requests. Watch for any attempt outside the package. Test blocked storage, invalid UTF-8, repeated import and recovery via exported builds. Compare memory and CPU while paused and running over 30 minutes.
2. Verify keyboard-only navigation, clear focus indicators, screen reader names, dark themes, high contrast, 200% zoom and reduced motion. Check the smallest compact setting, 125–200% DPI, Retina, multiple monitors, PiP close and restore and a monitor disconnect. Verify readable allocation and age changes.
3. Try casual borderless play on Windows and under CrossOver, Wine or Parallels on macOS where available. Verify no key handling while the game has focus. Check background timing, pause, sleep and return to the guide. Do not test in a tournament or change anti-cheat settings.
4. Block promotion for unresolved serious findings, inconsistent hashes, unexpected network use, permission prompts, unsafe markup rendering, failed tests, broken primary workflows or missing required platform evidence.
