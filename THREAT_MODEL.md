# Threat model for the offline guide

**Scope** — The extracted AoE2 browser package, its optional detached view, JSON interchange and the pipeline that makes the package. The app should be usable as an ordinary local document, with no authority over the game. An optional hosted build, native client, speech service or automatic update path requires a new trust review.

## Assets and boundaries

Protect the integrity of the instructions and timer, availability while playing, privacy of the user's library, team notes, settings and practice records, and the separation between the guide, other applications and the game. Protect release contents and developer credentials from untrusted pull requests.

1. **Distribution.** A maintainer reviews a specific commit. A builder turns an explicit set of files into a ZIP. The user verifies the archive against an independently trusted digest before opening it. Treat every PR, build log, downloaded file and CI artifact as untrusted until reviewed.
2. **Input.** A friend, external strategy site or local editor supplies JSON. File readers and browser storage cross the same trust boundary. Decoding JSON does not establish authenticity or safety. Validate before replacing active state. A strategy must never specify code, HTML, a file path, a request or a browser permission.
3. **Display.** A normalized order feeds a local view and optional Document Picture-in-Picture window. The new window belongs to the same application and is not an isolation boundary. The player advances the guide or starts its independent clock. The optional HUD reader observes only visible pixels from a user-selected source.
4. **Persistence and sharing.** The browser profile owns local data. JSON export crosses back to the filesystem only at the player's request. Another reader may handle plain text unsafely. Share orders only with updated clients and inspect personal information before sending.
5. **Host.** Trust a supported, patched browser and OS. A malicious extension, device administrator or attacker who can replace the extracted code is beyond the app's protection. Browser sync, backups, downloads, security scans and extension traffic have their own policies.

## STRIDE review

| Threat | Plausible failure | Required controls and checks | Remaining exposure |
|---|---|---|---|
| Spoofing | A guide claims a familiar author or looks like a system prompt. | Treat attribution as plain user text. Keep app controls distinct from note content. Test long names and misleading text. | Author, game version and strategy quality are self-reported. Verify important advice with the sender. |
| Tampering | A file, editor session or stale saved record changes instructions or settings unexpectedly. | Parse with bounded schemas, rebuild from known properties, disallow duplicate and reserved keys in orders, reject malformed input before activation. Validate preferences on restoration. Check the last observed library before writing. Test full-backup recovery, duplicate names, stale tabs and corruption. | Same-origin code and profile users can still change stored data. Concurrent writers can still race. Preserve exports outside the profile. |
| Repudiation | A player disputes a result or cannot identify a build. | Record the reviewed source revision and digest for distributions. Treat practice data as personal aids. Do not collect identity or remote logs. | Local records have no evidentiary value for ranked play or tournaments. |
| Information disclosure | Content triggers a network request or shares private names or notes through a download. | Package assets locally, block connections with CSP, avoid content-supplied URLs, permit only intentional downloads and inspect outbound requests in a clean profile. Test without a connection too. | Exports and storage are plaintext. A library backup shares every custom guide. Local file storage varies by browser. A hosted origin would expose request metadata and could share storage with other apps. |
| Denial of service | A large or structurally complex order stalls rendering, or browser quota prevents saving. | Limit bytes before file reads, cap nesting and step counts, bound notes and metadata, handle quota failures and test boundary inputs. Measure render and timer costs on target hardware. | Host resource contention, tab suspension and browser eviction can still interrupt practice. |
| Elevation of privilege | A note becomes executable, or a build job grants a contributor access to a release credential. | Use text nodes and fixed icons in every view. Avoid code generation, native APIs and global input. Keep PR checks unprivileged, read-only and separated from publishing. Review workflow changes and verify the output file list. | A compromised browser, runner or approved dependency can bypass application controls. A checksum alone cannot identify the signer. |

## Decision rules

- Block distribution on unexpected application network traffic, executable imported content, unapproved package files, a privileged input hook, leaked credentials or unresolved high-impact findings in the shipped code. Keep the legacy web and desktop implementations out of the archive.
- Review changes to the import schema, renderers, window creation, persistence, CSP, packaging or workflow permissions against the corresponding rows above. Repeat browser and offline tests after any such change.
- If hosting is reconsidered, use a dedicated origin, serve only reviewed static files, set response headers including CSP frame restrictions and review cache invalidation. A path under a shared host does not isolate origin storage. Never point a public host at the repository root.
- If a native client becomes necessary, first document the browser limitation, a minimal permission list, IPC validation, code signing, update verification and a rollback plan. No game integration or global monitoring is needed for the current model.

See [assessment and inventory](SECURITY_ASSESSMENT.md), [OWASP guidance on DOM rendering](https://cheatsheetseries.owasp.org/cheatsheets/DOM_based_XSS_Prevention_Cheat_Sheet.html) and [MDN storage behavior](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage).

## v0.2 team file boundary

Treat shared JSON and suggestions as untrusted. Reject duplicate keys, unsafe controls, unknown versions, conflicting seats and oversized files before display. Render text only. Preview before replacement and ignore obsolete file reads. Names and notes can reveal private information. Team exports are plaintext snapshots. Verify the sender and avoid including secrets. Check actual lobby slots before sending any number. The guide cannot verify the match or who receives a chat message.

## v0.3 window permission and PNG input

Only an explicit button opens the browser picker. Reject unidentified, monitor, tab and multi-track sources before rendering. The app cannot authenticate the chosen application. The user must select the correct window. Never request audio. Treat its contents as sensitive. Scripts in this app receive the full shared frame. Keep the capture indicator and a stop button available. Release tracks on stop, replacement, pagehide, failure and late chooser resolution. Network restrictions remain in force.

Only accept bounded PNG dimensions and file size before local decoding, then check decoded dimensions. Use a patched browser. Pixel data, boxes and learned templates stay out of exports, persistent storage, logs and CI artifacts. CI uses only generated examples. Estimates can be stale or wrong. Do not use them for automated actions. Test OS prompts, source changes and background throttling separately.
