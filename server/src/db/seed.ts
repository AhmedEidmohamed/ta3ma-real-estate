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

/**
 * Creates the demo employee account (role "user") if it does not exist yet, and makes sure an
 * existing account with that email has the "user" role. Credentials come from env so the
 * deployed site can use a generated password that never lives in the repo.
 */
export async function seedDemoUser(): Promise<void> {
  // In production the demo account only exists if a password is supplied through env, so a
  // deployed instance never gets a well-known login.
  if (process.env.NODE_ENV === 'production' && !process.env.DEMO_USER_PASSWORD) {
    console.log('Demo user skipped: set DEMO_USER_PASSWORD to create one in production');
    return;
  }
  const email = config.demoUser.email;
  const existing = await db('users').whereRaw('LOWER(email) = ?', [email.toLowerCase()]).first();
  if (existing) {
    if (existing.role !== 'user') {
      await db('users').where({ id: existing.id }).update({ role: 'user' });
    }
    console.log(`Demo user already exists: ${email}`);
    return;
  }
  const passwordHash = await bcrypt.hash(config.demoUser.password, 10);
  await db('users').insert({
    name: config.demoUser.name,
    email,
    password_hash: passwordHash,
    role: 'user',
    is_active: true,
  });
  console.log(`Created demo user: ${email} (role: user)`);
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
