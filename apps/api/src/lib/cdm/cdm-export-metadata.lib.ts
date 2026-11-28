import { CDM_IMPORT_METADATA_KEY, CDM_SOURCE_METADATA_KEY } from '@/constants/cdm-import.constants';

/**
 * The importer-owned `cdmSource` payload of a row's metadata, without Grant's reserved
 * `cdmImport` envelope, so an exported document re-imports through `mergeCdmImporterMetadata`
 * without the reserved-key check firing. `null` when the row has no importer metadata.
 */
export function extractCdmSourceMetadata(
  metadata: Record<string, unknown> | null | undefined
): Record<string, unknown> | null {
  const source = metadata?.[CDM_SOURCE_METADATA_KEY];
  if (source == null || typeof source !== 'object' || Array.isArray(source)) {
    return null;
  }
  const out = { ...(source as Record<string, unknown>) };
  delete out[CDM_IMPORT_METADATA_KEY];
  return Object.keys(out).length > 0 ? out : null;
}
