process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { query } = require('../src/db');
const authService = require('../src/modules/auth/service');

const TEST_USER = {
  name: 'Cart Test User',
  email: 'carttest@example.com',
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

test('POST /api/cart - add course to cart', async () => {
  const res = await request(app)
    .post('/api/cart')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ courseId });
  
  assert.equal(res.status, 201);
  assert.ok(res.body.data);
  assert.equal(res.body.data.courseId, courseId);
});

test('POST /api/cart - add duplicate course (idempotent)', async () => {
  const res = await request(app)
    .post('/api/cart')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ courseId });
  
  assert.equal(res.status, 201);
  assert.ok(res.body.data);
  assert.equal(res.body.data.courseId, courseId);
});

test('POST /api/cart - invalid courseId', async () => {
  const res = await request(app)
    .post('/api/cart')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ courseId: 'invalid-uuid' });
  
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});

test('POST /api/cart - non-existent course', async () => {
  // Use a valid UUID v4 that doesn't exist in DB
  const fakeCourseId = '00000000-0000-4000-8000-000000000000';
  const res = await request(app)
    .post('/api/cart')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ courseId: fakeCourseId });
  
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'COURSE_NOT_FOUND');
});

test('POST /api/cart - without auth', async () => {
  const res = await request(app)
    .post('/api/cart')
    .send({ courseId });
  
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'UNAUTHORIZED');
});

test('GET /api/cart - get cart list', async () => {
  const res = await request(app)
    .get('/api/cart')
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

test('DELETE /api/cart/:courseId - remove from cart', async () => {
  const res = await request(app)
    .delete(`/api/cart/${courseId}`)
    .set('Authorization', `Bearer ${accessToken}`);
  
  assert.equal(res.status, 200);
  assert.ok(res.body.data);
  assert.ok(res.body.data.message);
});

test('DELETE /api/cart/:courseId - remove non-existent', async () => {
  const res = await request(app)
    .delete(`/api/cart/${courseId}`)
    .set('Authorization', `Bearer ${accessToken}`);
  
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'CART_ITEM_NOT_FOUND');
});

test('DELETE /api/cart/:courseId - invalid courseId', async () => {
  const res = await request(app)
    .delete('/api/cart/invalid-uuid')
    .set('Authorization', `Bearer ${accessToken}`);
  
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});