import React from 'react';
import { CATEGORY_META, formatCurrency, formatMonthLabel } from '../api/client';
import CategoryBadge from './CategoryBadge';

function DonutChart({ breakdown, total }) {
  const size = 210;
  const strokeWidth = 28;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const activeItems = breakdown.filter((item) => item.total > 0);
  let cumulativeOffset = 0;

  return (
    <div className="chart-wrapper">
      <div className="donut-container">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Category spending donut chart">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={strokeWidth}
          />
          {total > 0 &&
            activeItems.map((item) => {
              const fraction = item.total / total;
              const dashLength = fraction * circumference;
              const dashOffset = -cumulativeOffset;
              cumulativeOffset += dashLength;
              const color = (CATEGORY_META[item.category] || CATEGORY_META.Other).color;

              return (
                <circle
                  key={item.category}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                >
                  <title>{`${item.category}: ${formatCurrency(item.total)} (${item.percentage}%)`}</title>
                </circle>
              );
            })}
        </svg>
        <div className="donut-center">
          <span className="donut-center-label">Total</span>
          <span className="donut-center-value">{formatCurrency(total)}</span>
        </div>
      </div>

      <div className="chart-legend">
        {breakdown.map((item) => {
          const color = (CATEGORY_META[item.category] || CATEGORY_META.Other).color;
          return (
            <div key={item.category} className="legend-item">
              <span className="legend-swatch" style={{ backgroundColor: color }} />
              <span>
                {item.category} ({item.percentage}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function SummarySection({ summary, hasActiveFilters, onOpenBudget }) {
  if (!summary) return null;

  const {
    totalSpent,
    totalCount,
    currentMonth,
    currentMonthTotal,
    currentMonthCount,
    filteredTotal,
    monthlyBudget,
    budgetRemaining,
    budgetExceeded,
    budgetUsagePercent,
    categoryBudgets = [],
    categoryBreakdown,
  } = summary;

  const activeCategoryBudgets = categoryBudgets.filter((cb) => cb.limit > 0);

  const budgetWarning = !budgetExceeded && monthlyBudget > 0 && budgetUsagePercent >= 80;
  const progressWidth = Math.min(budgetUsagePercent, 100);

  return (
    <section aria-label="Expense summary">
      {budgetExceeded && (
        <div className="alert alert-danger" style={{ marginBottom: '16px' }} role="alert">
          <div>
            <strong>Monthly Budget Exceeded:</strong> You have spent{' '}
            <strong>{formatCurrency(currentMonthTotal)}</strong> in {formatMonthLabel(currentMonth)},
            which is <strong>{formatCurrency(Math.abs(budgetRemaining || 0))}</strong> over your{' '}
            {formatCurrency(monthlyBudget)} limit.
          </div>
          <button type="button" className="btn btn-danger-outline btn-sm" onClick={onOpenBudget}>
            Adjust Budget
          </button>
        </div>
      )}

      {budgetWarning && (
        <div className="alert alert-warning" style={{ marginBottom: '16px' }} role="status">
          <div>
            <strong>Approaching Monthly Limit:</strong> You have used{' '}
            <strong>{budgetUsagePercent}%</strong> of your {formatCurrency(monthlyBudget)} budget (
            {formatCurrency(budgetRemaining)} remaining).
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenBudget}>
            Adjust Budget
          </button>
        </div>
      )}

      <div className="kpi-grid">
        <div className="card kpi-card">
          <span className="kpi-label">Total Amount Spent</span>
          <div className="kpi-value">{formatCurrency(totalSpent)}</div>
          <span className="kpi-meta">
            Across {totalCount} {totalCount === 1 ? 'expense' : 'expenses'} (all time)
          </span>
        </div>

        <div className="card kpi-card">
          <span className="kpi-label">Current Month ({formatMonthLabel(currentMonth)})</span>
          <div className="kpi-value">{formatCurrency(currentMonthTotal)}</div>
          <span className="kpi-meta">
            {currentMonthCount} {currentMonthCount === 1 ? 'expense' : 'expenses'} recorded this month
          </span>
        </div>

        <div className="card kpi-card">
          <div className="kpi-header-row">
            <span className="kpi-label">Monthly Budget Limit</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenBudget}>
              {monthlyBudget > 0 ? 'Edit' : 'Set Limit'}
            </button>
          </div>
          {monthlyBudget > 0 ? (
            <>
              <div className="kpi-value">{formatCurrency(monthlyBudget)}</div>
              <div className="budget-progress-track" aria-label="Monthly budget progress">
                <div
                  className={`budget-progress-fill ${
                    budgetExceeded ? 'exceeded' : budgetWarning ? 'warning' : ''
                  }`}
                  style={{ width: `${progressWidth}%` }}
                />
              </div>
              <span className="kpi-meta">
                {budgetExceeded
                  ? `Over limit by ${formatCurrency(Math.abs(budgetRemaining || 0))} (${budgetUsagePercent}%)`
                  : `${formatCurrency(budgetRemaining)} remaining (${budgetUsagePercent}% used)`}
              </span>
            </>
          ) : (
            <>
              <div className="kpi-value" style={{ color: 'var(--text-muted)', fontSize: '1.3rem' }}>
                No Limit Set
              </div>
              <span className="kpi-meta">
                Set a monthly budget limit to get alerts when spending exceeds your target.
              </span>
            </>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: '16px' }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Category-Wise Spending Breakdown</h2>
            <p className="card-subtitle">
              {hasActiveFilters
                ? `Filtered view total: ${formatCurrency(filteredTotal)}`
                : `All-time spending distribution (${formatCurrency(filteredTotal)})`}
            </p>
          </div>
        </div>

        <div className="breakdown-grid">
          <DonutChart breakdown={categoryBreakdown} total={filteredTotal} />

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th className="text-right">Entries</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right">Share</th>
                  <th>Distribution</th>
                </tr>
              </thead>
              <tbody>
                {categoryBreakdown.map((item) => {
                  const color = (CATEGORY_META[item.category] || CATEGORY_META.Other).color;
                  return (
                    <tr key={item.category}>
                      <td>
                        <CategoryBadge category={item.category} />
                      </td>
                      <td className="text-right">{item.count}</td>
                      <td className="text-right amount-cell">{formatCurrency(item.total)}</td>
                      <td className="text-right">{item.percentage}%</td>
                      <td>
                        <div className="share-bar-track">
                          <div
                            className="share-bar-fill"
                            style={{
                              width: `${item.percentage}%`,
                              backgroundColor: color,
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="category-planner-section">
          <div className="category-planner-header">
            <div>
              <h3 className="category-planner-title">
                Monthly Budget Planner ({formatMonthLabel(currentMonth)})
              </h3>
              <p className="card-subtitle">
                Track current month spending against category-wise limits
              </p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenBudget}>
              Configure Limits
            </button>
          </div>

          {activeCategoryBudgets.length > 0 ? (
            <div className="category-planner-grid">
              {activeCategoryBudgets.map((cb) => {
                const width = Math.min(cb.usagePercent, 100);
                return (
                  <div key={cb.category} className="category-planner-item">
                    <div className="category-planner-top">
                      <CategoryBadge category={cb.category} />
                      <span
                        className={`planner-status-text ${
                          cb.exceeded ? 'exceeded' : cb.approaching ? 'warning' : ''
                        }`}
                      >
                        {cb.exceeded
                          ? `Over by ${formatCurrency(Math.abs(cb.remaining || 0))}`
                          : `${cb.usagePercent}% used`}
                      </span>
                    </div>
                    <div className="budget-progress-track">
                      <div
                        className={`budget-progress-fill ${
                          cb.exceeded ? 'exceeded' : cb.approaching ? 'warning' : ''
                        }`}
                        style={{ width: `${width}%` }}
                      />
                    </div>
                    <div className="category-planner-amounts">
                      <span>Spent: {formatCurrency(cb.spent)}</span>
                      <span>Limit: {formatCurrency(cb.limit)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="card-subtitle" style={{ marginTop: '6px' }}>
              No category-wise limits set yet. Click <strong>Configure Limits</strong> to set
              monthly caps for Food, Travel, Bills, Shopping, or Other.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

