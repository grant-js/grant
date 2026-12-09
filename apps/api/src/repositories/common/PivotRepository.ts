import { DbSchema } from '@grantjs/database';
import { and, count, eq, inArray, isNotNull, isNull, sql, SQLWrapper } from 'drizzle-orm';

import { NotFoundError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import { Transaction } from '@/lib/transaction-manager.lib';

export interface BasePivotModel {
  id: string;
  createdAt: Date | string;
  updatedAt: Date | string;
  deletedAt?: Date | null;
  [key: string]: unknown;
}

export interface BasePivotEntity extends BasePivotModel {
  [key: string]: unknown;
}

export abstract class PivotRepository<
  TPivotModel extends BasePivotModel,
  TPivotEntity extends BasePivotEntity,
> {
  protected readonly logger = createLogger('PivotRepository');
  protected abstract table: any;
  protected abstract uniqueIndexFields: Array<keyof TPivotModel>;

  protected abstract toEntity(dbPivot: TPivotModel): TPivotEntity;

  constructor(protected db: DbSchema) {}

  protected whereUnique(params: Record<string, unknown>): SQLWrapper | undefined {
    const conditions: SQLWrapper[] = [];

    for (const fieldKey of this.uniqueIndexFields) {
      const fieldValue = params[fieldKey as string];
      if (fieldValue !== undefined) {
        conditions.push(eq(this.table[fieldKey], fieldValue));
      }
    }

    if (conditions.length === 0) {
      return undefined;
    }
    return conditions.length === 1 ? conditions[0] : and(...conditions);
  }

  protected toInsertValues(params: Record<string, unknown>): Record<string, unknown> {
    const baseValues: Record<string, unknown> = {
      ...params,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    this.uniqueIndexFields.forEach((field: keyof TPivotModel) => {
      const fieldValue = params[field as string];
      if (fieldValue !== undefined) {
        baseValues[field as string] = fieldValue;
      }
    });

    return baseValues;
  }

  protected first<T>(result: T | T[]): T {
    return Array.isArray(result) ? result[0] : result;
  }

  protected async countActive(
    params: Record<string, unknown>,
    transaction?: Transaction
  ): Promise<number> {
    const db = transaction || this.db;
    const unique = this.whereUnique(params);
    const notSoftDeleted = unique
      ? and(unique, isNull(this.table.deletedAt))
      : isNull(this.table.deletedAt);
    const result = await db.select({ count: count() }).from(this.table).where(notSoftDeleted);
    return Number(result[0]?.count ?? 0);
  }

  protected async countActiveByFieldValues(
    fieldKey: keyof TPivotModel,
    values: string[],
    transaction?: Transaction
  ): Promise<Map<string, number>> {
    if (values.length === 0) {
      return new Map();
    }

    const db = transaction || this.db;
    const field = this.table[fieldKey as string];
    const result = await db
      .select({ ownerId: field, count: count() })
      .from(this.table)
      .where(and(inArray(field, values), isNull(this.table.deletedAt)))
      .groupBy(field);

    return new Map(result.map((row) => [String(row.ownerId), Number(row.count)]));
  }

  protected async queryByFieldValues(
    fieldKey: keyof TPivotModel,
    values: string[],
    transaction?: Transaction
  ): Promise<TPivotEntity[]> {
    if (values.length === 0) {
      return [];
    }

    const db = transaction || this.db;
    const field = this.table[fieldKey as string];
    const result = await db
      .select()
      .from(this.table)
      .where(and(inArray(field, values), isNull(this.table.deletedAt)));

    return result.map((item: TPivotModel) => this.toEntity(item));
  }

  protected async query(
    params: Record<string, unknown>,
    transaction?: Transaction
  ): Promise<TPivotEntity[]> {
    const db = transaction || this.db;

    try {
      const unique = this.whereUnique(params);
      const notSoftDeleted = unique
        ? and(unique, isNull(this.table.deletedAt))
        : isNull(this.table.deletedAt);

      const page = typeof params.page === 'number' ? params.page : undefined;
      const limit = typeof params.limit === 'number' ? params.limit : undefined;

      const base = db.select().from(this.table).where(notSoftDeleted);
      const result =
        limit == null
          ? await base
          : page && page > 1
            ? await base
                .orderBy(this.table.createdAt)
                .limit(limit)
                .offset((page - 1) * limit)
            : await base.orderBy(this.table.createdAt).limit(limit);

      return result.map((item: TPivotModel) => this.toEntity(item));
    } catch (error) {
      this.logger.error({
        msg: 'Error querying pivot table',
        err: error,
      });
      throw error;
    }
  }

  protected async queryIntersection(
    params: Record<string, string[]>,
    transaction?: Transaction
  ): Promise<TPivotEntity[]> {
    const db = transaction || this.db;
    const intersected = Object.entries(params).map(([fieldKey, values]) => {
      return inArray(this.table[fieldKey], values);
    });
    const notSoftDeleted = and(...intersected, isNull(this.table.deletedAt));

    const result = await db.select().from(this.table).where(notSoftDeleted);

    return result.map((item: TPivotModel) => this.toEntity(item));
  }

  protected async add(
    params: Record<string, unknown>,
    transaction?: Transaction
  ): Promise<TPivotEntity> {
    const db = transaction || this.db;
    try {
      const unique = this.whereUnique(params);
      const softDeleted = and(unique, isNotNull(this.table.deletedAt));

      const existingSoftDeleted = await db.select().from(this.table).where(softDeleted).limit(1);

      if (existingSoftDeleted.length > 0) {
        const result = await db
          .update(this.table)
          .set({
            deletedAt: null,
            updatedAt: new Date(),
          })
          .where(softDeleted)
          .returning();

        const reactivatedItem = this.first(result);
        return this.toEntity(reactivatedItem as TPivotModel);
      }

      const notSoftDeleted = and(unique, isNull(this.table.deletedAt));
      const existingPivot = await db.select().from(this.table).where(notSoftDeleted).limit(1);

      if (existingPivot.length > 0) {
        return this.toEntity(existingPivot[0]);
      }

      const insertValues = this.toInsertValues(params);

      const result = await db.insert(this.table).values(insertValues).returning();
      const insertedItem = this.first(result);
      return this.toEntity(insertedItem as TPivotModel);
    } catch (error) {
      this.logger.error({
        msg: 'Error adding pivot relationship',
        err: error,
      });
      throw error;
    }
  }

  /**
   * Insert live unique pairs that are not already present. Existing live rows
   * are returned, not duplicated. Soft-deleted twins are left alone (partial
   * unique indexes allow a new live row).
   */
  protected async addMany(
    rows: readonly Record<string, unknown>[],
    transaction?: Transaction
  ): Promise<TPivotEntity[]> {
    if (rows.length === 0) {
      return [];
    }

    const uniqueRows: Record<string, unknown>[] = [];
    const seen = new Set<string>();
    for (const row of rows) {
      const key = this.uniqueRowKey(row);
      if (seen.has(key)) continue;
      seen.add(key);
      uniqueRows.push(row);
    }

    const fieldValues: Record<string, string[]> = {};
    for (const field of this.uniqueIndexFields) {
      fieldValues[field as string] = [
        ...new Set(uniqueRows.map((row) => String(row[field as string]))),
      ];
    }

    const existing = await this.queryIntersection(fieldValues, transaction);
    const existingKeys = new Set(existing.map((row) => this.uniqueRowKey(row)));
    const existingRequested = existing.filter((row) => seen.has(this.uniqueRowKey(row)));

    const toInsert = uniqueRows.filter((row) => !existingKeys.has(this.uniqueRowKey(row)));
    if (toInsert.length === 0) {
      return existingRequested;
    }

    const db = transaction || this.db;
    try {
      const result = await db
        .insert(this.table)
        .values(toInsert.map((row) => this.toInsertValues(row)))
        .returning();
      const inserted = (Array.isArray(result) ? result : [result]).map((item) =>
        this.toEntity(item as TPivotModel)
      );
      return [...existingRequested, ...inserted];
    } catch (error) {
      this.logger.error({
        msg: 'Error adding pivot relationships',
        err: error,
      });
      throw error;
    }
  }

  private uniqueRowKey(row: Record<string, unknown>): string {
    return this.uniqueIndexFields.map((field) => String(row[field as string] ?? '')).join('\0');
  }

  protected async update(
    params: Record<string, unknown>,
    update: Partial<TPivotModel>,
    transaction?: Transaction
  ): Promise<TPivotEntity> {
    const db = transaction || this.db;
    const unique = this.whereUnique(params);
    const notSoftDeleted = and(unique, isNull(this.table.deletedAt));

    const updatedItem = await db.update(this.table).set(update).where(notSoftDeleted).returning();
    // No live row: it was never there, or a concurrent transaction soft-deleted it between the
    // caller's read and this write. Fail with a typed error, as `softDelete` does, rather than
    // hand `undefined` to the caller.
    if (updatedItem.length === 0) {
      throw new NotFoundError('Relationship');
    }
    return this.toEntity(updatedItem[0] as TPivotModel);
  }

  protected async softDelete(
    params: Record<string, unknown>,
    transaction?: Transaction
  ): Promise<TPivotEntity> {
    const db = transaction || this.db;

    try {
      const unique = this.whereUnique(params);
      const notSoftDeleted = and(unique, isNull(this.table.deletedAt));

      // Use DB clock so parallel soft-deletes in one transaction do not all bind the same
      // JavaScript Date (violates mistaken UNIQUE indexes on deleted_at, e.g. project_users).
      const result = await db
        .update(this.table)
        .set({
          deletedAt: sql`clock_timestamp()`,
          updatedAt: sql`clock_timestamp()`,
        })
        .where(notSoftDeleted)
        .returning();

      const deletedItem = this.first(result);
      if (!deletedItem) {
        throw new NotFoundError('Relationship');
      }

      return this.toEntity(deletedItem as TPivotModel);
    } catch (error) {
      this.logger.error({
        msg: 'Error soft deleting pivot relationship',
        err: error,
      });
      throw error;
    }
  }

  protected async hardDelete(
    params: Record<string, unknown>,
    transaction?: Transaction
  ): Promise<TPivotEntity> {
    const db = transaction || this.db;

    try {
      const unique = this.whereUnique(params);

      const result = await db.delete(this.table).where(unique?.getSQL()).returning();

      const deletedItem = this.first(result);
      if (!deletedItem) {
        throw new NotFoundError('Relationship');
      }

      return this.toEntity(deletedItem as TPivotModel);
    } catch (error) {
      this.logger.error({
        msg: 'Error hard deleting pivot relationship',
        err: error,
      });
      throw error;
    }
  }
}
