# Story brief

Copy of Grant template `docs/contributing/templates/story-brief.md`. Project Manager owns this artifact.

Stack: [2026-12-19-grant-project-user-search-document-sync-stack.md](./2026-12-19-grant-project-user-search-document-sync-stack.md) (approved with this brief, gates 1–2 together).

Grounded on `main` at `0b105769` (package version **v1.35.4**). Every `file:line` below was re-read at that commit. **A static read, not reproduced** on a running stack. Open-source language only: operators, organizations, projects. Do not name tenants or deployments.

## Metadata

- **Slug**: `grant-project-user-search-document-sync`
- **Date**: 2026-12-19
- **Author** (human / PM agent): PM agent, from a report by the maintainer
- **Status**: approved

## Problem

The maintainer's report: "The user list search works with searchable terms that are added per project user. When setting an email to a user, these searchable words are not updated. Therefore when trying to search a user by an email address that was recently updated, it won't find it."

**How the search works.** In a project scope the user list matches `ILIKE '%term%'` on `project_users.search_document` only (`apps/api/src/repositories/users.repository.ts:91-96` adds `projectUserSearchSql` and sets `skipSearch`, so `users.name` is not consulted; `apps/api/src/repositories/common/scoped-id-source.ts:331-340`; the same filter in `project-users.repository.ts:191-216`). The column was added by migration `0071_married_pixie.sql` with `DEFAULT ''` and no backfill.

**One builder.** `syncProjectUserSearchDocument` (`apps/api/src/lib/sync-project-user-search-document.lib.ts:74-120`) rebuilds one row from the pivot display name, the global user name, CDM `searchable`, pivot metadata, and the user's authentication-method addresses (`resolveIdentityEmails`, lines 44-68: an Email method's `providerId`, and any method's `providerData.email`). It is exposed as `ProjectUserService.syncProjectUserSearchDocument` (`apps/api/src/services/project-users.service.ts:220-235`, which passes the authentication-method repository, wired in `services/index.ts:586-597`).

