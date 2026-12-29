# RTS Overlay v0.1.0-beta

An offline build-order companion for Age of Empires II: Definitive Edition. This is the first beta of the browser-only fork. Its version numbers are independent of the upstream project.

## What to try

- Pick one of eight openings and team drills, or import an AoE2 JSON build.
- Follow worker targets manually or use Auto-step. Compare your timing in Practice.
- Open a floating panel where supported or use Compact beside the game.
- Edit the current step while playing. Save without losing your position or resetting the timer.
- Back up custom builds and restore them with a preview that skips name collisions.

## Package

Use `RTS-Overlay-Offline.zip` (140,582 bytes) with `RTS-Overlay-Offline.zip.sha256`. The SHA-256 of the reviewed archive is

```text
c8550d0f01e1cdea1dd67324ef79aa36919d9059f2153d389ea3eef6c7e3f6e2
```

Extract the entire ZIP, then open `index.html` in your browser. Follow the [installation steps](Readme.md#install). No Steam mod, privileged installer, extension or sign-in is required. Back up any existing library before switching folders. GitHub's source archives contain legacy material outside the supported package.

The release candidate uses the [live-edit payload](https://github.com/hydeb/RTS_Overlay/commit/d2dd10c77f9321ce028993e97ba8daaa70de3ac0). Rebuild from the reviewed revision using `python3 tools/package.py`. Verify the archive digest and the included `SHA256SUMS`. The ZIP contains readable sources, the GPLv3 license and `SBOM.spdx.json`. The checksum is an integrity reference. There is no signing identity or automatic updater.

## Known limitations

- The timer runs independently of AoE2. Game pauses, sleep and background throttling can cause drift. Keyboard shortcuts require focus on the guide.
- Safari uses Compact in the tested configuration. Fullscreen games can hide other windows. Check window placement in a practice match before relying on it.
- Browser storage may be temporary or specific to a folder. Backups exclude preferences, history, favorites and team notes. Reloading ends the active run.
- Build timings are illustrative. Check competitive event rules before use. The guide is independent of the game publisher.

See [platform evidence and remaining checks](DEVELOPMENT_STATUS.md) and [security reporting](SECURITY.md).
