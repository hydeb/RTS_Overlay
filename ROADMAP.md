# Roadmap

## Completed in the offline preview

Eight original guides now include Arena and Black Forest team drills. Two to four players can choose roles, choose or enter civilizations and edit one shared local plan. The editor inserts six local resource symbols. Manual progress records the difference from each visited target and the average on completion. Library backups support whole-file validation, merge preview, name conflicts and recovery when storage is unavailable.

## Remaining priorities

1. **Acceptance before distribution.** Use [the test plan](TEST_PLAN.md) and [current evidence](DEVELOPMENT_STATUS.md). Verify the extracted package during borderless play on a physical Apple Silicon Mac and Windows 11 x64 PC. Include focus, real DPI, multiple displays, assistive technology, background timing, sleep and resource use. Check CrossOver and Parallels where available. Validate strategy timings in practice.
2. **Compatibility.** Exercise Safari, Windows 10 where maintained and Linux desktops. Expand Firefox smoke coverage to full import, recovery and network observations. Keep manual and compact mode functional without Document PiP. Evaluate an isolated popup only after testing fallback window behavior. Preserve interchange with the pinned AoE2 sample. Consider independent reminders and speech only with verifiably local voices.
3. **Team practice.** Extend civilization and map coverage with reviewed drills. Keep the roster player-entered and the timer independent. Check strategy advice against each supported patch. Review other game adapters individually before restoring the multi-game UI.
4. **Distribution.** After separate approval, consider a dedicated GitHub Pages origin with only the reviewed static tree. Reassess shared-origin storage, framing and cache headers. Keep ZIPs independently reproducible. Sign checksums and attest from reviewed tags in an isolated release job. Never give PR jobs signing identities or publication rights.
5. **Native decision.** Measure window shortcomings first. If needed, compare a minimal system-WebView wrapper with the browser. Require scoped IPC, no shell or unrestricted file access, locked dependencies, Windows Authenticode, Developer ID signing, hardened runtime and Apple notarization, plus signed Linux packages. Verify on clean hosts without security exceptions. Never restore input monitoring or unattended updates by default.

## v0.2 in development

The first preview covers local team plans, manual ally requests and offline file exchange. Next, verify the catalog in private skirmishes and test handoffs between Safari and Windows with the same plan. Keep this work out of the v0.1.0-beta release.

## v0.3 experimental

Private-practice HUD reading starts with explicitly selected visible counters, session-only calibration and local comparisons. Next collect accuracy and performance measurements with consenting testers, especially on Apple Silicon. Keep game control and automated inputs outside this app.
