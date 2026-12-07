const express = require('express');
const { EXPENSE_CATEGORIES, HttpError } = require('../utils/constants');
const { isValidDateString, validateExpensePayload } = require('../middleware/validate');
const { getBudgetStatus, getYearMonth } = require('../utils/budgetHelper');

function buildFilterClause(userId, query) {
  const conditions = ['user_id = ?'];
  const params = [userId];

  const { category, startDate, endDate, search } = query;

  if (category && category !== 'All') {
    if (!EXPENSE_CATEGORIES.includes(category)) {
      throw new HttpError(400, `Invalid category filter. Allowed: ${EXPENSE_CATEGORIES.join(', ')}.`);
    }
    conditions.push('category = ?');
    params.push(category);
  }

  if (startDate) {
    if (!isValidDateString(startDate)) {
      throw new HttpError(400, 'startDate must be a valid date in YYYY-MM-DD format.');
    }
    conditions.push('date >= ?');
    params.push(startDate);
  }

  if (endDate) {
    if (!isValidDateString(endDate)) {
      throw new HttpError(400, 'endDate must be a valid date in YYYY-MM-DD format.');
    }
    conditions.push('date <= ?');
    params.push(endDate);
  }

  if (startDate && endDate && startDate > endDate) {
    throw new HttpError(400, 'startDate cannot be later than endDate.');
  }

  if (typeof search === 'string' && search.trim() !== '') {
    conditions.push('LOWER(title) LIKE LOWER(?)');
    params.push(`%${search.trim()}%`);
  }

  return {
    whereSql: conditions.join(' AND '),
    params,
  };
}

function escapeCsvCell(value) {
  const text = String(value ?? '');
  // Neutralize spreadsheet formula injection and wrap values containing delimiters/quotes/newlines
  const safeText = /^[=+\-@]/.test(text) ? `'${text}` : text;
  if (/[",\r\n]/.test(safeText)) {
    return `"${safeText.replace(/"/g, '""')}"`;
  }
  return safeText;
}

function parseExpenseId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'Invalid expense ID.');
  }
  return id;
}

