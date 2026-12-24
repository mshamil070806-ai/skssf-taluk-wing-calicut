export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(err, _req, res, _next) {
  if (err.code === 11000) {
    const fields = Object.keys(err.keyPattern || {}).join(', ');
    return res.status(409).json({
      error: `Duplicate record conflict${fields ? ` on (${fields})` : ''}. Update the existing record instead.`,
    });
  }
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({ error: messages[0] || 'Validation failed.', details: messages });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ error: `Invalid identifier for ${err.path}.` });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request payload.' });
  }
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Uploaded file exceeds the maximum allowed size limit.' });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ error: 'Too many files uploaded at once (max 8 files).' });
    }
    return res.status(400).json({ error: err.message || 'File upload failed.' });
  }

  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error('[API Error]', err);
  }
  return res.status(status).json({
    error: err.message || 'An unexpected server error occurred.',
  });
}
