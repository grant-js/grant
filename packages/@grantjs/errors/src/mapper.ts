/**
 * Maps domain exceptions (from @grantjs/core) to HTTP exceptions.
 *
 * This is the single boundary where domain semantics are translated into
 * transport concerns (HTTP status codes, i18n translation keys, etc.).
 *
 * Translation key convention (dot-only, no colon):
 *   NotFoundError { resource: 'User' }        → 'errors.notFound.user'
 *   ConflictError { resource: 'ProjectTag' }   → 'errors.conflict.projectTag'
 *   AuthenticationError                        → 'errors.auth.notAuthenticated'
 *   AuthorizationError                         → 'errors.auth.forbidden'
 *     reason PUBLIC_SIGNUP_DISABLED            → 'errors.auth.publicSignupDisabled'
 *     reason LAST_HUMAN_USER                   → 'errors.auth.lastHumanUser'
 *   ValidationError                            → 'errors.validation.invalid'
 *   BadRequestError                            → 'errors.validation.badRequest'
 *   PayloadTooLargeError                       → 'errors.common.payloadTooLarge'
 *   ConfigurationError                         → 'errors.common.internalError'
 */
import {
  AuthenticationError,
  AuthorizationError,
  BadRequestError,
  ConfigurationError,
  ConflictError,
  GrantException,
  InvalidOrUsedVerificationTokenError,
  NoSessionSigningKeyError,
  NotFoundError,
  PayloadTooLargeError,
  TokenExpiredError,
  TokenInvalidError,
  TokenValidationError,
  ValidationError,
} from '@grantjs/core';

import {
  HttpBadRequestError,
  HttpConflictError,
  HttpException,
  HttpForbiddenError,
  HttpInternalError,
  HttpNotFoundError,
  HttpPayloadTooLargeError,
  HttpUnauthorizedError,
  HttpValidationError,
} from './http-exception';

/**
 * Convert a resource name to a camelCase translation key segment.
 * "User" → "user", "ProjectTag" → "projectTag", "API key" → "apiKey"
 */
function toTranslationSegment(resource: string): string {
  // Handle multi-word with spaces (e.g. "API key")
  const words = resource.replace(/([a-z])([A-Z])/g, '$1 $2').split(/\s+/);
  return words
    .map((w, i) =>
      i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
    )
    .join('');
}

/**
 * Translation keys for domain errors that carry a stable `reason`. A reason that is not listed
 * falls back to the class's generic key; it is still returned to clients as `extensions.reason`.
 */
const REASON_TRANSLATION_KEYS: Record<string, string> = {
  PUBLIC_SIGNUP_DISABLED: 'errors.auth.publicSignupDisabled',
  LAST_HUMAN_USER: 'errors.auth.lastHumanUser',
  OWNERSHIP_TRANSFER_NOT_OWNER: 'errors.ownershipTransfer.notOwner',
  OWNERSHIP_TRANSFER_SESSION_REQUIRED: 'errors.ownershipTransfer.sessionRequired',
  OWNERSHIP_TRANSFER_SELF: 'errors.ownershipTransfer.self',
  OWNERSHIP_TRANSFER_INVALID_SELECTION: 'errors.ownershipTransfer.invalidSelection',
  OWNERSHIP_TRANSFER_INVALID_ROLE: 'errors.ownershipTransfer.invalidRole',
  OWNERSHIP_TRANSFER_TARGET_NOT_MEMBER: 'errors.ownershipTransfer.targetNotMember',
  OWNERSHIP_TRANSFER_TARGET_DEACTIVATED: 'errors.ownershipTransfer.targetDeactivated',
  OWNERSHIP_TRANSFER_TARGET_UNVERIFIED: 'errors.ownershipTransfer.targetUnverified',
  EMAIL_HELD_BY_PROJECT_MEMBER: 'errors.projectUser.emailHeldByMember',
};

function reasonTranslationKey(reason: string | undefined): string | undefined {
  return reason ? REASON_TRANSLATION_KEYS[reason] : undefined;
}

/**
 * Map a domain GrantException to an HTTP-aware HttpException.
 *
 * Call this at the API boundary (REST middleware, GraphQL formatter) to
 * produce transport-ready error responses.
 */
