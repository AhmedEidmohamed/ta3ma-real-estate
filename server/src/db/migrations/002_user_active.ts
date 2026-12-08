import type { Knex } from 'knex';

/**
 * Users can be deactivated instead of deleted, so a departing employee keeps their history
 * but can no longer sign in.
 */
export async function up(knex: Knex): Promise<void> {
  const hasColumn = await knex.schema.hasColumn('users', 'is_active');
  if (hasColumn) return;
  await knex.schema.alterTable('users', (t) => {
    t.boolean('is_active').notNullable().defaultTo(true);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('users', (t) => {
    t.dropColumn('is_active');
  });
}
