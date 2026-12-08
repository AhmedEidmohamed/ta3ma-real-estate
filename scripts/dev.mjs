#!/usr/bin/env node
/**
 * One command to run the whole app locally or in a GitHub Codespace: starts the API
 * (which migrates SQLite and seeds the admin + demo data on first boot) and the Vite
 * dev server, which proxies /api to the API. Open the single forwarded port (5173).
 */
import { spawn } from 'node:child_process';

const api = spawn('npm', ['--prefix', 'server', 'run', 'dev'], {
  stdio: 'inherit',
  env: { ...process.env, SEED_DEMO: process.env.SEED_DEMO ?? 'true' },
});

const web = spawn('npm', ['--prefix', 'client', 'run', 'dev'], { stdio: 'inherit' });

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of [api, web]) {
    if (!child.killed) child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(code), 200);
}

for (const child of [api, web]) {
  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`\nA dev process exited with code ${code}; stopping the other one.`);
      shutdown(code ?? 0);
    }
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log('\nAPI on http://localhost:4000  ·  app on http://localhost:5173 (open that one)\n');
