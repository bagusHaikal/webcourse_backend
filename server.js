const app = require('./src/app');
const config = require('./src/config');
const { pool } = require('./src/db');

const server = app.listen(config.port, () => {
  console.log(`[server] http://localhost:${config.port} (${config.env})`);
});

async function shutdown(signal) {
  console.log(`[server] ${signal} diterima, menutup...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
