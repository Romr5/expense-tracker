import React from 'react';
import { formatCurrency, formatMonthLabel } from '../api/client';

function SixMonthTrendChart({ trend }) {
  const maxVal = Math.max(...trend.map((m) => m.total), 1);

  return (
    <div className="trend-chart-container" role="img" aria-label="Last 6 months spending trend chart">
      <div className="trend-bars">
        {trend.map((item) => {
          const heightPercent = item.total > 0 ? Math.max((item.total / maxVal) * 100, 6) : 2;
          return (
            <div key={item.month} className="trend-bar-col">
              <span className="trend-bar-amount">
                {item.total > 0 ? formatCurrency(item.total).replace('.00', '') : '₹0'}
              </span>
              <div className="trend-bar-track">
                <div
                  className={`trend-bar-fill ${item.isCurrent ? 'current' : ''} ${
                    item.total === 0 ? 'empty' : ''
                  }`}
                  style={{ height: `${heightPercent}%` }}
                  title={`${item.label}: ${formatCurrency(item.total)} (${item.count} expenses)`}
                />
              </div>
              <span className={`trend-bar-label ${item.isCurrent ? 'current' : ''}`}>
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function InsightsSection({ insights }) {
  if (!insights) return null;

  const { comparison, dailyAverage, alerts, monthlyTrend, observations } = insights;
  const {
    currentMonth,
    currentMonthTotal,
    previousMonth,
    previousMonthTotal,
    difference,
    percentChange,
    direction,
  } = comparison;

  return (
    <section className="card" aria-label="Smart monthly spending insights">
      <div className="card-header">
        <div>
          <h2 className="card-title">Smart Monthly Spending Insights</h2>
          <p className="card-subtitle">
            Month-over-month comparison, 6-month trend, and automated spending observations
          </p>
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="insights-alerts-list">
          {alerts.map((alert, idx) => (
            <div
              key={`${alert.type}-${alert.category}-${idx}`}
              className={`alert ${alert.severity === 'danger' ? 'alert-danger' : 'alert-warning'}`}
              role="status"
            >
              <div>
                <strong>Spending Alert:</strong> {alert.message}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="insights-grid">
        <div className="insights-left-col">
          <div className="insight-panel">
            <div className="insight-panel-header">
              <span className="kpi-label">Month-over-Month Comparison</span>
              {percentChange !== null && (
                <span
                  className={`trend-pill ${
                    direction === 'up' ? 'up' : direction === 'down' ? 'down' : 'flat'
                  }`}
                >
                  {direction === 'up'
                    ? `+${percentChange}%`
                    : direction === 'down'
                      ? `${percentChange}%`
                      : '0%'}{' '}
                  vs last month
                </span>
              )}
            </div>

            <div className="comparison-values">
              <div>
                <span className="comparison-caption">{formatMonthLabel(previousMonth)}</span>
                <div className="comparison-amount muted">{formatCurrency(previousMonthTotal)}</div>
              </div>
              <span className="comparison-arrow" aria-hidden="true">
                &rarr;
              </span>
              <div>
                <span className="comparison-caption">{formatMonthLabel(currentMonth)}</span>
                <div className="comparison-amount">{formatCurrency(currentMonthTotal)}</div>
              </div>
            </div>

            <p className="insight-helper-text">
              {direction === 'no_previous'
                ? 'No expenses recorded in the previous month for percentage comparison yet.'
                : direction === 'up'
                  ? `Spending increased by ${formatCurrency(Math.abs(difference))} (${percentChange}%) compared to last month.`
                  : direction === 'down'
                    ? `Spending decreased by ${formatCurrency(Math.abs(difference))} (${Math.abs(percentChange)}%) compared to last month.`
                    : 'Your spending is identical to last month.'}
            </p>
          </div>

          <div className="insight-panel">
            <div className="insight-panel-header">
              <span className="kpi-label">Personalised Insights</span>
              <span className="daily-avg-chip">Daily Avg: {formatCurrency(dailyAverage)}</span>
            </div>

            {observations.length > 0 ? (
              <ul className="observations-list">
                {observations.map((text, idx) => (
                  <li key={idx}>{text}</li>
                ))}
              </ul>
            ) : (
              <p className="insight-helper-text">
                Add expenses to start generating personalised spending observations.
              </p>
            )}
          </div>
        </div>

        <div className="insight-panel trend-panel">
          <div className="insight-panel-header">
            <span className="kpi-label">6-Month Spending Trend</span>
            <span className="card-subtitle">Last 6 calendar months</span>
          </div>
          <SixMonthTrendChart trend={monthlyTrend} />
        </div>
      </div>
    </section>
  );
}

