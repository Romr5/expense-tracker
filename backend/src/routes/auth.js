const express = require('express');
const { hashPassword, verifyPassword, signToken, verifyToken } = require('../utils/security');
const { HttpError } = require('../utils/constants');

function serializeUser(userRow) {
  return {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    monthlyBudget: Number(userRow.monthly_budget || 0),
  };
}

function createAuthRouter(db, requireAuth) {
  const router = express.Router();

  router.post('/register', (req, res, next) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    const errors = {};
    if (!name) errors.name = 'Name is required.';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'A valid email address is required.';
    }
    if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters long.';
    }

    if (Object.keys(errors).length > 0) {
      return next(new HttpError(400, 'Validation failed.', errors));
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return next(new HttpError(409, 'An account with this email already exists.'));
    }

    const passwordHash = hashPassword(password);
    const result = db
      .prepare('INSERT INTO users (name, email, password_hash, monthly_budget) VALUES (?, ?, ?, ?)')
      .run(name, email, passwordHash, 0);

    const createdUser = db
      .prepare('SELECT id, name, email, monthly_budget FROM users WHERE id = ?')
      .get(result.lastInsertRowid);

    const token = signToken({ sub: createdUser.id, email: createdUser.email });
    return res.status(201).json({
      token,
      user: serializeUser(createdUser),
    });
  });

  router.post('/login', (req, res, next) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return next(new HttpError(400, 'Email and password are required.'));
    }

    const user = db
      .prepare('SELECT id, name, email, password_hash, monthly_budget FROM users WHERE email = ?')
      .get(email);

    if (!user || !verifyPassword(password, user.password_hash)) {
      return next(new HttpError(401, 'Invalid email or password.'));
    }

    const token = signToken({ sub: user.id, email: user.email });
    return res.status(200).json({
      token,
      user: serializeUser(user),
    });
  });

  router.post('/logout', (req, res) => {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const decoded = verifyToken(authHeader.slice(7).trim());
      if (decoded && decoded.jti && decoded.exp) {
        const now = Math.floor(Date.now() / 1000);
        db.prepare('DELETE FROM revoked_tokens WHERE expires_at < ?').run(now);
        db.prepare('INSERT OR IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)').run(
          decoded.jti,
          decoded.exp
        );
      }
    }
    return res.status(200).json({ message: 'Logged out successfully.' });
  });

  router.get('/me', requireAuth, (req, res) => {
    return res.status(200).json({ user: req.user });
  });

  return router;
}

module.exports = {
  createAuthRouter,
};

