import { db, closeDb } from './knex';

async function main() {
  const command = process.argv[2] ?? 'latest';
  if (command === 'rollback') {
    const [batch, files] = await db.migrate.rollback();
    console.log(`Rolled back batch ${batch}: ${files.join(', ') || 'nothing'}`);
  } else {
    const [batch, files] = await db.migrate.latest();
    console.log(`Migrated batch ${batch}: ${files.length ? files.join(', ') : 'already up to date'}`);
  }
  await closeDb();
}

main().catch(async (error) => {
  console.error(error);
  await closeDb();
  process.exit(1);
});
