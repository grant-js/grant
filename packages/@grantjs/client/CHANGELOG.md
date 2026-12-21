# @grantjs/client

## 1.36.0

### Patch Changes

- Updated dependencies [0120ef0]
  - @grantjs/schema@1.36.0

## 1.35.5

### Patch Changes

- @grantjs/schema@1.35.5

## 1.35.4

### Patch Changes

- @grantjs/schema@1.35.4

## 1.35.3

### Patch Changes

- @grantjs/schema@1.35.3

## 1.35.2

### Patch Changes

- @grantjs/schema@1.35.2

## 1.35.1

### Patch Changes

- @grantjs/schema@1.35.1

## 1.35.0

### Patch Changes

- Updated dependencies [3a4e4ba]
- Updated dependencies [71a6106]
- Updated dependencies [823153a]
  - @grantjs/schema@1.35.0

## 1.34.0

### Patch Changes

- Updated dependencies [fec703a]
- Updated dependencies [4b2004f]
- Updated dependencies [7fcc4f5]
- Updated dependencies [7ddafd0]
- Updated dependencies [74398d3]
  - @grantjs/schema@1.34.0

## 1.33.0

### Patch Changes

- Updated dependencies [6e6387d]
- Updated dependencies [4584eb5]
  - @grantjs/schema@1.33.0

## 1.32.1

### Patch Changes

- @grantjs/schema@1.32.1

## 1.32.0

### Patch Changes

- Updated dependencies [6e4a0a1]
- Updated dependencies [f37775d]
- Updated dependencies [366553f]
  - @grantjs/schema@1.32.0

## 1.31.1

### Patch Changes

- @grantjs/schema@1.31.1

## 1.31.0

### Patch Changes

- Updated dependencies [d50fd6c]
  - @grantjs/schema@1.31.0

## 1.30.5

### Patch Changes

- db36e20: Published `@grantjs/client` and `@grantjs/server` type declarations now use explicit `.js` relative specifiers and keep `@grantjs/schema` as a package import, so `moduleResolution: "nodenext"` / `"node16"` consumers type-check against real types instead of `any`.
- Updated dependencies [db36e20]
  - @grantjs/schema@1.30.5

## 1.30.4

### Patch Changes

- @grantjs/schema@1.30.4

## 1.30.3

### Patch Changes

- Updated dependencies [7365de2]
  - @grantjs/schema@1.30.3

## 1.30.2

### Patch Changes

- @grantjs/schema@1.30.2

## 1.30.1

### Patch Changes

- Updated dependencies [ed47089]
  - @grantjs/schema@1.30.1

## 1.30.0

### Patch Changes

- Updated dependencies [8e93d56]
- Updated dependencies [8e93d56]
  - @grantjs/schema@1.30.0

## 1.29.3

### Patch Changes

- @grantjs/schema@1.29.3

## 1.29.2

### Patch Changes

- @grantjs/schema@1.29.2

## 1.29.1

### Patch Changes

- @grantjs/schema@1.29.1

## 1.29.0

### Patch Changes

- @grantjs/schema@1.29.0

## 1.28.0

### Patch Changes

- @grantjs/schema@1.28.0

## 1.27.1

### Patch Changes

- @grantjs/schema@1.27.1

## 1.27.0

### Patch Changes

- @grantjs/schema@1.27.0

## 1.26.0

### Patch Changes

- @grantjs/schema@1.26.0

## 1.25.1

### Patch Changes

- @grantjs/schema@1.25.1

## 1.25.0

### Patch Changes

- Updated dependencies [1f73b45]
  - @grantjs/schema@1.25.0

## 1.24.0

### Patch Changes

- Updated dependencies [6e6af55]
  - @grantjs/schema@1.24.0

## 1.23.1

### Patch Changes

- @grantjs/schema@1.23.1

## 1.23.0

### Patch Changes

- Updated dependencies [f5d212e]
  - @grantjs/schema@1.23.0

