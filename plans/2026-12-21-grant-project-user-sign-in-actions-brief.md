# Story brief

Copy of Grant template `docs/contributing/templates/story-brief.md`. Project Manager owns this artifact.

Stack: [2026-12-21-grant-project-user-sign-in-actions-stack.md](./2026-12-21-grant-project-user-sign-in-actions-stack.md) (approved with this brief, gates 1–2 together). Extended on 2026-12-21 after the maintainer's local test: a refusal for an address held by a project member ([decision 6](#decision-6-an-address-held-by-a-member-of-the-same-project)) and a [UI-polish addendum](#ui-polish-addendum-alejandro-2026-12-21) with five more web slices.

Grounded on `main` at `00e162f8` (package version **v1.35.5**). Every `file:line` below was re-read at that commit; line numbers are approximate. **A static read, not reproduced** on a running stack. Open-source language only: operators, organizations, projects. Do not name tenants or deployments.

## Metadata

- **Slug**: `grant-project-user-sign-in-actions`
- **Date**: 2026-12-21
- **Author** (human / PM agent): PM agent, from a request by the maintainer
- **Status**: approved; decision 6 and the UI-polish addendum decided 2026-12-21

## Problem

**An operator UX gap.** To give a project user an email or a password, an operator has to go back to the users list and search for the user again. Set email and Set password exist only in the users list row menu, and their dialogs are mounted only on the users list page. The create form takes an email but no password, and the user detail page lists sign-in methods read-only. Creating a user who can sign in therefore takes three steps on two pages: create, return to the list, find the user, set the password.

**What exists today:**

1. **Create input.** `CreateUserInput` (`packages/@grantjs/schema/src/schema/users/inputs/create-user.graphql:15`) has an optional, project-scope-only `email` ("Stores an unverified Email authentication method"); no password. REST `createUserRequestSchema` (`apps/api/src/rest/schemas/users.schemas.ts:85`, `email` at 127) mirrors it.
2. **Create handler.** `UsersHandler.createUser` (`apps/api/src/handlers/users.handler.ts:405-546`) runs, when `email` is present, `assertProjectScopeForEmail` (385-387), `normalizeOperatorEmail` and `assertSetEmailAuthorized` (389-403) **before** `db.withTransaction` (418). The transaction creates the user, the membership (`addProjectUser`, 459-468, which publishes `project.user_added` with the new pivot values, `apps/api/src/services/project-users.service.ts:172-181`), then the Email method (`setOrReplaceEmailMethod`, 480-488, with `project.user_email_changed`) and the search-document rebuild.
3. **Set password.** `UsersHandler.setProjectUserPassword` (`users.handler.ts:714-740`) runs `assertProjectScope(scope, 'Password')` and `credentials.assertPasswordMeetsPolicy(password)` before any transaction (a refusal never contains the value), then one transaction: membership check (`NotFoundError('User')`, never a create), `credentials.setPassword({ scope: { scope: 'project', projectId }, userId, password, source: 'admin-set' }, tx)` (audit row, lockout reset and `project.user_password_set` with ids and source only), and `projectOAuthGrants.revokeAllForUserInProject(projectId, userId, tx)`. Its `ProjectUser:SetPassword` check is **in the transport** (`apps/api/src/graphql/resolvers/mutations.ts:142`, `apps/api/src/rest/routes/users.routes.ts:244`); the handler does not check it.
4. **How the email permission is evaluated on create.** `assertSetEmailAuthorized` calls `auth.isAuthorized({ permission: ProjectUser:SetEmail, context: {} }, actorUserId)`. `AuthService.isAuthorized` (`apps/api/src/services/auth.service.ts:15-38`) passes `scopeOverride ?? undefined` to `Grant.isAuthorized` (`packages/@grantjs/core/src/core/grant.ts:192-224`), which evaluates in the request's authorized scope when no override is given (an override applies to session tokens only). `context: {}` is the condition context, not a scope. `createUser`'s transports (`mutations.ts:114-119`, `User:Create`; `users.routes.ts:120-135`) go through `authorizeGraphQLResolver` and `authorizeRestRoute`, whose guards call `namesOnlyTheAuthorizedScope` (`apps/api/src/lib/authorization/graphql-guard.ts:99`, `rest-guard.ts:56`, `operation-scope.ts:52`) and refuse any `input.scope` that differs from the authorized scope. **So the email check already evaluates in the create's project scope.** A project-app token additionally needs the permission in its granted scopes (`grant.ts` fails closed). The same `context: {}` pattern is used by `resolveExportCredentialsProjectId` (`users.handler.ts:858-880`).
5. **Web, create page.** `UserCreateViewer` (`apps/web/components/features/users/user-create-viewer.tsx`, 271 lines) renders `UserCreateGeneralCard showEmailField={canSetEmail}` (233). On an email conflict the operator may link: `pendingLink` (54) holds the input **without** the email; the confirmed link re-creates the user from it, then calls `linkProjectUserIdentity` (177-200).
6. **Web, row menu and dialogs.** `user-actions.tsx` offers Set email and Set password, gated by `useGrant` on `ProjectUser:SetEmail` / `SetPassword` (52-60, 104-118). `user-set-email-dialog.tsx` (135 lines, with its own link step, 95-107) and `user-set-password-dialog.tsx` (179 lines; `PasswordInput`, `PasswordStrengthIndicator`, `setProjectUserPasswordSchema` from `user-types.ts:19`) are driven by `users.store` (`userToSetEmail`, `userToSetPassword`; `devtools`, not persisted) and mounted only on the two users list pages (`…/projects/[projectId]/users/page.tsx:33-34`, organization and account trees).
7. **Web, detail page.** `UserDetailViewer` (`apps/web/components/features/user/user-detail-viewer.tsx`, 73 lines): General, Metadata, Roles, Groups, Permissions, ApiKeys and Tags cards. The General card lists the sign-in methods read-only (`user-general-card.tsx:200-218`).
8. **No project-password status field.** `UserAuthenticationMethod.hasPassword` means "a **platform** credential exists" (ADR 0011; `apps/api/src/graphql/resolvers/user-authentication-methods/fields/has-password.resolver.ts`), not a project password. No read field says whether a project password exists (searched `packages/@grantjs/schema` and `apps/api/src/graphql` for `hasPassword`, 2026-12-21; not every read path).

