const { ZodError } = require('zod');
const { ApiError } = require('./error');

function validate(schema) {
  return (req, res, next) => {
    try {
      const data = {};
      if (schema.shape?.body) data.body = req.body;
      if (schema.shape?.query) data.query = req.query;
      if (schema.shape?.params) data.params = req.params;
      if (schema.shape?.cookies) data.cookies = req.cookies;

      const parsed = schema.parse(data);

      if (schema.shape?.body) req.body = parsed.body;
      if (schema.shape?.query) req.query = parsed.query;
      if (schema.shape?.params) req.params = parsed.params;
      if (schema.shape?.cookies) req.cookies = parsed.cookies;

      next();
    } catch (err) {
      if (err instanceof ZodError || err?.constructor?.name === 'ZodError') {
        const issues = err.errors || err.issues || [];
        const details = issues.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return next(new ApiError(400, 'VALIDATION_ERROR', 'Validasi gagal', details));
      }
      next(err);
    }
  };
}

module.exports = { validate };