import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { runSeed } from './seed.js';
import { startBackupScheduler } from './services/backupService.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import areaRoutes from './routes/areaRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  })
);
app.use(
  cors({
    origin: env.clientOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: { error: 'Too many authentication attempts. Try again shortly.' },
});

const helpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many help requests submitted. Please wait a few minutes and try again.' },
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'AREA CONNECT', time: new Date().toISOString() });
});

app.use('/uploads', express.static(env.uploadsDir));
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/public/help-requests', helpLimiter);
app.use('/api/public', publicRoutes);
app.use('/api/area', areaRoutes);
app.use('/api/admin', adminRoutes);

// Serve built React app in production
if (fs.existsSync(env.clientDistDir)) {
  app.use(express.static(env.clientDistDir));
  app.get(/^(?!\/api|\/uploads).*/, (_req, res) => {
    res.sendFile(path.join(env.clientDistDir, 'index.html'));
  });
}

app.use(errorHandler);

async function start() {
  await connectDatabase();
  await runSeed();
  startBackupScheduler();

  app.listen(env.port, () => {
    console.log(`[API] AREA CONNECT backend listening at http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
