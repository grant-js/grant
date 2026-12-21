# Stack plan

Copy of Grant template `docs/contributing/templates/stack-plan.md`. Principal Engineer owns this artifact. Requires an approved story brief.

Story brief: [2026-12-21-grant-project-user-sign-in-actions-brief.md](./2026-12-21-grant-project-user-sign-in-actions-brief.md). Gates 1 and 2 approved together (Alejandro, 2026-12-21). Extended 2026-12-21 with decision 6 and the UI-polish addendum (slices 4 to 9; Alejandro, 2026-12-21).

Grounded on `main` `00e162f8` (v1.35.5). Open-source language only — do not name tenants or deployments.

## Metadata

- **Slug**: `grant-project-user-sign-in-actions`
- **Story brief**: `plans/2026-12-21-grant-project-user-sign-in-actions-brief.md`
- **Status**: approved
- **Story trunk**: `feat/grant-project-user-sign-in-actions` from `main` (brief, decision 5)
- **worktree_path**: one worktree per slice; never two writers in one

## Active roles

- [x] Project Manager
- [x] Principal Engineer
- [ ] Architect
- [x] Senior Backend
- [x] Senior Frontend
- [x] Senior QA
- [x] Senior Security
- [x] Verifier

## Ordered slices (PRs)

Init `gh stack` with **slice 1 only**; `gh stack add` the next branch when it starts.

| #     | Branch                                                          | Base                                                        | Concern                                                                                                                                                                      | Owner role | Review bar    | PR  |
| ----- | --------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------- | --- |
| 1     | `feat/grant-project-user-sign-in-actions-api`                   | `feat/grant-project-user-sign-in-actions`                   | Optional password on create (GraphQL, REST, OpenAPI); generalised permission helper; shared credentials helper; tests                                                        | Backend    | security-full |     |
| 2     | `feat/grant-project-user-sign-in-actions-web-create`            | `feat/grant-project-user-sign-in-actions-api`               | Password and confirm fields on the create form; dropped on the link path; strings; tests                                                                                     | Frontend   | light         |     |
| 3     | `feat/grant-project-user-sign-in-actions-web-detail`            | `feat/grant-project-user-sign-in-actions-web-create`        | Sign-in card on the detail page (method list moved out of General, Set email, Set password); both route trees; tests                                                         | Frontend   | light         |     |
| 4     | `feat/grant-project-user-sign-in-actions-web-mobile-header`     | `feat/grant-project-user-sign-in-actions-web-detail`        | Mobile header menu as one list (Notifications row, version beside the hamburger); toggle-fields button on the mobile toolbar pattern                                         | Frontend   | light         |     |
| 5     | `feat/grant-project-user-sign-in-actions-web-row-click`         | `feat/grant-project-user-sign-in-actions-web-mobile-header` | Whole rows and cards link to the detail page (list views and detail-page relation tables); navigation buttons and column removed                                             | Frontend   | light         |     |
| 6     | `feat/grant-project-user-sign-in-actions-web-compact-cards`     | `feat/grant-project-user-sign-in-actions-web-row-click`     | One-row card fields (wide values stacked); API key status icon as Resources; sign-in methods and app providers as counts with the list on hover                              | Frontend   | light         |     |
| 7     | `feat/grant-project-user-sign-in-actions-web-row-menu`          | `feat/grant-project-user-sign-in-actions-web-compact-cards` | Actions column pinned right in every table; right-click on a row or card opens its actions menu (no new dependency)                                                          | Frontend   | light         |     |
| 8     | `feat/grant-project-user-sign-in-actions-web-card-fields`       | `feat/grant-project-user-sign-in-actions-web-row-menu`      | Client ID copy-only; API key Role and Permissions apart; Created and Updated as fields and columns; Copy ID in the actions menu; no card footer                              | Frontend   | light         |     |
| 9     | `feat/grant-project-user-sign-in-actions-web-loading-skeletons` | `feat/grant-project-user-sign-in-actions-web-card-fields`   | Skeletons instead of a loading text on every list and detail view that lacked one (branding, OAuth connections, app test viewer, sync job detail, settings pages, MFA cards) | Frontend   | light         |     |
| final | `feat/grant-project-user-sign-in-actions`                       | `main`                                                      | integration                                                                                                                                                                  | Principal  | deep          |     |

