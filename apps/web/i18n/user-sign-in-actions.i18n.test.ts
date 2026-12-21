import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

type Json = { [key: string]: Json | string };

const load = (locale: string): Json =>
  JSON.parse(readFileSync(join(process.cwd(), 'i18n/locales', `${locale}.json`), 'utf8'));

const en = load('en');
const de = load('de');

function at(tree: Json, path: string): Json | string | undefined {
  return path
    .split('.')
    .reduce<Json | string | undefined>(
      (node, key) => (node && typeof node === 'object' ? node[key] : undefined),
      tree
    );
}

function leafKeys(node: Json | string | undefined, prefix = ''): string[] {
  if (node === undefined) return [];
  if (typeof node === 'string') return [prefix];
  return Object.entries(node).flatMap(([key, value]) =>
    leafKeys(value, prefix ? `${prefix}.${key}` : key)
  );
}

describe('project user create form and detail page i18n (en and de)', () => {
  it.each(['user.signIn', 'user.info', 'user.create'])(
    'has the same keys in both locales under %s',
    (path) => {
      const enKeys = leafKeys(at(en, path));
      expect(enKeys.length).toBeGreaterThan(0);
      expect(leafKeys(at(de, path)).sort()).toEqual(enKeys.sort());
    }
  );

  it.each([
    'users.form.password',
    'users.form.confirmPassword',
    'users.form.passwordHint',
    'users.form.passwordRefused',
    'users.form.emailHeldByMember',
    'users.form.selectTagsFirstForPrimaryTag',
    'users.notifications.emailHeldByMember',
    'users.notifications.createPasswordNotApplied',
    'users.linkIdentityDialog.createConsequences',
    'user.tags.description',
  ])('has a non-empty %s in en and de', (path) => {
    for (const tree of [en, de]) {
      const value = at(tree, path);
      expect(typeof value).toBe('string');
      expect((value as string).trim()).not.toBe('');
    }
  });
});
