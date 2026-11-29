---
'grant-api': minor
'grant-web': minor
'@grantjs/schema': minor
---

A CDM export can carry user identities, so an import on another Grant instance can rebuild them. Both options are opt-in and off by default.

- **`includeUserEmails`.** A user who has an Email sign-in method is exported as `key: { value: <address>, findBy: "email" }` instead of their importer key or Grant id. Every other user is exported as before. Needs no permission beyond starting the export. The file then contains personal data.
- **`includePasswordHashes`** (requires `includeUserEmails`). Each such user's project password hash is exported as `password: { algorithm, hash }`, the shape an import accepts. It requires `ProjectUser:ExportCredentials`, checked when the export is requested (`403` naming the permission otherwise), reads the hashes through the credential export and writes one audit row with counts only. The finished job can only be downloaded by a caller who holds that permission. The file then contains secrets-equivalent hashes: treat it like a credential export.
- No address or hash reaches a log, an audit row, a job's payload, `warnings`, `error_message` or `result`; the export itself is stored in the job's `snapshot`. Rollback snapshots never contain identities.
- `StartProjectExportInput` and the REST export request gain both options; the export dialog gets two unchecked rows (English and German).
- A second export request with the same `jobName` while one is running with other identity options is refused with a conflict instead of returning the running job.
- The live-only filter of `getEmailsByUserIds` (soft-deleted Email methods are no longer returned) also applies to its notification use.