No db slice (no migration). Schema and codegen ship with slice 1 (one optional input field). **Order:** slice 1 first, because slice 2 sends the new field; slice 3 does not need slice 1 and sits on top because slices 2 and 3 touch the same `users` feature folder and locale files. Slices 4 to 9 (UI-polish addendum) are web only and change no API contract; 4 needs none of the others, 6 builds on 5's card and row components, 7 on 5 and 6 (same table and card components), 8 on 7 (Copy ID joins its shared actions menu), 9 on 8 (same card skeletons). **Collapse rules:** do not fold 1 into a web slice (its own security review); tests, docs and strings ship with the slice that introduces the behaviour. **Fan-out:** serial.

## Stack setup

**Local test gate (Alejandro, 2026-12-21): nothing on this story is committed or pushed — this brief, this stack plan and every slice included — until a local dev server has been started and the maintainer has tested the experience on it.** **Build mode (Alejandro, 2026-12-21): one tree, nothing committed.** The slices (three, then nine with the UI-polish addendum) are built uncommitted, one after another, in the story trunk's worktree, and the local dev server runs there; after the maintainer's OK on all nine the changes are split into the nine slice commits and branches, then pushed and stacked. The commands below run only after the test.

```sh
# Trunk — only after the maintainer's gates 1–2 and the local test gate
git switch -c feat/grant-project-user-sign-in-actions main && git push -u origin feat/grant-project-user-sign-in-actions

gh stack init --base feat/grant-project-user-sign-in-actions feat/grant-project-user-sign-in-actions-api

# After each slice: commit, then BOTH, every time.
gh stack submit --auto
gh stack link --base feat/grant-project-user-sign-in-actions <pr> <pr>   # bottom to top

# Before the next slice:
gh stack add feat/grant-project-user-sign-in-actions-web-create
gh stack add feat/grant-project-user-sign-in-actions-web-detail
gh stack add feat/grant-project-user-sign-in-actions-web-mobile-header
gh stack add feat/grant-project-user-sign-in-actions-web-row-click
gh stack add feat/grant-project-user-sign-in-actions-web-compact-cards
gh stack add feat/grant-project-user-sign-in-actions-web-row-menu
gh stack add feat/grant-project-user-sign-in-actions-web-card-fields
gh stack add feat/grant-project-user-sign-in-actions-web-loading-skeletons

# After any merge, rebase or amend below a branch:
gh stack sync
```

Hooks are not wired in this repository: commit with `git -c core.hooksPath=.husky commit …`, and run `sh .husky/pre-push` and `pnpm release:check` by hand before each push. `gh stack submit --auto` opens drafts; `gh pr ready <pr>` for gate 3. Agents never merge.

## Slice notes

**Every slice:** the password value never appears in an event (`project.user_added`, `project.user_email_changed`; `project.user_password_set` carries ids and source only), a log, an error, an audit detail, a response, a web store, `localStorage` or a URL. Synthetic addresses and passwords only, in code, tests and PR bodies.

### 1 — Password on create (security-full)

