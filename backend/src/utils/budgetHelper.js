const { EXPENSE_CATEGORIES } = require('./constants');

function getYearMonth(dateObj) {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
}

function getBudgetStatus(db, userId, monthlyBudget, referenceDate = new Date()) {
  const currentMonth = getYearMonth(referenceDate);

  const monthRow = db
    .prepare(
      "SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE user_id = ? AND substr(date, 1, 7) = ?"
    )
    .get(userId, currentMonth);

  const catSpendRows = db
    .prepare(
      `SELECT category, COALESCE(SUM(amount), 0) AS spent
       FROM expenses
       WHERE user_id = ? AND substr(date, 1, 7) = ?
       GROUP BY category`
    )
    .all(userId, currentMonth);

  const catLimitRows = db
    .prepare('SELECT category, monthly_limit FROM category_budgets WHERE user_id = ?')
    .all(userId);

  const spentMap = new Map(catSpendRows.map((r) => [r.category, Math.round(r.spent * 100) / 100]));
  const limitMap = new Map(
    catLimitRows.map((r) => [r.category, Math.round(r.monthly_limit * 100) / 100])
  );

  const categoryBudgets = EXPENSE_CATEGORIES.map((category) => {
    const spent = spentMap.get(category) || 0;
    const limit = limitMap.get(category) || 0;
    const remaining = limit > 0 ? Math.round((limit - spent) * 100) / 100 : null;
    const usagePercent = limit > 0 ? Math.round((spent / limit) * 1000) / 10 : 0;
    const exceeded = limit > 0 && spent > limit;
    const approaching = !exceeded && limit > 0 && usagePercent >= 80;

    return {
      category,
      limit,
      spent,
      remaining,
      usagePercent,
      exceeded,
      approaching,
    };
  });

  const currentMonthTotal = Math.round(monthRow.total * 100) / 100;
  const budget = Math.round((monthlyBudget || 0) * 100) / 100;
  const exceeded = budget > 0 && currentMonthTotal > budget;
  const remaining = budget > 0 ? Math.round((budget - currentMonthTotal) * 100) / 100 : null;
  const usagePercent = budget > 0 ? Math.round((currentMonthTotal / budget) * 1000) / 10 : 0;

  return {
    monthlyBudget: budget,
    currentMonth,
    currentMonthTotal,
    remaining,
    exceeded,
    usagePercent,
    categoryBudgets,
  };
}

module.exports = {
  getYearMonth,
  getBudgetStatus,
};

