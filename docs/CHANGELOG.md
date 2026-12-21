# grant-docs

## 1.36.0

No changes in this release.

## 1.35.5

### Patch Changes

- afdd5c7: A user's project list search now follows an address change in every project the user belongs to, not only the one the change was made in. The address writes (set email, create with an email, an identity link, the self-service add and remove of an address) enqueue a new `project-user-search-document-repair` job after they commit. The same job, run once by hand (a dry run first), repairs rows written before this; Docker and Kubernetes run it with `node dist/run-project-user-search-document-repair.js`, AWS by invoking the jobs function. See Deployment overview.

## 1.35.4

### Patch Changes

- c8c558e: Docs nav uses the two-piece shield-G mark and wordmark. The home hero uses the Glass 3D wide banner on desktop and the close-up on tighter viewports. OG/Twitter cards crop the wide banner to 1200×630. The README uses the 01 disc. Docs brand tokens use `#2B65FC`.
- e8c53b0: The Grant chrome uses the shield-G mark: a two-piece header (blue mark + wordmark), a blue-G email header with Grant in the footer, and a 16/32/48 bleed favicon that still reads at 16px. Email buttons and links use `#2B65FC` (light `--primary`) instead of `#2563eb`.
- f9678e8: Sign-in provider docs note that the login help accordion only mentions OAuth providers that are configured.

## 1.35.3

### Patch Changes

- 7b4f096: The identity link section of the CDM import and export guide notes that the create-user page offers the same link.

## 1.35.2

No changes in this release.

## 1.35.1

No changes in this release.

## 1.35.0

No changes in this release.

## 1.34.0

No changes in this release.

## 1.33.0

No changes in this release.

## 1.32.1

No changes in this release.

## 1.32.0

No changes in this release.

## 1.31.1

No changes in this release.

## 1.31.0

### Minor Changes

- d50fd6c: Organization ownership can be transferred. The current owner hands the Organization Owner role to another member with `transferOrganizationOwnership` (GraphQL) or `POST /api/organizations/{id}/ownership-transfer` (REST), and either keeps a role below Owner or leaves the organization. An organization always has exactly one owner: the new owner gets Owner first, concurrent transfers serialize, and the caller must be a signed-in user who holds Owner (not an API key). The new owner must be a current, active member with a verified email. Refusals carry a stable `reason` (`OWNERSHIP_TRANSFER_*`) and a translation key. The transfer is gated by the new permission `Organization:TransferOwnership`, held by the Owner group only, which reaches existing databases through `db:seed` (no migration), and by the email and MFA guards of `deleteOrganization`. It publishes one `organization.ownership_transferred` event (webhook-subscribable; notifies both the previous and the new owner, in-app and by email, en/de) and one audit entry, with user ids and role ids only. `BadRequestError`, `NotFoundError` and `ConflictError` gain an optional `reason`, returned in the error `extensions`. The CLI lists the new operation. The organization Settings page gets an **Ownership** section (owner only): pick the new owner, choose the role you keep or leave, confirm by typing the organization name; refusals show the API's reason in English or German.
- a2955da: Organizations have a dedicated **Settings** page (`/dashboard/organizations/{organizationId}/settings`) with a **General** section (name and logo, the same mutation and picture upload as the Edit dialog), a **Security** section (the "Require MFA for sensitive actions" switch, moved out of the Edit dialog, same mutation and MFA step-up) and a **Danger zone** section with **Delete organization**. Deleting now asks you to type the organization **name** instead of its id, and is available only to callers who hold `Organization:delete`.

  The Edit dialog keeps only name and logo and no longer sends `requireMfaForSensitiveActions`, so saving it cannot change the MFA requirement. The organization row menu replaces **Delete** with **Settings**.

## 1.30.5

No changes in this release.

## 1.30.4

No changes in this release.

## 1.30.3

No changes in this release.

## 1.30.2

No changes in this release.

## 1.30.1

No changes in this release.

## 1.30.0

No changes in this release.

## 1.29.3

No changes in this release.

## 1.29.2

No changes in this release.

## 1.29.1

No changes in this release.

## 1.29.0

No changes in this release.

## 1.28.0

### Minor Changes

