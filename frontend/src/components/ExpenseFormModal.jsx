import React, { useEffect, useState } from 'react';
import { CATEGORIES } from '../api/client';

function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function ExpenseFormModal({ isOpen, initialExpense, onClose, onSave }) {
  const isEditing = Boolean(initialExpense);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [date, setDate] = useState(getTodayDateString());
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFieldErrors({});
    setSubmitError('');

    if (initialExpense) {
      setTitle(initialExpense.title || '');
      setAmount(String(initialExpense.amount ?? ''));
      setCategory(initialExpense.category || 'Food');
      setDate(initialExpense.date || getTodayDateString());
    } else {
      setTitle('');
      setAmount('');
      setCategory('Food');
      setDate(getTodayDateString());
    }
  }, [isOpen, initialExpense]);

  if (!isOpen) return null;

  const validateClient = () => {
    const errors = {};
    if (!title.trim()) errors.title = 'Title is required.';
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      errors.amount = 'Amount must be a positive number greater than 0.';
    }
    if (!CATEGORIES.includes(category)) {
      errors.category = 'Please choose a valid category.';
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      errors.date = 'Please select a valid date.';
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        amount: Number(amount),
        category,
        date,
      });
      onClose();
    } catch (err) {
      setSubmitError(err.message || 'Could not save expense.');
      if (err.details) {
        setFieldErrors(err.details);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="expense-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="expense-modal-title" className="modal-title">
            {isEditing ? 'Edit Expense' : 'Add New Expense'}
          </h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close modal">
            &times;
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit} noValidate>
          {submitError && (
            <div className="alert alert-danger" style={{ marginBottom: '14px' }} role="alert">
              <span>{submitError}</span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="expense-title">
              Title
            </label>
            <input
              id="expense-title"
              type="text"
              className={`form-control ${fieldErrors.title ? 'has-error' : ''}`}
              placeholder="e.g. Grocery shopping"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              required
            />
            {fieldErrors.title && <span className="field-error">{fieldErrors.title}</span>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="expense-amount">
                Amount (₹)
              </label>
              <input
                id="expense-amount"
                type="number"
                step="0.01"
                min="0.01"
                className={`form-control ${fieldErrors.amount ? 'has-error' : ''}`}
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              {fieldErrors.amount && <span className="field-error">{fieldErrors.amount}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="expense-category">
                Category
              </label>
              <select
                id="expense-category"
                className={`form-control ${fieldErrors.category ? 'has-error' : ''}`}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldErrors.category && <span className="field-error">{fieldErrors.category}</span>}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="expense-date">
              Date
            </label>
            <input
              id="expense-date"
              type="date"
              className={`form-control ${fieldErrors.date ? 'has-error' : ''}`}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
            {fieldErrors.date && <span className="field-error">{fieldErrors.date}</span>}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

