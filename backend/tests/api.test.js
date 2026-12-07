const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');

function startTestServer() {
  const { app, db } = createApp({ dbPath: ':memory:', seedDemo: false });
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise((res) => {
            server.close(() => {
              db.close();
              res();
            });
          }),
      });
    });
  });
}

test('Expense Tracker API: auth, CRUD, validation, filter/search, summary, budget, and CSV export', async (t) => {
  const srv = await startTestServer();
  t.after(() => srv.close());

  // 1. Health & categories
  const healthRes = await fetch(`${srv.baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const catRes = await fetch(`${srv.baseUrl}/api/categories`);
  assert.equal(catRes.status, 200);
  const catData = await catRes.json();
  assert.deepEqual(catData.categories, ['Food', 'Travel', 'Bills', 'Shopping', 'Other']);

  // 2. Unauthenticated access rejected
  const unauthRes = await fetch(`${srv.baseUrl}/api/expenses`);
  assert.equal(unauthRes.status, 401);

  // 3. Register & Login
  const regRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Alice', email: 'alice@example.com', password: 'password123' }),
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  assert.ok(regData.token);
  assert.equal(regData.user.email, 'alice@example.com');

  // Duplicate email fails with 409
  const dupRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Alice 2', email: 'alice@example.com', password: 'password123' }),
  });
  assert.equal(dupRes.status, 409);

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${regData.token}`,
  };

  // 4. Input validation on POST /api/expenses
  const badAmountRes = await fetch(`${srv.baseUrl}/api/expenses`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ title: 'Coffee', amount: -5, category: 'Food', date: '2026-12-07' }),
  });
  assert.equal(badAmountRes.status, 400);

  const badCategoryRes = await fetch(`${srv.baseUrl}/api/expenses`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ title: 'Coffee', amount: 5, category: 'InvalidCat', date: '2026-12-07' }),
  });
  assert.equal(badCategoryRes.status, 400);

  const badDateRes = await fetch(`${srv.baseUrl}/api/expenses`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ title: 'Coffee', amount: 5, category: 'Food', date: '2026-02-30' }),
  });
  assert.equal(badDateRes.status, 400);

  // 5. Create expenses
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonth = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;
  const todayDate = `${currentMonth}-05`;
  const prevMonthExpenseDate = `${prevMonth}-10`;

  const e1Res = await fetch(`${srv.baseUrl}/api/expenses`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ title: 'Lunch Bowl', amount: 18.5, category: 'Food', date: todayDate }),
  });
  assert.equal(e1Res.status, 201);
  const { expense: e1 } = await e1Res.json();

  const e2Res = await fetch(`${srv.baseUrl}/api/expenses`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ title: 'Train Ticket', amount: 42.0, category: 'Travel', date: '2025-01-15' }),
  });
  assert.equal(e2Res.status, 201);
  const { expense: e2 } = await e2Res.json();

  const e3Res = await fetch(`${srv.baseUrl}/api/expenses`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ title: 'Last Month Groceries', amount: 10.0, category: 'Food', date: prevMonthExpenseDate }),
  });
  assert.equal(e3Res.status, 201);

  // 6. Filter & search
  const filterCatRes = await fetch(`${srv.baseUrl}/api/expenses?category=Food`, { headers: authHeaders });
  assert.equal(filterCatRes.status, 200);
  const filterCatData = await filterCatRes.json();
  assert.equal(filterCatData.count, 2);
  assert.equal(filterCatData.expenses[0].title, 'Lunch Bowl');

  const searchRes = await fetch(`${srv.baseUrl}/api/expenses?search=train`, { headers: authHeaders });
  const searchData = await searchRes.json();
  assert.equal(searchData.count, 1);
  assert.equal(searchData.expenses[0].id, e2.id);

  // 7. Update expense
  const updateRes = await fetch(`${srv.baseUrl}/api/expenses/${e1.id}`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({ title: 'Dinner Bowl', amount: 25.0, category: 'Food', date: todayDate }),
  });
  assert.equal(updateRes.status, 200);
  const { expense: updated } = await updateRes.json();
  assert.equal(updated.title, 'Dinner Bowl');
  assert.equal(updated.amount, 25);

  // 8. Budget Planner (overall + category-wise limits) & warning check
  const budgetRes = await fetch(`${srv.baseUrl}/api/budget`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({
      monthlyBudget: 20,
      categoryBudgets: { Food: 20, Travel: 50 },
    }),
  });
  assert.equal(budgetRes.status, 200);
  const budgetData = await budgetRes.json();
  assert.equal(budgetData.exceeded, true);
  assert.equal(budgetData.currentMonthTotal, 25);
  const foodBudget = budgetData.categoryBudgets.find((c) => c.category === 'Food');
  assert.equal(foodBudget.limit, 20);
  assert.equal(foodBudget.exceeded, true);

  // 9. Summary check
  const summaryRes = await fetch(`${srv.baseUrl}/api/expenses/summary`, { headers: authHeaders });
  assert.equal(summaryRes.status, 200);
  const summary = await summaryRes.json();
  assert.equal(summary.totalSpent, 77);
  assert.equal(summary.currentMonthTotal, 25);
  assert.equal(summary.budgetExceeded, true);
  assert.equal(summary.categoryBreakdown.length, 5);
  assert.equal(summary.categoryBudgets.length, 5);

  // 9b. Smart Monthly Spending Insights check
  const insightsRes = await fetch(`${srv.baseUrl}/api/expenses/insights`, { headers: authHeaders });
  assert.equal(insightsRes.status, 200);
  const insights = await insightsRes.json();
  assert.equal(insights.comparison.currentMonthTotal, 25);
  assert.equal(insights.comparison.previousMonthTotal, 10);
  assert.equal(insights.comparison.percentChange, 150);
  assert.equal(insights.comparison.direction, 'up');
  assert.equal(insights.monthlyTrend.length, 6);
  assert.ok(insights.alerts.some((a) => a.type === 'category_spike' && a.category === 'Food'));
  assert.ok(insights.alerts.some((a) => a.type === 'budget_exceeded' && a.category === 'Food'));
  assert.ok(insights.observations.length > 0);

  // 10. CSV Export check
  const csvRes = await fetch(`${srv.baseUrl}/api/expenses/export`, { headers: authHeaders });
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.headers.get('content-type').includes('text/csv'));
  const csvText = await csvRes.text();
  assert.ok(csvText.includes('Dinner Bowl'));
  assert.ok(csvText.includes('Train Ticket'));

  // 11. Delete expense & verify 404 afterwards
  const delRes = await fetch(`${srv.baseUrl}/api/expenses/${e2.id}`, {
    method: 'DELETE',
    headers: authHeaders,
  });
  assert.equal(delRes.status, 200);

  const getDeletedRes = await fetch(`${srv.baseUrl}/api/expenses/${e2.id}`, { headers: authHeaders });
  assert.equal(getDeletedRes.status, 404);

  // 12. Logout revokes JWT on the server
  const logoutRes = await fetch(`${srv.baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: authHeaders,
  });
  assert.equal(logoutRes.status, 200);

  const afterLogoutRes = await fetch(`${srv.baseUrl}/api/expenses`, { headers: authHeaders });
  assert.equal(afterLogoutRes.status, 401);
});

