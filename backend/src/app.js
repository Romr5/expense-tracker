const express = require('express');
const cors = require('cors');
const { EXPENSE_CATEGORIES, HttpError } = require('./utils/constants');
const { createDatabase, seedDemoData } = require('./db/database');
const { createAuthMiddleware } = require('./middleware/auth');
const { createAuthRouter } = require('./routes/auth');
const { createExpensesRouter } = require('./routes/expenses');
const { createBudgetRouter } = require('./routes/budget');

function createApp(options = {}) {
  const db = options.db || createDatabase(options.dbPath);
  if (options.seedDemo !== false) {
    seedDemoData(db);
  }

  const app = express();
  const requireAuth = createAuthMiddleware(db);

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/categories', (req, res) => {
    res.status(200).json({ categories: EXPENSE_CATEGORIES });
  });

  app.use('/api/auth', createAuthRouter(db, requireAuth));
  app.use('/api/expenses', requireAuth, createExpensesRouter(db));
  app.use('/api/budget', requireAuth, createBudgetRouter(db));

  // Handle unknown API endpoints
  app.use('/api/*', (req, res, next) => {
    next(new HttpError(404, `Endpoint not found: ${req.method} ${req.originalUrl}`));
  });

  // Centralized error handler
  app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'Malformed JSON request body.' });
    }

    const statusCode = err.statusCode || 500;
    const payload = {
      error: statusCode >= 500 ? 'Internal server error.' : err.message,
    };

    if (err.details) {
      payload.details = err.details;
    }

    if (statusCode >= 500) {
      console.error('[Server Error]', err);
    }

    return res.status(statusCode).json(payload);
  });

  return { app, db };
}

module.exports = {
  createApp,
};

