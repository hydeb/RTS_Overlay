# RTS Overlay for Age of Empires II · v0.3 preview

**Experimental branch only.** [HUD reader instructions](#hud-reader--experimental-private-practice). The [pending beta](https://github.com/hydeb/RTS_Overlay/pull/1) is separate. The guide and editing screenshots show the earlier beta. The team and command screenshots show v0.2.

Practice a build order alongside **Age of Empires II: Definitive Edition**. Follow the next villager assignment, compare your pace with the target time, and edit the plan mid-match without restarting the clock.

[Install](#install) · [Play with Steam](#play-with-steam) · [Edit a build](#edit-a-build) · [Team planning](#team-planning) · [Test results](DEVELOPMENT_STATUS.md)

![Compact Scout Rush panel with a timer, worker targets, instructions, an Edit button and the next step](verification/screenshots/compact-panel.png)

RTS Overlay runs locally in your browser. It has no account, game integration or background keyboard listener. It cannot see the game clock or control units. The eight starter guides cover solo openings and team drills for up to four players.

## Install

1. Use [Build from source](#build-from-source) on the v0.3-hud-reader branch or use the matching preview ZIP. The preview uses its own browser storage, separate from v0.2. Keep the beta in a separate folder. If using a renamed ZIP, compare its SHA-256 directly with the preview digest.
2. Verify the ZIP before extracting it. Keep the files together in a new folder. **Do not install anything in Steam or the AoE2 directory.**
3. Open the extracted `index.html` in an updated browser. You should see **Scout Rush** and seven other guides. If you see a blank page, check that the whole ZIP was extracted. Keep browser and operating system security settings enabled.

| System | Check the ZIP from the download folder | Extract and open |
| --- | --- | --- |
| macOS | `shasum -a 256 -c RTS-Overlay-Offline.zip.sha256` | Double-click the ZIP in Finder. Use **Open With** on `index.html` to choose Chrome or Safari. |
| Windows | `Get-FileHash RTS-Overlay-Offline.zip -Algorithm SHA256` | Right-click the ZIP and choose **Extract All**. Open `index.html` in Edge or Chrome. |
| Linux | `sha256sum -c RTS-Overlay-Offline.zip.sha256` | Extract with your archive manager. Open `index.html` in Chrome or Firefox. |

On Windows, compare the hash with the first value in the checksum file. On all systems, compare with the [reviewed digest](DEVELOPMENT_STATUS.md) and stop on a mismatch. The preview ZIP is unsigned.

**Upgrading?** Before moving folders, use **Back up** in the old guide. Open the new version, click **Restore**, review the list, then select **Add to library**. Matching names are skipped. Transfer preferences separately with **Settings → Export settings**. Browser storage can be temporary, so keep the backups.

## HUD reader · experimental private practice

![HUD reader showing simulated numbers and adjustable counter regions](verification/screenshots/hud-sample.png)

1. In the full guide, click **HUD reader → Try sample**. You should see 18 villagers, 425 food, 120 wood, 63 gold, 200 stone and two idle villagers. The sample is synthetic. Check **Back to guide** to see the readings beside your guide. **Stop & clear** ends the session.
2. Run a private match in a window. Open the guide in your host browser on the same desktop. Click **Choose game window** and choose only the game. This is the only action that requests screen sharing. macOS may ask for screen recording permission. Decline if you prefer. A browser that cannot verify a single window will stop the stream. Try Chrome or **Open PNG** with a local screenshot up to 16 MiB and 8192 × 4320. A screenshot gives one static reading.
3. Select a counter, zoom if needed and drag a rectangle around its bright digits in the upper quarter of the picture. Keep the icon and surrounding text outside. Leave room for more digits. Box population and its limit separately, excluding the slash. Choose Villagers only for an actual villager count. Use On food for workers and Food for the stockpile. Repeat for each visible number.
4. Check readings against the game. Raise the brightness cutoff to exclude texture or separate touching digits. Lower it for faint digits. **Freeze counter** holds a sample for correction while live scanning continues. Enter the digits shown and select **Learn digits**. Training lasts until you change sources or stop. A dash means unavailable, ambiguous or waiting for agreement. An incorrect reading can still look plausible.
5. Click **Back to guide** and keep the browser open. The counter strip follows the panel into Compact or a floating window. The reader can flag idle villagers, low housing space and differences from the current build's worker targets. It never advances steps, changes timing, sends chat or controls the game. If you change the HUD layout or start another match, stop and recalibrate.

The selected window can contain private content. The browser receives its video without audio. Calibration displays the top quarter. The app keeps no recording or saved calibration and sends no images anywhere. Avoid opening personal information in the shared window. Stop before leaving the match. A minimized game, tab throttling, capture restrictions or missing counters can interrupt readings. Browser tests use synthetic pixels. Verify this on your own system before relying on it. Keep this experiment out of competitive play.

## Team planning

Open **Team**. In a 2v2, try P1 as a human flank bringing archers and P3 as an AI pocket focused on cavalry. Set a rally at the north crossing at 18:30 and fall back to the west tower. Confirm the enemy slot from the lobby. **Save plan** adds the rally to the overlay. Click it for a short team call you can copy. The clock follows your guide, including pauses and speed changes.

- **AI commands** opens a searchable list of 31 numeric requests. Choose a planned request or filter by category. Pin a reminder, then type the number into the intended ally's in-game chat yourself. The AI can ignore requests. Check the selected recipients and any flare instructions.
- **Export team JSON** shares the current draft, including names and notes. Send the file to teammates yourself. They can review it under **Team → Import team JSON** and select **Use imported plan**. This replaces one local plan and preserves the active build and clock. Send a new snapshot after changes. There is no server or live sync.
- In Compact or a floating panel, use **AI** or **Team**. Open **Edit plan** from the briefing to make changes. **Suggest plan** replaces the draft notes with ideas based on roles and civilizations.

| Team planning | AI command center |
| --- | --- |
| ![Team plan with a human archer flank and AI cavalry pocket](verification/screenshots/team-planner.png) | ![Army requests with shortcuts for P3 and enemy P6](verification/screenshots/ai-commands.png) |

Command numbers were checked against the [DE community list](https://steamcommunity.com/sharedfiles/filedetails/?id=1912881515) and [numeric catalog](https://mja1337.github.io/aoe2taunts/). No game audio or artwork is included. Test the requests in a private skirmish before relying on them.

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
