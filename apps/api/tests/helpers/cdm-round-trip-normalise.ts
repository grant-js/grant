/**
 * Normalises an exported CDM document so two exports of the same logical project compare equal
 * when they differ only in what a round trip is allowed to change: Grant row ids, generated
 * (hash) keys, array order and the export's own mode/id. Used by the CDM round-trip test.
 *
 * What it does NOT hide: an importer key that changes, a user that appears twice, a tag
 * that goes missing. Those are the defects the round trip exists to catch. Raw-key checks
 * (`[E2]` cases) compare un-normalised documents on purpose.
 */

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Doc = Record<string, unknown>;

const GENERATED_KEY = /^cdm-(resource|permission|tag|role|group|apikey|user)-[0-9a-f]{16}$/;
const GRANT_ID_METADATA_KEY = /^grant[A-Z][A-Za-z]*Id$/;

export const isGeneratedCdmKey = (key: string): boolean => GENERATED_KEY.test(key);

const asRecord = (value: unknown): Doc =>
  value != null && typeof value === 'object' && !Array.isArray(value) ? (value as Doc) : {};
const asArray = (value: unknown): Doc[] => (Array.isArray(value) ? (value as Doc[]) : []);

/** JSON with object keys sorted, so equal values print equally. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value != null && typeof value === 'object') {
    const entries = Object.entries(value as Doc)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/** Label every generated key by what the entity is, so it reads the same in both documents. */
function labelGeneratedKeys(doc: Doc): Map<string, string> {
  const labels = new Map<string, string>();
  const label = (key: unknown, text: string) => {
    if (typeof key === 'string' && isGeneratedCdmKey(key)) labels.set(key, text);
  };
  const resolve = (key: unknown): string =>
    typeof key === 'string' ? (labels.get(key) ?? key) : String(key);

  for (const t of asArray(doc.tags)) label(t.key, `tag:${t.name}:${t.color}`);
  for (const r of asArray(doc.resources)) label(r.key, `resource:${r.slug}`);
  for (const p of asArray(doc.permissions)) {
    label(
      p.key,
      `permission:${resolve(p.resource)}:${p.action}:${canonicalJson(p.condition ?? null)}`
    );
  }
  for (const r of asArray(doc.roles)) label(r.key, `role:${r.name}`);
  for (const g of asArray(doc.groups)) label(g.key, `group:${g.name}`);
  for (const u of asArray(doc.users)) {
    const key = asRecord(u.key);
    label(key.value, `user:${u.name}`);
    for (const k of asArray(u.apiKeys)) label(k.key, `apikey:${u.name}:${k.name}`);
  }
  return labels;
}

/** Applies `fn` to every string value (never to object keys), at any depth. */
function mapStrings(value: unknown, fn: (s: string) => string): unknown {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((v) => mapStrings(v, fn));
  if (value != null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Doc).map(([k, v]) => [k, mapStrings(v, fn)]));
  }
  return value;
}

/** Drops `grant*Id` keys from a metadata object; an empty result is `null`. */
function cleanMetadata(metadata: unknown): unknown {
  if (metadata == null) return null;
  const out = Object.fromEntries(
    Object.entries(asRecord(metadata)).filter(([k]) => !GRANT_ID_METADATA_KEY.test(k))
  );
  return Object.keys(out).length > 0 ? out : null;
}

function sortDeep(value: unknown, entitySortKey?: (e: Doc) => string): unknown {
  if (Array.isArray(value)) {
    const items = value.map((v) => sortDeep(v));
    if (items.every((v) => typeof v === 'string')) return [...(items as string[])].sort();
    return items.sort((a, b) =>
      (entitySortKey ? entitySortKey(a as Doc) : canonicalJson(a)).localeCompare(
        entitySortKey ? entitySortKey(b as Doc) : canonicalJson(b)
      )
    );
  }
  if (value != null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Doc).map(([k, v]) => [k, sortDeep(v)]));
  }
  return value;
}

export type CdmSection = 'roles' | 'users' | 'groups' | 'resources' | 'permissions' | 'tags';

export const CDM_SECTIONS: readonly CdmSection[] = [
  'roles',
  'users',
  'groups',
  'resources',
  'permissions',
  'tags',
];

/**
 * The comparable form of an exported document: every section, or only `sections`.
 * Drops `id` and `mode`, `metadata.grant*Id` and API-key `clientId`; replaces generated keys
 * by a label; sorts every array.
 */
export function normaliseCdmExport(
  exported: unknown,
  sections: readonly CdmSection[] = CDM_SECTIONS
): Record<string, unknown> {
  const doc = JSON.parse(JSON.stringify(exported)) as Doc;
  const labels = labelGeneratedKeys(doc);
  const relabelled = mapStrings(doc, (s) => labels.get(s) ?? s) as Doc;

  const out: Record<string, unknown> = {};
  for (const section of sections) {
    const entries = asArray(relabelled[section]).map((entry) => {
      const copy: Doc = { ...entry };
      if ('metadata' in copy) copy.metadata = cleanMetadata(copy.metadata);
      if (section === 'users') {
        copy.apiKeys = asArray(copy.apiKeys).map((k) => {
          const { clientId: _clientId, ...rest } = k;
          return { ...rest, metadata: cleanMetadata(rest.metadata) };
        });
      }
      return copy;
    });
    const sortKey = (e: Doc): string =>
      section === 'users'
        ? `${asRecord(e.key).findBy}:${asRecord(e.key).value}`
        : String(e.key ?? canonicalJson(e));
    out[section] = [...(sortDeep(entries) as Doc[])].sort((a, b) =>
      sortKey(a).localeCompare(sortKey(b))
    );
  }
  return out as Record<string, Json>;
}

/**
 * Puts the BYOK secrets back into an exported document (an export never carries them), and
 * drops the exported Grant `clientId`, which would collide with the source project's keys on
 * the same instance. Secrets are looked up by API-key `key`.
 */
export function withApiKeySecrets(
  exported: unknown,
  secretsByKey: Readonly<Record<string, string>>
): Doc {
  const doc = JSON.parse(JSON.stringify(exported)) as Doc;
  for (const user of asArray(doc.users)) {
    user.apiKeys = asArray(user.apiKeys).map((k) => ({
      ...k,
      clientId: null,
      clientSecret: typeof k.key === 'string' ? (secretsByKey[k.key] ?? null) : null,
    }));
  }
  return doc;
}
