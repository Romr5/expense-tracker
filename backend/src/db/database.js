const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { hashPassword } = require('../utils/security');

function formatDateOffset(daysOffset) {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString().slice(0, 10);
}

function getMonthOffsetDate(monthsOffset, dayOfMonth) {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + monthsOffset, 1);
  const year = target.getFullYear();
  const month = target.getMonth();
  const maxDay = new Date(year, month + 1, 0).getDate();
  const safeDay = Math.min(dayOfMonth, maxDay);
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(safeDay).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function getCurrentMonthDate(dayOfMonth) {
  return getMonthOffsetDate(0, dayOfMonth);
}

function getPreviousMonthDate(dayOfMonth) {
  return getMonthOffsetDate(-1, dayOfMonth);
}

function createDatabase(dbPath) {
  const resolvedPath = dbPath || path.join(__dirname, '../../data/expenses.db');
  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new Database(resolvedPath);
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      monthly_budget REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      category TEXT NOT NULL CHECK (category IN ('Food', 'Travel', 'Bills', 'Shopping', 'Other')),
      date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS category_budgets (
      user_id INTEGER NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('Food', 'Travel', 'Bills', 'Shopping', 'Other')),
      monthly_limit REAL NOT NULL CHECK (monthly_limit >= 0),
      PRIMARY KEY (user_id, category),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS revoked_tokens (
      jti TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_expenses_user_date ON expenses(user_id, date DESC);
    CREATE INDEX IF NOT EXISTS idx_expenses_user_category ON expenses(user_id, category);
  `);

  return db;
}

function seedDemoData(db) {
  const demoEmail = 'demo@expensetracker.com';
  let demoUser = db.prepare('SELECT id FROM users WHERE email = ?').get(demoEmail);

  if (!demoUser) {
    const insertUser = db.prepare(
      'INSERT INTO users (name, email, password_hash, monthly_budget) VALUES (?, ?, ?, ?)'
    );
    const userResult = insertUser.run('Demo User', demoEmail, hashPassword('demo1234'), 15000);
    const userId = userResult.lastInsertRowid;
    demoUser = { id: userId };

    const sampleExpenses = [
      { title: 'Supermarket Groceries', amount: 2450, category: 'Food', date: getCurrentMonthDate(2) },
      { title: 'Metro & Commute Pass', amount: 1200, category: 'Travel', date: getCurrentMonthDate(1) },
      { title: 'Electricity & Water Bill', amount: 2850, category: 'Bills', date: getCurrentMonthDate(4) },
      { title: 'Wireless Headphones', amount: 3499, category: 'Shopping', date: getCurrentMonthDate(5) },
      { title: 'Team Lunch Cafe', amount: 860, category: 'Food', date: formatDateOffset(0) },
      { title: 'Fiber Broadband Bill', amount: 999, category: 'Bills', date: getCurrentMonthDate(6) },
      { title: 'Airport Cab', amount: 680, category: 'Travel', date: formatDateOffset(-1) },
      { title: 'Pharmacy & Essentials', amount: 540, category: 'Other', date: getCurrentMonthDate(3) },
      { title: 'Last Month Food & Dining', amount: 2100, category: 'Food', date: getPreviousMonthDate(14) },
      { title: 'Weekend Train Ticket', amount: 2800, category: 'Travel', date: getPreviousMonthDate(18) },
      { title: 'Electricity & Internet', amount: 3500, category: 'Bills', date: getPreviousMonthDate(8) },
      { title: 'Winter Jacket', amount: 2999, category: 'Shopping', date: getPreviousMonthDate(11) },
      { title: 'Monthly Groceries (2M Ago)', amount: 4200, category: 'Food', date: getMonthOffsetDate(-2, 10) },
      { title: 'Utility Bills (2M Ago)', amount: 3600, category: 'Bills', date: getMonthOffsetDate(-2, 6) },
      { title: 'Home Essentials (3M Ago)', amount: 5100, category: 'Shopping', date: getMonthOffsetDate(-3, 15) },
      { title: 'Cab & Fuel (3M Ago)', amount: 2900, category: 'Travel', date: getMonthOffsetDate(-3, 21) },
      { title: 'Dining & Groceries (4M Ago)', amount: 4800, category: 'Food', date: getMonthOffsetDate(-4, 12) },
      { title: 'Medical & Other (4M Ago)', amount: 2100, category: 'Other', date: getMonthOffsetDate(-4, 19) },
      { title: 'Bills & Rent Share (5M Ago)', amount: 6400, category: 'Bills', date: getMonthOffsetDate(-5, 5) },
    ];

    const insertExpense = db.prepare(
      'INSERT INTO expenses (user_id, title, amount, category, date) VALUES (?, ?, ?, ?, ?)'
    );

    const insertMany = db.transaction((items) => {
      for (const item of items) {
        insertExpense.run(userId, item.title, item.amount, item.category, item.date);
      }
    });

    insertMany(sampleExpenses);
  }

  // Ensure demo account has sample category-wise budget limits if none exist yet
  const existingCatBudgets = db
    .prepare('SELECT COUNT(*) AS count FROM category_budgets WHERE user_id = ?')
    .get(demoUser.id);

  if (existingCatBudgets.count === 0) {
    const defaultCategoryLimits = [
      ['Food', 3000],
      ['Travel', 2500],
      ['Bills', 4000],
      ['Shopping', 3000],
      ['Other', 1500],
    ];
    const upsertCatBudget = db.prepare(
      'INSERT OR IGNORE INTO category_budgets (user_id, category, monthly_limit) VALUES (?, ?, ?)'
    );
    const seedBudgets = db.transaction((entries) => {
      for (const [category, limit] of entries) {
        upsertCatBudget.run(demoUser.id, category, limit);
      }
    });
    seedBudgets(defaultCategoryLimits);
  }
}

module.exports = {
  createDatabase,
  seedDemoData,
};

