import React from 'react';
import { formatCurrency } from '../api/client';

export default function Header({ user, monthlyBudget, onAddExpense, onOpenBudget, onLogout }) {
  const initial = (user?.name || user?.email || 'U').charAt(0).toUpperCase();

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="brand-group">
          <div className="brand-logo" aria-hidden="true">
            ₹
          </div>
          <div>
            <h1 className="brand-title">Expense Tracker</h1>
            <p className="brand-subtitle">Daily spending & category insights</p>
          </div>
        </div>

        <div className="header-actions">
          <div className="user-pill" title={user?.email}>
            <span className="user-avatar">{initial}</span>
            <span>{user?.name}</span>
          </div>

          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenBudget}>
            {monthlyBudget > 0 ? `Budget: ${formatCurrency(monthlyBudget)}` : 'Set Budget'}
          </button>

          <button type="button" className="btn btn-primary btn-sm" onClick={onAddExpense}>
            + Add Expense
          </button>

          <button type="button" className="btn btn-ghost btn-sm" onClick={onLogout}>
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}

