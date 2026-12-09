const { Pool } = require('pg');
const config = require('./config');

// ponytail: pool tunggal untuk seluruh proses. Tambah `max` bila koneksi habis
// saat load test; default 10 cukup untuk satu instance.
const pool = new Pool({ connectionString: config.databaseUrl });

pool.on('error', (err) => {
  console.error('[db] idle client error', err.message);
});

async function query(text, params) {
  return pool.query(text, params);
}

async function health() {
  try {
    await pool.query('SELECT 1');
    return 'ok';
  } catch {
    return 'down';
  }
}

module.exports = { pool, query, health };