- 23282ff: The Integration Guide now completes Project OAuth inside the docs, and readers can sign up from it. Step 9 registers the new OAuth Callback page (`/docs/integration/oauth-callback.html`) as the project app's redirect URI. A new Step 10 starts the authorization-code flow with an S256 PKCE challenge through `@grantjs/client`'s `signInWithProjectApp`. The callback page exchanges the code and shows the token's `Document` permissions with `GrantClient.can`. Before this, the guide sent no PKCE challenge, so the flow could not complete. The API Configuration panel gains a **Sign up** tab (`POST /api/auth/register`), which checks whether the instance allows public sign-up. It also shows an email-verification notice with a resend button, because the Organization flow needs a verified email.

  The standalone client example (`packages/@grantjs/client/examples/nextjs`, served at `/example`) is retired, together with its `example-nextjs` image, its release and deploy steps, its compose services, its gateway routes and the Helm chart's `example` component. The image is no longer published. Deployments that set `example.*` chart values or route `/example` can drop them. Project apps created by earlier versions of the guide still list `/example/callback`, so readers run Step 9 again.

## 1.27.1

No changes in this release.

## 1.27.0

No changes in this release.

## 1.26.0

No changes in this release.

## 1.25.1

No changes in this release.

## 1.25.0

No changes in this release.

## 1.24.0

No changes in this release.

## 1.23.1

### Patch Changes

- a1c4f39: Note that the dashboard splits Grant scopes from Project scopes on project API keys.

## 1.23.0

### Patch Changes

- f5d212e: Documents API-key scopes: ADR 0014 (a project key carries one standard role or a set of permissions, never more than its creator holds), a worked example of the permissions a receiver that mirrors Grant into another system needs, and the invitation role-hierarchy wording.

## 1.22.1

No changes in this release.

## 1.22.0

No changes in this release.

## 1.21.0

No changes in this release.

## 1.20.2

No changes in this release.

## 1.20.1

No changes in this release.

## 1.20.0

No changes in this release.

## 1.19.0

No changes in this release.

## 1.18.11

No changes in this release.

## 1.18.10

No changes in this release.

## 1.18.9

No changes in this release.

## 1.18.8

### Patch Changes

- 06d78e1: Batch CDM import API-key inserts and hash BYOK secrets outside the import transaction at bcrypt-10. HTTP `createApiKey` stays sequential. Persist only hashes; client-id uniqueness stays fail-closed. The import remains one all-or-nothing transaction.
- 06d78e1: Batch CDM import user-role, group-permission, and project pivot writes. Import-only existence loads use `unboundedList` so batches larger than the public page cap still resolve. HTTP assignment APIs stay sequential. The import remains one all-or-nothing transaction.

## 1.18.7

No changes in this release.

## 1.18.6

No changes in this release.

## 1.18.5

No changes in this release.

## 1.18.4

No changes in this release.

## 1.18.3

### Patch Changes

- 9eff88e: Document residual access JWT window and production trusted client IP header.

## 1.18.2

### Patch Changes

- 9ee4de7: CDM import now writes this project's `cdmImport` marker (`kind: 'user'`, external key) on the project membership row of every user it assigns, including an email-identified user that already had a Grant identity. The project-scoped `users` read therefore identifies the users a project imported even when the identity was reused; the global user's metadata is not changed.

## 1.18.1

### Patch Changes

- 2b811c4: CDM import accepts role templates with no permissionRefs: a role may be a pure label whose permissions are attached later. Validation of duplicate keys and tag references is unchanged.
- fcefe73: Webhook envelopes now carry an identity-only `before` (ids, keys, names) for delete and revoke events, so subscribers can tell what was removed. `after` and `delta` are unchanged; no personal data is added.

## 1.18.0

### Minor Changes

