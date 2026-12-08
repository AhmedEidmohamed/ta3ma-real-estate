import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config';
import { errorHandler } from './lib/http';
import { blockUserDeletes, requireAdmin, requireAuth } from './lib/auth';
import authRoutes from './routes/auth';
import projectRoutes from './routes/projects';
import unitRoutes from './routes/units';
import customerRoutes from './routes/customers';
import reservationRoutes from './routes/reservations';
import contractRoutes from './routes/contracts';
import dashboardRoutes from './routes/dashboard';
import userRoutes from './routes/users';

export function createApp() {
  const app = express();

  const origins = config.corsOrigin.split(',').map((origin) => origin.trim());
  app.use(cors({ origin: origins.includes('*') ? true : origins }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'aqar-erp-api', time: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);

  app.use('/api', requireAuth);
  app.use('/api', blockUserDeletes);
  app.use('/api/users', requireAdmin, userRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/units', unitRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/reservations', reservationRoutes);
  app.use('/api/contracts', contractRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'المسار غير موجود' });
  });

  // In production the API also serves the built admin app, so one service runs the whole system.
  const clientDir = path.resolve(process.cwd(), '../client/dist');
  if (fs.existsSync(path.join(clientDir, 'index.html'))) {
    app.use(express.static(clientDir, { index: false }));
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.sendFile(path.join(clientDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
