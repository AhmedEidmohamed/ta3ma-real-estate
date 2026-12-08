import { createApp } from './app';
import { config } from './config';

const app = createApp();

app.listen(config.port, () => {
  const engine = config.databaseUrl.startsWith('postgres') ? 'PostgreSQL' : 'SQLite';
  console.log(`Ta3ma Real Estate ERP API listening on http://localhost:${config.port} (${engine})`);
});
