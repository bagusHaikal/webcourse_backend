// Envelope error tunggal: { error: { code, message, details } }
// Semua route melempar `ApiError`; error tak terduga jadi 500 tanpa bocor stack.
class ApiError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function notFound(req, res) {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.originalUrl} tidak ada`, details: [] },
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
  }

  if (err && err.code === '23505') {
    return res.status(409).json({
      error: { code: 'CONFLICT', message: 'Data sudah ada', details: [] },
    });
  }

  req.log?.error?.(err);
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server', details: [] },
  });
}

module.exports = { ApiError, notFound, errorHandler };
