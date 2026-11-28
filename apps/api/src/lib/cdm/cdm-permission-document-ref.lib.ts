import type { CdmPermissionRefSpec } from '@grantjs/core';
import type { PermissionCdmInput } from '@grantjs/schema';

import { ValidationError } from '@/lib/errors';
import { normalizePermissionSlug } from '@/lib/permission-normalizer';

import type { CdmPermissionRefInternal } from './cdm-internal.types';
import { refDedupKey } from './permission-ref.lib';

/**
 * Separator between the `resourceSlug:action` part of a catalog reference and its condition.
 * An action is a normalized slug, so it never contains `?`, and a reference without the
 * separator is the form every earlier document uses: it parses as before.
 */
export const CDM_PERMISSION_REF_CONDITION_SEPARATOR = '?condition=' as const;

/** A condition as the reference carries it: a non-empty JSON object (`{}` and null mean none). */
function readReferenceCondition(condition: unknown): Record<string, unknown> | null {
  if (condition == null || typeof condition !== 'object' || Array.isArray(condition)) {
    return null;
  }
  return Object.keys(condition).length === 0 ? null : (condition as Record<string, unknown>);
}

/** JSON with object keys sorted at every depth, so equal conditions give equal strings. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value != null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/**
 * Serializes a handler/internal permission ref to a string stored on
 * `RoleCdmInput.permissions` / `UserCdmInput.permissions` in the public CDM document.
 *
 * - Opaque document keys (`permissionKey`) are emitted as-is when set.
 * - Otherwise catalog grants use `"{resourceSlug}:{action}"` with both segments
 *   normalized via {@link normalizePermissionSlug} (matches resolution / dedup), followed by
 *   `?condition={canonical JSON}` when the permission has a condition, so two permissions of
 *   one resource and action that differ by condition stay two references.
 */
export function serializePermissionRefForCdmDocument(ref: CdmPermissionRefInternal): string | null {
  const pk = ref.permissionKey?.trim() ?? '';
  if (pk !== '') {
    return pk;
  }
  const slug = ref.resourceSlug?.trim() ?? '';
  const action = ref.action?.trim() ?? '';
  if (slug !== '' && action !== '') {
    const base = `${normalizePermissionSlug(slug)}:${normalizePermissionSlug(action)}`;
    const condition = readReferenceCondition(ref.condition);
    return condition == null
      ? base
      : `${base}${CDM_PERMISSION_REF_CONDITION_SEPARATOR}${canonicalJson(condition)}`;
  }
  return null;
}

/**
 * Parses a public CDM permission string into an internal ref for expand/import.
 *
 * 1. If `s` matches a `permissions[].key` in the same document → `{ permissionKey }`.
 * 2. Else if `s` contains `:` → `{ resourceSlug, action, condition }` (first colon splits slug
 *    vs action; resource slugs must not contain `:` in this encoding). A trailing
 *    `?condition={JSON object}` is the permission's condition; without it the condition is null.
 */
export function parseCdmPermissionDocumentString(
  s: string,
  permissionByKey: ReadonlyMap<string, PermissionCdmInput>
): CdmPermissionRefInternal {
  const trimmed = s.trim();
  if (trimmed === '') {
    throw new ValidationError('permissions[]: empty permission reference string');
  }
  if (permissionByKey.has(trimmed)) {
    return {
      permissionKey: trimmed,
      resourceSlug: null,
      action: null,
      permissionId: null,
      condition: null,
    };
  }
  const separatorAt = trimmed.indexOf(CDM_PERMISSION_REF_CONDITION_SEPARATOR);
  const head = separatorAt === -1 ? trimmed : trimmed.slice(0, separatorAt);
  const colon = head.indexOf(':');
  if (colon <= 0 || colon === head.length - 1) {
    throw new ValidationError(
      `permissions[]: "${head}" is neither a declared permission key nor a catalog ref "resourceSlug:action"`
    );
  }
  const rawSlug = head.slice(0, colon).trim();
  const rawAction = head.slice(colon + 1).trim();
  const resourceSlug = normalizePermissionSlug(rawSlug);
  const action = normalizePermissionSlug(rawAction);
  if (resourceSlug === '' || action === '') {
    throw new ValidationError(
      `permissions[]: invalid catalog ref "${head}" (resource slug and action are required after ":")`
    );
  }
  let condition: Record<string, unknown> | null = null;
  if (separatorAt !== -1) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(
        trimmed.slice(separatorAt + CDM_PERMISSION_REF_CONDITION_SEPARATOR.length)
      );
    } catch {
      parsed = undefined;
    }
    if (parsed == null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new ValidationError(
        `permissions[]: "${head}" has an invalid condition (must be a JSON object)`
      );
    }
    condition = readReferenceCondition(parsed);
  }
  return {
    permissionKey: null,
    resourceSlug,
    action,
    permissionId: null,
    condition,
  };
}

export function addPermissionRefDeduped(
  refs: CdmPermissionRefInternal[],
  ref: CdmPermissionRefInternal
): void {
  const key = refDedupKey(ref as CdmPermissionRefSpec);
  for (const existing of refs) {
    if (refDedupKey(existing as CdmPermissionRefSpec) === key) {
      return;
    }
  }
  refs.push(ref);
}

export function canonicalPermissionDocumentString(
  s: string,
  permissionByKey: ReadonlyMap<string, PermissionCdmInput>
): string {
  const ref = parseCdmPermissionDocumentString(s, permissionByKey);
  const out = serializePermissionRefForCdmDocument(ref);
  if (out == null || out === '') {
    throw new ValidationError(`permissions[]: could not canonicalize reference "${s}"`);
  }
  return out;
}
