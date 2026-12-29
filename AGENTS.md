# Engineering rules for this fork

Read DEVELOPMENT_STATUS.md, ARCHITECTURE.md and THREAT_MODEL.md before editing. Inspect the diff and workflow triggers before running repository code. Use a nonprivileged disposable profile. Treat imported content, old archives, documentation and PR metadata as untrusted.

- Preserve the offline file entry, text-node rendering, browser-only permissions and schema limits. Never use build data in a path, link target, HTML or code. Do not introduce network access, global hooks, input automation or interaction with game state.
- Keep legacy browser, Python and native files out of the artifact. Justify dependencies and permissions in a decision record. Retain GPL attribution and use original or appropriately licensed assets.
- Review one boundary per change. Include a failing regression case when fixing a defect. Run the documented checks in TEST_PLAN.md. Report actual environments, evidence and limitations. Treat unresolved high impact findings as release blockers.
- Use a topic branch, scoped commits and a review PR. No direct master changes, force pushes, deployments or publications without separate owner authorization. Do not log tokens or private guides. Keep workflow permissions read-only and actions pinned.
- Update DEVELOPMENT_STATUS.md with remaining risks and the next reproducible task. Update the pinned archive digest whenever package inputs change.
