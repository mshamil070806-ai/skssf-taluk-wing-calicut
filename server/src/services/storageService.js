import path from 'path';
import { env } from '../config/env.js';
import { getMediaType } from '../middleware/upload.js';

/**
 * Storage adapter supporting local disk storage out-of-the-box,
 * cleanly extensible for AWS S3 or Cloudinary when cloud credentials are configured.
 */
export function buildEvidenceRecords(files = [], captions = []) {
  return (files || []).map((file, idx) => ({
    filename: file.filename,
    originalName: path.basename(file.originalname || file.filename),
    mimeType: file.mimetype,
    size: file.size,
    url: `/uploads/${file.filename}`,
    mediaType: getMediaType(file.mimetype),
    caption: Array.isArray(captions)
      ? String(captions[idx] || '')
      : typeof captions === 'string' && idx === 0
        ? captions
        : '',
    driver: env.storageDriver,
  }));
}
