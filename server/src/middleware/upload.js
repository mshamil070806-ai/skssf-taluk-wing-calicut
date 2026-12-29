import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { env } from '../config/env.js';
import { ActivityReport } from '../models/ActivityReport.js';
import { Area } from '../models/Area.js';
import { EvaluationConfig } from '../models/EvaluationConfig.js';
import { optionalAuth } from './auth.js';
import { visibleReports } from '../services/reportAccess.js';

fs.mkdirSync(env.uploadsDir, { recursive: true });

const MIME_EXT_MAP = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/gif': ['.gif'],
  'video/mp4': ['.mp4'],
  'video/webm': ['.webm'],
  'video/quicktime': ['.mov', '.qt'],
  'application/pdf': ['.pdf'],
};

const IMAGE_MIME_MAP = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/gif': ['.gif'],
};

function makeBadRequestError(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function resolveSafeExt(file, allowedMap) {
  const allowedExts = allowedMap[file.mimetype];
  if (!allowedExts) return null;
  const rawExt = path.extname(file.originalname || '').toLowerCase();
  if (rawExt && allowedExts.includes(rawExt)) return rawExt;
  return allowedExts[0];
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.uploadsDir),
  filename: (_req, file, cb) => {
    const ext = resolveSafeExt(file, MIME_EXT_MAP) || '.bin';
    const id = crypto.randomBytes(10).toString('hex');
    cb(null, `${Date.now()}-${id}${ext}`);
  },
});

export function getMediaType(mimeType) {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  return 'pdf';
}

export function cleanupUploadedFiles(files = []) {
  for (const f of files || []) {
    if (f?.path) {
      fs.unlink(f.path, () => {});
    }
  }
}

const uploadEvidence = multer({
  storage,
  limits: {
    fileSize: env.maxUploadMb * 1024 * 1024,
    files: 8,
  },
  fileFilter: (_req, file, cb) => {
    if (!MIME_EXT_MAP[file.mimetype]) {
      return cb(
        makeBadRequestError(
          `Unsupported file type "${file.mimetype}". Upload JPG, PNG, WebP, GIF, MP4, WebM, MOV, or PDF files.`
        )
      );
    }
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    if (rawExt && !MIME_EXT_MAP[file.mimetype].includes(rawExt)) {
      return cb(
        makeBadRequestError(
          `File extension "${rawExt}" does not match content type "${file.mimetype}".`
        )
      );
    }
    cb(null, true);
  },
});

async function validateEvidenceFile(file) {
  const header = Buffer.alloc(16);
  const handle = await fs.promises.open(file.path, 'r');
  try {
    await handle.read(header, 0, header.length, 0);
  } finally {
    await handle.close();
  }
  const startsWith = (hex) => header.subarray(0, hex.length / 2).toString('hex') === hex;
  const tag = (offset, length) => header.toString('latin1', offset, offset + length);
  const matches = {
    'image/jpeg': startsWith('ffd8ff'),
    'image/png': startsWith('89504e470d0a1a0a'),
    'image/webp': tag(0, 4) === 'RIFF' && tag(8, 4) === 'WEBP',
    'image/gif': ['GIF87a', 'GIF89a'].includes(tag(0, 6)),
    'video/mp4': ['ftyp', 'moov', 'mdat'].includes(tag(4, 4)),
    'video/quicktime': ['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip'].includes(tag(4, 4)),
    'video/webm': startsWith('1a45dfa3'),
    'application/pdf': tag(0, 5) === '%PDF-',
  };
  if (!matches[file.mimetype]) {
    throw makeBadRequestError(`Could not read "${file.originalname}" as ${file.mimetype}. Choose a valid file.`);
  }
}

export const receiveReportEvidence = [
  uploadEvidence.array('evidence', 8),
  async (req, res, next) => {
    // Validation and database errors after Multer runs must not leave files behind.
    res.once('finish', () => {
      if (res.statusCode >= 400) cleanupUploadedFiles(req.files);
    });
    try {
      for (const file of req.files || []) await validateEvidenceFile(file);
      next();
    } catch (err) {
      next(err);
    }
  },
];

// Only published work and current site/committee artwork are public. Use the
// login cookie for private image and video requests, including byte ranges.
export async function guardReportEvidence(req, res, next) {
  const filename = req.path.slice(1);
  if (!/^[\w-]+\.[a-zA-Z0-9]+$/.test(filename)) return res.sendStatus(404);
  res.set('Cache-Control', 'private, no-store');
  const report = await ActivityReport.findOne({ 'evidence.filename': filename }).select('areaId status').lean();
  if (!report) {
    const url = `/uploads/${filename}`;
    if (await Area.exists({ $or: [{ logoUrl: url }, { coverImageUrl: url }] }) ||
        await EvaluationConfig.exists({ siteLogoUrl: url })) return next();
    return res.sendStatus(404);
  }
  if (report.areaId && report.status === 'approved') return next();
  await optionalAuth(req, res, () => {});
  if (!req.user) return res.sendStatus(404);
  if (await ActivityReport.exists({ _id: report._id, ...await visibleReports(req.user) })) return next();
  return res.sendStatus(404);
}

export const uploadLogo = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIME_MAP[file.mimetype]) {
      return cb(
        makeBadRequestError('Image must be a JPG, PNG, WebP, or GIF file (SVG is not permitted).')
      );
    }
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    if (rawExt && !IMAGE_MIME_MAP[file.mimetype].includes(rawExt)) {
      return cb(
        makeBadRequestError(`File extension "${rawExt}" does not match image type "${file.mimetype}".`)
      );
    }
    cb(null, true);
  },
});
