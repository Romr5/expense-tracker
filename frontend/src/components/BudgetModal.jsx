import React, { useEffect, useState } from 'react';
import { CATEGORIES, CATEGORY_META } from '../api/client';

export default function BudgetModal({
  isOpen,
  currentBudget,
  currentCategoryBudgets,
  onClose,
  onSave,
}) {
  const [overallValue, setOverallValue] = useState('');
  const [categoryValues, setCategoryValues] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setOverallValue(currentBudget > 0 ? String(currentBudget) : '');
    const initialCategories = {};
    for (const cat of CATEGORIES) {
      const existing = (currentCategoryBudgets || []).find((item) => item.category === cat);
      initialCategories[cat] = existing && existing.limit > 0 ? String(existing.limit) : '';
    }
    setCategoryValues(initialCategories);
    setError('');
  }, [isOpen, currentBudget, currentCategoryBudgets]);

  if (!isOpen) return null;

  const handleCategoryChange = (category, val) => {
    setCategoryValues((prev) => ({ ...prev, [category]: val }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const overallNumeric = overallValue.trim() === '' ? 0 : Number(overallValue);
    if (!Number.isFinite(overallNumeric) || overallNumeric < 0) {
      setError('Overall monthly budget must be 0 or greater.');
      return;
    }

    const parsedCategories = {};
    for (const cat of CATEGORIES) {
      const raw = (categoryValues[cat] || '').trim();
      const num = raw === '' ? 0 : Number(raw);
      if (!Number.isFinite(num) || num < 0) {
        setError(`${cat} limit must be 0 or greater.`);
        return;
      }
      parsedCategories[cat] = num;
    }

    setError('');
    setSaving(true);
    try {
      await onSave({
        monthlyBudget: overallNumeric,
        categoryBudgets: parsedCategories,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not update budget planner.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="budget-modal-title">
      <div className="modal-card modal-card-wide">
        <div className="modal-header">
          <h2 id="budget-modal-title" className="modal-title">
            Monthly Budget Planner
          </h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close modal">
            &times;
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit} noValidate>
          <p className="card-subtitle" style={{ marginBottom: '16px' }}>
            Set an overall monthly limit and optional category-wise limits. You will get alerts
            whenever spending approaches (80%+) or exceeds a limit. Leave a field blank or 0 to
            disable that limit.
          </p>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: '14px' }} role="alert">
              <span>{error}</span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="budget-input">
              Overall Monthly Limit (₹)
            </label>
            <input
              id="budget-input"
              type="number"
              min="0"
              step="0.01"
              className="form-control"
              placeholder="e.g. 15000"
              value={overallValue}
              onChange={(e) => setOverallValue(e.target.value)}
              autoFocus
            />
          </div>

          <div className="category-budget-grid-header">
            <span className="form-label">Category-Wise Monthly Limits (₹)</span>
          </div>

          <div className="category-budget-inputs">
            {CATEGORIES.map((cat) => {
              const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
              return (
                <div key={cat} className="category-budget-row">
                  <label className="category-budget-label" htmlFor={`cat-budget-${cat}`}>
                    <span className="category-dot" style={{ backgroundColor: meta.color }} />
                    {cat}
                  </label>
                  <input
                    id={`cat-budget-${cat}`}
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    placeholder="No limit"
                    value={categoryValues[cat] ?? ''}
                    onChange={(e) => handleCategoryChange(cat, e.target.value)}
                  />
                </div>
              );
            })}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Budget Plan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
