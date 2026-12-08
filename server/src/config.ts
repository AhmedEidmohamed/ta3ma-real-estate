import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: process.env.DATABASE_URL ?? 'sqlite://./data/erp.db',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-insecure-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '12h',
  demoUser: {
    email: process.env.DEMO_USER_EMAIL ?? 'user@aqar.local',
    password: process.env.DEMO_USER_PASSWORD ?? 'User@12345',
    name: process.env.DEMO_USER_NAME ?? 'موظف المبيعات',
  },
  admin: {
    email: process.env.ADMIN_EMAIL ?? 'admin@aqar.local',
    password: process.env.ADMIN_PASSWORD ?? 'Admin@12345',
    name: process.env.ADMIN_NAME ?? 'مدير النظام',
  },
};
