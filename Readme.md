# RTS Overlay for Age of Empires II

Practice a build order alongside **Age of Empires II: Definitive Edition**. Follow the next villager assignment, compare your pace with the target time, and edit the plan mid-match without restarting the clock.

[Install](#install) · [Play with Steam](#play-with-steam) · [Edit a build](#edit-a-build) · [Beta notes](RELEASE_NOTES.md) · [Test results](DEVELOPMENT_STATUS.md)

![Compact Scout Rush panel with a timer, worker targets, instructions, an Edit button and the next step](verification/screenshots/compact-panel.png)

RTS Overlay runs locally in your browser. It has no account, game integration or background keyboard listener. It cannot see the game clock or control units. The eight starter guides cover solo openings and team drills for up to four players.

## Install

1. On the [Releases page](https://github.com/hydeb/RTS_Overlay/releases), look for **v0.1.0-beta**. Under **Assets**, download `RTS-Overlay-Offline.zip` and its `.sha256` file. If the beta is not listed yet, use [Build from source](#build-from-source). GitHub's automatic source archives include historical code outside this app.
2. Verify the ZIP before extracting it. Keep the files together in a new folder. **Do not install anything in Steam or the AoE2 directory.**
3. Open the extracted `index.html` in an updated browser. You should see **Scout Rush** and seven other guides. If you see a blank page, check that the whole ZIP was extracted. Keep browser and operating system security settings enabled.

| System | Check the ZIP from the download folder | Extract and open |
| --- | --- | --- |
| macOS | `shasum -a 256 -c RTS-Overlay-Offline.zip.sha256` | Double-click the ZIP in Finder. Use **Open With** on `index.html` to choose Chrome or Safari. |
| Windows | `Get-FileHash RTS-Overlay-Offline.zip -Algorithm SHA256` | Right-click the ZIP and choose **Extract All**. Open `index.html` in Edge or Chrome. |
| Linux | `sha256sum -c RTS-Overlay-Offline.zip.sha256` | Extract with your archive manager. Open `index.html` in Chrome or Firefox. |

On Windows, compare the hash with the first value in the checksum file. On all systems, compare with the [reviewed digest](RELEASE_NOTES.md) and stop on a mismatch. The beta ZIP is unsigned.

**Upgrading?** Before moving folders, use **Back up** in the old guide. Open the new version, click **Restore**, review the list, then select **Add to library**. Matching names are skipped. Transfer preferences separately with **Settings → Export settings**. Browser storage can be temporary, so keep the backups.

## Play with Steam

1. Choose a guide, then **Open overlay**. Keep the original browser tab open. Chrome and Edge can open a floating panel when the browser permits it. In Safari, use **Compact** beside the game or on a second display.
2. Launch AoE2 through Steam. If the panel disappears, try windowed play and keep both windows on the same desktop or Mac Space. The panel cannot guarantee visibility over exclusive fullscreen.
3. Start the guide clock when the match begins. Pause it separately when you pause the game. Use **Next step** for manual progress or **Auto-step** for a guide with ordered timestamps.
4. Use **Settings** to change clock speed, panel size, text size, colors, queue reminders and the next-step preview. The default speed is 1.608×. Use the −1s and +1s buttons in the expanded view to correct drift.

| With the guide focused | Action |
| --- | --- |
| **←** or **→** | Move one step. Manual navigation turns off Auto-step. |
| **T** | Start or pause the timer. |
| **Esc** | Close an open editor without saving, or return from Compact to the main view. |

![The Scout Rush guide on macOS with the build library, current instructions and all eleven timed steps](verification/screenshots/guide.png)

## Edit a build

Select **Edit** in the main guide, Compact view or floating panel. You start on the current instruction. Adjust the notes, worker counts or timing, then choose **Save build**. Editing a starter creates a custom copy. Rename it under **Build details**.

![Live step editor showing a paused clock, instructions, resource icons, villager assignments and Save build](verification/screenshots/step-editor.png)

- The clock keeps its running or paused state. Inserting or moving other steps preserves the current instruction. Removing it selects the next surviving step, or the preceding step at the end.
- Auto-step can advance while you type. If the revised schedule would move you to another step, Auto-step turns off to keep your place.
- Changing guides, pressing Restart or reloading the page starts a new run. **Export** saves one build. **Back up** saves the custom library, excluding preferences, favorites, history and team notes.

Use **Team** to draft a local plan for two to four players. Use **Practice** to review completed runs. Check event rules before competitive play. See [controls and backups](INSTALL.md) and the [JSON guide format](FORMAT.md).

## Build from source

From a reviewed checkout of this fork, open `offline/index.html` directly or use Python 3.12 to build the offline package. Node 22 or later is used for tests. Neither is needed to run the extracted guide.

```sh
node --test tests/*.test.js
python3 -B -m unittest discover -s tests -p '*_test.py' -v
python3 tools/package.py
```

On Windows, use `py -3.12` in place of `python3`. The build writes `dist/RTS-Overlay-Offline.zip` and a SHA-256 receipt. The ZIP includes the GPL license, readable source, a file checksum manifest and an SPDX software inventory.

[Verification plan](TEST_PLAN.md) · [Security reporting](SECURITY.md) · [Assessment](SECURITY_ASSESSMENT.md) · [Threat model](THREAT_MODEL.md) · [Architecture](ARCHITECTURE.md) · [Roadmap](ROADMAP.md) · [Change log](Changelog.md)

## Scope and credit

Based on [CraftySalamander/RTS_Overlay](https://github.com/CraftySalamander/RTS_Overlay) under [GNU GPL v3](LICENSE). The multi-game implementation and Python release tooling are historical material. This branch retires the old HTML entry. For upstream history see [the original documentation](https://github.com/CraftySalamander/RTS_Overlay/blob/65daf98060bfbef0fdffb28868c7e425e2ed4888/Readme.md). Do not distribute the repository ZIP or old executables as this build. Never grant antivirus exclusions.

The original RTS Overlay used assets under Microsoft's [Game Content Usage Rules](https://www.xbox.com/en-us/developers/rules). Legacy artwork remains in the repository and is excluded from the offline archive. RTS Overlay is independent and is not endorsed by or affiliated with Microsoft or the respective game publishers.
