import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchBudgetStatus,
  createBudget,
  updateBudget,
  deleteBudget,
  type BudgetStatusItem,
} from '@/lib/api/budgets';
import { fetchSuggestedBudgets, type BudgetSuggestionItem } from '@/lib/api/ai';
import { Button } from '@/components/button';
import { Label } from '@/components/label';
import { EXPENSE_CATEGORY_OPTIONS, formatCategoryWithEmoji } from '@/lib/categories';
import {
  AlertTriangle,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatINR(value: number): string {
  return `₹${Math.abs(value).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export default function BudgetsPage() {
  const queryClient = useQueryClient();
  const now = new Date();

  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

  // Create / Edit modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetStatusItem | null>(null);
  const [formCategory, setFormCategory] = useState<string>('food');
  const [formAmount, setFormAmount] = useState<string>('');
  const [formMonth, setFormMonth] = useState<number>(now.getMonth() + 1);
  const [formYear, setFormYear] = useState<number>(now.getFullYear());

  // Delete confirmation state
  const [budgetToDelete, setBudgetToDelete] = useState<BudgetStatusItem | null>(null);

  // AI Budget Suggestions modal state
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [isApplyingSuggestions, setIsApplyingSuggestions] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<BudgetSuggestionItem[]>([]);
  const [selectedSuggestionCats, setSelectedSuggestionCats] = useState<Record<string, boolean>>({});
  const [suggestionProjectedTotal, setSuggestionProjectedTotal] = useState(0);

  const {
    data: summary,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['budgetStatus', selectedMonth, selectedYear],
    queryFn: () => fetchBudgetStatus({ month: selectedMonth, year: selectedYear }),
  });

  const budgets = summary?.budgets ?? [];

  const invalidateBudgetQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['budgetStatus'] });
    queryClient.invalidateQueries({ queryKey: ['budgets'] });
  };

  const { mutate: createBudgetMutate, isPending: isCreating } = useMutation({
    mutationFn: createBudget,
    onSuccess: () => {
      invalidateBudgetQueries();
      toast.success('Budget created');
      closeFormModal();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to create budget');
    },
  });

  const { mutate: updateBudgetMutate, isPending: isUpdating } = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { amount?: number; category?: string; month?: number; year?: number } }) =>
      updateBudget(id, data),
    onSuccess: () => {
      invalidateBudgetQueries();
      toast.success('Budget updated');
      closeFormModal();
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to update budget');
    },
  });

  const { mutate: deleteBudgetMutate, isPending: isDeleting } = useMutation({
    mutationFn: deleteBudget,
    onSuccess: () => {
      invalidateBudgetQueries();
      toast.success('Budget deleted');
      setBudgetToDelete(null);
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to delete budget');
    },
  });

  const openCreateModal = () => {
    const usedCategories = new Set(budgets.map((b) => b.category.toLowerCase()));
    const nextAvailable =
      EXPENSE_CATEGORY_OPTIONS.find((opt) => !usedCategories.has(opt.value))?.value || 'food';
    setEditingBudget(null);
    setFormCategory(nextAvailable);
    setFormAmount('');
    setFormMonth(selectedMonth);
    setFormYear(selectedYear);
    setIsFormOpen(true);
  };

  const openEditModal = (budget: BudgetStatusItem) => {
    setEditingBudget(budget);
    setFormCategory(budget.category.toLowerCase());
    setFormAmount(String(budget.amount));
    setFormMonth(budget.month);
    setFormYear(budget.year);
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    setIsFormOpen(false);
    setEditingBudget(null);
    setFormAmount('');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Number(formAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error('Enter a valid budget limit greater than ₹0');
      return;
    }

    if (editingBudget) {
      const targetId = editingBudget._id || editingBudget.id;
      if (!targetId) {
        toast.error('Invalid budget ID');
        return;
      }
      updateBudgetMutate({
        id: targetId,
        data: {
          amount: parsedAmount,
          category: formCategory,
          month: formMonth,
          year: formYear,
        },
      });
      return;
    }

    const duplicate =
      formMonth === selectedMonth &&
      formYear === selectedYear &&
      budgets.some((b) => b.category.toLowerCase() === formCategory.toLowerCase());
    if (duplicate) {
      toast.error(
        `A budget for ${formatCategoryWithEmoji(formCategory)} already exists for ${MONTH_NAMES[formMonth - 1]} ${formYear}. Edit it instead.`
      );
      return;
    }

    createBudgetMutate({
      category: formCategory,
      amount: parsedAmount,
      month: formMonth,
      year: formYear,
    });
  };

  const yearOptions = Array.from({ length: 5 }, (_, idx) => now.getFullYear() - 2 + idx);
  const exceededCount = budgets.filter((b) => b.status === 'exceeded').length;
  const warningCount = budgets.filter((b) => b.status === 'warning').length;
  const isCurrentPeriod =
    selectedMonth === now.getMonth() + 1 && selectedYear === now.getFullYear();

  const handleOpenAiSuggestions = async () => {
    setIsAiModalOpen(true);
    setIsLoadingSuggestions(true);
    try {
      const res = await fetchSuggestedBudgets(0.2);
      setAiSuggestions(res.suggested_budgets);
      setSuggestionProjectedTotal(res.projected_total_spend);
      const initialSelected: Record<string, boolean> = {};
      res.suggested_budgets.forEach((item) => {
        initialSelected[item.category] = true;
      });
      setSelectedSuggestionCats(initialSelected);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load AI budget suggestions');
      setIsAiModalOpen(false);
    } finally {
      setIsLoadingSuggestions(false);
    }
  };

  const handleApplyAiSuggestions = async () => {
    const chosen = aiSuggestions.filter((item) => selectedSuggestionCats[item.category]);
    if (chosen.length === 0) {
      toast.error('Select at least one category to apply');
      return;
    }

    setIsApplyingSuggestions(true);
    try {
      const existingMap = new Map(
        budgets.map((b) => [b.category.toLowerCase(), b])
      );
      await Promise.all(
        chosen.map((item) => {
          const existing = existingMap.get(item.category.toLowerCase());
          const existingId = existing?._id || existing?.id;
          if (existingId) {
            return updateBudget(existingId, { amount: item.suggested_amount });
          }
          return createBudget({
            category: item.category,
            amount: item.suggested_amount,
            month: selectedMonth,
            year: selectedYear,
          });
        })
      );
      invalidateBudgetQueries();
      toast.success(`Applied ${chosen.length} AI-suggested budget${chosen.length === 1 ? '' : 's'}`);
      setIsAiModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to apply AI suggestions');
    } finally {
      setIsApplyingSuggestions(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Period Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#F4F6FA] leading-tight">
            Budgets
          </h1>
          <p className="text-sm text-[#B4BED0]">
            Set monthly category spending caps and track your real-time burn rate.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select budget month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="min-h-[44px] rounded-[10px] border border-white/12 bg-[#0D111A] px-3 text-sm text-[#F4F6FA]"
          >
            {MONTH_NAMES.map((name, index) => (
              <option key={name} value={index + 1}>
                {name}
              </option>
            ))}
          </select>

          <select
            aria-label="Select budget year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="min-h-[44px] rounded-[10px] border border-white/12 bg-[#0D111A] px-3 text-sm text-[#F4F6FA] tabular-nums"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            onClick={handleOpenAiSuggestions}
            className="min-h-[44px] gap-2 rounded-[10px] px-4 cursor-pointer"
          >
            <Sparkles className="h-4 w-4 text-[#A5B4FC]" aria-hidden="true" />
            <span>Suggest with AI</span>
          </Button>

          <Button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] gap-2 bg-[#C7D2FE] hover:bg-[#E0E7FF] text-[#111425] font-semibold rounded-[10px] px-4 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add budget</span>
          </Button>
        </div>
      </div>

      {/* Alert Banner when exceeded or warning */}
      {(exceededCount > 0 || warningCount > 0) && (
        <div
          role="status"
          className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
            exceededCount > 0
              ? 'border-rose-500/30 bg-rose-500/10 text-[#FDA4AF]'
              : 'border-amber-400/30 bg-amber-400/10 text-[#FCD34D]'
          }`}
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {exceededCount > 0
              ? `${exceededCount} ${exceededCount === 1 ? 'category has' : 'categories have'} exceeded the monthly budget${warningCount > 0 ? `, and ${warningCount} more ${warningCount === 1 ? 'is' : 'are'} above 80%` : ''}.`
              : `${warningCount} ${warningCount === 1 ? 'category is' : 'categories are'} above 80% of the monthly limit.`}
          </span>
        </div>
      )}

      {/* States */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20" role="status" aria-live="polite">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/15 border-t-[#818CF8]" />
          <span className="ml-3 text-sm font-medium text-[#B4BED0]">Loading budgets...</span>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center space-y-3"
        >
          <p className="text-sm font-semibold text-[#FDA4AF]">Budgets could not load</p>
          <p className="text-xs text-[#FDA4AF]/85">
            There was a problem retrieving your budget data from the server.
          </p>
          <div>
            <Button type="button" variant="outline" onClick={() => refetch()} className="cursor-pointer">
              Try again
            </Button>
          </div>
        </div>
      ) : (
        <>
          {/* Summary KPI Strip */}
          <section
            aria-label="Monthly budget summary"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="luminous-card rounded-2xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-[#94A3B8]">Total budgeted</p>
              <p className="text-2xl font-bold text-[#F4F6FA] tabular-nums">
                {formatINR(summary?.total_budgeted ?? 0)}
              </p>
              <p className="text-xs text-[#94A3B8]">
                {budgets.length} {budgets.length === 1 ? 'category' : 'categories'} in{' '}
                {MONTH_NAMES[selectedMonth - 1]}
              </p>
            </div>

            <div className="luminous-card rounded-2xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-[#94A3B8]">Spent against budgets</p>
              <p className="text-2xl font-bold text-[#FDA4AF] tabular-nums">
                {formatINR(summary?.total_spent ?? 0)}
              </p>
              <p className="text-xs text-[#94A3B8] tabular-nums">
                {isCurrentPeriod && summary
                  ? `Day ${summary.days_elapsed} of ${summary.days_in_month}`
                  : `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`}
              </p>
            </div>

            <div className="luminous-card rounded-2xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-[#94A3B8]">Remaining allowance</p>
              <p
                className={`text-2xl font-bold tabular-nums ${
                  (summary?.total_remaining ?? 0) >= 0 ? 'text-[#6EE7B7]' : 'text-[#FDA4AF]'
                }`}
              >
                {(summary?.total_remaining ?? 0) >= 0
                  ? formatINR(summary?.total_remaining ?? 0)
                  : `−${formatINR(summary?.total_remaining ?? 0)}`}
              </p>
              <p className="text-xs text-[#94A3B8]">
                {(summary?.total_remaining ?? 0) >= 0 ? 'Available this month' : 'Over total budget'}
              </p>
            </div>

            <div className="luminous-card rounded-2xl p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#94A3B8]">Overall utilization</p>
                <span className="text-sm font-semibold text-[#F4F6FA] tabular-nums">
                  {(summary?.overall_percent_used ?? 0).toFixed(1)}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#171C28] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    (summary?.overall_percent_used ?? 0) >= 100
                      ? 'bg-[#FDA4AF]'
                      : (summary?.overall_percent_used ?? 0) >= 80
                        ? 'bg-[#FCD34D]'
                        : 'bg-[#6EE7B7]'
                  }`}
                  style={{ width: `${Math.min(summary?.overall_percent_used ?? 0, 100)}%` }}
                />
              </div>
              <p className="text-xs text-[#94A3B8]">Across budgeted categories</p>
            </div>
          </section>

          {/* Empty State */}
          {budgets.length === 0 ? (
            <div className="luminous-card rounded-2xl p-10 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#171C28]">
                <Target className="h-6 w-6 text-[#A5B4FC]" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-[#F4F6FA]">
                  No budgets set for {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
                </h2>
                <p className="text-sm text-[#B4BED0] max-w-md mx-auto">
                  Create category limits to track how your expenses pace against your monthly targets.
                </p>
              </div>
              <div>
                <Button
                  type="button"
                  onClick={openCreateModal}
                  className="min-h-[44px] gap-2 bg-[#C7D2FE] hover:bg-[#E0E7FF] text-[#111425] font-semibold rounded-[10px] px-5 cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Create your first budget</span>
                </Button>
              </div>
            </div>
          ) : (
            /* Category Budget Cards */
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {budgets.map((budget) => {
                const key = budget._id || budget.id || `${budget.category}-${budget.month}-${budget.year}`;
                const barColor =
                  budget.status === 'exceeded'
                    ? 'bg-[#FDA4AF]'
                    : budget.status === 'warning'
                      ? 'bg-[#FCD34D]'
                      : 'bg-[#6EE7B7]';
                const badgeStyle =
                  budget.status === 'exceeded'
                    ? 'border-rose-500/30 bg-rose-500/10 text-[#FDA4AF]'
                    : budget.status === 'warning'
                      ? 'border-amber-400/30 bg-amber-400/10 text-[#FCD34D]'
                      : 'border-emerald-400/25 bg-emerald-400/10 text-[#6EE7B7]';
                const statusLabel =
                  budget.status === 'exceeded'
                    ? 'Exceeded'
                    : budget.status === 'warning'
                      ? 'Approaching'
                      : 'On track';

                return (
                  <article
                    key={key}
                    className="luminous-card rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <h2 className="text-base font-semibold text-[#F4F6FA] truncate">
                          {formatCategoryWithEmoji(budget.category)}
                        </h2>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badgeStyle}`}
                        >
                          {statusLabel}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(budget)}
                          aria-label={`Edit ${budget.category} budget`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#94A3B8] hover:bg-[#1D2433] hover:text-[#F4F6FA] transition-colors cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setBudgetToDelete(budget)}
                          aria-label={`Delete ${budget.category} budget`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#94A3B8] hover:bg-rose-500/15 hover:text-[#FDA4AF] transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-semibold text-[#F4F6FA] tabular-nums">
                          {formatINR(budget.spent)}{' '}
                          <span className="font-normal text-[#94A3B8]">
                            of {formatINR(budget.amount)}
                          </span>
                        </span>
                        <span className="font-medium text-[#B4BED0] tabular-nums">
                          {budget.percent_used.toFixed(1)}%
                        </span>
                      </div>

                      <div className="h-2 w-full rounded-full bg-[#171C28] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{ width: `${Math.min(budget.percent_used, 100)}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-3 text-xs text-[#94A3B8] tabular-nums">
                      <span>
                        {budget.remaining >= 0
                          ? `${formatINR(budget.remaining)} left`
                          : `${formatINR(budget.remaining)} over`}
                      </span>
                      {isCurrentPeriod && budget.spent > 0 ? (
                        <span>
                          Pace: {formatINR(budget.daily_burn_rate)}/day · Est.{' '}
                          {formatINR(budget.projected_spend)}
                        </span>
                      ) : (
                        <span>
                          {MONTH_NAMES[budget.month - 1]} {budget.year}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Create / Edit Budget Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="budget-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeFormModal();
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#11151F] p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h2 id="budget-modal-title" className="text-lg font-semibold text-[#F4F6FA]">
                {editingBudget ? 'Edit budget' : 'Add monthly budget'}
              </h2>
              <button
                type="button"
                onClick={closeFormModal}
                aria-label="Close modal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#94A3B8] hover:bg-[#1D2433] hover:text-[#F4F6FA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="budget-category" className="text-xs font-medium text-[#B4BED0]">
                  Expense category
                </Label>
                <select
                  id="budget-category"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full min-h-[44px] rounded-[10px] border border-white/12 bg-[#0D111A] px-3 text-sm text-[#F4F6FA]"
                >
                  {EXPENSE_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.emoji} {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="budget-amount" className="text-xs font-medium text-[#B4BED0]">
                  Monthly limit (INR)
                </Label>
                <input
                  id="budget-amount"
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  placeholder="e.g. 8000"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  className="w-full min-h-[44px] rounded-[10px] border border-white/12 bg-[#0D111A] px-3 text-sm text-[#F4F6FA] tabular-nums"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="budget-month" className="text-xs font-medium text-[#B4BED0]">
                    Month
                  </Label>
                  <select
                    id="budget-month"
                    value={formMonth}
                    onChange={(e) => setFormMonth(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-[10px] border border-white/12 bg-[#0D111A] px-3 text-sm text-[#F4F6FA]"
                  >
                    {MONTH_NAMES.map((name, index) => (
                      <option key={name} value={index + 1}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="budget-year" className="text-xs font-medium text-[#B4BED0]">
                    Year
                  </Label>
                  <select
                    id="budget-year"
                    value={formYear}
                    onChange={(e) => setFormYear(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-[10px] border border-white/12 bg-[#0D111A] px-3 text-sm text-[#F4F6FA] tabular-nums"
                  >
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button type="button" variant="outline" onClick={closeFormModal} className="cursor-pointer">
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isCreating || isUpdating}
                  className="min-h-[44px] bg-[#C7D2FE] hover:bg-[#E0E7FF] text-[#111425] font-semibold rounded-[10px] px-5 cursor-pointer"
                >
                  {isCreating || isUpdating
                    ? 'Saving...'
                    : editingBudget
                      ? 'Save changes'
                      : 'Save budget'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {budgetToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-budget-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBudgetToDelete(null);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-white/12 bg-[#11151F] p-6 shadow-2xl space-y-4">
            <h2 id="delete-budget-title" className="text-lg font-semibold text-[#F4F6FA]">
              Delete budget?
            </h2>
            <p className="text-sm text-[#B4BED0]">
              Remove the {formatCategoryWithEmoji(budgetToDelete.category)} limit of{' '}
              <span className="font-semibold text-[#F4F6FA] tabular-nums">
                {formatINR(budgetToDelete.amount)}
              </span>{' '}
              for {MONTH_NAMES[budgetToDelete.month - 1]} {budgetToDelete.year}? Your recorded
              transactions will not be affected.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setBudgetToDelete(null)}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  const id = budgetToDelete._id || budgetToDelete.id;
                  if (id) deleteBudgetMutate(id);
                }}
                className="min-h-[44px] bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-[#FDA4AF] font-semibold rounded-[10px] px-4 cursor-pointer"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* AI Budget Suggestions Modal */}
      {isAiModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-suggestions-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isApplyingSuggestions) setIsAiModalOpen(false);
          }}
        >
          <div className="w-full max-w-2xl rounded-2xl border border-white/12 bg-[#11151F] p-6 shadow-2xl space-y-5 max-h-[85vh] flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#A5B4FC]" aria-hidden="true" />
                  <h2 id="ai-suggestions-title" className="text-lg font-semibold text-[#F4F6FA]">
                    AI-Suggested Budgets ({MONTH_NAMES[selectedMonth - 1]} {selectedYear})
                  </h2>
                </div>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Based on your spending trend and a 20% savings target.
                  {suggestionProjectedTotal > 0 &&
                    ` Projected spend: ${formatINR(suggestionProjectedTotal)}.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAiModalOpen(false)}
                aria-label="Close AI suggestions modal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#94A3B8] hover:bg-[#1D2433] hover:text-[#F4F6FA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isLoadingSuggestions ? (
              <div className="flex items-center justify-center py-12" role="status">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/15 border-t-[#818CF8]" />
                <span className="ml-3 text-sm text-[#B4BED0]">
                  Analyzing spending history...
                </span>
              </div>
            ) : aiSuggestions.length === 0 ? (
              <div className="rounded-xl border border-white/8 bg-[#171C28] p-6 text-center text-sm text-[#B4BED0]">
                Record a few expense transactions first so the ML model can estimate your category
                budgets.
              </div>
            ) : (
              <div className="overflow-y-auto space-y-2.5 pr-1">
                {aiSuggestions.map((item) => {
                  const checked = Boolean(selectedSuggestionCats[item.category]);
                  return (
                    <label
                      key={item.category}
                      className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border p-3.5 cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#818CF8]/40 bg-[#171C28]'
                          : 'border-white/8 bg-[#0D111A] opacity-70'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedSuggestionCats((prev) => ({
                              ...prev,
                              [item.category]: e.target.checked,
                            }))
                          }
                          className="mt-1 h-4 w-4 accent-[#818CF8]"
                        />
                        <div className="space-y-0.5">
                          <p className="text-sm font-semibold text-[#F4F6FA]">
                            {formatCategoryWithEmoji(item.category)}
                          </p>
                          <p className="text-xs text-[#94A3B8]">{item.rationale}</p>
                        </div>
                      </div>

                      <div className="text-left sm:text-right pl-7 sm:pl-0 shrink-0 tabular-nums">
                        <p className="text-sm font-bold text-[#6EE7B7]">
                          {formatINR(item.suggested_amount)}
                        </p>
                        <p className="text-[11px] text-[#94A3B8]">
                          3m avg: {formatINR(item.avg_3m_spend)}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 border-t border-white/8 pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAiModalOpen(false)}
                disabled={isApplyingSuggestions}
                className="cursor-pointer"
              >
                Close
              </Button>
              {aiSuggestions.length > 0 && (
                <Button
                  type="button"
                  onClick={handleApplyAiSuggestions}
                  disabled={isApplyingSuggestions}
                  className="min-h-[44px] bg-[#C7D2FE] hover:bg-[#E0E7FF] text-[#111425] font-semibold rounded-[10px] px-5 cursor-pointer"
                >
                  {isApplyingSuggestions ? 'Applying...' : 'Apply selected budgets'}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
