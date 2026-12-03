const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const AppError = require('./utils/AppError');
const errorHandler = require('./middlewares/errorHandler');
const notFound = require('./middlewares/notFound');
const { success } = require('./utils/response');
const authRoutes = require('./routes/auth');
const deviceRoutes = require('./routes/devices');
const sessionRoutes = require('./routes/sessions');
const allowlistRoutes = require('./routes/allowlist');
const scheduleRoutes = require('./routes/schedules');
const insightsRoutes = require('./routes/insights');
const adminRoutes = require('./routes/admin');
const downloadRoutes = require('./routes/downloads');

const app = express();
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new AppError(403, 'CORS_ORIGIN_DENIED', 'This origin is not allowed'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type'],
}));
app.use(express.json({ limit: '1mb' }));

app.get('/health', (req, res, next) => {
  const ready = mongoose.connection.readyState === 1;
  if (!ready) return next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database unavailable'));
  return success(res, { database: 'connected' }, 'Service healthy');
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/devices', deviceRoutes);
app.use('/api/v1/sessions', sessionRoutes);
app.use('/api/v1/allowlist', allowlistRoutes);
app.use('/api/v1/schedules', scheduleRoutes);
app.use('/api/v1/insights', insightsRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/downloads', downloadRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
