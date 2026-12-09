process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');

test('GET /api mengembalikan identitas service', async () => {
  const res = await request(app).get('/api');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.name, 'webcourse_backend');
});

test('route tak dikenal memakai envelope error', async () => {
  const res = await request(app).get('/tidak-ada');
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'NOT_FOUND');
  assert.ok(Array.isArray(res.body.error.details));
});

test('GET /health melaporkan status db', async () => {
  const res = await request(app).get('/health');
  assert.ok([200, 503].includes(res.status));
  assert.equal(res.body.status, res.status === 200 ? 'ok' : 'degraded');
  assert.ok(['ok', 'down'].includes(res.body.db));
});
