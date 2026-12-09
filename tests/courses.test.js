process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { query } = require('../src/db');
const authService = require('../src/modules/auth/service');

const TEST_USER = {
  name: 'Course Test User',
  email: 'coursetest@example.com',
  password: 'Password123!',
};

let accessToken = '';
let userId = '';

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
});

test.after(async () => {
  await query(`DELETE FROM users WHERE email = $1`, [TEST_USER.email]);
});

test('GET /api/courses - list courses publik', async () => {
  const res = await request(app).get('/api/courses');
  
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
  assert.ok(res.body.meta);
  assert.ok(res.body.meta.page >= 1);
  assert.ok(res.body.meta.limit > 0);
  assert.ok(res.body.meta.total >= 0);
  
  // Check structure matches frontend expectation
  if (res.body.data.length > 0) {
    const course = res.body.data[0];
    assert.ok(course.id);
    assert.ok(course.slug);
    assert.ok(course.title);
    assert.ok(course.desc);
    assert.ok(['Technical', 'Non Technical'].includes(course.category));
    assert.ok(['Satuan', 'Paketan'].includes(course.type));
    assert.ok(typeof course.priceOriginal === 'number');
    assert.ok(typeof course.priceDiscount === 'number');
    assert.ok(typeof course.price === 'number');
    assert.ok(typeof course.lessons === 'number');
    assert.ok(course.image === null || typeof course.image === 'string');
  }
});

test('GET /api/courses - filter by category', async () => {
  const res = await request(app).get('/api/courses?category=Technical');
  
  assert.equal(res.status, 200);
  for (const course of res.body.data) {
    assert.equal(course.category, 'Technical');
  }
});

test('GET /api/courses - search', async () => {
  const res = await request(app).get('/api/courses?search=portfolio');
  
  assert.equal(res.status, 200);
  for (const course of res.body.data) {
    const matches = course.title.toLowerCase().includes('portfolio') ||
                    course.desc.toLowerCase().includes('portfolio');
    assert.ok(matches, `Course "${course.title}" should match search`);
  }
});

test('GET /api/courses - pagination', async () => {
  const res = await request(app).get('/api/courses?page=1&limit=2');
  
  assert.equal(res.status, 200);
  assert.equal(res.body.meta.page, 1);
  assert.equal(res.body.meta.limit, 2);
  assert.ok(res.body.data.length <= 2);
});

test('GET /api/courses/:slug - detail kursus', async () => {
  const res = await request(app).get('/api/courses/professional-portfolio');
  
  assert.equal(res.status, 200);
  assert.ok(res.body.data);
  
  const course = res.body.data;
  assert.equal(course.slug, 'professional-portfolio');
  assert.ok(course.id);
  assert.ok(course.title);
  assert.ok(course.desc);
  assert.ok(course.category);
  assert.ok(course.type);
  assert.ok(typeof course.priceOriginal === 'number');
  assert.ok(typeof course.priceDiscount === 'number');
  assert.ok(typeof course.price === 'number');
  assert.ok(typeof course.lessons === 'number');
  assert.ok(course.image === null || typeof course.image === 'string');
  assert.ok(course.instructor);
  assert.ok(course.overview);
  assert.ok(course.learnings);
  assert.ok(course.meta);
  assert.ok(course.curriculum);
  assert.ok(course.curriculumSummary);
  assert.ok(typeof course.canAccess === 'boolean');
  assert.ok(typeof course.isEnrolled === 'boolean');
});

test('GET /api/courses/:slug - 404 untuk slug tidak ada', async () => {
  const res = await request(app).get('/api/courses/tidak-ada-slug-ini');
  
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'COURSE_NOT_FOUND');
});

test('GET /api/courses/:slug/curriculum - butuh auth', async () => {
  const res = await request(app).get('/api/courses/some-id/curriculum');
  
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'UNAUTHORIZED');
});

test('GET /api/courses/:slug/curriculum - 403 tanpa enrollment', async () => {
  // Get a course ID first
  const coursesRes = await request(app).get('/api/courses');
  const courseId = coursesRes.body.data[0]?.id;
  
  if (courseId) {
    const res = await request(app)
      .get(`/api/courses/${courseId}/curriculum`)
      .set('Authorization', `Bearer ${accessToken}`);
    
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'NOT_ENROLLED');
  }
});