## 1.22.1

### Patch Changes

- @grantjs/schema@1.22.1

## 1.22.0

### Patch Changes

- Updated dependencies [3ffba94]
- Updated dependencies [3ffba94]
- Updated dependencies [3ffba94]
  - @grantjs/schema@1.22.0

## 1.21.0

### Patch Changes

- Updated dependencies [d19df19]
- Updated dependencies [d19df19]
  - @grantjs/schema@1.21.0

## 1.20.2

### Patch Changes

- Updated dependencies [0f2a493]
  - @grantjs/schema@1.20.2

## 1.20.1

### Patch Changes

- @grantjs/schema@1.20.1

## 1.20.0

### Patch Changes

- Updated dependencies [e2a8527]
  - @grantjs/schema@1.20.0

## 1.19.0

### Patch Changes

- Updated dependencies [334609d]
  - @grantjs/schema@1.19.0

## 1.18.11

### Patch Changes

- @grantjs/schema@1.18.11

## 1.18.10

### Patch Changes

- @grantjs/schema@1.18.10

## 1.18.9

### Patch Changes

- Updated dependencies [ecc6a27]
  - @grantjs/schema@1.18.9

## 1.18.8

### Patch Changes

- @grantjs/schema@1.18.8

## 1.18.7

### Patch Changes

- @grantjs/schema@1.18.7

## 1.18.6

### Patch Changes

- @grantjs/schema@1.18.6

## 1.18.5

### Patch Changes

- @grantjs/schema@1.18.5

## 1.18.4

### Patch Changes

- @grantjs/schema@1.18.4

## 1.18.3

### Patch Changes

- @grantjs/schema@1.18.3

## 1.18.2

### Patch Changes

- @grantjs/schema@1.18.2

## 1.18.1

### Patch Changes

- Updated dependencies [fcefe73]
  - @grantjs/schema@1.18.1

## 1.18.0

### Minor Changes

- 2d0528c: Webhook deliveries now say **which user an event is about**. The CloudEvents envelope has a new extension attribute, `grantsubjectuser: { "userId": "…" }` (or `null` when the event has no subject user), next to `grantactor`. Revoke and remove events such as `user.role_revoked`, `user.group_revoked`, `user.permission_revoked` and `project.user_removed` used to arrive with an empty `data` (the internal `before` snapshot is not delivered) and a `subject` that is the id of the assignment record, so a consumer could not tell whose access changed; it can now read the user id from `grantsubjectuser`. `data` and redaction are unchanged, and the new attribute is additive.

### Patch Changes

- Updated dependencies [b4a71fd]
- Updated dependencies [366391c]
- Updated dependencies [2d0528c]
  - @grantjs/schema@1.18.0

## 1.17.0

### Patch Changes

- Updated dependencies [87ca954]
- Updated dependencies [bb65914]
  - @grantjs/schema@1.17.0

## 1.16.1

### Patch Changes

- Updated dependencies [d7d869d]
  - @grantjs/schema@1.16.1

## 1.16.0

### Patch Changes

- Updated dependencies [bf408fb]
  - @grantjs/schema@1.16.0

## 1.15.0

### Patch Changes

- Updated dependencies [65d1ec4]
  - @grantjs/schema@1.15.0

## 1.14.3

### Patch Changes

- @grantjs/schema@1.14.3

## 1.14.2

### Patch Changes

- @grantjs/schema@1.14.2

## 1.14.1

### Patch Changes

- @grantjs/schema@1.14.1

## 1.14.0

### Minor Changes

- 7c06af4: **BREAKING** Project apps use authorization-code + PKCE. Consent redirects with `?code=&state=` (the `#access_token=` fragment is gone). Exchange at `POST /api/auth/project/token` (`authorization_code` and rotating `refresh_token`). Discovery: RFC 8414 well-known before the issuer path, plus `{iss}/.well-known/openid-configuration` (same JSON; Grant is not an OpenID Provider).

