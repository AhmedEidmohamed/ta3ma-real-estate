import knex, { Knex } from 'knex';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config';

/**
 * One database URL drives both engines:
 *   sqlite://./data/erp.db          -> SQLite (better-sqlite3) for local development
 *   postgres://user:pass@host/db    -> PostgreSQL for production
 * Nothing else in the codebase knows which engine is in use.
 */
function connectionConfig(): Knex.Config {
  const url = config.databaseUrl;

  if (url.startsWith('postgres://') || url.startsWith('postgresql://')) {
    // Managed Postgres providers (Aiven, Render, Neon) present their own CA that is not in
    // Node's trust store, and pg >= 8.11 treats sslmode=require as verify-full. Strip sslmode
    // from the URL so the connection-string parser cannot force chain verification, then turn
    // TLS on with rejectUnauthorized: false. See the deployment caveat in README.md.
    const parsed = new URL(url);
    const sslmode = parsed.searchParams.get('sslmode');
    parsed.searchParams.delete('sslmode');
    parsed.searchParams.delete('uselibpqcompat');
    const sslEnabled = process.env.PGSSL === 'true' || (sslmode !== null && sslmode !== 'disable');
    return {
      client: 'pg',
      connection: {
        connectionString: parsed.toString(),
        ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
      },
      pool: { min: 0, max: 10 },
    };
  }

  const file = url.replace(/^sqlite:\/\//, '');
  const absolute = path.isAbsolute(file) ? file : path.resolve(process.cwd(), file);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  return {
    client: 'better-sqlite3',
    connection: { filename: absolute },
    useNullAsDefault: true,
  };
}

export const db = knex({
  ...connectionConfig(),
  migrations: {
    directory: path.join(__dirname, 'migrations'),
    loadExtensions: ['.ts', '.js'],
    tableName: 'knex_migrations',
  },
});

export async function closeDb(): Promise<void> {
  await db.destroy();
}
