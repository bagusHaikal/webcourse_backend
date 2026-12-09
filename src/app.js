const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const pinoHttp = require('pino-http');
const config = require('./config');
const db = require('./db');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

app.use(helmet());
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
if (!config.isProd && !config.isTest) app.use(pinoHttp());

app.get('/health', async (req, res) => {
  const database = await db.health();
  const ok = database === 'ok';
  res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'degraded', db: database });
});

app.use('/api', require('./routes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
