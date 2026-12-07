import React from 'react';
import { CATEGORIES } from '../api/client';

export default function FilterBar({
  filters,
  onChange,
  onClear,
  onExportCsv,
  exporting,
  hasActiveFilters,
}) {
  return (
    <div className="card">
      <div className="filter-bar">
        <div className="filter-field">
          <label className="form-label" htmlFor="filter-search">
            Search Title
          </label>
          <input
            id="filter-search"
            type="search"
            className="form-control"
            placeholder="Search expenses by title..."
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
          />
        </div>

        <div className="filter-field">
          <label className="form-label" htmlFor="filter-category">
            Category
          </label>
          <select
            id="filter-category"
            className="form-control"
            value={filters.category}
            onChange={(e) => onChange({ ...filters, category: e.target.value })}
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label className="form-label" htmlFor="filter-start">
            From Date
          </label>
          <input
            id="filter-start"
            type="date"
            className="form-control"
            value={filters.startDate}
            onChange={(e) => onChange({ ...filters, startDate: e.target.value })}
          />
        </div>

        <div className="filter-field">
          <label className="form-label" htmlFor="filter-end">
            To Date
          </label>
          <input
            id="filter-end"
            type="date"
            className="form-control"
            value={filters.endDate}
            onChange={(e) => onChange({ ...filters, endDate: e.target.value })}
          />
        </div>

        <div className="filter-actions">
          {hasActiveFilters && (
            <button type="button" className="btn btn-ghost" onClick={onClear}>
              Clear
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onExportCsv}
            disabled={exporting}
          >
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
        </div>
      </div>
    </div>
  );
}