- Files: `packages/@grantjs/schema/src/schema/users/inputs/create-user.graphql` (`password: String` beside `email`, 15) and generated types; `apps/api/src/rest/schemas/users.schemas.ts` (`createUserRequestSchema`, 85-130; shape as the set-password body, 220-229, `format: 'password'`); `apps/api/src/rest/openapi/users.openapi.ts` (create, ~161-200, including a 403 for a missing `SetPassword`; wording as set-password, ~400); `apps/api/src/handlers/users.handler.ts` (~60 lines: `assertSetEmailAuthorized`, 389-403; `createUser`, 405-546; `setProjectUserPassword`, 714-740).
- **Permission (decision 4):** turn `assertSetEmailAuthorized` into one helper taking the action (`ResourceAction.SetEmail` or `ResourceAction.SetPassword`), called before `db.withTransaction` (418), after the project-scope check and `credentials.assertPasswordMeetsPolicy`. It evaluates in the request's authorized scope (`apps/api/src/services/auth.service.ts:15-38`, `packages/@grantjs/core/src/core/grant.ts:192-224`), which the transport guard pins to `input.scope` (`apps/api/src/lib/authorization/operation-scope.ts:52`, `graphql-guard.ts:99`, `rest-guard.ts:56`). No `scopeOverride`. Tests: a member lacking `SetPassword` in that project gets 403 (GraphQL and REST) and no user, membership, Email method or credential is written.
- **Credentials (no second code path):** one shared helper that both `createUser` (inside its transaction, after the membership and Email method) and `setProjectUserPassword` call, so both use the same `credentials.setPassword({ scope: { scope: 'project', projectId }, userId, password, source: 'admin-set' }, tx)` call. State in the PR body whether the helper runs `projectOAuthGrants.revokeAllForUserInProject` on create (a new user has no grants) and why.
- **Rollback test:** a failed password write rolls back the whole create (no user, membership, Email method or credential); an email conflict with a password leaves no credential behind.
- **Serialisation:** tests assert the value is absent from the `project.user_added` and `project.user_email_changed` payloads (`apps/api/src/services/project-users.service.ts:165-181` builds `project.user_added` from the pivot values), the audit details and the error of a policy refusal. The PR body names every place the create input is serialised.
- Unit tests beside the existing `users.handler` tests; e2e for GraphQL and REST.
- **Decision 6 (after the local test):** one handler check, `assertAddressNotHeldByProjectMember`, called by `createUser` (after every permission check, before the transaction) and `setProjectUserEmail` (inside its transaction, before the write), refuses an address held by a member of the same project with `409` `ConflictError`, reason `EMAIL_HELD_BY_PROJECT_MEMBER`; mapping in `packages/@grantjs/errors/src/mapper.ts`, strings in `packages/@grantjs/i18n/locales`, both `409`s documented in `users.openapi.ts`. Tests prove nothing is written.
- Minor changesets `grant-api` and `@grantjs/schema`.

### 2 — Password on the create form (light)

- Files: `apps/web/components/features/user/user-create-general-card.tsx` (111 lines; fields beside the email field, shown by a `showPasswordField` prop like `showEmailField`), `apps/web/components/features/users/user-create-viewer.tsx` (271 lines; `useGrant` for `SetPassword` beside `canSetEmail`, ~233; submit, ~140-165; `pendingLink`, 54, and `handleConfirmLink`, 177-200), `apps/web/components/features/users/user-types.ts` (36 lines; `createUserSchema`, 5, composed with `setProjectUserPasswordSchema`, 19, not a second schema), `apps/web/i18n/locales/en.json` and `de.json`. About 80 lines plus tests.
- Reuse `PasswordInput` and `PasswordStrengthIndicator` from `@/components/common`, as `user-set-password-dialog.tsx` does (132-150).
- **Link path (decision 1, dropped):** `pendingLink.input` stays without the password (as it is without the email), the re-create never sends it, and the operator sees a short note that the password was not applied and can be set from the holder's detail page.
- Form values live in the form only: not in `users.store` (which has `devtools`), any other store, `localStorage`, the URL or logs; reset when the create succeeds or the page unmounts.
- **Decision 6:** a create refused with `EMAIL_HELD_BY_PROJECT_MEMBER` shows a message, not the link step; the reason is read by one helper in `apps/web/lib/graphql-error-code.ts`, used from `hooks/users/use-user-mutations.ts` (slice 3 reuses it). The create page's missing German strings ship here.
- Tests beside `user-create-viewer.test.tsx`: hidden without `SetPassword`; mismatch blocked; sent with create; not sent on the link re-create; cleared after success.
- Patch changeset `grant-web`.

### 3 — Sign-in card on the detail page (light)

