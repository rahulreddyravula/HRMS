import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import env from './config/environment.js';
import errorHandler from './middleware/errorHandler.js';
import notFound from './middleware/notFound.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import sanitizeMongoQueries from './middleware/sanitize.js';
import {
  csrfOriginGuard,
  enforceJsonContentType,
  hppGuard,
  requestIdMiddleware,
} from './middleware/security.js';
import ApiError from './utils/ApiError.js';
import ApiResponse from './utils/ApiResponse.js';
import realtimeHub from './utils/realtimeHub.js';
import redisManager from './utils/redisClient.js';
import { isS3Configured } from './utils/s3Signer.js';

import authRoutes from './modules/auth/auth.routes.js';
import userRoutes from './modules/users/user.routes.js';
import employeeRoutes from './modules/employees/employee.routes.js';
import departmentRoutes from './modules/departments/department.routes.js';
import attendanceRoutes from './modules/attendance/attendance.routes.js';
import leaveRoutes from './modules/leaves/leave.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import notificationRoutes from './modules/notifications/notification.routes.js';
import reportRoutes from './modules/reports/report.routes.js';
import auditLogRoutes from './modules/audit/auditLog.routes.js';
import payrollRoutes from './modules/payroll/payroll.routes.js';
import performanceRoutes from './modules/performance/performance.routes.js';
import financeRoutes from './modules/finance/finance.routes.js';
import collaborationRoutes from './modules/collaboration/collaboration.routes.js';
import radarRoutes from './modules/radar/radar.routes.js';
import documentRoutes from './modules/documents/document.routes.js';
import shiftRoutes from './modules/shifts/shifts.routes.js';
import talentRoutes from './modules/talent/talent.routes.js';

const app = express();

app.disable('x-powered-by');
app.disable('etag');
app.set('trust proxy', 1);

app.use(requestIdMiddleware);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: true,
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    crossOriginResourcePolicy: { policy: 'same-site' },
    referrerPolicy: { policy: 'no-referrer' },
    frameguard: { action: 'deny' },
    hsts: env.isProduction
      ? { maxAge: 31536000, includeSubDomains: true, preload: true }
      : false,
  })
);

const corsMiddleware = cors({
  origin: (origin, callback) => {
    if (!origin || env.allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new ApiError(403, 'CORS policy blocked request from untrusted origin.'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
});

app.use((req, res, next) => {
  if (
    req.originalUrl?.startsWith('/api/v1/auth/sso/saml/acs') ||
    req.originalUrl?.startsWith('/api/v1/finance/webhooks/payment')
  ) {
    return next();
  }
  return corsMiddleware(req, res, next);
});

app.use(enforceJsonContentType);
app.use('/api/v1/documents', express.json({ limit: '4mb', strict: true }));
app.use(express.json({ limit: '100kb', strict: true }));
app.use('/api/v1/auth/sso/saml/acs', express.urlencoded({ extended: false, limit: '256kb', parameterLimit: 50 }));
app.use(express.urlencoded({ extended: false, limit: '50kb', parameterLimit: 50 }));
app.use(cookieParser());
app.use(hppGuard);
app.use(sanitizeMongoQueries);
app.use(csrfOriginGuard);

app.use('/api/v1', apiLimiter);

app.get('/api/v1/health', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  return ApiResponse.send(res, dbReady ? 200 : 503, 'PeopleHub API health status', {
    status: dbReady ? 'healthy' : 'degraded',
    database: dbReady ? 'connected' : 'disconnected',
    databaseName: mongoose.connection.name || null,
    redis: redisManager.getMetrics(),
    websocket: {
      activeClients: realtimeHub.clients.size,
      redisPubSub: realtimeHub.redisBound,
    },
    storageProvider: isS3Configured() ? 's3' : 'mongodb',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/employees', employeeRoutes);
app.use('/api/v1/departments', departmentRoutes);
app.use('/api/v1/attendance', attendanceRoutes);
app.use('/api/v1/leaves', leaveRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/audit-logs', auditLogRoutes);
app.use('/api/v1/payroll', payrollRoutes);
app.use('/api/v1/performance', performanceRoutes);
app.use('/api/v1/finance', financeRoutes);
app.use('/api/v1/collaboration', collaborationRoutes);
app.use('/api/v1/radar', radarRoutes);
app.use('/api/v1/documents', documentRoutes);
app.use('/api/v1/shifts', shiftRoutes);
app.use('/api/v1/talent', talentRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
