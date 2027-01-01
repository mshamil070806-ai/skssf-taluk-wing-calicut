import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const volumeRoot = process.env.RAILWAY_VOLUME_MOUNT_PATH?.trim() || '';

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  primaryAdminEmail: (process.env.PRIMARY_ADMIN_EMAIL || 'admin@areaconnect.org').trim().toLowerCase(),
  jwtSecret: process.env.JWT_SECRET || 'area-connect-dev-secret-change-in-production-2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI || '',
  storageDriver: process.env.STORAGE_DRIVER || 'local',
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 50),
  uploadsDir: process.env.UPLOADS_DIR?.trim() || (volumeRoot ? path.join(volumeRoot, 'uploads') : path.resolve(__dirname, '../../uploads')),
  backupsDir: process.env.BACKUPS_DIR?.trim() || (volumeRoot ? path.join(volumeRoot, 'backups') : path.resolve(__dirname, '../../backups')),
  clientDistDir: path.resolve(__dirname, '../../../dist'),
  mongoDataDir: process.env.MONGO_DATA_DIR?.trim() || (volumeRoot ? path.join(volumeRoot, '.mongo-data') : path.resolve(__dirname, '../../.mongo-data')),
};

if (env.isProd && !process.env.JWT_SECRET?.trim()) {
  throw new Error('Set JWT_SECRET before starting the production server.');
}