- b4a71fd: Webhooks now report every way access or an entity can change, so a consumer that keeps a copy of who holds what can stay correct. **Deleting a group now removes its memberships and emits one `user.group_revoked` per member**: a soft delete left the `user_groups` rows active (pointing at a deleted group) and a hard delete removed them without an event. **Removing a project member now revokes the user's project roles, groups and direct permissions first** (`user.role_revoked`, `user.group_revoked`, `user.permission_revoked`), where before only the membership row was removed. Deleting a role or a permission already emitted its revokes and is unchanged; there is no cap on the number of revokes, so a large delete is slower, not lossy. Ten event types were added, all webhook-only (no notification or email is created for them): `user.created`, `user.updated` and `user.deleted` (ids and the names of changed fields only; `user.updated` and `user.deleted` reach the user's project subscriptions, and `user.deleted` is emitted by self-deletion and account deletion), `project.user_updated` (project-member metadata), `api_key.deleted` (with the owning user as subject only when the key has exactly one), `tag.created`, `tag.updated`, `tag.deleted`, and `tag.linked` / `tag.unlinked` for tags on users, groups, roles, permissions and resources (`data.after` is `{ tagId, targetKind, targetId }`). Redaction is unchanged and there is no migration; subscriptions listing event types by name are unaffected, and the new types appear in the subscription picker.
- 366391c: **Webhook subscriptions now receive every event relevant to their project, whatever scope the request ran in** (ADR 0012). Until now an event reached a project's subscriptions only when the request that caused it was project-scoped, so editing a project's role from an organization dashboard, a project-app end user's own requests (`projectUser` scope) and system-scope flows such as the sign-up role assignment were never delivered. The publisher now records, on the outbox row, the projects that the role, group, permission, resource or API key an event is about (or a user's assignment to one) is linked to, and the dispatcher fans out to those projects together with the project named by the request scope; an entity linked to several projects reaches each of them, and one linked to no project delivers nothing. A `projectUser` scope is now read as its project. The event scope, the webhook envelope and notifications are unchanged, no event type was added, and there is no migration. A subscription that listed `role.updated` or `user.role_assigned` will see more events than before. `IEventPublisher` gains `resolveLinkedProjectIds`, which the role, group, permission and resource delete paths use to read project links before the delete removes them. The resource delete handler, which unlinks the project pivots before the services publish, now passes the projects it read first, so an organization-scope resource delete reaches the subscriptions of the projects it was linked to.
- 2d0528c: Webhook deliveries now say **which user an event is about**. The CloudEvents envelope has a new extension attribute, `grantsubjectuser: { "userId": "…" }` (or `null` when the event has no subject user), next to `grantactor`. Revoke and remove events such as `user.role_revoked`, `user.group_revoked`, `user.permission_revoked` and `project.user_removed` used to arrive with an empty `data` (the internal `before` snapshot is not delivered) and a `subject` that is the id of the assignment record, so a consumer could not tell whose access changed; it can now read the user id from `grantsubjectuser`. `data` and redaction are unchanged, and the new attribute is additive.

## 1.17.0

No changes in this release.

## 1.16.1

No changes in this release.

## 1.16.0

No changes in this release.

## 1.15.0

No changes in this release.

## 1.14.3

No changes in this release.

## 1.14.2

No changes in this release.

## 1.14.1

No changes in this release.

## 1.14.0

No changes in this release.

## 1.13.1

No changes in this release.

## 1.13.0

No changes in this release.

## 1.12.0

No changes in this release.

## 1.11.0

No changes in this release.

## 1.10.0

### Minor Changes

- 3bcfc95: Add per-project GitHub and Google OAuth connections (bring-your-own IdP). Projects can store their own GitHub/Google client credentials; secrets are write-only and never returned on read. Hosted authorize and callback resolve the same project client.

## 1.9.2

## 1.9.1

## 1.9.0

### Minor Changes

- 099972d: Add project and project-app branding for hosted OAuth: uploadable logos, primary color, help-panel visibility, and an app-level light/dark/system lock on sign-in and authorize pages.

## 1.8.0

### Minor Changes

- f8d52ec: Add Google as a platform and project OAuth sign-in provider, with account linking, verified contact-email bind, and IdP profile picture inheritance.

## 1.7.0

### Minor Changes

- 31399fc: Add organization logos that owners can upload and that replace initials in lists, the edit dialog, and the organization switcher.

  The logo is stored as `pictureUrl`, written only through `uploadOrganizationPicture` / `POST /api/organizations/:id/picture` (MIME and size checks, public storage). `Organization:UploadPicture` is granted to Organization Owner. Existing deployments need `db:seed` so the new permission is inserted.

## 1.6.2

## 1.6.1

## 1.6.0

## 1.5.5

## 1.5.4

## 1.5.3

## 1.5.2

## 1.5.1

## 1.5.0

### Minor Changes

- c515e3e: Add a domain-event backbone with project webhooks and in-app notifications.

  Services publish catalogued events into a transactional outbox that drives signed webhook delivery and preference-aware notifications. The release covers IAM CRUD and assignment events, API key rotate (`api_key.rotated`), CDM import event suppression with `project_sync.completed` / `project_sync.failed` summaries, and dashboard UI for subscriptions, deliveries, and the notification center.

## 1.4.2

## 1.4.1

### Patch Changes

- 4fcca1d: Separate shareable organization invitation links from email-delivered verification proof so copied invitation links cannot auto-verify an email address.

## 1.4.0

### Minor Changes

- fd61e91: Add CDM email identity imports for project sync jobs.

  CDM users with `findBy: email` now resolve through the global email authentication catalog, creating an unverified passwordless email authentication method when needed. Project OAuth email magic-link proof verifies imported email methods, and the docs/schema now describe the global identity semantics.

## 1.3.3

## 1.3.2

## 1.3.1

## 1.3.0

## 1.2.0

## 1.1.7

## 1.1.6

## 1.1.5

## 1.1.4

## 1.1.3

## 1.1.2

## 1.1.1

## 1.1.0
