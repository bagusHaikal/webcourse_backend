process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { query } = require('../src/db');
const authService = require('../src/modules/auth/service');

const TEST_USER = {
  name: 'Wishlist Test User',
  email: 'wishlisttest@example.com',
  password: 'Password123!',
};

let accessToken = '';
let userId = '';
let courseId = '';

test.before(async () => {
  // Clean up and create test user
  await query(`DELETE FROM users WHERE email = $1`, [TEST_USER.email]);
  
  const user = await authService.createUser(TEST_USER);
  userId = user.id;
  
  // Login to get access token
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: TEST_USER.email, password: TEST_USER.password });
  
  accessToken = loginRes.body.data.accessToken;

  // Get a course ID
  const coursesRes = await request(app).get('/api/courses');
  courseId = coursesRes.body.data[0]?.id;
});

test.after(async () => {
  await query(`DELETE FROM users WHERE email = $1`, [TEST_USER.email]);
});

test('POST /api/wishlist - add course to wishlist', async () => {
  const res = await request(app)
    .post('/api/wishlist')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ courseId });
  
  assert.equal(res.status, 201);
  assert.ok(res.body.data);
  assert.equal(res.body.data.courseId, courseId);
});

test('POST /api/wishlist - add duplicate course (idempotent)', async () => {
  const res = await request(app)
    .post('/api/wishlist')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ courseId });
  
  assert.equal(res.status, 201);
  assert.ok(res.body.data);
  assert.equal(res.body.data.courseId, courseId);
});

test('POST /api/wishlist - invalid courseId', async () => {
  const res = await request(app)
    .post('/api/wishlist')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ courseId: 'invalid-uuid' });
  
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});

test('POST /api/wishlist - non-existent course', async () => {
  // Use a valid UUID v4 that doesn't exist in DB
  const fakeCourseId = '00000000-0000-4000-8000-000000000000';
  const res = await request(app)
    .post('/api/wishlist')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ courseId: fakeCourseId });
  
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'COURSE_NOT_FOUND');
});

test('POST /api/wishlist - without auth', async () => {
  const res = await request(app)
    .post('/api/wishlist')
    .send({ courseId });
  
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'UNAUTHORIZED');
});

test('GET /api/wishlist - get wishlist list', async () => {
  const res = await request(app)
    .get('/api/wishlist')
    .set('Authorization', `Bearer ${accessToken}`);
  
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
  assert.equal(res.body.meta, null);
  
  if (res.body.data.length > 0) {
    const item = res.body.data[0];
    assert.ok(item.courseId);
    assert.ok(item.title);
    assert.ok(typeof item.price === 'number');
    assert.ok(item.image === null || typeof item.image === 'string');
    assert.ok(item.addedAt);
  }
});

test('DELETE /api/wishlist/:courseId - remove from wishlist', async () => {
  const res = await request(app)
    .delete(`/api/wishlist/${courseId}`)
    .set('Authorization', `Bearer ${accessToken}`);
  
  assert.equal(res.status, 200);
  assert.ok(res.body.data);
  assert.ok(res.body.data.message);
});

test('DELETE /api/wishlist/:courseId - remove non-existent', async () => {
  const res = await request(app)
    .delete(`/api/wishlist/${courseId}`)
    .set('Authorization', `Bearer ${accessToken}`);
  
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'WISHLIST_ITEM_NOT_FOUND');
});

test('DELETE /api/wishlist/:courseId - invalid courseId', async () => {
  const res = await request(app)
    .delete('/api/wishlist/invalid-uuid')
    .set('Authorization', `Bearer ${accessToken}`);
  
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});