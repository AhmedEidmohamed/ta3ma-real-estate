import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The client always talks to the API on the same origin under /api, so one open port is
// enough: in dev Vite proxies /api to the local API server, and in production the API
// server serves the built client itself.
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:4000';

export default defineConfig({
  plugins: [react()],
  server: {
    // host:true binds 0.0.0.0 so a forwarded port (GitHub Codespaces, containers, LAN) can reach it.
    host: true,
    port: 5173,
    strictPort: true,
    // Codespaces serves the app from *.app.github.dev, which Vite otherwise rejects as a host.
    allowedHosts: true,
    proxy: { '/api': apiTarget },
  },
  preview: {
    host: true,
    port: 4173,
    strictPort: true,
    allowedHosts: true,
    proxy: { '/api': apiTarget },
  },
});
