# Security and reporting

The review target is the offline AoE2 package only. The old web scripts, assets, desktop programs and upstream releases are outside this review. No version has a security guarantee.

Report suspected defects privately through GitHub's **Report a vulnerability** option if the repository has enabled it. Otherwise ask the owner for a private reporting channel without posting sensitive details. Include the revision or archive hash, platform, expected behavior and observed result. Redact personal builds, paths, account details and tokens. Avoid public demonstrations against live services.

Maintainers should confirm scope with a harmless local fixture, assess potential harm, restrict distribution while investigating serious findings, coordinate with affected upstream maintainers, add regression coverage, and publish remediation guidance only after review. No reporting SLA or bounty is promised.

There is no updater. Verify new builds independently, retain exported backups and keep OS and browser protection enabled. If a package behaves unexpectedly, close it, keep its hash and replace it with a reviewed copy in a new folder.
