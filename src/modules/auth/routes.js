const express = require('express');
const router = express.Router();
const { validate } = require('../../middleware/validate');
const {
  registerSchema,
  loginSchema,
  refreshSchema,
  logoutSchema,
} = require('./schema');
const authService = require('./service');
const { ApiError } = require('../../middleware/error');
const { requireAuth } = require('../../middleware/auth');

router.post(
  '/register',
  validate(registerSchema),
  async (req, res, next) => {
    try {
      const { name, email, password } = req.body;

      const existing = await authService.findUserByEmail(email);
      if (existing) {
        throw new ApiError(409, 'EMAIL_EXISTS', 'Email sudah terdaftar');
      }

      const user = await authService.createUser({ name, email, password });

      const refreshToken = authService.signRefreshToken();
      await authService.storeRefreshToken(user.id, refreshToken, req);
      authService.setRefreshCookie(res, refreshToken);

      res.status(201).json({
        data: { user: authService.toSafeUser(user) },
        meta: { message: 'Registrasi berhasil. Silakan login.' },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/login',
  validate(loginSchema),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      const user = await authService.findUserByEmail(email);
      if (!user) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email atau password salah');
      }

      if (!user.is_active) {
        throw new ApiError(403, 'ACCOUNT_DISABLED', 'Akun dinonaktifkan');
      }

      const valid = await authService.verifyPassword(password, user.password_hash);
      if (!valid) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email atau password salah');
      }

      const accessToken = authService.signAccessToken(user);
      const refreshToken = authService.signRefreshToken();
      await authService.storeRefreshToken(user.id, refreshToken, req);
      authService.setRefreshCookie(res, refreshToken);

      res.json({
        data: { accessToken, user: authService.toSafeUser(user) },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/refresh',
  validate(refreshSchema),
  async (req, res, next) => {
    try {
      const refreshToken = req.cookies?.refresh_token;
      if (!refreshToken) {
        throw new ApiError(401, 'REFRESH_TOKEN_MISSING', 'Refresh token tidak ditemukan');
      }

      const record = await authService.findValidRefreshToken(refreshToken);
      if (!record) {
        throw new ApiError(401, 'REFRESH_TOKEN_INVALID', 'Refresh token tidak valid atau kedaluwarsa');
      }

      const tokenHash = await authService.hashToken(refreshToken);
      const newAccessToken = authService.signAccessToken(record);
      const newRefreshToken = await authService.rotateRefreshToken(tokenHash, record.user_id, req);
      authService.setRefreshCookie(res, newRefreshToken);

      res.json({
        data: { accessToken: newAccessToken, user: authService.toSafeUser(record) },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/logout',
  validate(logoutSchema),
  async (req, res, next) => {
    try {
      const refreshToken = req.cookies?.refresh_token;
      if (refreshToken) {
        await authService.revokeRefreshTokenByPlain(refreshToken);
      }
      authService.clearRefreshCookie(res);
      res.json({ data: { message: 'Logout berhasil' } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/profile',
  requireAuth,
  async (req, res, next) => {
    try {
      const user = await authService.findUserById(req.user.id);
      if (!user) {
        throw new ApiError(404, 'USER_NOT_FOUND', 'User tidak ditemukan');
      }
      res.json({ data: authService.toSafeUser(user) });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;