**Not checked:** behaviour on a running stack; whether any create-path log serialises the whole input (slice 1 proves the password never reaches one).

## Objective

An operator with the right permissions can give a new project user a password on the create form, in the same request that creates the user, and can set or replace a project user's email and password from that user's detail page, in both route trees (organization projects and account projects), without going back to the users list.

## Decision already taken (Alejandro, 2026-12-21)

**"Add password to the API"**: an optional password on the create API, written in the create transaction, rather than a web-only flow that creates the user and then calls `setProjectUserPassword` (two requests, not atomic: a failed second call leaves a user without the password the operator typed).

## Gate 1 decision (Alejandro, 2026-12-21)

Each of decisions 1 to 5 is decided as recommended:

- **Decision 1, link path on create:** "Drop it (Recommended)".
- **Decisions 2 and 3, detail page:** "Sign-in card, no status (Recommended)".
- **Decision 4, authorization of the password on create:** "Generalise the email check (Recommended)".
- **Decision 5, branch shape:** "api → web-create → web-detail (Recommended)": the story trunk `feat/grant-project-user-sign-in-actions`, slices `-api` → `-web-create` → `-web-detail` stacked on it, one story PR to `main`.

The evidence for each follows.

### Decision 1: the password when the create ends in a link

When the email conflicts and the operator chooses to link, the user is re-created without the email and the new member is linked to the address holder; the link retires the new member (Problem, item 5).

- **Drop it. Chosen.** The re-create never sends the password, and the operator sees a short note that the password was not applied. The holder is an existing identity with its own credentials; setting its project password stays a deliberate action from the holder's detail page (decision 2).
- Apply it to the holder after the link. Not chosen: it silently replaces an existing identity's credential as a side effect of a create.

Either way the re-create must not send the password: a credential on the new member would be orphaned when the link retires it. The password is never held in `pendingLink`.

