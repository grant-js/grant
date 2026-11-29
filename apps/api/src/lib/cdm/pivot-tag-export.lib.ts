export type CdmTagPivotRow = {
  ownerId: string;
  tagId: string;
  isPrimary: boolean;
};

/**
 * Build sorted tag keys per owner id (`resource_tags` / `permission_tags`) and a primary key
 * when `is_primary` is set (deterministic tie-break). `tagKeyById` holds the key every other
 * section uses for the tag (`cdmExportKey`); a pivot row of a tag without one is left out.
 */
export function mapOwnerIdToExportedTagFields(
  rows: readonly CdmTagPivotRow[],
  tagKeyById: ReadonlyMap<string, string>
): Map<string, { tagKeys: string[]; primaryTagKey: string | null }> {
  const accByOwner = new Map<string, { keys: Set<string>; primaries: Set<string> }>();
  for (const row of rows) {
    const opaque = tagKeyById.get(row.tagId);
    if (opaque == null) continue;
    let acc = accByOwner.get(row.ownerId);
    if (!acc) {
      acc = { keys: new Set<string>(), primaries: new Set<string>() };
      accByOwner.set(row.ownerId, acc);
    }
    acc.keys.add(opaque);
    if (row.isPrimary) {
      acc.primaries.add(opaque);
    }
  }
  const out = new Map<string, { tagKeys: string[]; primaryTagKey: string | null }>();
  for (const [ownerId, acc] of accByOwner) {
    const tagKeys = [...acc.keys].sort();
    let primaryTagKey: string | null = null;
    if (acc.primaries.size === 1) {
      primaryTagKey = [...acc.primaries][0]!;
    } else if (acc.primaries.size > 1) {
      primaryTagKey = [...acc.primaries].sort()[0]!;
    }
    out.set(ownerId, { tagKeys, primaryTagKey });
  }
  return out;
}
