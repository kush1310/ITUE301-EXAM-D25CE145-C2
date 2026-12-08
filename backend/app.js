const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const requestLogger = require('./middleware/requestLogger');
const notFoundHandler = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const authRouter = require('./routes/authRoutes');
const hubRouter = require('./routes/hubRoutes');
const parcelRouter = require('./routes/parcelRoutes');
const adminRouter = require('./routes/adminRoutes');

/**
 * createExpressApp
 *
 * Constructs and configures the SwiftParcel Express application following the
 * strict middleware pipeline order: requestLogger -> security & CORS ->
 * express.json -> versioned /api/v1 routers -> 404 handler -> global error handler.
 *
 * @returns {import('express').Express} - Configured Express application instance.
 */
function createExpressApp() {
  const app = express();
  const allowedOrigin = process.env.FRONTEND_URL || 'http://localhost:5173';

  app.use(requestLogger);
  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigin,
      methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      exposedHeaders: ['X-Cache'],
    })
  );
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/hubs', hubRouter);
  app.use('/api/v1/parcels', parcelRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createExpressApp };
