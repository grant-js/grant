/**
 * How a relationship list names a permission.
 *
 * A permission on a resource reads as the resource and the action (`Policy · policyGet`): its own
 * name says nothing more there, and an imported permission is often named after the group or user
 * that holds it, so a group's list would repeat the group's name on every row. A permission
 * without a resource has only its name to go by, with the action beside it.
 */
export interface PermissionLabelSource {
  name: string;
  action?: string | null;
  resource?: { name: string } | null;
  condition?: unknown;
}

/**
 * Turns a name into what a user reads. Seeded catalogue resources are named by an i18n key
 * (`resources.names.user`), custom ones by plain text; `translateNameKey` handles both.
 */
export type NameTranslator = (name: string) => string;

/**
 * The permission with its resource named as a user reads it, for the label, its title and the
 * sort: a catalogue resource arrives as an i18n key. Everything else is kept.
 */
export function withTranslatedResource<T extends PermissionLabelSource>(
  permission: T,
  translateName: NameTranslator
): T {
  const name = permission.resource?.name;
  if (!permission.resource || !name) return permission;
  const translated = translateName(name);
  return translated === name
    ? permission
    : { ...permission, resource: { ...permission.resource, name: translated } };
}

/** A condition is set when it is anything but null or an empty object. */
export function hasPermissionCondition(condition: unknown): boolean {
  if (condition === null || condition === undefined) return false;
  if (typeof condition === 'object' && !Array.isArray(condition)) {
    return Object.keys(condition).length > 0;
  }
  return true;
}

/** The label's two parts: what the row is (`primary`) and the action beside it (`secondary`). */
export function permissionLabelParts(permission: PermissionLabelSource): {
  primary: string;
  secondary: string | null;
} {
  const action = permission.action?.trim() || null;
  const resourceName = permission.resource?.name?.trim();
  if (resourceName) {
    return { primary: resourceName, secondary: action };
  }
  return {
    primary: permission.name,
    secondary: action && action !== permission.name ? action : null,
  };
}

/** The label as one string, e.g. for a title or an avatar's initial. */
export function permissionLabelText(permission: PermissionLabelSource): string {
  const { primary, secondary } = permissionLabelParts(permission);
  return secondary ? `${primary} · ${secondary}` : primary;
}

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

/**
 * Orders permissions the way their labels read: those on a resource first, by resource, then
 * action, then name; then those without a resource, by name, then action.
 */
export function comparePermissionLabels(
  a: PermissionLabelSource,
  b: PermissionLabelSource
): number {
  const aResource = a.resource?.name?.trim() ?? '';
  const bResource = b.resource?.name?.trim() ?? '';
  if (Boolean(aResource) !== Boolean(bResource)) return aResource ? -1 : 1;
  return (
    collator.compare(aResource, bResource) ||
    (aResource
      ? collator.compare(a.action ?? '', b.action ?? '') || collator.compare(a.name, b.name)
      : collator.compare(a.name, b.name) || collator.compare(a.action ?? '', b.action ?? ''))
  );
}