function createExpensesRouter(db) {
  const router = express.Router();

  // GET /api/expenses/summary
  router.get('/summary', (req, res, next) => {
    try {
      const userId = req.user.id;
      const now = new Date();
      const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      const overallRow = db
        .prepare('SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM expenses WHERE user_id = ?')
        .get(userId);

      const monthRow = db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM expenses WHERE user_id = ? AND substr(date, 1, 7) = ?"
        )
        .get(userId, currentMonth);

      const { whereSql, params } = buildFilterClause(userId, req.query);
      const filteredRow = db
        .prepare(`SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM expenses WHERE ${whereSql}`)
        .get(...params);

      const rawBreakdown = db
        .prepare(
          `SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
           FROM expenses
           WHERE ${whereSql}
           GROUP BY category`
        )
        .all(...params);

      const breakdownMap = new Map(
        rawBreakdown.map((row) => [
          row.category,
          { total: Math.round(row.total * 100) / 100, count: row.count },
        ])
      );

      const filteredTotal = Math.round(filteredRow.total * 100) / 100;
      const categoryBreakdown = EXPENSE_CATEGORIES.map((category) => {
        const entry = breakdownMap.get(category) || { total: 0, count: 0 };
        const percentage = filteredTotal > 0 ? Math.round((entry.total / filteredTotal) * 1000) / 10 : 0;
        return {
          category,
          total: entry.total,
          count: entry.count,
          percentage,
        };
      });

      const budgetStatus = getBudgetStatus(db, userId, req.user.monthlyBudget, now);

      return res.status(200).json({
        totalSpent: Math.round(overallRow.total * 100) / 100,
        totalCount: overallRow.count,
        currentMonth,
        currentMonthTotal: budgetStatus.currentMonthTotal,
        currentMonthCount: monthRow.count,
        filteredTotal,
        filteredCount: filteredRow.count,
        monthlyBudget: budgetStatus.monthlyBudget,
        budgetRemaining: budgetStatus.remaining,
        budgetExceeded: budgetStatus.exceeded,
        budgetUsagePercent: budgetStatus.usagePercent,
        categoryBudgets: budgetStatus.categoryBudgets,
        categoryBreakdown,
      });
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/expenses/insights
  router.get('/insights', (req, res, next) => {
    try {
      const userId = req.user.id;
      const now = new Date();
      const currentMonth = getYearMonth(now);
      const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const previousMonth = getYearMonth(prevMonthDate);

      // Build last 6 chronological calendar months [m-5 .. currentMonth]
      const sixMonthKeys = [];
      for (let offset = -5; offset <= 0; offset += 1) {
        const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
        sixMonthKeys.push({
          month: getYearMonth(d),
          label: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
        });
      }
      const oldestMonth = sixMonthKeys[0].month;

      const monthlyRows = db
        .prepare(
          `SELECT substr(date, 1, 7) AS month, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
           FROM expenses
           WHERE user_id = ? AND substr(date, 1, 7) >= ? AND substr(date, 1, 7) <= ?
           GROUP BY substr(date, 1, 7)`
        )
        .all(userId, oldestMonth, currentMonth);

      const monthMap = new Map(
        monthlyRows.map((r) => [r.month, { total: Math.round(r.total * 100) / 100, count: r.count }])
      );

      const monthlyTrend = sixMonthKeys.map((item) => {
        const entry = monthMap.get(item.month) || { total: 0, count: 0 };
        return {
          month: item.month,
          label: item.label,
          total: entry.total,
          count: entry.count,
          isCurrent: item.month === currentMonth,
        };
      });

      const currentMonthTotal = (monthMap.get(currentMonth) || { total: 0 }).total;
      const previousMonthTotal = (monthMap.get(previousMonth) || { total: 0 }).total;
      const difference = Math.round((currentMonthTotal - previousMonthTotal) * 100) / 100;

      let percentChange = null;
      let direction = 'no_previous';
      if (previousMonthTotal > 0) {
        percentChange = Math.round(((currentMonthTotal - previousMonthTotal) / previousMonthTotal) * 1000) / 10;
        if (difference > 0) direction = 'up';
        else if (difference < 0) direction = 'down';
        else direction = 'flat';
      }

      // Category-wise current vs previous month
      const catMonthRows = db
        .prepare(
          `SELECT substr(date, 1, 7) AS month, category, COALESCE(SUM(amount), 0) AS total
           FROM expenses
           WHERE user_id = ? AND substr(date, 1, 7) IN (?, ?)
           GROUP BY substr(date, 1, 7), category`
        )
        .all(userId, previousMonth, currentMonth);

      const currentCatMap = new Map();
      const prevCatMap = new Map();
      for (const row of catMonthRows) {
        const rounded = Math.round(row.total * 100) / 100;
        if (row.month === currentMonth) currentCatMap.set(row.category, rounded);
        if (row.month === previousMonth) prevCatMap.set(row.category, rounded);
      }

      const budgetStatus = getBudgetStatus(db, userId, req.user.monthlyBudget, now);
      const alerts = [];
      const decreasedCategories = [];

      for (const category of EXPENSE_CATEGORIES) {
        const curr = currentCatMap.get(category) || 0;
        const prev = prevCatMap.get(category) || 0;

        if (prev > 0) {
          const catPct = Math.round(((curr - prev) / prev) * 1000) / 10;
          if (catPct >= 25) {
            alerts.push({
              type: 'category_spike',
              severity: catPct >= 50 ? 'danger' : 'warning',
              category,
              percentChange: catPct,
              currentSpent: curr,
              previousSpent: prev,
              message: `Your ${category} expenses are ${catPct}% higher than last month.`,
            });
          } else if (curr < prev) {
            decreasedCategories.push({
              category,
              percentDrop: Math.abs(catPct),
              currentSpent: curr,
              previousSpent: prev,
            });
          }
        }
      }

      for (const cb of budgetStatus.categoryBudgets) {
        if (cb.exceeded) {
          alerts.push({
            type: 'budget_exceeded',
            severity: 'danger',
            category: cb.category,
            message: `${cb.category} spending exceeded its ₹${cb.limit.toLocaleString('en-IN')} monthly limit.`,
          });
        } else if (cb.approaching) {
          alerts.push({
            type: 'budget_approaching',
            severity: 'warning',
            category: cb.category,
            message: `${cb.category} is at ${cb.usagePercent}% of its monthly limit.`,
          });
        }
      }

      // Personalized observations
      const observations = [];
      const daysElapsed = Math.max(now.getDate(), 1);
      const dailyAverage = Math.round((currentMonthTotal / daysElapsed) * 100) / 100;

      if (currentMonthTotal > 0) {
        observations.push(`Your daily average spending this month is ₹${dailyAverage.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`);
      }

      // Highest spending category (prefer current month, fallback to all-time)
      let topCategory = null;
      let topAmount = 0;
      let topScope = 'this month';
      for (const cat of EXPENSE_CATEGORIES) {
        const val = currentCatMap.get(cat) || 0;
        if (val > topAmount) {
          topAmount = val;
          topCategory = cat;
        }
      }
      if (!topCategory) {
        const allTimeTop = db
          .prepare(
            `SELECT category, COALESCE(SUM(amount), 0) AS total
             FROM expenses
             WHERE user_id = ?
             GROUP BY category
             ORDER BY total DESC
             LIMIT 1`
          )
          .get(userId);
        if (allTimeTop && allTimeTop.total > 0) {
          topCategory = allTimeTop.category;
          topAmount = Math.round(allTimeTop.total * 100) / 100;
          topScope = 'overall';
        }
      }

      if (topCategory) {
        observations.push(
          `Your highest spending category ${topScope} is ${topCategory} (₹${topAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}).`
        );
      }

      if (decreasedCategories.length > 0) {
        decreasedCategories.sort((a, b) => b.percentDrop - a.percentDrop);
        const best = decreasedCategories[0];
        observations.push(
          `You spent ${best.percentDrop}% less on ${best.category} this month compared to last month.`
        );
      }

      if (direction === 'down' && percentChange !== null) {
        observations.push(
          `Great job — total spending is down ${Math.abs(percentChange)}% compared to last month.`
        );
      } else if (direction === 'up' && percentChange !== null) {
        observations.push(
          `Total spending is up ${percentChange}% compared to last month.`
        );
      }

      return res.status(200).json({
        comparison: {
          currentMonth,
          currentMonthTotal,
          previousMonth,
          previousMonthTotal,
          difference,
          percentChange,
          direction,
        },
        dailyAverage,
        topCategory: topCategory ? { category: topCategory, amount: topAmount, scope: topScope } : null,
        alerts,
        monthlyTrend,
        observations,
      });
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/expenses/export
  router.get('/export', (req, res, next) => {
    try {
      const { whereSql, params } = buildFilterClause(req.user.id, req.query);
      const rows = db
        .prepare(
          `SELECT id, title, category, amount, date
           FROM expenses
           WHERE ${whereSql}
           ORDER BY date DESC, id DESC`
        )
        .all(...params);

      const header = ['ID', 'Title', 'Category', 'Amount', 'Date'].join(',');
      const lines = rows.map((row) =>
        [
          escapeCsvCell(row.id),
          escapeCsvCell(row.title),
          escapeCsvCell(row.category),
          escapeCsvCell(Number(row.amount).toFixed(2)),
          escapeCsvCell(row.date),
        ].join(',')
      );

      const csvContent = [header, ...lines].join('\r\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="expenses.csv"');
      return res.status(200).send(csvContent);
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/expenses
  router.get('/', (req, res, next) => {
    try {
      const { whereSql, params } = buildFilterClause(req.user.id, req.query);
      const expenses = db
        .prepare(
          `SELECT id, title, amount, category, date, created_at, updated_at
           FROM expenses
           WHERE ${whereSql}
           ORDER BY date DESC, id DESC`
        )
        .all(...params);

      const filteredTotal =
        Math.round(expenses.reduce((sum, item) => sum + Number(item.amount), 0) * 100) / 100;

      return res.status(200).json({
        expenses,
        count: expenses.length,
        filteredTotal,
      });
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/expenses/:id
  router.get('/:id', (req, res, next) => {
    try {
      const id = parseExpenseId(req.params.id);
      const expense = db
        .prepare(
          `SELECT id, title, amount, category, date, created_at, updated_at
           FROM expenses
           WHERE id = ? AND user_id = ?`
        )
        .get(id, req.user.id);

      if (!expense) {
        return next(new HttpError(404, 'Expense not found.'));
      }

      return res.status(200).json({ expense });
    } catch (err) {
      return next(err);
    }
  });

  // POST /api/expenses
  router.post('/', (req, res, next) => {
    const validation = validateExpensePayload(req.body);
    if (!validation.isValid) {
      return next(new HttpError(400, 'Invalid expense input.', validation.errors));
    }

    const { title, amount, category, date } = validation.data;
    const result = db
      .prepare(
        `INSERT INTO expenses (user_id, title, amount, category, date)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(req.user.id, title, amount, category, date);

    const created = db
      .prepare(
        'SELECT id, title, amount, category, date, created_at, updated_at FROM expenses WHERE id = ?'
      )
      .get(result.lastInsertRowid);

    return res.status(201).json({ expense: created });
  });

  // PUT /api/expenses/:id
  router.put('/:id', (req, res, next) => {
    try {
      const id = parseExpenseId(req.params.id);
      const existing = db
        .prepare('SELECT id FROM expenses WHERE id = ? AND user_id = ?')
        .get(id, req.user.id);

      if (!existing) {
        return next(new HttpError(404, 'Expense not found.'));
      }

      const validation = validateExpensePayload(req.body);
      if (!validation.isValid) {
        return next(new HttpError(400, 'Invalid expense input.', validation.errors));
      }

      const { title, amount, category, date } = validation.data;
      db.prepare(
        `UPDATE expenses
         SET title = ?, amount = ?, category = ?, date = ?, updated_at = datetime('now')
         WHERE id = ? AND user_id = ?`
      ).run(title, amount, category, date, id, req.user.id);

      const updated = db
        .prepare(
          'SELECT id, title, amount, category, date, created_at, updated_at FROM expenses WHERE id = ?'
        )
        .get(id);

      return res.status(200).json({ expense: updated });
    } catch (err) {
      return next(err);
    }
  });

  // DELETE /api/expenses/:id
  router.delete('/:id', (req, res, next) => {
    try {
      const id = parseExpenseId(req.params.id);
      const result = db
        .prepare('DELETE FROM expenses WHERE id = ? AND user_id = ?')
        .run(id, req.user.id);

      if (result.changes === 0) {
        return next(new HttpError(404, 'Expense not found.'));
      }

      return res.status(200).json({
        message: 'Expense deleted successfully.',
        id,
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = {
  createExpensesRouter,
};

