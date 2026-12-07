# Expense Tracker

A full-stack web application for tracking daily expenses, setting monthly and category-level budgets, and reviewing spending trends.

## Tech Stack

- Frontend: React.js (Vite), plain CSS
- Backend: Node.js, Express.js
- Database: SQLite (`better-sqlite3`)
- Auth: Custom HMAC-SHA256 JWT + `crypto.scryptSync` password hashing

## Features

- Expense CRUD: add, view, edit, and delete expenses (`title`, `amount`, `category`, `date`).
- Fixed categories: `Food`, `Travel`, `Bills`, `Shopping`, and `Other`.
- Search and filters: filter by category, start/end date, and search by title.
- Summary & charts: all-time total, current month total, category breakdown table, and SVG donut chart.
- Monthly budget planner: set an overall monthly budget plus individual limits per category, with warnings when spending reaches 80% or goes over the limit.
- Smart monthly spending insights: month-over-month comparison, category spike alerts, 6-month spending bar chart, daily average spend, and simple observations.
- CSV export: download the current filtered list as a `.csv` file.
- User accounts: register, sign in, sign out, and a demo login option for quick testing.

## Folder Layout

```text
Expense_Tracker/
├── backend/
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── db/database.js
│   │   ├── middleware/
│   │   ├── routes/
│   │   └── utils/
│   ├── tests/api.test.js
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── api/client.js
    │   ├── components/
    │   ├── styles/
    │   ├── App.jsx
    │   └── main.jsx
    └── vite.config.js
```

## Getting Started

Requirements: Node.js 18+ and npm.

### 1. Backend

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` (or set environment variables) before running in production. `JWT_SECRET` is required when `NODE_ENV=production`; in development it falls back to a random per-process key so no static secret is committed.

```bash
npm start
```

The API runs on `http://localhost:5000` and creates the local SQLite database at `backend/data/expenses.db` automatically on startup.

Run backend tests:

```bash
npm test
```

### 2. Frontend

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite forwards `/api/*` requests to `http://localhost:5000`.

### Demo Account

On first startup, the backend seeds a sample **demo account** (`demo@expensetracker.com` / `demo1234`) with multi-month expenses and sample category budgets so you can test charts, budget alerts, and spending insights immediately. You can sign into it using the **Continue with Demo Account** button on the login page or register your own account.

## API Endpoints

Protected routes expect an `Authorization: Bearer <token>` header.

### General
- `GET /api/health` - server health check
- `GET /api/categories` - list fixed expense categories

### Auth
- `POST /api/auth/register` - create an account (`201`, `400`, `409`)
- `POST /api/auth/login` - log in and get a JWT (`200`, `400`, `401`)
- `POST /api/auth/logout` - revoke current JWT server-side and log out (`200`)
- `GET /api/auth/me` - fetch current user (`200`, `401`)

### Expenses
- `GET /api/expenses` - list expenses; supports `category`, `startDate`, `endDate`, `search` (`200`, `400`, `401`)
- `GET /api/expenses/summary` - totals, budget status, and category breakdown (`200`, `400`, `401`)
- `GET /api/expenses/insights` - month comparison, alerts, 6-month trend, and observations (`200`, `401`)
- `GET /api/expenses/export` - export filtered expenses as CSV (`200`, `400`, `401`)
- `GET /api/expenses/:id` - get one expense (`200`, `400`, `401`, `404`)
- `POST /api/expenses` - add an expense (`201`, `400`, `401`)
- `PUT /api/expenses/:id` - update an expense (`200`, `400`, `401`, `404`)
- `DELETE /api/expenses/:id` - remove an expense (`200`, `400`, `401`, `404`)

### Budget
- `GET /api/budget` - get overall and per-category monthly limits (`200`, `401`)
- `PUT /api/budget` - update overall and per-category limits (`200`, `400`, `401`)
