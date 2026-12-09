process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { query } = require('../src/db');
const authService = require('../src/modules/auth/service');

const TEST_USER = {
  name: 'Test User',
  email: 'test@example.com',
  password: 'Password123!',
};

async function cleanTestUser() {
  await query(`DELETE FROM users WHERE email = $1`, [TEST_USER.email]);
}

test.before(async () => {
  await cleanTestUser();
});

test.after(async () => {
  await cleanTestUser();
});

test('POST /api/auth/register - berhasil registrasi user baru', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send(TEST_USER);

  assert.equal(res.status, 201);
  assert.ok(res.body.data.user);
  assert.equal(res.body.data.user.email, TEST_USER.email);
  assert.equal(res.body.data.user.name, TEST_USER.name);
  assert.equal(res.body.data.user.role, 'student');
  assert.ok(!res.body.data.user.password_hash);
  assert.ok(res.headers['set-cookie']?.some(c => c.startsWith('refresh_token=')));
});

test('POST /api/auth/register - gagal email sudah terdaftar', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send(TEST_USER);

  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'EMAIL_EXISTS');
});

test('POST /api/auth/register - gagal validasi (password terlalu pendek)', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ ...TEST_USER, email: 'test2@example.com', password: 'short' });

  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});

test('POST /api/auth/login - berhasil login', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: TEST_USER.email, password: TEST_USER.password });

  assert.equal(res.status, 200);
  assert.ok(res.body.data.accessToken);
  assert.ok(res.body.data.user);
  assert.equal(res.body.data.user.email, TEST_USER.email);
  assert.ok(!res.body.data.user.password_hash);
  assert.ok(res.headers['set-cookie']?.some(c => c.startsWith('refresh_token=')));
});

test('POST /api/auth/login - gagal password salah', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: TEST_USER.email, password: 'WrongPassword123!' });

  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'INVALID_CREDENTIALS');
});

test('POST /api/auth/login - gagal user tidak aktif', async () => {
  await query(`UPDATE users SET is_active = FALSE WHERE email = $1`, [TEST_USER.email]);

  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: TEST_USER.email, password: TEST_USER.password });

  assert.equal(res.status, 403);
  assert.equal(res.body.error.code, 'ACCOUNT_DISABLED');

  await query(`UPDATE users SET is_active = TRUE WHERE email = $1`, [TEST_USER.email]);
});

test('POST /api/auth/refresh - berhasil refresh access token', async () => {
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: TEST_USER.email, password: TEST_USER.password });

  const refreshCookie = loginRes.headers['set-cookie'].find(c => c.startsWith('refresh_token='));
  assert.ok(refreshCookie);

  const res = await request(app)
    .post('/api/auth/refresh')
    .set('Cookie', refreshCookie);

  assert.equal(res.status, 200);
  assert.ok(res.body.data.accessToken);
  assert.ok(res.body.data.user);
  assert.ok(res.headers['set-cookie']?.some(c => c.startsWith('refresh_token=')));
});

test('POST /api/auth/refresh - gagal tanpa cookie', async () => {
  const res = await request(app)
    .post('/api/auth/refresh');

  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'REFRESH_TOKEN_MISSING');
});

test('POST /api/auth/logout - berhasil logout', async () => {
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: TEST_USER.email, password: TEST_USER.password });

  const refreshCookie = loginRes.headers['set-cookie'].find(c => c.startsWith('refresh_token='));

  const res = await request(app)
    .post('/api/auth/logout')
    .set('Cookie', refreshCookie);

  assert.equal(res.status, 200);
  assert.ok(res.headers['set-cookie']?.some(c => c.startsWith('refresh_token=;')));
});

test('GET /api/auth/profile - berhasil dengan access token', async () => {
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: TEST_USER.email, password: TEST_USER.password });

  const accessToken = loginRes.body.data.accessToken;

  const res = await request(app)
    .get('/api/auth/profile')
    .set('Authorization', `Bearer ${accessToken}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.data.email, TEST_USER.email);
  assert.ok(!res.body.data.password_hash);
});

test('GET /api/auth/profile - gagal tanpa token', async () => {
  const res = await request(app)
    .get('/api/auth/profile');

  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'UNAUTHORIZED');
});

test('GET /api/auth/profile - gagal token kedaluwarsa', async () => {
  const jwt = require('jsonwebtoken');
  const config = require('../src/config');
  const expiredToken = jwt.sign(
    { sub: 'fake-id', role: 'student' },
    config.jwt.accessSecret,
    { expiresIn: '-1s', issuer: 'webcourse', audience: 'webcourse-client' }
  );

  const res = await request(app)
    .get('/api/auth/profile')
    .set('Authorization', `Bearer ${expiredToken}`);

  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'TOKEN_EXPIRED');
});