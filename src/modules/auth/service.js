const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('crypto');
const config = require('../../config');
const { query } = require('../../db');
const { ApiError } = require('../../middleware/error');

const ACCESS_TTL = '15m';
const REFRESH_TTL_DAYS = 7;
const BCRYPT_COST = 12;

function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    config.jwt.accessSecret,
    { expiresIn: ACCESS_TTL, issuer: 'webcourse', audience: 'webcourse-client' }
  );
}

function signRefreshToken() {
  return randomUUID();
}

async function hashToken(token) {
  return bcrypt.hash(token, BCRYPT_COST);
}

async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

async function createUser({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, role, is_verified, is_active)
     VALUES ($1, $2, $3, 'student', FALSE, TRUE)
     RETURNING id, name, email, role, avatar_url, bio, is_verified, is_active, created_at`,
    [name, email, passwordHash]
  );
  return rows[0];
}

async function findUserByEmail(email) {
  const { rows } = await query(
    `SELECT id, name, email, password_hash, role, avatar_url, bio, is_verified, is_active, created_at
     FROM users WHERE email = $1`,
    [email]
  );
  return rows[0];
}

async function findUserById(id) {
  const { rows } = await query(
    `SELECT id, name, email, role, avatar_url, bio, is_verified, is_active, created_at
     FROM users WHERE id = $1`,
    [id]
  );
  return rows[0];
}

async function storeRefreshToken(userId, token, req) {
  const tokenHash = await hashToken(token);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
  const userAgent = req.get('user-agent') || null;
  const ipAddress = req.ip || null;

  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, user_agent, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, tokenHash, userAgent, ipAddress, expiresAt]
  );
}

async function findValidRefreshToken(plainToken) {
  const { rows } = await query(
    `SELECT rt.*, u.id as user_id, u.name, u.email, u.role, u.avatar_url, u.bio, u.is_verified, u.is_active
     FROM refresh_tokens rt
     JOIN users u ON u.id = rt.user_id
     WHERE rt.revoked_at IS NULL
       AND rt.expires_at > NOW()
       AND u.is_active = TRUE`,
  );
  
  for (const row of rows) {
    const match = await bcrypt.compare(plainToken, row.token_hash);
    if (match) {
      return row;
    }
  }
  return null;
}

async function revokeRefreshToken(tokenHash) {
  await query(
    `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1`,
    [tokenHash]
  );
}

async function revokeRefreshTokenByPlain(plainToken) {
  const { rows } = await query(
    `SELECT token_hash FROM refresh_tokens WHERE revoked_at IS NULL AND expires_at > NOW()`
  );
  for (const row of rows) {
    const match = await bcrypt.compare(plainToken, row.token_hash);
    if (match) {
      await query(
        `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1`,
        [row.token_hash]
      );
      return true;
    }
  }
  return false;
}

async function revokeAllUserRefreshTokens(userId) {
  await query(
    `UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId]
  );
}

async function rotateRefreshToken(oldTokenHash, userId, req) {
  await revokeRefreshToken(oldTokenHash);
  const newToken = signRefreshToken();
  await storeRefreshToken(userId, newToken, req);
  return newToken;
}

function setRefreshCookie(res, token) {
  const isProd = config.env === 'production';
  res.cookie('refresh_token', token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function clearRefreshCookie(res) {
  res.clearCookie('refresh_token', { path: '/', httpOnly: true, secure: config.env === 'production', sameSite: 'lax' });
}

function toSafeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatar_url: user.avatar_url,
    bio: user.bio,
    is_verified: user.is_verified,
    is_active: user.is_active,
    created_at: user.created_at,
  };
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  hashToken,
  verifyPassword,
  createUser,
  findUserByEmail,
  findUserById,
  storeRefreshToken,
  findValidRefreshToken,
  revokeRefreshToken,
  revokeRefreshTokenByPlain,
  revokeAllUserRefreshTokens,
  rotateRefreshToken,
  setRefreshCookie,
  clearRefreshCookie,
  toSafeUser,
  ACCESS_TTL,
  REFRESH_TTL_DAYS,
};