import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('users', (t) => {
    t.increments('id').primary();
    t.string('name', 120).notNullable();
    t.string('email', 190).notNullable().unique();
    t.string('password_hash', 255).notNullable();
    t.string('role', 30).notNullable().defaultTo('admin');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('projects', (t) => {
    t.increments('id').primary();
    t.string('name', 160).notNullable();
    t.string('city', 120);
    t.string('address', 255);
    t.string('status', 30).notNullable().defaultTo('active');
    t.text('description');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('units', (t) => {
    t.increments('id').primary();
    t.integer('project_id').unsigned().notNullable().references('id').inTable('projects').onDelete('CASCADE');
    t.string('code', 40).notNullable();
    t.string('type', 40).notNullable();
    t.decimal('area_sqm', 10, 2).notNullable();
    t.decimal('price', 14, 2).notNullable();
    t.string('status', 20).notNullable().defaultTo('available');
    t.integer('floor');
    t.integer('bedrooms');
    t.text('notes');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    t.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
    t.unique(['project_id', 'code']);
    t.index(['status']);
  });

  await knex.schema.createTable('customers', (t) => {
    t.increments('id').primary();
    t.string('name', 160).notNullable();
    t.string('phone', 40).notNullable();
    t.string('email', 190);
    t.text('notes');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    t.index(['phone']);
  });

  await knex.schema.createTable('reservations', (t) => {
    t.increments('id').primary();
    t.integer('unit_id').unsigned().notNullable().references('id').inTable('units').onDelete('CASCADE');
    t.integer('customer_id').unsigned().notNullable().references('id').inTable('customers').onDelete('CASCADE');
    t.string('status', 20).notNullable().defaultTo('active');
    t.date('reserved_at').notNullable();
    t.date('expires_at');
    t.decimal('deposit_amount', 14, 2).notNullable().defaultTo(0);
    t.text('notes');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    t.index(['status']);
  });

  await knex.schema.createTable('contracts', (t) => {
    t.increments('id').primary();
    t.string('contract_no', 40).notNullable().unique();
    t.integer('reservation_id').unsigned().references('id').inTable('reservations').onDelete('SET NULL');
    t.integer('unit_id').unsigned().notNullable().references('id').inTable('units').onDelete('CASCADE');
    t.integer('customer_id').unsigned().notNullable().references('id').inTable('customers').onDelete('CASCADE');
    t.decimal('total_price', 14, 2).notNullable();
    t.decimal('down_payment', 14, 2).notNullable().defaultTo(0);
    t.integer('months').notNullable();
    t.date('start_date').notNullable();
    t.string('status', 20).notNullable().defaultTo('active');
    t.text('notes');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    t.index(['status']);
  });

  await knex.schema.createTable('installments', (t) => {
    t.increments('id').primary();
    t.integer('contract_id').unsigned().notNullable().references('id').inTable('contracts').onDelete('CASCADE');
    t.integer('seq').notNullable();
    t.date('due_date').notNullable();
    t.decimal('amount', 14, 2).notNullable();
    t.decimal('paid_amount', 14, 2).notNullable().defaultTo(0);
    t.date('paid_at');
    t.unique(['contract_id', 'seq']);
    t.index(['due_date']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('installments');
  await knex.schema.dropTableIfExists('contracts');
  await knex.schema.dropTableIfExists('reservations');
  await knex.schema.dropTableIfExists('customers');
  await knex.schema.dropTableIfExists('units');
  await knex.schema.dropTableIfExists('projects');
  await knex.schema.dropTableIfExists('users');
}