**Callers today:** `addProjectUser` (`project-users.service.ts:150`), `mergeProjectUserCdmMetadata` (280), `updateProjectUserMetadata` (361), `updateProjectUserProfile` (445), the CDM user assignment (`lib/cdm/entities/user-assignment.cdm-entity.ts:285`, or through `updateProjectUserProfile` when it writes the display name, 278-283), and project OAuth sign-in (`handlers/project-oauth.handler.ts:1146`, the app's project row only).

**Three writes that never rebuild:**

1. **Set email.** `UsersHandler.setProjectUserEmail` (`apps/api/src/handlers/users.handler.ts:531-568`) calls `setOrReplaceEmailMethod` (543-547) and publishes `project.user_email_changed` (548-553); nothing rebuilds. The new address is not found, and a replaced address is still found.
2. **Create with an email.** `UsersHandler.createUser` (404-529) adds the project user (462-469, which rebuilds at `project-users.service.ts:150`) **before** `setOrReplaceEmailMethod` (477-482). The row is built without the address.
3. **Identity link.** `ProjectUserIdentityLinkService.linkIdentity` (`apps/api/src/services/project-user-identity-link.service.ts:105-108`) calls `moveProjectMembership`, which re-points the row (`apps/api/src/repositories/project-user-identity-link.repository.ts:115-120`, `UPDATE project_users SET user_id = <holder>`). Neither the service nor `UsersHandler.linkProjectUserIdentity` (`users.handler.ts:578-611`) rebuilds. The row keeps the member's text, without the holder's name or address.

**Consequences.** Addresses belong to the user, not the membership, so one address change affects every project membership of that user. No job, script or migration rebuilds existing rows (grep of `apps/api/src`, `packages/@grantjs/*/src` and `packages/@grantjs/database/src/migrations` for `search_document`, `searchDocument` and `syncProjectUserSearchDocument`, 2026-12-19). A CDM import rebuilds only the rows of the users it assigns; operator-created and linked users are never rebuilt. Deployments that already used set email, create with an email or the link have stale rows; rows that existed before migration 0071 and were never rebuilt are empty and not found by any term.

**Found in the re-read: tenant isolation limits the reach of a request.** A request in a project scope runs `SET LOCAL ROLE` to the restricted role (default `grant_app_restricted`, `packages/@grantjs/env/src/schema.ts:315`) and sets `app.current_project_id` (`apps/api/src/lib/rls/rls-context.ts:94-104`). `project_users` has a RESTRICTIVE select policy on that setting (migration `0047_hesitant_joystick.sql:51`). Inside a project-scoped request, the user's memberships in other projects are invisible, so "rebuild every membership" cannot be done in the request's transaction. The link repository already uses an unrestricted connection for the one read RLS would hide (`project-user-identity-link.repository.ts:56-63`, `200-212`). Not yet confirmed with a test under RLS.

## Objective

After set email, create with an email, or an identity link, the project user list search finds the user by the new address (and a linked row by the holder's name), and no longer by a replaced address, in every project the user belongs to. Rows already stale on a deployment can be rebuilt once, idempotently, with counts-only output.

## Gate 1 decision (Alejandro, 2026-12-19)

Each of decisions 1 to 5 is decided as recommended:

1. **Repair:** (a) an idempotent, enqueue-only job in `apps/api/src/jobs/`, with a standalone `run-*.ts` entry for Docker and Kubernetes deployments; (b) and (c) not chosen.
2. **Link:** the moved row only, rebuilt in the link's transaction.
3. **Other writers:** paths 1 to 5 in scope; 6 to 11 follow-ups, listed in the story PR.
4. **Branch shape:** the story trunk `feat/grant-project-user-search-document-sync`, slices `-api` then `-repair` stacked on it, one story PR to `main`.
5. **Reach under tenant isolation:** (i) the current project's row in the request's transaction, then the decision-1 job enqueued for that user after commit; (ii) and (iii) not chosen.

The evidence for each follows.

### Decision 1: how existing rows are repaired

- **(a) An idempotent, enqueue-only job** in `apps/api/src/jobs/`, run once per environment after the deploy. **Chosen.** What exists: jobs are `Job` subclasses in `apps/api/src/jobs/` registered in `createJobs` (`apps/api/src/jobs/index.ts:13-24`); `packages/@grantjs/jobs` holds only the framework and adapters (`base`, `aws`, `bullmq`, `node-cron`), so the job does not belong there. Enqueue-only jobs exist (`project-sync.job.ts:48-53`, `schedule: ''`, `enqueueOnly: true`) and are absent from the provisioned schedules by construction (`deploy/aws/lib/jobs/scheduled-jobs.ts:17-19`). On the AWS target, the jobs function accepts a direct invoke with the scheduled-rule shape `{"jobId": "...", "payload": {...}}` (`apps/api/src/rest/routes/event-dispatch.routes.ts:21-24`, `37-41`, `123-127`), and `AwsJobAdapter.trigger` runs any registered job with that payload (`packages/@grantjs/jobs/src/aws/index.ts:158-174`); this is how a deploy pipeline can already run `event-relay-sweep` once. On BullMQ and node-cron there is no operator trigger for an enqueue-only job (the only `enqueue` caller is the event relay, `apps/api/src/lib/events/drizzle-event-publisher.ts:129`); the precedent for a standalone run is `apps/api/src/run-sync-job.ts` (calls the job body directly). Sub-choice: add a thin `run-*.ts` entry for container and self-hosted targets in the same slice (chosen: Grant documents Docker and Kubernetes targets in `docs/deployment/`), or document the AWS invoke only (not chosen).
  - Payload: `dryRun` (count rows that would change, write nothing), optional `projectId` or `userId`. Output and logs: rows scanned, rows changed, failures; never names, addresses or search text (`Job.getHandler` logs `result.data`, `packages/@grantjs/jobs/src/base/job.ts`).
  - Idempotent: compare before writing. Today `updateProjectUserSearchDocument` always writes and bumps `updated_at` (`project-users.repository.ts:176-189`), so the builder is split into a pure "build" and a "persist if changed" (still one builder, `sync-project-user-search-document.lib.ts`).
  - To confirm in the slice: the job's connection (`appContext.db`, as `data-retention-cleanup.job.ts` uses) sees every project's rows; batch size and the 15-minute function ceiling for large deployments.
- **(b) A data migration.** Runs itself on deploy, but the builder is TypeScript (`search-document.lib.ts`, `buildSearchDocument`); a SQL migration would be a second copy of its logic, and a migration cannot call the application's builder without importing the API into the migrator. Not chosen.
- **(c) No new code:** rely on CDM imports and project OAuth sign-in. They rebuild only imported users (in the importing project) and the signing-in user's row in that app's project; operator-created and linked users, and memberships in other projects, are never rebuilt. Not chosen: it does not repair the reported rows.

### Decision 2: reach of the rebuild after a link

**Chosen: the moved row only** (the holder's membership in the linked project), rebuilt in the link's transaction. Evidence: the link requires the member to have no authentication method, platform password or MFA factor (`project-user-identity-link.service.ts:103`, `150-164`), so the member's other rows never held an address to drop; the link changes neither the holder's methods nor the holder's name; `moveProjectMembership` changes `user_id` on one `project_users` row (`project-user-identity-link.repository.ts:115-124`); the other writes touch pivots, credentials and `users.metadata` (`stripProjectImportMarker`, 214-227, and `retireUser`, 229-240), none of which the builder reads (it reads the pivot row and the global name, `sync-project-user-search-document.lib.ts:81-110`). Rebuilding every membership of both users would rebuild rows whose inputs did not change. The call: in `UsersHandler.linkProjectUserIdentity`'s transaction when `result.linked` (`users.handler.ts:585-596`), with `{ projectId, userId: result.toUserId }`, since the link service has no `ProjectUserService` dependency (`project-user-identity-link.service.ts:41-50`).

### Decision 3: which other writers are in scope

Searched 2026-12-19 at `0b105769`: `apps/api/src` and `packages/@grantjs/*/src` for `setOrReplaceEmailMethod`, `createUserAuthenticationMethod`, `updateUserAuthenticationMethod`, `deleteUserAuthenticationMethod`, `ensureVerifiedContactEmail`, `claimUnverifiedEmailMethod`, `UPDATE project_users` and `updateUser(` (global name, a builder input too). Tests and generated code excluded. **None of the paths below rebuilds** other memberships.

**Change the search text of existing members:**

| #   | Path                                                                                                      | What changes                                                                            | Rebuilds today                                                |
| --- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| 1   | `users.handler.ts:543-547` `setProjectUserEmail`                                                          | Email method added or replaced                                                          | No                                                            |
| 2   | `users.handler.ts:477-482` `createUser` with an email                                                     | Email method added after the row was built                                              | Before the write only                                         |
| 3   | `project-user-identity-link.repository.ts:117` via `linkIdentity`                                         | `project_users.user_id` (the only writer of that column found)                          | No                                                            |
| 4   | `me.handler.ts:562-634` `createMyUserAuthenticationMethod`                                                | Self-service: Email method added (`assertEmailProviderForDirectAuth`)                   | No                                                            |
| 5   | `me.handler.ts:645-655` `deleteMyUserAuthenticationMethod`                                                | Self-service: a method removed, its address stays searchable                            | No                                                            |
| 6   | `auth.handler.ts:1216-1260` `linkOAuthAuthToExistingUser` (and `linkGithubAuthToExistingUser`, 1318-1339) | Google/GitHub method (`providerData.email`), contact email bind, claim renames the user | No                                                            |
| 7   | `auth.handler.ts:401-434` register by claiming an invited identity; `claimEmailIdentityByOAuth`, 355-374  | Global name via `takeSignUpNameOnClaim` (385-393)                                       | No                                                            |
| 8   | `auth.handler.ts:801-807` social login                                                                    | Contact Email method bound when the user has none (`ensureVerifiedContactEmail`)        | No                                                            |
| 9   | `auth.handler.ts:1360-1445` `resolveUserIdFromOAuthForProject`                                            | Method added to an existing user                                                        | That app's project row only (`project-oauth.handler.ts:1146`) |
| 10  | `lib/cdm/entities/user-provision.cdm-entity.ts:356`, `387`                                                | Import adds an Email method to an existing user                                         | The importing project's row only, when assigned               |
| 11  | `me.handler.ts:208-211` `updateMyUser`; `users.handler.ts:950-968` `updateUser` outside a project scope   | Global name                                                                             | No                                                            |

**No effect on the search text:** `auth.handler.ts:756`, `1525`, `project-password-reset.handler.ts:185` and the OTP writes in `user-authentication-methods.service.ts` (`verifyEmail`, `resendVerificationEmail`, `requestPasswordReset`, `resetPassword`, `claimUnverifiedEmailMethod`, `setPrimaryAuthenticationMethod`) change `isVerified`, `isPrimary` or OTP fields only. **New users with no membership yet:** `auth.handler.ts:589` (register), `1455`, `1539` (project sign-up; the membership is added and rebuilt afterwards, `project-oauth.handler.ts:1132-1149`), `organization-invitations.handler.ts:298`, `user-provision.cdm-entity.ts:410`.

**Chosen:** in scope **1 to 5**: the three reported writes and the two self-service address writes, which are the same change (an address of an existing member) through the same helper. **Follow-ups 6 to 11** (sign-in, claim, import and global-name paths): listed in the story PR; the repair job heals their rows whenever it is re-run, and they touch sign-in code that would raise this story's review bar. Not chosen: one choke point inside `UserAuthenticationMethodService` (would cover 1, 2, 4 to 6, 8 to 10, but couples the sign-in service to project users and still cannot reach other projects under RLS).

### Decision 4: branch shape

**Chosen:** Grant's story trunk, as the previous story did: `feat/grant-project-user-search-document-sync` from `main`, slices stacked on it, one story PR to `main` (`docs/contributing/agentic-sdlc.md`, "story trunk"). Alternative, not chosen: slices stacked directly on `main`. Details in the stack plan.

### Decision 5: reach of the email rebuild under tenant isolation (found in the re-read)

A project-scoped request cannot see the user's other memberships (see Problem).

- **(i) Chosen:** rebuild the current project's row in the request's transaction (search is right immediately where the operator is), then, after commit, enqueue the decision-1 job scoped to `{ userId }` for the other memberships, the way the event publisher enqueues the relay after commit (`drizzle-event-publisher.ts:116-135`). One rebuild path; eventual for other projects.
- (ii) Not chosen: rebuild the other rows through the unrestricted connection inside the request (precedent: `hasMembershipOutsideProject`, a read). Immediate, but a write outside the request's transaction and RLS.
- (iii) Not chosen: current project only; other projects wait for the next job run. Smallest; stale until then.

Self-service writes (4, 5) run without a project scope, so their transaction sees every membership; the same helper rebuilds them all in-transaction.

## Acceptance criteria

### Slice 1: rebuild after the write (`-api`)

- [ ] The builder is split into a pure build and a persist-if-changed, still in `apps/api/src/lib/sync-project-user-search-document.lib.ts`; no second builder, no SQL copy. `syncProjectUserSearchDocument`'s callers behave as before.
- [ ] One `ProjectUserService` helper rebuilds every membership of a user that the transaction can see.
- [ ] `setProjectUserEmail` and `createUser` with an email call it after `setOrReplaceEmailMethod`, in the same transaction.
- [ ] `linkProjectUserIdentity` rebuilds the holder's row in the linked project, in the same transaction, when `result.linked` (decision 2).
- [ ] The self-service writers in scope by decision 3 (4 and 5) call the same helper.
- [ ] **Tests** through the user list search (repository or API, not the builder alone), with synthetic addresses: found by the new address after set email, create with an email and a link; a replaced address no longer matches; a linked row is found by the holder's name; an unchanged row is not rewritten. At least one e2e runs under the restricted role.
- [ ] Patch changeset `grant-api`.

### Slice 2: rebuild job (`-repair`)

- [ ] An enqueue-only job in `apps/api/src/jobs/`, registered in `createJobs`, through slice 1's helper; payload `dryRun`, optional `projectId` or `userId`; idempotent (a second run changes nothing); counts-only output and logs.
- [ ] Per decision 5 (i): the email writers enqueue the job for `{ userId }` after commit.
- [ ] Per decision 1's sub-choice: a standalone `apps/api/src/run-*.ts` entry (precedent `run-sync-job.ts`) for Docker and Kubernetes deployments.
- [ ] `deploy/aws/lib/jobs/scheduled-jobs.test.ts` stays green (enqueue-only jobs are not provisioned).
- [ ] A docs section (`docs/deployment/`) says how to run it per target (AWS: invoke the jobs function with `{"jobId": "...", "payload": {"dryRun": true}}`, then without `dryRun`; Docker and Kubernetes: the standalone entry) and how to read the counts.
- [ ] **Tests:** a row with stale text (an address set after creation; a linked row with the member's text; an empty pre-0071 row) is rebuilt; an up-to-date row is left unchanged; dry run writes nothing; no address in the result or logs; after set email in one project, the user's membership in a second project is rebuilt by the enqueued job (decision 5 (i)).
- [ ] Patch changeset `grant-api`.

### Both slices

- [ ] `sh .husky/pre-push` and `pnpm release:check` run by hand before every push (hooks are not wired in this repository); the PR body lists what ran.

## Named contracts

| Kind  | Name                                                                                  |
| ----- | ------------------------------------------------------------------------------------- |
| Job   | New, enqueue-only, id to be named in slice 2 (proposed `project-user-search-rebuild`) |
| Event | `project.user_email_changed` (unchanged)                                              |

No GraphQL, REST, schema, migration or permission change.

## Non-goals

- Changing the search (trigram, `ILIKE`) or what the builder includes
- The link and create-page flows themselves
- Writers 6 to 11 of decision 3 (follow-ups)
- A data migration

## Risk flags

- [ ] Auth / sessions / MFA / AAL
- [ ] API keys / tokens
- [x] Tenancy / RLS / org scoping
- [ ] Permissions / RBAC
- [x] GDPR export / deletion / PII
- [ ] None of the above

**Why:** the job and the after-commit rebuild read and write `project_users` across projects, outside a request's RLS context; a mistake writes one user's text into another tenant's row or leaks addresses into logs. The search text holds addresses and names: the job's output and logs carry counts only.

## Suggested active roles

Project Manager, Principal Engineer, Senior Backend, Senior QA, Senior Security (slice 2), Verifier. Frontend and Architect inactive: no web change.

## Human gate

- [x] Gate 1: Story brief approved — Alejandro 2026-12-19, together with the stack plan (gate 2).

Confirmed with gate 1:

1. This brief, with decisions 1 to 5 as decided above.
2. **Branch shape:** the story trunk `feat/grant-project-user-search-document-sync`, slices stacked on it, one story PR to `main` (`docs/contributing/agentic-sdlc.md`).
3. This brief and the stack plan are committed on the story trunk.

- [ ] Gate 4: Story → `main`. Agents do not merge.
