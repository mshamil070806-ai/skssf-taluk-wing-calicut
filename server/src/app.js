import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { guardReportEvidence } from './middleware/upload.js';
import authRoutes from './routes/authRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import areaRoutes from './routes/areaRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

export const app = express();

// Trust the first reverse-proxy hop (Render, Railway, Cloudflare) for req.ip and req.protocol.
app.set('trust proxy', 1);

const normalizeOrigin = (value) => String(value || '').trim().replace(/\/+$/, '');
const railwayOrigin = process.env.RAILWAY_PUBLIC_DOMAIN?.trim()
  ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN.trim()}`
  : '';
const allowedOrigins = new Set(
  [...env.clientOrigin.split(','), process.env.RENDER_EXTERNAL_URL || '', railwayOrigin]
    .map(normalizeOrigin)
    .filter(Boolean)
);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  })
);
app.use(
  cors((req, callback) => {
    const reqOrigin = normalizeOrigin(req.get('origin'));
    const host = req.get('host');
    const hostOrigin = host ? `${req.protocol}://${host}` : '';
    const isAllowed =
      !reqOrigin ||
      allowedOrigins.has('*') ||
      reqOrigin === hostOrigin ||
      allowedOrigins.has(reqOrigin);
    callback(null, { origin: isAllowed ? reqOrigin || true : false, credentials: true });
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

app.use('/uploads', guardReportEvidence, express.static(env.uploadsDir, { fallthrough: false }));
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
