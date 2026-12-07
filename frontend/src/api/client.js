const TOKEN_STORAGE_KEY = 'expense_tracker_token';

export const CATEGORIES = ['Food', 'Travel', 'Bills', 'Shopping', 'Other'];

export const CATEGORY_META = {
  Food: { color: '#ef4444', bg: '#fef2f2', border: '#fecaca', text: '#b91c1c' },
  Travel: { color: '#3b82f6', bg: '#eff6ff', border: '#bfdbfe', text: '#1d4ed8' },
  Bills: { color: '#f59e0b', bg: '#fffbeb', border: '#fde68a', text: '#b45309' },
  Shopping: { color: '#8b5cf6', bg: '#f5f3ff', border: '#ddd6fe', text: '#6d28d9' },
  Other: { color: '#10b981', bg: '#ecfdf5', border: '#a7f3d0', text: '#047857' },
};

export function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

export function formatDateLabel(dateStr) {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) return dateStr;
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatMonthLabel(monthStr) {
  if (!monthStr) return 'This Month';
  const [year, month] = monthStr.split('-').map(Number);
  if (!year || !month) return monthStr;
  return new Date(year, month - 1, 1).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
  });
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      (data && data.error) || `Request failed (${response.status})`,
      data && data.details ? data.details : null
    );
  }

  return data;
}

function buildQueryString(filters = {}) {
  const params = new URLSearchParams();
  if (filters.category && filters.category !== 'All') {
    params.set('category', filters.category);
  }
  if (filters.startDate) {
    params.set('startDate', filters.startDate);
  }
  if (filters.endDate) {
    params.set('endDate', filters.endDate);
  }
  if (filters.search && filters.search.trim()) {
    params.set('search', filters.search.trim());
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const authApi = {
  register: (payload) =>
    apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),
  me: () => apiRequest('/auth/me'),
};

export const expensesApi = {
  list: (filters) => apiRequest(`/expenses${buildQueryString(filters)}`),
  summary: (filters) => apiRequest(`/expenses/summary${buildQueryString(filters)}`),
  insights: () => apiRequest('/expenses/insights'),
  create: (payload) =>
    apiRequest('/expenses', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) =>
    apiRequest(`/expenses/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id) => apiRequest(`/expenses/${id}`, { method: 'DELETE' }),
  exportCsv: async (filters) => {
    const token = getStoredToken();
    const response = await fetch(`/api/expenses/export${buildQueryString(filters)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      throw new ApiError(response.status, 'Failed to export CSV.');
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `expenses-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const budgetApi = {
  get: () => apiRequest('/budget'),
  update: (payload) =>
    apiRequest('/budget', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};

