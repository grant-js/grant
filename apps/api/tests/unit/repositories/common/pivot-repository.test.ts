import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Characterizes `PivotRepository`, inherited by the ~50 pivot repositories and
 * previously untested.
 *
 * Three behaviours below are load-bearing and none of them is visible from the
 * method signatures:
 *
 *   1. `whereUnique` returns `undefined` when the caller supplies none of the
 *      unique-index fields, and `countActive` then falls back to the
 *      soft-delete guard alone — counting **every active row in the table**
 *      rather than none. A caller that forgets a field gets a plausible number
 *      instead of an error.
 *   2. `toInsertValues` spreads `params` wholesale, so any key the caller
 *      passes reaches the insert.
 *   3. `first` is typed `(result: T | T[]) => T` but returns `undefined` for an
 *      empty array. The signature does not admit that.
 */
vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  const tag =
    (op: string) =>
    (...args: unknown[]) => ({ op, args });
  return {
    ...actual,
    eq: tag('eq'),
    and: tag('and'),
    isNull: tag('isNull'),
    inArray: tag('inArray'),
  };
});

const { PivotRepository } = await import('@/repositories/common/PivotRepository');

type Tagged = { op: string; args: unknown[] };

const columns = {
  id: 'col:id',
  groupId: 'col:groupId',
  tagId: 'col:tagId',
  createdAt: 'col:createdAt',
  deletedAt: 'col:deletedAt',
} as const;

class ProbePivotRepository extends PivotRepository<never, never> {
  protected table = columns;
  protected uniqueIndexFields = ['groupId', 'tagId'] as never;
  protected toEntity = (row: never) => row;

  public callWhereUnique(params: Record<string, unknown>) {
    return (this as unknown as Record<string, CallableFunction>).whereUnique(params);
  }

  public callToInsertValues(params: Record<string, unknown>) {
    return (this as unknown as Record<string, CallableFunction>).toInsertValues(params);
  }

  public callFirst<T>(result: T | T[]) {
    return (this as unknown as Record<string, CallableFunction>).first(result);
  }

  public callCountActive(params: Record<string, unknown>) {
    return (this as unknown as Record<string, CallableFunction>).countActive(params);
  }

  public callUpdate(params: Record<string, unknown>, update: Record<string, unknown>, tx: unknown) {
    return (this as unknown as Record<string, CallableFunction>).update(params, update, tx);
  }

  public callQuery(params: Record<string, unknown>) {
    return (this as unknown as Record<string, CallableFunction>).query(params);
  }
}

let repo: ProbePivotRepository;
let where: ReturnType<typeof vi.fn>;
let orderBy: ReturnType<typeof vi.fn>;
let limit: ReturnType<typeof vi.fn>;
let offset: ReturnType<typeof vi.fn>;

beforeEach(() => {
  offset = vi.fn().mockResolvedValue([]);
  limit = vi.fn().mockReturnValue({ offset });
  orderBy = vi.fn().mockReturnValue({ limit });
  where = vi.fn().mockImplementation(() => Promise.resolve([{ count: 7 }]));
  const from = vi.fn().mockReturnValue({ where });
  const select = vi.fn().mockReturnValue({ from });
  repo = new ProbePivotRepository({ select } as never);
});

describe('whereUnique', () => {
  it('matches on a single supplied field', () => {
    expect(repo.callWhereUnique({ groupId: 'g1' })).toEqual({
      op: 'eq',
      args: ['col:groupId', 'g1'],
    });
  });

  it('ANDs every supplied unique field', () => {
    const result = repo.callWhereUnique({ groupId: 'g1', tagId: 't1' }) as Tagged;

    expect(result.op).toBe('and');
    expect(result.args).toEqual([
      { op: 'eq', args: ['col:groupId', 'g1'] },
      { op: 'eq', args: ['col:tagId', 't1'] },
    ]);
  });

  it('ignores keys that are not unique-index fields', () => {
    expect(repo.callWhereUnique({ groupId: 'g1', unrelated: 'x' })).toEqual({
      op: 'eq',
      args: ['col:groupId', 'g1'],
    });
  });

  it('returns undefined when no unique field is supplied', () => {
    expect(repo.callWhereUnique({})).toBeUndefined();
    expect(repo.callWhereUnique({ unrelated: 'x' })).toBeUndefined();
  });

  // undefined means "omit"; null is a value and is matched.
  it('treats undefined as absent but null as a value', () => {
    expect(repo.callWhereUnique({ groupId: undefined })).toBeUndefined();
    expect(repo.callWhereUnique({ groupId: null })).toEqual({
      op: 'eq',
      args: ['col:groupId', null],
    });
  });
});

