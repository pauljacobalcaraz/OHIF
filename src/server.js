'use strict';

require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const swaggerUi   = require('swagger-ui-express');
const swaggerSpec = require('./swagger');

const { connectDB } = require('./db/connection');
const authRouter         = require('./routes/auth');
const stateRouter        = require('./routes/state');
const measurementsRouter = require('./routes/measurements');

// ── App setup ────────────────────────────────────────────────────────────────

const app = express();

app.use(helmet());

const allowedOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '1mb' }));

// ── Rate limiting ────────────────────────────────────────────────────────────

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later' },
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});

// ── Routes ───────────────────────────────────────────────────────────────────

app.use('/api/auth',         authLimiter, authRouter);
app.use('/api/state',        apiLimiter,  stateRouter);
app.use('/api/measurements', apiLimiter,  measurementsRouter);

// ── Swagger UI ───────────────────────────────────────────────────────────────
app.use(
  '/api/docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'OHIF Dental Viewer API',
    swaggerOptions: {
      persistAuthorization: true,   // keeps the Bearer token between page reloads
      displayRequestDuration: true,
      filter: true,
    },
  })
);

// Raw OpenAPI JSON (useful for import into Postman / Insomnia)
app.get('/api/docs.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

app.use((err, _req, res, _next) => {
  if (err.message?.startsWith('CORS:')) return res.status(403).json({ error: err.message });
  console.error('[server error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ── Start ────────────────────────────────────────────────────────────────────

const PORT = parseInt(process.env.PORT ?? '3001', 10);

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`✓ viewer-backend running on http://localhost:${PORT}`);
      console.log(`  Swagger UI  → http://localhost:${PORT}/api/docs`);
      console.log(`  OpenAPI JSON→ http://localhost:${PORT}/api/docs.json`);
      console.log(`  CORS origins: ${allowedOrigins.join(', ')}`);
    });
  })
  .catch(err => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });

module.exports = app;
