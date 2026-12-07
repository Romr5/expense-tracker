import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  authApi,
  budgetApi,
  expensesApi,
  getStoredToken,
  setStoredToken,
} from './api/client';
import AuthForm from './components/AuthForm';
import BudgetModal from './components/BudgetModal';
import ExpenseFormModal from './components/ExpenseFormModal';
import ExpenseList from './components/ExpenseList';
import FilterBar from './components/FilterBar';
import Header from './components/Header';
import InsightsSection from './components/InsightsSection';
import SummarySection from './components/SummarySection';

const INITIAL_FILTERS = {
  search: '',
  category: 'All',
  startDate: '',
  endDate: '',
};

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(Boolean(getStoredToken()));

  const [expenses, setExpenses] = useState([]);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [summary, setSummary] = useState(null);
  const [insights, setInsights] = useState(null);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loadingData, setLoadingData] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const hasActiveFilters = useMemo(() => {
    return Boolean(
      filters.search.trim() ||
        (filters.category && filters.category !== 'All') ||
        filters.startDate ||
        filters.endDate
    );
  }, [filters]);

  const handleLogout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore logout network errors when clearing local session
    }
    setStoredToken(null);
    setUser(null);
    setExpenses([]);
    setSummary(null);
    setInsights(null);
    setFilters(INITIAL_FILTERS);
  }, []);

  const loadDashboardData = useCallback(
    async (activeFilters) => {
      if (!getStoredToken()) return;
      if (
        activeFilters.startDate &&
        activeFilters.endDate &&
        activeFilters.startDate > activeFilters.endDate
      ) {
        setErrorBanner('From Date cannot be later than To Date.');
        return;
      }

      setLoadingData(true);
      setErrorBanner('');
      try {
        const [listResult, summaryResult, insightsResult] = await Promise.all([
          expensesApi.list(activeFilters),
          expensesApi.summary(activeFilters),
          expensesApi.insights(),
        ]);
        setExpenses(listResult.expenses || []);
        setFilteredTotal(listResult.filteredTotal || 0);
        setSummary(summaryResult);
        setInsights(insightsResult);
      } catch (err) {
        if (err.status === 401) {
          handleLogout();
          return;
        }
        setErrorBanner(err.message || 'Failed to load expenses.');
      } finally {
        setLoadingData(false);
      }
    },
    [handleLogout]
  );

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }

    authApi
      .me()
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => {
        setCheckingAuth(false);
      });
  }, []);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      loadDashboardData(filters);
    }, 150);
    return () => clearTimeout(timer);
  }, [user, filters, loadDashboardData]);

  const handleAuthenticated = (token, authenticatedUser) => {
    setStoredToken(token);
    setUser(authenticatedUser);
  };

  const handleSaveExpense = async (payload) => {
    if (editingExpense) {
      await expensesApi.update(editingExpense.id, payload);
    } else {
      await expensesApi.create(payload);
    }
    await loadDashboardData(filters);
  };

  const handleDeleteExpense = async (id) => {
    setErrorBanner('');
    try {
      await expensesApi.remove(id);
      await loadDashboardData(filters);
    } catch (err) {
      setErrorBanner(err.message || 'Failed to delete expense.');
    }
  };

  const handleSaveBudget = async (budgetPayload) => {
    const updated = await budgetApi.update(budgetPayload);
    setUser((prev) => (prev ? { ...prev, monthlyBudget: updated.monthlyBudget } : prev));
    await loadDashboardData(filters);
  };

  const handleExportCsv = async () => {
    setExporting(true);
    setErrorBanner('');
    try {
      await expensesApi.exportCsv(filters);
    } catch (err) {
      setErrorBanner(err.message || 'Failed to export CSV.');
    } finally {
      setExporting(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="auth-page">
        <div className="card" style={{ padding: '28px 36px' }}>
          Restoring session...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthForm onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="app-shell">
      <Header
        user={user}
        monthlyBudget={summary?.monthlyBudget ?? user.monthlyBudget ?? 0}
        onAddExpense={() => {
          setEditingExpense(null);
          setExpenseModalOpen(true);
        }}
        onOpenBudget={() => setBudgetModalOpen(true)}
        onLogout={handleLogout}
      />

      <main className="app-main">
        {errorBanner && (
          <div className="alert alert-danger" role="alert">
            <span>{errorBanner}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setErrorBanner('')}
            >
              Dismiss
            </button>
          </div>
        )}

        <SummarySection
          summary={summary}
          hasActiveFilters={hasActiveFilters}
          onOpenBudget={() => setBudgetModalOpen(true)}
        />

        <InsightsSection insights={insights} />

        <FilterBar
          filters={filters}
          onChange={setFilters}
          onClear={() => setFilters(INITIAL_FILTERS)}
          onExportCsv={handleExportCsv}
          exporting={exporting}
          hasActiveFilters={hasActiveFilters}
        />

        <ExpenseList
          expenses={expenses}
          filteredTotal={filteredTotal}
          loading={loadingData}
          hasActiveFilters={hasActiveFilters}
          onEdit={(expense) => {
            setEditingExpense(expense);
            setExpenseModalOpen(true);
          }}
          onDelete={handleDeleteExpense}
          onAddExpense={() => {
            setEditingExpense(null);
            setExpenseModalOpen(true);
          }}
          onClearFilters={() => setFilters(INITIAL_FILTERS)}
        />
      </main>

      <ExpenseFormModal
        isOpen={expenseModalOpen}
        initialExpense={editingExpense}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
      />

      <BudgetModal
        isOpen={budgetModalOpen}
        currentBudget={summary?.monthlyBudget ?? user.monthlyBudget ?? 0}
        currentCategoryBudgets={summary?.categoryBudgets ?? []}
        onClose={() => setBudgetModalOpen(false)}
        onSave={handleSaveBudget}
      />
    </div>
  );
}