### Patch Changes

- @grantjs/schema@1.14.0

## 1.13.1

### Patch Changes

- @grantjs/schema@1.13.1

## 1.13.0

### Patch Changes

- @grantjs/schema@1.13.0

## 1.12.0

### Patch Changes

- Updated dependencies [6425580]
  - @grantjs/schema@1.12.0

## 1.11.0

### Patch Changes

- @grantjs/schema@1.11.0

## 1.10.0

### Patch Changes

- Updated dependencies [3bcfc95]
  - @grantjs/schema@1.10.0

## 1.9.2

### Patch Changes

- @grantjs/schema@1.9.2

## 1.9.1

### Patch Changes

- @grantjs/schema@1.9.1

## 1.9.0

### Patch Changes

- Updated dependencies [099972d]
  - @grantjs/schema@1.9.0

## 1.8.0

### Patch Changes

- @grantjs/schema@1.8.0

## 1.7.0

### Patch Changes

- Updated dependencies [31399fc]
  - @grantjs/schema@1.7.0

## 1.6.2

### Patch Changes

- @grantjs/schema@1.6.2

## 1.6.1

### Patch Changes

- @grantjs/schema@1.6.1

## 1.6.0

### Patch Changes

- @grantjs/schema@1.6.0

## 1.5.5

### Patch Changes

- @grantjs/schema@1.5.5

## 1.5.4

### Patch Changes

- @grantjs/schema@1.5.4

## 1.5.3

### Patch Changes

- Updated dependencies [178dd71]
  - @grantjs/schema@1.5.3

## 1.5.2

### Patch Changes

- @grantjs/schema@1.5.2

## 1.5.1

### Patch Changes

- @grantjs/schema@1.5.1

## 1.5.0

### Patch Changes

- Updated dependencies [c515e3e]
  - @grantjs/schema@1.5.0

## 1.4.2

### Patch Changes

- @grantjs/schema@1.4.2

## 1.4.1

### Patch Changes

- Updated dependencies [4fcca1d]
  - @grantjs/schema@1.4.1

## 1.4.0

### Patch Changes

- Updated dependencies [fd61e91]
  - @grantjs/schema@1.4.0

## 1.3.3

### Patch Changes

- @grantjs/schema@1.3.3

## 1.3.2

### Patch Changes

- ed06fc0: Fix the release workflow Docker matrix expression so GitHub Actions can parse
  `release.yml` and run the release pipeline after merges to `main`.
  - @grantjs/schema@1.3.2

## 1.3.1

### Patch Changes

- 2f5b331: Fix the release workflow Docker matrix expression so GitHub Actions can parse
  `release.yml` and run the release pipeline after merges to `main`.
  - @grantjs/schema@1.3.1

## 1.3.0

### Patch Changes

- @grantjs/schema@1.3.0

## 1.2.0

### Patch Changes

- @grantjs/schema@1.2.0

## 1.1.7

### Patch Changes

- @grantjs/schema@1.1.7

## 1.1.6

### Patch Changes

- @grantjs/schema@1.1.6

## 1.1.5

### Patch Changes

- @grantjs/schema@1.1.5

## 1.1.4

### Patch Changes

- Updated dependencies [6abd436]
  - @grantjs/schema@1.1.4

## 1.1.3

### Patch Changes

- Updated dependencies [8c9af41]
  - @grantjs/schema@1.1.3

## 1.1.2

### Patch Changes

- Updated dependencies [01e0ed1]
  - @grantjs/schema@1.1.2

## 1.1.1

### Patch Changes

- @grantjs/schema@1.1.1

## 1.1.0

### Patch Changes

- @grantjs/schema@1.1.0

## 1.0.1

### Patch Changes

- 994a631: Add `onMfaRequired` callback to `GrantClientConfig` for REST-side MFA step-up with shared-promise coalescing, so 403 MFA_REQUIRED responses trigger the step-up dialog and transparently retry the request after verification.
