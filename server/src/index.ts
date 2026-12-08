import { createApp } from './app';
import { config } from './config';
import { db, closeDb } from './db/knex';
import { seedAdmin, seedDemoUser } from './db/seed';
import { seedDemo } from './db/demo';

async function main() {
  // Migrate and seed on boot so a fresh deployment comes up ready to log into.
  const [batch, files] = await db.migrate.latest();
  console.log(`migrations: batch ${batch}, applied ${files.length}`);
  await seedAdmin();
  await seedDemoUser();
  if (process.env.SEED_DEMO === 'true') {
    await seedDemo();
  }

  const app = createApp();
  app.listen(config.port, () => {
    const engine = config.databaseUrl.startsWith('postgres') ? 'PostgreSQL' : 'SQLite';
    console.log(`Ta3ma Real Estate ERP API listening on http://localhost:${config.port} (${engine})`);
  });
}

main().catch(async (error) => {
  console.error('Failed to start:', error);
  await closeDb();
  process.exit(1);
});