### Decision 2 and 3: how the detail page offers the actions, and whether it shows a status

- **A new Sign-in card, no status. Chosen.** The card holds the sign-in method list (moved out of the General card) and Set email and Set password, each gated like the row menu, reusing the two existing dialogs. No project-password status and no new API read field.
- Actions on the General card's sign-in rows. Not chosen: mixes identity fields with credential actions.
- A "project password set / not set" status. Not chosen: needs a new read field (Problem, item 8), which would widen the API change and the security review for a display-only gain.

### Decision 4: how the create path checks `ProjectUser:SetPassword`

- **Generalise the email check. Chosen.** `assertSetEmailAuthorized` becomes one helper that takes the action (`SetEmail` or `SetPassword`), called before the transaction. It inherits the evaluation in the create's project scope (Problem, item 4). Tests prove that a member lacking `SetPassword` in that project gets 403 and nothing is written.
- An explicit `scopeOverride` on the check. Not chosen: it applies to session tokens only, so it would not change the evaluation for other token types, and it adds a second way of naming the scope.

### Decision 5: branch shape

**Chosen:** Grant's story trunk, as the previous stories did: `feat/grant-project-user-sign-in-actions` from `main`, slices `-api` (base the trunk) → `-web-create` (base `-api`) → `-web-detail` (base `-web-create`), one story PR to `main` (`docs/contributing/agentic-sdlc.md`, "story trunk"). `-web-detail` does not depend on the API change; it sits on top because the two web slices touch the same `users` feature folder and strings. Details in the stack plan.

**Regrouped at the split (Alejandro, 2026-12-21: "we don't want 100 PRs, just maybe 3"):** the nine parts below are commits on three slice PRs: `-api` (part 1), `-web-user-actions` (parts 2 and 3) and `-web-list-polish` (parts 4 to 9), one story PR to `main`.

## Decision after the local test (Alejandro, 2026-12-21)

The maintainer's local test of slices 1 to 3 found three issues, all fixed before any commit:

- **Set email on the detail page used the wrong scope.** The dialogs and the Sign-in card took their scope from `useScopeFromParams` (`apps/web/hooks/common/use-scope-from-params.ts:29-50`), which on a member detail route returns the member scope (`OrganizationProjectUser` / `AccountProjectUser`); the API refused it ("Email can only be set in a project scope"). They now use the existing `useProjectUserScope()` (`apps/web/hooks/common/use-project-user-scope.ts`), as the detail page's other cards do. Slice 3.
- **An address held by a member of the same project left a stray user** (decision 6 below).
- **Missing German strings** on the touched screens (seven, pre-existing) were added, the link dialog wording was updated, and an i18n parity test now covers the touched keys. Slices 2 and 3.

### Decision 6: an address held by a member of the same project

Before this story, a create with an email already held by a member of the same project ran the two-call link flow: the user was re-created without the email, then the link was refused because the holder is already a member, leaving a stray user.

- **Refuse up front. Chosen** ("Refuse up front here"). `createUser` and `setProjectUserEmail` refuse such an address with `409` `ConflictError`, `extensions.reason` `EMAIL_HELD_BY_PROJECT_MEMBER`, through one handler check (`assertAddressNotHeldByProjectMember`), before any write and after every permission check (a caller who may not set the field learns nothing about holders). A holder outside the project keeps the generic conflict and the link step; the holder's id is never returned. The web shows a message instead of offering the link, on the create page and in the Set email dialog. API part in slice 1, create page in slice 2, dialog in slice 3.
- Fix the link flow so it cleans up. Not chosen: a member of the same project cannot be linked, so offering the link is the wrong step.

## Acceptance criteria

### Part 1: password on create (slice `-api`)

