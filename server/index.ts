import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase, db } from './db.js';
import { authMiddleware } from './middleware/auth.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { authRouter } from './routes/authRoutes.js';
import { hospitalRouter } from './routes/hospitalRoutes.js';
import { staffRouter } from './routes/staffRoutes.js';
import { doctorRouter } from './routes/doctorRoutes.js';
import { patientRouter } from './routes/patientRoutes.js';
import { queueRouter } from './routes/queueRoutes.js';
import { recordRouter } from './routes/recordRoutes.js';
import { consultationRouter } from './routes/consultationRoutes.js';
import { catalogRouter } from './routes/catalogRoutes.js';
import { emergencyServicesRouter } from './routes/emergencyServicesRoutes.js';
import { adminUsersRouter } from './routes/adminUsersRoutes.js';
import { aiRouter } from './routes/aiRoutes.js';
import { referenceRouter } from './routes/referenceRoutes.js';
import { initWebSocketServer } from './ws.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize SQLite Schema
initDatabase();

export const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(authMiddleware);

// Request Logger
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (req.path.startsWith('/api') && req.path !== '/api/auth/me') {
      console.log(`[HTTP] ${req.method} ${req.path} ${res.statusCode} (${duration}ms)`);
    }
  });
  next();
});

// Static Uploads Serving
const uploadsDir = path.join(__dirname, 'uploads');
app.use('/api/uploads', express.static(uploadsDir));

// Rate limiting for main endpoints (returns HTTP 429 when exceeded)
const generalApiLimiter = createRateLimiter({ windowMs: 60_000, max: 240, message: 'Too many API requests. Please slow down.' });
const authLimiter = createRateLimiter({ windowMs: 60_000, max: 60, message: 'Too many authentication attempts. Please try again shortly.' });
const aiLimiter = createRateLimiter({ windowMs: 60_000, max: 30, message: 'Too many AI requests. Please wait a minute and retry.' });
const emergencyLimiter = createRateLimiter({ windowMs: 60_000, max: 60, message: 'Too many emergency lookup requests. Please wait a moment.' });

app.use('/api', generalApiLimiter);
app.use('/api/auth', authLimiter);
app.use('/api/ai', aiLimiter);
app.use('/api/patients/emergency', emergencyLimiter);
app.use('/api/patients/lookup', emergencyLimiter);

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/hospitals', hospitalRouter);
app.use('/api/staff', staffRouter);
app.use('/api/doctors', doctorRouter);
app.use('/api/patients', patientRouter);
app.use('/api/queue', queueRouter);
app.use('/api/records', recordRouter);
app.use('/api/consultations', consultationRouter);
app.use('/api/catalog', catalogRouter);
app.use('/api/admin/users', adminUsersRouter);
app.use('/api/ai', aiRouter);
app.use('/api/reference', referenceRouter);
app.use('/api', emergencyServicesRouter);

// Health Check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    platform: 'Sushriq Local',
    database: 'SQLite (better-sqlite3)',
    timestamp: new Date().toISOString(),
  });
});

// 404 Handler for API
app.use('/api/*', (req, res) => {
  res.status(404).json({
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `The endpoint ${req.method} ${req.originalUrl} does not exist.`,
    },
  });
});

// Global Error Handler (never crashes the app or leaks stack traces in production)
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[SERVER ERROR]:', err?.code || err?.name || 'Error', err?.message || 'Unexpected error');
  res.status(err?.status || 500).json({
    error: {
      code: err?.code || 'INTERNAL_SERVER_ERROR',
      message:
        process.env.NODE_ENV === 'production' && (!err?.status || err.status >= 500)
          ? 'An unexpected internal server error occurred.'
          : err?.message || 'An unexpected internal server error occurred.',
    },
  });
});

// Create HTTP and WebSocket Server
export const server = http.createServer(app);
initWebSocketServer(server);

if (process.env.NODE_ENV !== 'test' && !process.argv[1]?.includes('smoke')) {
  server.listen(PORT, () => {
    console.log(`\x1b[32m✔ Sushriq Local Backend active at http://localhost:${PORT}\x1b[0m`);
    console.log(`\x1b[34m✔ WebSockets mounted at ws://localhost:${PORT}/ws\x1b[0m`);
  });
}

// Graceful Shutdown
const shutdown = () => {
  console.log('\nShutting down Sushriq local server...');
  server.close(() => {
    try {
      db.close();
      console.log('Database connection closed cleanly.');
    } catch {
      // ignore
    }
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
