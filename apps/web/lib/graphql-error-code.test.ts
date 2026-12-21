import { describe, expect, it } from 'vitest';

import { hasGraphQLErrorCode, hasGraphQLErrorReason } from './graphql-error-code';

describe('hasGraphQLErrorCode', () => {
  it('finds the code in a combined error and in graphQLErrors', () => {
    expect(
      hasGraphQLErrorCode({ errors: [{ extensions: { code: 'CONFLICT' } }] }, 'CONFLICT')
    ).toBe(true);
    expect(
      hasGraphQLErrorCode({ graphQLErrors: [{ extensions: { code: 'CONFLICT' } }] }, 'CONFLICT')
    ).toBe(true);
  });

  it('answers false for another code, no extensions, or not an error object', () => {
    expect(
      hasGraphQLErrorCode({ errors: [{ extensions: { code: 'NOT_FOUND' } }] }, 'CONFLICT')
    ).toBe(false);
    expect(hasGraphQLErrorCode({ errors: [{ message: 'x' }, null] }, 'CONFLICT')).toBe(false);
    expect(hasGraphQLErrorCode(new Error('CONFLICT'), 'CONFLICT')).toBe(false);
    expect(hasGraphQLErrorCode(undefined, 'CONFLICT')).toBe(false);
  });
});

describe('hasGraphQLErrorReason', () => {
  it('finds the reason in a combined error and in graphQLErrors', () => {
    const extensions = { code: 'CONFLICT', reason: 'EMAIL_HELD_BY_PROJECT_MEMBER' };
    expect(
      hasGraphQLErrorReason({ errors: [{ extensions }] }, 'EMAIL_HELD_BY_PROJECT_MEMBER')
    ).toBe(true);
    expect(
      hasGraphQLErrorReason({ graphQLErrors: [{ extensions }] }, 'EMAIL_HELD_BY_PROJECT_MEMBER')
    ).toBe(true);
  });

  it('answers false for another reason, none, or not an error object', () => {
    expect(hasGraphQLErrorReason({ errors: [{ extensions: { code: 'CONFLICT' } }] }, 'X')).toBe(
      false
    );
    expect(hasGraphQLErrorReason({ errors: [{ extensions: { reason: 'Y' } }, null] }, 'X')).toBe(
      false
    );
    expect(hasGraphQLErrorReason(new Error('X'), 'X')).toBe(false);
    expect(hasGraphQLErrorReason(undefined, 'X')).toBe(false);
  });
});
