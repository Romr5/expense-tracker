const express = require('express');
const { HttpError } = require('../utils/constants');
const { validateBudgetPayload } = require('../middleware/validate');
const { getBudgetStatus } = require('../utils/budgetHelper');

function createBudgetRouter(db) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const status = getBudgetStatus(db, req.user.id, req.user.monthlyBudget);
    return res.status(200).json(status);
  });

  router.put('/', (req, res, next) => {
    const validation = validateBudgetPayload(req.body);
    if (!validation.isValid) {
      return next(new HttpError(400, 'Invalid monthly budget.', validation.errors));
    }

    const { monthlyBudget, categoryBudgets } = validation.data;

    const saveTransaction = db.transaction(() => {
      db.prepare('UPDATE users SET monthly_budget = ? WHERE id = ?').run(monthlyBudget, req.user.id);

      if (categoryBudgets) {
        const upsertStmt = db.prepare(`
          INSERT INTO category_budgets (user_id, category, monthly_limit)
          VALUES (?, ?, ?)
          ON CONFLICT(user_id, category) DO UPDATE SET monthly_limit = excluded.monthly_limit
        `);
        for (const [category, limit] of Object.entries(categoryBudgets)) {
          upsertStmt.run(req.user.id, category, limit);
        }
      }
    });

    saveTransaction();

    const status = getBudgetStatus(db, req.user.id, monthlyBudget);
    return res.status(200).json(status);
  });

  return router;
}

module.exports = {
  createBudgetRouter,
};
