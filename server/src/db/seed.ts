import bcrypt from 'bcryptjs';
import { db, closeDb } from './knex';
import { config } from '../config';

/** Creates the single admin user if it does not exist yet. Safe to run on every boot. */
export async function seedAdmin(): Promise<void> {
  const existing = await db('users').whereRaw('LOWER(email) = ?', [config.admin.email.toLowerCase()]).first();
  if (existing) {
    console.log(`Admin user already exists: ${config.admin.email}`);
    return;
  }
  const passwordHash = await bcrypt.hash(config.admin.password, 10);
  await db('users').insert({
    name: config.admin.name,
    email: config.admin.email,
    password_hash: passwordHash,
    role: 'admin',
  });
  console.log(`Created admin user: ${config.admin.email}`);
}

if (require.main === module) {
  seedAdmin()
    .then(() => closeDb())
    .catch(async (error) => {
      console.error(error);
      await closeDb();
      process.exit(1);
    });
}
