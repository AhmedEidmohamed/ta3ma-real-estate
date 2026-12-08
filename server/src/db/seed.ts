import bcrypt from 'bcryptjs';
import { db, closeDb } from './knex';
import { config } from '../config';

async function main() {
  const existing = await db('users').where({ email: config.admin.email }).first();
  if (existing) {
    console.log(`Admin user already exists: ${config.admin.email}`);
  } else {
    const passwordHash = await bcrypt.hash(config.admin.password, 10);
    await db('users').insert({
      name: config.admin.name,
      email: config.admin.email,
      password_hash: passwordHash,
      role: 'admin',
    });
    console.log(`Created admin user: ${config.admin.email}`);
  }
  await closeDb();
}

main().catch(async (error) => {
  console.error(error);
  await closeDb();
  process.exit(1);
});
