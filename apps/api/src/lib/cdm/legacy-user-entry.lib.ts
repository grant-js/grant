import { CdmFindBy } from '@grantjs/schema';

import type { CdmDocumentInput } from './cdm-document.schemas';

/** The shape `buildExternalKey('user', …)` mints: `cdm-user-` and 16 hex characters. */
const GENERATED_USER_KEY = /^cdm-user-[0-9a-f]{16}$/;

type DocumentUser = CdmDocumentInput['users'][number];

/**
 * Exports written by Grant 1.32.0 and earlier carry a bare duplicate entry for every user an
 * import created (the provisioned-user export keyed it differently from the assignment export,
 * so the assembler never merged the two). Such an entry names no one: a generated key, the
 * source user's id in `metadata.grantUserId`, and nothing assigned.
 *
 * It matches only when ALL hold: the key is a generated `cdm-user-` key resolved by key (`findBy`
 * `key` or absent); `metadata.grantUserId` is a string; there are no roles, groups, direct
 * permissions, tags or primary tag; there are no API keys and no password. Anything else is a real entry.
 */
export function isLegacyExportUserEntry(user: DocumentUser): boolean {
  const findBy = user.key.findBy;
  if (findBy != null && findBy !== CdmFindBy.Key) return false;
  if (!GENERATED_USER_KEY.test(user.key.value)) return false;
  if (typeof user.metadata?.grantUserId !== 'string') return false;
  if ((user.roles?.length ?? 0) > 0) return false;
  if ((user.groups?.length ?? 0) > 0) return false;
  if ((user.permissions?.length ?? 0) > 0) return false;
  if ((user.tags?.length ?? 0) > 0 || user.primaryTag != null) return false;
  if ((user.apiKeys?.length ?? 0) > 0) return false;
  if (user.password != null) return false;
  return true;
}