- [ ] `CreateUserInput` gains an optional `password: String`, documented like `email` (project-scope create only; must meet the password policy; never returned, logged or echoed; requires `ProjectUser:SetPassword`). Generated types regenerated.
- [ ] REST `createUserRequestSchema` gains an optional `password` (shape check only, `format: 'password'`, like the set-password body); `users.openapi.ts` documents it and the 403 for a missing `SetPassword`.
- [ ] **Before the transaction:** a password outside project scope is refused (as `email` is); `ProjectUser:SetPassword` is checked by the generalised helper (decision 4); `credentials.assertPasswordMeetsPolicy` runs before any write and its refusal never contains the value.
- [ ] **Inside the create transaction:** the credential is written by one shared helper that both `createUser` and `setProjectUserPassword` call, so both use the same `credentials.setPassword({ scope: { scope: 'project', projectId }, userId, password, source: 'admin-set' }, tx)` call. The PR body states whether the helper also runs `revokeAllForUserInProject` on create (a new user has no grants).
- [ ] A failed password write rolls back the whole create: no user, membership, Email method or credential remains (test).
- [ ] The value never appears in `project.user_added`, `project.user_email_changed`, logs, errors, audit details or any response (tests on the emitted payloads and audit details; the PR body names every place the create input is serialised). `project.user_password_set` is emitted as today (ids and source only).
- [ ] Email and password together, either alone, and neither all work; an email conflict still rolls back the whole create, with no credential left behind.
- [ ] Tests (unit and e2e, GraphQL and REST), synthetic passwords only: success with source `admin-set`; policy refusal without the value; a member lacking `SetPassword` in the project refused with 403 before any write; organization scope refused; rollback; payloads without the value.
- [ ] **Decision 6:** create and set-email refuse an address held by a member of the same project with `409`, reason `EMAIL_HELD_BY_PROJECT_MEMBER`, before any write; error mapping and API locale strings for the reason; OpenAPI documents it on both `409`s; tests prove nothing is written.
- [ ] Minor changesets `grant-api` and `@grantjs/schema` (a new optional input field).

### Part 2: password on the create form (slice `-web-user-actions`)

- [ ] Optional password and confirm fields, shown for project-scope creates only when `useGrant` grants `ProjectUser:SetPassword`, reusing `PasswordInput`, `PasswordStrengthIndicator` and `setProjectUserPasswordSchema`; no second validation schema. An empty password sends nothing.
- [ ] Sent as `password` in the existing `createUser` mutation; a policy refusal shows on the field without echoing the value.
- [ ] Never in `users.store` or any store, `localStorage`, the URL or logs; cleared when the create succeeds or the operator leaves.
- [ ] Link path (decision 1): the re-create does not send the password, `pendingLink` never holds it, and the operator sees a short note that it was not applied.
- [ ] Decision 6: a create refused with `EMAIL_HELD_BY_PROJECT_MEMBER` shows a message, not the link step; the reason is read by one shared helper (`apps/web/lib/graphql-error-code.ts`, used from `hooks/users/use-user-mutations.ts`).
- [ ] Strings in `apps/web/i18n/locales/en.json` and `de.json`. Tests: hidden without `SetPassword`; mismatch blocked; sent with create; not sent on the link re-create; cleared after success.
- [ ] Patch changeset `grant-web`.

### Part 3: Sign-in card on the detail page (slice `-web-user-actions`)

- [ ] A Sign-in card on `UserDetailViewer` holds the sign-in method list (moved out of the General card, which keeps its other rows) and Set email and Set password, each shown only when `useGrant` grants `ProjectUser:SetEmail` / `SetPassword`, in both route trees.
- [ ] Reuses `user-set-email-dialog.tsx` and `user-set-password-dialog.tsx` (mounted on the detail page, driven through `users.store` or a minimal generalisation of it), no copies; the users list keeps working unchanged.
- [ ] After a successful set, the detail page refetches and shows the new Email method.
- [ ] When Set email ends in a link, the viewed member is retired: the page navigates to the holder's detail page in the same route tree instead of showing a missing user.
- [ ] No project-password status and no API change (decision 2 and 3).
- [ ] The dialogs and the card mutate in the project scope (`useProjectUserScope()`), not the member scope of the route; tested.
- [ ] Decision 6: the Set email dialog shows the `EMAIL_HELD_BY_PROJECT_MEMBER` message instead of the link step.
- [ ] Strings in `en.json` and `de.json`. Tests: actions hidden without the permissions; dialog opens from the detail page; refetch after set; navigation after a link.
- [ ] Patch changeset `grant-web`.