- Files: a new `apps/web/components/features/user/user-sign-in-card.tsx` (about 100 lines), `apps/web/components/features/user/user-general-card.tsx` (343 lines; the sign-in method rows, 200-218, move to the new card), `apps/web/components/features/user/user-detail-viewer.tsx` (73 lines; the card after General, the two dialogs mounted, `refetch` after a set), `apps/web/i18n/locales/en.json` and `de.json`.
- **Decisions 2 and 3:** the card shows the sign-in methods and Set email and Set password, each gated by `useGrant` on `ProjectUser:SetEmail` / `SetPassword` as in `user-actions.tsx` (52-60, 104-118). No project-password status: `hasPassword` is a platform credential. No API change.
- Reuse `user-set-email-dialog.tsx` and `user-set-password-dialog.tsx` through `users.store` (`setUserToSetEmail`, `setUserToSetPassword`) or a minimal generalisation (for example an `onDone` callback), no copies; both users list pages (`…/projects/[projectId]/users/page.tsx:33-34`) keep working unchanged.
- **Link edge:** when Set email ends in a link (`user-set-email-dialog.tsx:95-107`), the viewed member is retired; navigate to the holder's detail page in the same route tree. Confirm what `linkProjectUserIdentity` returns for the holder's id.
- **Scope (found in the local test):** the dialogs and the card mutate in the project scope from `useProjectUserScope()`, not the member scope `useScopeFromParams` returns on a member detail route; tested (`hooks/common/use-project-user-scope.test.ts`).
- **Decision 6:** the Set email dialog shows the `EMAIL_HELD_BY_PROJECT_MEMBER` message instead of the link step. The detail page's and General card's missing German strings, the link dialog wording and the i18n parity test (`apps/web/i18n/user-sign-in-actions.i18n.test.ts`) ship here.
- Tests beside `user-general-card.test.tsx` and `user-set-email-dialog.test.tsx`: actions hidden without the permissions; dialog opens from the detail page; refetch after set; navigation after a link; the General card no longer lists the methods.
- Patch changeset `grant-web`.

### 4 — Mobile header and toolbar (light)

- Files: `apps/web/components/layout/header.tsx` (the mobile menu: one list of same-shaped rows; the version beside the hamburger button), `apps/web/components/features/notifications/notification-bell.tsx` (a trigger prop, as `ThemeToggle` and `LanguageSwitcher` have, so the menu renders it as a row; one bell implementation), `apps/web/components/common/data-table-column-toggle.tsx` (the shared responsive toolbar pattern on mobile).
- Desktop header and toolbar unchanged.
- Tests beside `data-table-column-toggle.test.tsx` and the header; strings in parity.
- Patch changeset `grant-web`.

### 5 — Rows and cards link to the detail page (light)

- Files: `apps/web/components/common/data-table.tsx` and `card-grid.tsx` (an optional per-row and per-card detail URL rendered as a real link, `href` from `apps/web/lib/entity-detail-url.ts`, both route trees); `detail-entity-link-column.tsx` and the detail-page relation tables that use it; every `components/features/*/*-navigation-button.tsx`, `components/common/entity-navigation-button.tsx` usages and the navigation column, removed (the PR body lists them).
- Modifier and middle clicks keep the browser's new-tab behaviour; keyboard focus plus Enter navigates; selecting text does not.
- Nested controls (context menu, count chips and their popovers, copy buttons, tooltips, checkboxes, inline links) keep their own action and do not navigate.
- Each card is its own stacking context (`isolate` in `card-grid.tsx`), so the link overlay never rises above the main content's sticky toolbar and pagination footer (found in the maintainer's test of slice 7).
- Tests: navigation from row and card, modifier clicks, nested controls, keyboard, relation tables, removed buttons and column.
- Patch changeset `grant-web`.

### 6 — Compact cards and counts (light)

- Files: `apps/web/components/common/card-body.tsx` (label and value on one row by default; a per-field stacked opt-out for wide values such as the API key client ID with copy, descriptions and badge lists); the API key cards and table under `components/features/api-keys/` (status with `Activity`, as `components/features/resources/resource-cards.tsx`, through one shared status label); the users cards and table and the project apps cards and table (sign-in methods and enabled providers as a count chip with the list on hover and focus, reusing `components/common/relation-count-chip.tsx`).
- A chip does not trigger slice 5's row link.
- Card field values use the labels' size (`text-xs`), as badges and count chips do; `card-body.tsx` brings nested `text-sm` and `text-base` to `text-xs`, so shared value components keep their size in tables and detail pages (asked by the maintainer after testing slice 8; the matching lines in `audit-fields.tsx` ship with slice 8, which creates it). Test in `card-body.test.tsx`.
- Tests for each; strings in parity.
- Patch changeset `grant-web`.

### 7 — Row actions always reachable (light)

