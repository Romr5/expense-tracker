import React, { useState } from 'react';
import { formatCurrency, formatDateLabel } from '../api/client';
import CategoryBadge from './CategoryBadge';

export default function ExpenseList({
  expenses,
  filteredTotal,
  loading,
  hasActiveFilters,
  onEdit,
  onDelete,
  onAddExpense,
  onClearFilters,
}) {
  const [confirmingId, setConfirmingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const handleConfirmDelete = async (id) => {
    setDeletingId(id);
    try {
      await onDelete(id);
      setConfirmingId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="card" aria-label="Expenses list">
      <div className="card-header">
        <div>
          <h2 className="card-title">Expenses</h2>
          <p className="card-subtitle">
            Showing {expenses.length} {expenses.length === 1 ? 'entry' : 'entries'} &middot; Total:{' '}
            <strong>{formatCurrency(filteredTotal)}</strong>
          </p>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">
          <p className="empty-state-text">Loading expenses...</p>
        </div>
      ) : expenses.length === 0 ? (
        <div className="empty-state">
          <h3 className="empty-state-title">
            {hasActiveFilters ? 'No matching expenses found' : 'No expenses recorded yet'}
          </h3>
          <p className="empty-state-text">
            {hasActiveFilters
              ? 'Try adjusting or clearing your search and date filters.'
              : 'Add your first expense to start tracking your spending.'}
          </p>
          {hasActiveFilters ? (
            <button type="button" className="btn btn-secondary" onClick={onClearFilters}>
              Clear Filters
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={onAddExpense}>
              + Add Your First Expense
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="table-container desktop-table-only">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Title</th>
                  <th>Category</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((expense) => (
                  <tr key={expense.id}>
                    <td>{formatDateLabel(expense.date)}</td>
                    <td style={{ fontWeight: 500 }}>{expense.title}</td>
                    <td>
                      <CategoryBadge category={expense.category} />
                    </td>
                    <td className="text-right amount-cell">{formatCurrency(expense.amount)}</td>
                    <td>
                      <div className="row-actions">
                        {confirmingId === expense.id ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleConfirmDelete(expense.id)}
                              disabled={deletingId === expense.id}
                            >
                              {deletingId === expense.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setConfirmingId(null)}
                              disabled={deletingId === expense.id}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => onEdit(expense)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              onClick={() => setConfirmingId(expense.id)}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-expense-list">
            {expenses.map((expense) => (
              <div key={expense.id} className="mobile-expense-card">
                <div className="mobile-expense-top">
                  <div>
                    <h3 className="mobile-expense-title">{expense.title}</h3>
                    <span className="mobile-expense-date">{formatDateLabel(expense.date)}</span>
                  </div>
                  <span className="amount-cell">{formatCurrency(expense.amount)}</span>
                </div>

                <div className="mobile-expense-bottom">
                  <CategoryBadge category={expense.category} />
                  <div className="row-actions">
                    {confirmingId === expense.id ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleConfirmDelete(expense.id)}
                          disabled={deletingId === expense.id}
                        >
                          {deletingId === expense.id ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setConfirmingId(null)}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onEdit(expense)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => setConfirmingId(expense.id)}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

