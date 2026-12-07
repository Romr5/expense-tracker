const { EXPENSE_CATEGORIES } = require('../utils/constants');

function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function validateExpensePayload(body) {
  const errors = {};
  const payload = body && typeof body === 'object' ? body : {};

  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  if (!title) {
    errors.title = 'Title is required.';
  } else if (title.length > 120) {
    errors.title = 'Title must be 120 characters or fewer.';
  }

  const parsedAmount =
    typeof payload.amount === 'number'
      ? payload.amount
      : typeof payload.amount === 'string' && payload.amount.trim() !== ''
        ? Number(payload.amount)
        : NaN;

  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    errors.amount = 'Amount must be a positive number greater than 0.';
  }

  const category = typeof payload.category === 'string' ? payload.category.trim() : '';
  if (!EXPENSE_CATEGORIES.includes(category)) {
    errors.category = `Category must be one of: ${EXPENSE_CATEGORIES.join(', ')}.`;
  }

  const date = typeof payload.date === 'string' ? payload.date.trim() : '';
  if (!isValidDateString(date)) {
    errors.date = 'Date must be a valid date in YYYY-MM-DD format.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      title,
      amount: Number.isFinite(parsedAmount) ? Math.round(parsedAmount * 100) / 100 : 0,
      category,
      date,
    },
  };
}

function validateBudgetPayload(body) {
  const payload = body && typeof body === 'object' ? body : {};
  const errors = {};
  const raw = payload.monthlyBudget;
  const parsed =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string' && raw.trim() !== ''
        ? Number(raw)
        : NaN;

  if (!Number.isFinite(parsed) || parsed < 0) {
    errors.monthlyBudget = 'Monthly budget must be a valid number (0 or greater).';
  }

  const normalizedCategoryBudgets = {};
  if (payload.categoryBudgets !== undefined) {
    if (typeof payload.categoryBudgets !== 'object' || payload.categoryBudgets === null || Array.isArray(payload.categoryBudgets)) {
      errors.categoryBudgets = 'categoryBudgets must be an object mapping category names to limits.';
    } else {
      for (const [cat, val] of Object.entries(payload.categoryBudgets)) {
        if (!EXPENSE_CATEGORIES.includes(cat)) {
          errors[`categoryBudgets.${cat}`] = `Unknown category: ${cat}`;
          continue;
        }
        const num =
          val === '' || val === null
            ? 0
            : typeof val === 'number'
              ? val
              : typeof val === 'string'
                ? Number(val)
                : NaN;
        if (!Number.isFinite(num) || num < 0) {
          errors[`categoryBudgets.${cat}`] = `${cat} limit must be a valid number (0 or greater).`;
        } else {
          normalizedCategoryBudgets[cat] = Math.round(num * 100) / 100;
        }
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      data: null,
    };
  }

  return {
    isValid: true,
    errors: {},
    data: {
      monthlyBudget: Math.round(parsed * 100) / 100,
      categoryBudgets: payload.categoryBudgets !== undefined ? normalizedCategoryBudgets : null,
    },
  };
}

module.exports = {
  isValidDateString,
  validateExpensePayload,
  validateBudgetPayload,
};