### All slices

- [ ] The maintainer tests the change on a local dev server before anything is committed or pushed (stack plan, Stack setup).
- [ ] `sh .husky/pre-push` and `pnpm release:check` run by hand before every push (hooks are not wired in this repository); the PR body lists what ran.
- [ ] English and German strings stay in parity for every touched key (i18n test).

## UI-polish addendum (Alejandro, 2026-12-21)

Added after the local test, to ship in the same release. Web only, no API change; six light parts on top of part 3, one slice PR `-web-list-polish` at the split (part 7 added after the maintainer tested parts 4 to 6, part 8 after part 7, part 9 after part 8), same story trunk and story PR, built in the same uncommitted tree and tested locally before anything is committed.

### Problem: operator UX gaps

1. **Mobile header menu.** The opened menu mixes shapes: theme and language are rows, Notifications is an icon button, and the version takes a block of its own, misaligned.
2. **Mobile toolbar.** The toggle-fields button is icon-only on mobile, while the other toolbar buttons follow the shared responsive pattern.
3. **Going to a detail page.** List views (table and cards) and detail-page relation tables reach a detail page only through a dedicated button or link column; operators expect to click anywhere on the row or card. Each entity has its own copy of the button (`components/features/*/*-navigation-button.tsx`, beside `components/common/entity-navigation-button.tsx` and `detail-entity-link-column.tsx`).
4. **API key status icon.** The API key status shows a calendar icon; Resources show status with `Activity`.
5. **Card height.** Card fields stack label above value, which suited long values; most values are now counts and short text. Sign-in methods are listed in full on cards and tables.

### Decisions (Alejandro, 2026-12-21)

- **Placement:** "More slices on this stack (Recommended)": parts 4 to 6 on top of part 3 (one slice PR since the split).
- **Row click scope:** "Also detail-page tables": list views and detail-page relation tables (a user's roles, groups and permissions, a role's groups, and the like).
- **Card rows:** "One row, wide values stacked (Recommended)": label left and value right by default; a field can opt into the stacked layout (client ID with copy, descriptions, badge lists).
- **Auth methods:** "Cards and table, plus app providers (Recommended)": the users cards and table show the number of sign-in methods with the list on hover; project apps' enabled providers do the same.

### Part 4: mobile header and toolbar

- [ ] The opened mobile header menu (`components/layout/header.tsx`) is one list of same-shaped rows; Notifications is a row, through a trigger prop on `notification-bell.tsx` like `ThemeToggle` and `LanguageSwitcher` have (one bell implementation).
- [ ] The version moves next to the hamburger button, aligned, with no block in the menu; desktop unchanged.
- [ ] `components/common/data-table-column-toggle.tsx` follows the shared responsive toolbar pattern on mobile; desktop unchanged.
- [ ] Strings in parity; tests; patch changeset `grant-web`.

### Part 5: rows and cards link to the detail page

- [ ] One shared mechanism in `components/common/data-table.tsx` and `card-grid.tsx`: a row or card with a detail page is a real link (`href` from `lib/entity-detail-url.ts`), so modifier and middle clicks open a new tab and keyboard focus plus Enter navigates.
- [ ] Nested controls (context menu, count chips and their hover popovers, copy buttons, tooltips, checkboxes, inline links) keep their own action and do not navigate; selecting text does not navigate.
- [ ] Removed in the same slice: every `*-navigation-button.tsx`, the `entity-navigation-button.tsx` usages and the navigation column; detail-page relation tables (`detail-entity-link-column.tsx`) use the row link.
- [ ] Tests (navigation, modifier clicks, nested controls, keyboard, relation tables); patch changeset `grant-web`.

### Part 6: compact cards and counts

- [ ] `components/common/card-body.tsx` shows label and value on one row by default, with a per-field stacked opt-out.
- [ ] The API key status (cards and table) uses `Activity`, as Resources do, through one shared status label.
- [ ] Sign-in methods (users cards and table) and enabled providers (project apps cards and table) show a count chip with the list on hover and focus, reusing `components/common/relation-count-chip.tsx`; a chip does not trigger the row link.
- [ ] Card field values use the labels' size, as badges and count chips do (asked by the maintainer after testing part 8; ships with part 8).
- [ ] Strings in parity; tests; patch changeset `grant-web`.

