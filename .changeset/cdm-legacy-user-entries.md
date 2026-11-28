---
'grant-api': minor
'grant-web': minor
'@grantjs/schema': minor
---

A CDM import now skips the bare duplicate user entries that exports from Grant 1.32.0 and earlier carry.

Those exports list, for every user an import created, a second entry with a generated `cdm-user-` key and nothing assigned. Importing them created an orphan user per entry and one warning each. An entry is skipped only when it has a generated key, `metadata.grantUserId`, no roles, groups or permissions, no API keys and no password. `SyncProjectResult.usersSkippedLegacyExportEntry` counts them, and one warning reports the count. The import job's result card shows it.
