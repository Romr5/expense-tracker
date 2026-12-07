const { verifyToken } = require('../utils/security');
const { HttpError } = require('../utils/constants');

function createAuthMiddleware(db) {
  return function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(new HttpError(401, 'Authentication required. Please log in.'));
    }

    const token = authHeader.slice(7).trim();
    const decoded = verifyToken(token);
    if (!decoded || !decoded.sub) {
      return next(new HttpError(401, 'Invalid or expired session token.'));
    }

    if (decoded.jti) {
      const revoked = db
        .prepare('SELECT 1 FROM revoked_tokens WHERE jti = ?')
        .get(decoded.jti);
      if (revoked) {
        return next(new HttpError(401, 'Session has been logged out. Please sign in again.'));
      }
    }

    const user = db
      .prepare('SELECT id, name, email, monthly_budget FROM users WHERE id = ?')
      .get(decoded.sub);

    if (!user) {
      return next(new HttpError(401, 'User account not found.'));
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      monthlyBudget: user.monthly_budget,
    };
    req.auth = {
      jti: decoded.jti || null,
      exp: decoded.exp || null,
    };

    return next();
  };
}

module.exports = {
  createAuthMiddleware,
};