### Part 7: row actions always reachable

Decided "Both, no new dependency (Recommended)" (Alejandro, 2026-12-21), because the actions column could hide behind a table's horizontal scroll: the actions column is pinned right in every `DataTable`, and right-click on a row or card opens that row's existing actions menu at the pointer (one menu content shared with the kebab; the native menu stays on links, controls, inputs, selected text, Shift+right-click and touch); patch changeset `grant-web`.

Found in the maintainer's test of part 7: cards and the pinned actions column rose above the main content's sticky toolbar and pagination footer. Each card and each table root is now its own stacking context (`isolate`) and the footer has `z-10`; both ship with part 7.

### Part 8: card and table fields

Asked by the maintainer after testing part 7: client IDs on API key and project app cards are copy-only rows (as signing keys show long values); API key Role ("None" without a role) and Permissions (count chip) are separate fields and columns; Created and Updated are ordinary card rows and two table columns through shared helpers, replacing the per-entity audit wrappers; "Copy ID" is the first item of the shared actions menu (no permission needed) instead of an ID field; the card footer is removed; cards get a table row's hover tint (asked after part 9); patch changeset `grant-web`.

### Part 9: loading skeletons

Asked by the maintainer after testing part 8: skeletons are the loading state on every list and detail view. The views that showed only a loading text (project branding, OAuth connections, the app test viewer, sync job detail, organization, account and project settings, the MFA cards) now use the existing detail skeleton or `Skeleton`, with no second skeleton component; boot loaders, permission gates, auth pages and small inline spinners stay as they are; patch changeset `grant-web`.

## Named contracts

| Kind      | Name                                                                             |
| --------- | -------------------------------------------------------------------------------- |
| GraphQL   | `CreateUserInput.password` (new, optional)                                       |
| REST      | `POST` create user body `password` (new, optional)                               |
| Event     | `project.user_password_set` (unchanged, now also emitted by a create)            |
| Event     | `project.user_added`, `project.user_email_changed` (unchanged, never carry it)   |
| Web route | `…/projects/[projectId]/users/[userId]` (both trees): new Sign-in card           |
| Error     | `409` `ConflictError`, reason `EMAIL_HELD_BY_PROJECT_MEMBER` (create, set-email) |

No migration, no new permission, no new read field. The UI-polish slices change no API contract.

## Non-goals

- Password policy changes
- Invitations or emailed set-password links
- Verifying the email
- Platform (non-project) passwords
- Organization-scope users
- A project-password status on the detail page
- Changing the users list row menu (it stays)
- Any API change for the UI polish

## Risk flags

- [x] Auth / sessions / MFA / AAL
- [ ] API keys / tokens
- [x] Tenancy / RLS / org scoping
- [x] Permissions / RBAC
- [ ] GDPR export / deletion / PII
- [ ] None of the above

**Why:** slice 1 writes a credential in a new path and checks `ProjectUser:SetPassword` outside the transport; a scope mistake lets a member without the permission set a password, and a serialisation mistake leaks a plaintext password into an event, log or audit row. Slice 1 is `security-full`.

## Suggested active roles

Project Manager, Principal Engineer, Senior Backend, Senior Frontend, Senior QA, Senior Security (slice 1), Verifier. Architect inactive: no new pattern.

## Human gate

- [x] Gate 1: Story brief approved — Alejandro 2026-12-21, together with the stack plan (gate 2).
- [x] Decision 6 and the UI-polish addendum decided — Alejandro 2026-12-21.

Confirmed with gate 1:

1. This brief, with decisions 1 to 5 as decided above.
2. **Branch shape:** the story trunk `feat/grant-project-user-sign-in-actions`, slices stacked on it, one story PR to `main` (`docs/contributing/agentic-sdlc.md`).
3. This brief and the stack plan are committed on the story trunk, after the local test gate.

- [ ] Gate 4: Story → `main`. Agents do not merge.