describe('countActive', () => {
  it('scopes the count by the unique fields and the soft-delete guard', async () => {
    await repo.callCountActive({ groupId: 'g1' });

    expect(where).toHaveBeenCalledWith({
      op: 'and',
      args: [
        { op: 'eq', args: ['col:groupId', 'g1'] },
        { op: 'isNull', args: ['col:deletedAt'] },
      ],
    });
  });

  // The widening case: with no unique field the count covers the whole table.
  it('counts every active row when no unique field is supplied', async () => {
    await repo.callCountActive({});

    expect(where).toHaveBeenCalledWith({ op: 'isNull', args: ['col:deletedAt'] });
  });

  it('coerces a missing count row to zero', async () => {
    where.mockResolvedValue([]);

    await expect(repo.callCountActive({ groupId: 'g1' })).resolves.toBe(0);
  });
});

describe('toInsertValues', () => {
  it('stamps the lifecycle columns and clears deletedAt', () => {
    const values = repo.callToInsertValues({ groupId: 'g1' });

    expect(values.groupId).toBe('g1');
    expect(values.deletedAt).toBeNull();
    expect(values.createdAt).toBeInstanceOf(Date);
    expect(values.updatedAt).toBeInstanceOf(Date);
  });

  // Worth knowing before trusting this with request-shaped input.
  it('passes through any key the caller supplies', () => {
    expect(repo.callToInsertValues({ groupId: 'g1', arbitrary: 'x' }).arbitrary).toBe('x');
  });

  it('lets a caller-supplied deletedAt be overridden to null', () => {
    expect(repo.callToInsertValues({ deletedAt: new Date() }).deletedAt).toBeNull();
  });
});

describe('query paging', () => {
  it('does not LIMIT when the caller omitted page and limit', async () => {
    where.mockResolvedValue([]);
    await repo.callQuery({ groupId: 'g1' });
    expect(orderBy).not.toHaveBeenCalled();
    expect(limit).not.toHaveBeenCalled();
  });

  it('applies ORDER BY createdAt and LIMIT when the caller asked for a page', async () => {
    const rows = [{ id: 'p1' }];
    where.mockReturnValue({ orderBy });
    orderBy.mockReturnValue({ limit });
    limit.mockResolvedValue(rows);

    const result = await repo.callQuery({ groupId: 'g1', page: 1, limit: 50 });

    expect(orderBy).toHaveBeenCalledWith('col:createdAt');
    expect(limit).toHaveBeenCalledWith(50);
    expect(offset).not.toHaveBeenCalled();
    expect(result).toEqual(rows);
  });

  it('offsets page N rather than taking the first unsorted ids', async () => {
    where.mockReturnValue({ orderBy });
    orderBy.mockReturnValue({ limit });
    limit.mockReturnValue({ offset });
    offset.mockResolvedValue([]);

    await repo.callQuery({ groupId: 'g1', page: 3, limit: 50 });

    expect(orderBy).toHaveBeenCalledWith('col:createdAt');
    expect(limit).toHaveBeenCalledWith(50);
    expect(offset).toHaveBeenCalledWith(100);
  });
});

describe('first', () => {
  it('unwraps the head of an array', () => {
    expect(repo.callFirst([{ id: 'a' }, { id: 'b' }])).toEqual({ id: 'a' });
  });

  it('passes a non-array through unchanged', () => {
    expect(repo.callFirst({ id: 'a' })).toEqual({ id: 'a' });
  });

  // The signature promises T. It does not deliver one here.
  it('returns undefined for an empty array despite the T return type', () => {
    expect(repo.callFirst([])).toBeUndefined();
  });
});

describe('update', () => {
  function txReturning(rows: unknown[]) {
    const returning = vi.fn().mockResolvedValue(rows);
    const updateWhere = vi.fn().mockReturnValue({ returning });
    const set = vi.fn().mockReturnValue({ where: updateWhere });
    return { update: vi.fn().mockReturnValue({ set }) };
  }

  it('returns the updated row', async () => {
    const row = { id: 'a', groupId: 'g1', tagId: 't1' };
    await expect(repo.callUpdate({ groupId: 'g1' }, {}, txReturning([row]))).resolves.toEqual(row);
  });

  // A concurrent soft-delete leaves no live row to match: a typed error, not `undefined`
  // for the caller to dereference.
  it('throws NotFoundError when no live row matches', async () => {
    await expect(repo.callUpdate({ groupId: 'g1' }, {}, txReturning([]))).rejects.toMatchObject({
      name: 'NotFoundError',
    });
  });
});
