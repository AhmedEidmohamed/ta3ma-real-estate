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
    // from the URL so the connection-string parser cannot decide TLS policy for us, then turn
    // TLS on with full certificate verification against the provider's project CA.
    const parsed = new URL(url);
    const sslmode = parsed.searchParams.get('sslmode');
    parsed.searchParams.delete('sslmode');
    parsed.searchParams.delete('uselibpqcompat');
    const sslEnabled = process.env.PGSSL === 'true' || (sslmode !== null && sslmode !== 'disable');
    return {
      client: 'pg',
      connection: {
        connectionString: parsed.toString(),
        ssl: sslEnabled ? pgSslOptions() : undefined,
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

/**
 * TLS options for the managed Postgres. The server certificate is always verified
 * (rejectUnauthorized: true). The provider's project CA is read from PG_CA_CERT_PATH when set,
 * otherwise from certs/aiven-project-ca.pem next to the server package. With no CA file the
 * connection still verifies against Node's own trust store, which covers providers whose CA is
 * publicly trusted.
 */
function pgSslOptions(): { ca?: string; rejectUnauthorized: true } {
  const candidates = [
    process.env.PG_CA_CERT_PATH,
    path.resolve(process.cwd(), 'certs/aiven-project-ca.pem'),
    path.resolve(__dirname, '../../certs/aiven-project-ca.pem'),
  ].filter((p): p is string => Boolean(p));
  const caPath = candidates.find((p) => fs.existsSync(p));
  if (caPath) return { ca: fs.readFileSync(caPath, 'utf8'), rejectUnauthorized: true };
  return { rejectUnauthorized: true };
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