- Files: `apps/web/components/common/data-table.tsx` (the actions column `sticky right-0`, with a background that follows the row's hover and selected state), a new `apps/web/components/common/row-actions-menu.tsx` (right-click on a row or card opens that row's existing actions menu at the pointer), `apps/web/components/common/actions.tsx` (one menu content shared by the kebab and the pointer menu), `card-grid.tsx`. No new package.
- The native menu stays on links, buttons and other controls, inputs, selected text, Shift+right-click, touch, and rows without actions; opening the menu does not follow slice 5's row link.
- Trade-off, stated in the PR body: right-click on a card opens the actions menu, so cards no longer offer the browser's "open in new tab" there; modifier and middle clicks still do, and table rows keep it on the name link.
- Each table root is its own stacking context (`isolate` in `data-table.tsx`) and the sticky dashboard footer has `z-10` (`components/layout/dashboard-layout.tsx`), so the pinned column stays under the toolbar and footer; guard test `components/common/sticky-layers.test.ts`, which checks both parts and ships here, the higher of the two slices (found in the maintainer's test of slice 7).
- Tests: the sticky actions cell; the pointer menu on a row and a card with the kebab's items; each native-menu case.
- Patch changeset `grant-web`.

### 8 — Card and table fields (light)

- Files: a new `apps/web/components/common/audit-fields.tsx` (`useAuditCardFields` for card rows, `useAuditColumns` for two table columns, Created and Updated), replacing `components/common/audit.tsx` and the per-entity `components/features/*/*-audit.tsx` wrappers (removed in the same slice; the PR body lists them); `apps/web/components/common/actions.tsx` ("Copy ID" first in the shared menu, no permission needed); `card-grid.tsx`, `card-body.tsx` and the card skeletons (footer and `renderFooter` removed); the API key and project app cards and tables.
- Client IDs on API key and project app cards are copy-only rows, as signing keys show long values. API key Role ("None" without a role) and Permissions (count chip with the list on hover) are separate fields and columns.
- The ID field leaves cards and tables; signing keys, which had no actions, get a menu with Copy ID only; the "No actions available" row goes (the menu always has Copy ID). No native `title` tooltip over card field rows.
- Stated in the PR body: sync jobs show Enqueued, Started and Completed instead of Created and Updated; members keep Invited by and Expires; the project apps table gains Created and Updated; the API key Created, Updated, Role and Permissions columns are visible by default.
- Tests: copy-only client ID rows; Role "None" and the Permissions chip; Created and Updated rows and columns from the shared helpers; Copy ID first without a permission, and on signing keys; no footer; strings in parity.
- Patch changeset `grant-web`.

### 9 — Loading skeletons (light)

- Asked by the maintainer after testing slice 8: skeletons are the loading state on every list and detail view. All dashboard pages were inventoried (96); the list views and eight detail viewers already had skeletons.
- Files: `apps/web/components/layout/feature-detail-skeleton.tsx` (an optional `className`; the one detail skeleton, no second component); the project branding viewer, the project OAuth connections viewer, the project app test viewer, the sync job detail viewer with its payload and snapshot cards, `organization-settings.tsx` (a four-card skeleton), `app/[locale]/dashboard/settings/account/page.tsx` (was a hard-coded English text), `settings/projects/[projectId]/page.tsx`, and the MFA devices and recovery-codes cards (inline `Skeleton`); `apps/web/i18n/locales/en.json` and `de.json` (the seven loading keys left without a reader removed from both).
- Left as they are, with reasons in the PR body: boot and redirect `FullPageLoader`s, create-viewer permission gates, auth, invitation and verify-email pages, switchers, tag pickers, the per-row saving spinner.
- Open point, stated in the PR body: skeletons stay `aria-hidden`, so there is no screen-reader loading announcement.
- Tests: `components/layout/feature-detail-skeleton.test.tsx`, `tests/dashboard/loading-skeletons.test.tsx`; strings in parity.
- Patch changeset `grant-web`.

## Dependencies / notes

- A password given without an email gives the member a project credential but no Email method, as `setProjectUserPassword` allows today; slice 1 does not change that.
- The users list row menu stays as it is.

## Human gates

- [x] Gate 2: Stack plan approved — Alejandro 2026-12-21.
- [x] Gate: decision 6 and the UI-polish addendum (slices 4 to 9) decided — Alejandro 2026-12-21.
- [ ] Local test gate: the maintainer has tested the experience on a local dev server before any commit or push (slices 1 to 8 tested 2026-12-21; slice 9 to test).
- [ ] Gate 3: Stack PRs merged into trunk (light / security-full as listed).
- [ ] Gate 4: Story → `main` deep review complete.

## Cleanup

- [ ] `git worktree remove` (if used)
- [ ] Local slice branches deleted
- [ ] Stack plan status → `merged-to-main`