export function mapDomainToHttp(error: GrantException): HttpException {
  // Not found
  if (error instanceof NotFoundError) {
    const segment = toTranslationSegment(error.resource);
    const extensions: Record<string, unknown> = {};
    if (error.resourceId) extensions[`${segment}Id`] = error.resourceId;
    if (error.reason) extensions.reason = error.reason;
    return new HttpNotFoundError(error.message, {
      translationKey: reasonTranslationKey(error.reason) ?? `errors.notFound.${segment}`,
      translationParams: error.resourceId ? { [`${segment}Id`]: error.resourceId } : undefined,
      extensions: Object.keys(extensions).length > 0 ? extensions : undefined,
    });
  }

  // Validation
  if (error instanceof ValidationError) {
    return new HttpValidationError(error.message, error.violations, {
      translationKey: 'errors.validation.invalid',
    });
  }

  // Bad request
  if (error instanceof InvalidOrUsedVerificationTokenError) {
    return new HttpBadRequestError(error.message, {
      translationKey: 'errors.auth.invalidOrUsedVerificationToken',
    });
  }

  if (error instanceof BadRequestError) {
    return new HttpBadRequestError(error.message, {
      translationKey: reasonTranslationKey(error.reason) ?? 'errors.validation.badRequest',
      extensions: error.reason ? { reason: error.reason } : undefined,
    });
  }

  // Authentication — includes token errors
  if (error instanceof TokenExpiredError) {
    return new HttpUnauthorizedError(error.message, {
      translationKey: 'errors.auth.tokenExpired',
      extensions: error.expiredAt ? { expiredAt: error.expiredAt.toISOString() } : undefined,
    });
  }

  if (error instanceof TokenInvalidError || error instanceof TokenValidationError) {
    return new HttpUnauthorizedError(error.message, {
      translationKey: 'errors.auth.tokenInvalid',
    });
  }

  if (error instanceof NoSessionSigningKeyError) {
    return new HttpUnauthorizedError(error.message, {
      translationKey: 'errors.auth.noSigningKey',
    });
  }

  if (error instanceof AuthenticationError) {
    return new HttpUnauthorizedError(error.message, {
      translationKey: 'errors.auth.notAuthenticated',
    });
  }

  // Authorization
  if (error instanceof AuthorizationError) {
    const extensions: Record<string, unknown> = {};
    if (error.reason) extensions.reason = error.reason;
    if (error.metadata) Object.assign(extensions, error.metadata);
    const translationKey = reasonTranslationKey(error.reason) ?? 'errors.auth.forbidden';
    return new HttpForbiddenError(error.message, {
      translationKey,
      extensions: Object.keys(extensions).length > 0 ? extensions : undefined,
    });
  }

  // Conflict
  if (error instanceof ConflictError) {
    const extensions: Record<string, unknown> = {};
    if (error.resource) extensions.resource = error.resource;
    if (error.field) extensions.field = error.field;
    if (error.reason) extensions.reason = error.reason;

    return new HttpConflictError(error.message, {
      translationKey:
        reasonTranslationKey(error.reason) ??
        (error.resource
          ? `errors.conflict.${toTranslationSegment(error.resource)}`
          : 'errors.conflict.duplicateEntry'),
      extensions: Object.keys(extensions).length > 0 ? extensions : undefined,
    });
  }

  // Payload too large
  if (error instanceof PayloadTooLargeError) {
    // The limit is in the extensions rather than only in the sentence, so a client can
    // act on it without parsing prose. Omitted when unknown — `body-parser` does not
    // always report the received size, and an extension whose value is `undefined`
    // reads as "zero bytes" to anyone consuming it.
    const extensions: Record<string, unknown> = {};
    if (error.limitBytes !== undefined) extensions.limitBytes = error.limitBytes;
    if (error.receivedBytes !== undefined) extensions.receivedBytes = error.receivedBytes;

    return new HttpPayloadTooLargeError(error.message, {
      translationKey: 'errors.common.payloadTooLarge',
      translationParams:
        error.limitBytes !== undefined ? { limitBytes: error.limitBytes } : undefined,
      extensions: Object.keys(extensions).length > 0 ? extensions : undefined,
    });
  }

  // Configuration
  if (error instanceof ConfigurationError) {
    return new HttpInternalError(error.message, {
      translationKey: 'errors.common.internalError',
    });
  }

  // Fallback for any other GrantException
  return new HttpInternalError(error.message, {
    translationKey: 'errors.common.internalError',
    extensions: { code: error.code },
  });
}
