import type { Knex } from 'knex';

/**
 * Insert one row and return its numeric id on both engines.
 *
 * SQLite (better-sqlite3) resolves `insert()` to `[lastInsertRowid]`, while PostgreSQL
 * resolves it to a Result object that cannot be destructured unless RETURNING is used.
 * Everything that needs the new id goes through here so the two engines behave the same.
 */
export async function insertReturningId(
  trx: Knex | Knex.Transaction,
  table: string,
  data: Record<string, unknown>,
): Promise<number> {
  const client = String(trx.client.config.client ?? '');
  if (client === 'pg' || client === 'pg-native') {
    const rows = (await trx(table).insert(data).returning('id')) as unknown as Array<unknown>;
    const first = rows[0];
    const value = first && typeof first === 'object' ? (first as { id?: unknown }).id : first;
    return Number(value);
  }
  const ids = (await trx(table).insert(data)) as unknown as Array<unknown>;
  return Number(ids[0]);
}
