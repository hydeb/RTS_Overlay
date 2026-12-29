# RTS Overlay · Offline AoE2 practice guide

This is a review build. Use a current browser with its security protections enabled. No installation, login, game connection, extension or administrator rights are needed.

## Open the guide

1. Compare the ZIP's SHA-256 with the expected digest from a trusted copy of the review record. On macOS run `shasum -a 256 RTS-Overlay-Offline.zip`. On Windows use `Get-FileHash .\RTS-Overlay-Offline.zip -Algorithm SHA256` in PowerShell. A matching digest only checks integrity against that reference. Stop on any warning or mismatch.
2. Extract the entire ZIP into a new folder. Use Extract All on Windows, Archive Utility on macOS or your archive manager on Linux. Keep the files together. In a source checkout the equivalent folder is `offline/`.
3. Open `index.html` from that folder in a current Chrome or Edge browser. Safari and Firefox are experimental. If the page cannot load its local scripts, try another updated browser. Do not relax file access or browser policies.
4. Select a guide. Search accepts map, civilization, difficulty, role and team size. Use the star for favorites. Resource values represent workers, with builders separate. Timings and allocations are illustrative and may need adjustment for balance changes or different starting conditions.

## Practice

Use Next step, the back arrow or a sequence row to move manually. Start or pause the clock with the round button. Adjust it by one game second using the minus or plus control. Restart resets both step and clock. The timer has no link to the game. The default 1.608× follows the upstream clock. Choose 1× for wall time or match your preferred pace in Settings. Pause separately during a game pause. Background tabs, sleep and throttling can affect updates.

Auto-step follows the clock when all targets are ordered and present. Manual movement turns it off. Equal timestamps select the last matching step. Finish records the displayed guide time, even if the timer was never started. History holds the last 100 completions across local profile names. Profiles filter runs and share the library and settings. Set an optional visual reminder in Settings.

While focused on the guide, use left/right arrows to move and T to toggle the timer. Open overlay requests a floating Document Picture-in-Picture window on supporting browsers. The browser decides whether to grant it and where to place it. Keep the main tab open. If unavailable, compact mode uses the current tab. Compact also works directly. Expand or Esc returns to the main view. Set side, maximum compact dimensions, opacity, theme, size and preview in Settings. Opacity fades panel contents within the page. It cannot reveal a game through the browser background.

Prefer a second monitor or side-by-side windows. Try borderless mode on Windows. On a Mac running CrossOver, Wine or Parallels keep the guide in the host browser and try the same desktop Space with the game in a window. Exclusive fullscreen, Spaces and VM capture can hide other windows. There is no click-through, background key capture or automatic input.

## Manage builds and backups

Choose New, or Edit to copy a built-in guide or change a custom one. Enter each step, add another, then save. Estimate times overwrites draft times using a single town center. Edit JSON accepts pasted JSON before review. Import or drop one UTF-8 AoE2 JSON at a time (256 KiB maximum). A duplicate opens an editable copy. See FORMAT.md for limits and unsupported extensions. Export downloads the selected build as build-order.json. Give files distinct names before sharing. Check notes, authors and source fields for personal information. Never assume that another reader handles markup safely.

Storage is local plaintext. The browser may isolate file paths or clear data. Keep exports of each custom build and use Settings → Export settings, especially before moving folders. Import settings requires Apply. Defaults followed by Apply restores preferences. Remove individual custom orders with Delete. Clear runs for each profile in Practice. To start fresh use a separate browser profile and reimport trusted exports. No automatic migration from the original site or native application. Use only one tab to edit at a time.

## Fair play and attribution

This is a passive educational aid. No endorsement or competitive approval is claimed. Check the [Age of Empires Code of Conduct](https://www.ageofempires.com/code-of-conduct) and the [official tournament handbook](https://www.ageofempires.com/news/tournament_handbook_ageiide). The handbook restricts external information that gives an unfair advantage and prohibits macros. Obtain event-specific clearance before competitive use. When unsure, restrict the guide to practice.

Derived from [CraftySalamander/RTS_Overlay](https://github.com/CraftySalamander/RTS_Overlay) at 65daf98060bfbef0fdffb28868c7e425e2ed4888. Modified 2026-12-28 for offline use. This package contains the readable browser sources and original interface graphics, distributed under GPLv3. See LICENSE. Game names belong to their respective owners. No game artwork is distributed in this ZIP.
