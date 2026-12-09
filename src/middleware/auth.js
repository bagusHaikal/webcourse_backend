const jwt = require('jsonwebtoken');
const config = require('../config');
const { query } = require('../db');
const { ApiError } = require('./error');

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Access token diperlukan');
    }

    const token = authHeader.slice(7);
    let payload;
    try {
      payload = jwt.verify(token, config.jwt.accessSecret, {
        issuer: 'webcourse',
        audience: 'webcourse-client',
      });
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        throw new ApiError(401, 'TOKEN_EXPIRED', 'Access token kedaluwarsa');
      }
      throw new ApiError(401, 'TOKEN_INVALID', 'Access token tidak valid');
    }

    const { rows } = await query(
      `SELECT id, name, email, role, avatar_url, bio, is_verified, is_active
       FROM users WHERE id = $1 AND is_active = TRUE`,
      [payload.sub]
    );

    if (rows.length === 0) {
      throw new ApiError(401, 'USER_NOT_FOUND', 'User tidak ditemukan atau tidak aktif');
    }

    req.user = rows[0];
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'FORBIDDEN', 'Akses ditolak: role tidak mencukupi'));
    }
    next();
  };
}

async function requireEnrollment(req, res, next) {
  try {
    if (!req.user) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan');
    }
    const courseId = req.params.courseId || req.body.courseId;
    if (!courseId) {
      throw new ApiError(400, 'BAD_REQUEST', 'courseId diperlukan');
    }

    const { rows } = await query(
      `SELECT 1 FROM enrollments WHERE user_id = $1 AND course_id = $2 AND status = 'active'`,
      [req.user.id, courseId]
    );

    if (rows.length === 0 && req.user.role !== 'instructor' && req.user.role !== 'admin') {
      throw new ApiError(403, 'NOT_ENROLLED', 'Anda tidak terdaftar di kursus ini');
    }
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { requireAuth, requireRole, requireEnrollment };