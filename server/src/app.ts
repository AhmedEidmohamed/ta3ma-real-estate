import express from 'express';
import cors from 'cors';
import { config } from './config';
import { errorHandler } from './lib/http';
import { requireAuth } from './lib/auth';
import authRoutes from './routes/auth';
import projectRoutes from './routes/projects';
import unitRoutes from './routes/units';
import customerRoutes from './routes/customers';
import reservationRoutes from './routes/reservations';
import contractRoutes from './routes/contracts';
import dashboardRoutes from './routes/dashboard';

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
  app.use('/api/projects', projectRoutes);
  app.use('/api/units', unitRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/reservations', reservationRoutes);
  app.use('/api/contracts', contractRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'المسار غير موجود' });
  });

  app.use(errorHandler);
  return app;
}
