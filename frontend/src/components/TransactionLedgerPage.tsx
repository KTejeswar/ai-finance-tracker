import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchAllTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from '@/lib/api/transactions';
import { categorizeTransactionText } from '@/lib/api/ai';
import { Button } from '@/components/button';
import { Input } from '@/components/input';
import { Label } from '@/components/label';
import { Plus, Pencil, Trash2, Search, X, AlertCircle, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import {
  INCOME_CATEGORY_OPTIONS,
  EXPENSE_CATEGORY_OPTIONS,
  formatCategoryWithEmoji,
} from '@/lib/categories';
import { toNoonUtcIso, toDateInputValue, formatDisplayDate } from '@/lib/date';

interface TransactionRecord {
  id?: string;
  _id?: string;
  amount: number;
  category: string;
  description: string;
  date: string;
  type: 'income' | 'expense';
  notes?: string;
}

interface TransactionLedgerPageProps {
  transactionType: 'income' | 'expense';
}

const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

const formatCategoryLabel = (cat: string, type: 'income' | 'expense') =>
  formatCategoryWithEmoji(cat, type);

export function TransactionLedgerPage({ transactionType }: TransactionLedgerPageProps) {
  const isIncome = transactionType === 'income';
  const queryKeyName = isIncome ? 'incomes' : 'expenses';
  const categoryOptions = isIncome ? INCOME_CATEGORY_OPTIONS : EXPENSE_CATEGORY_OPTIONS;
  const pageTitle = isIncome ? 'Incomes' : 'Expenses';
  const singularLabel = isIncome ? 'income' : 'expense';
  const categoryLabel = isIncome ? 'Source' : 'Category';

  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState('');

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [categoryInput, setCategoryInput] = useState('');
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().split('T')[0]);
  const [descriptionInput, setDescriptionInput] = useState('');
  const [drawerError, setDrawerError] = useState('');
  const [isAutoCategorizing, setIsAutoCategorizing] = useState(false);

  const [txToDelete, setTxToDelete] = useState<TransactionRecord | null>(null);

  const amountInputRef = useRef<HTMLInputElement>(null);
  const cancelDeleteBtnRef = useRef<HTMLButtonElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  const {
    data: records = [],
    isLoading,
    error,
  } = useQuery<TransactionRecord[]>({
    queryKey: [queryKeyName],
    queryFn: () => fetchAllTransactions({ transaction_type: transactionType }),
  });

  const invalidateAllRelated = () => {
    queryClient.invalidateQueries({ queryKey: [queryKeyName] });
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['dashboardWindow'] });
  };

  const closeDrawer = () => {
    setIsDrawerOpen(false);
    setEditingTx(null);
    setDrawerError('');
    requestAnimationFrame(() => lastTriggerRef.current?.focus());
  };

  const { mutate: createMutate, isPending: isCreating } = useMutation({
    mutationFn: createTransaction,
    onSuccess: () => {
      invalidateAllRelated();
      toast.success(isIncome ? 'Income added.' : 'Expense added.');
      closeDrawer();
    },
    onError: (err: Error) => {
      setDrawerError(err.message || `Failed to add ${singularLabel}.`);
    },
  });

  const { mutate: updateMutate, isPending: isUpdating } = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      updateTransaction(id, data),
    onSuccess: () => {
      invalidateAllRelated();
      toast.success(isIncome ? 'Income updated.' : 'Expense updated.');
      closeDrawer();
    },
    onError: (err: Error) => {
      setDrawerError(err.message || `Failed to update ${singularLabel}.`);
    },
  });

  const { mutate: deleteMutate, isPending: isDeleting } = useMutation({
    mutationFn: deleteTransaction,
    onSuccess: () => {
      invalidateAllRelated();
      toast.success(isIncome ? 'Income deleted.' : 'Expense deleted.');
      setTxToDelete(null);
      requestAnimationFrame(() => lastTriggerRef.current?.focus());
    },
    onError: (err: Error) => {
      toast.error(err.message || `Failed to delete ${singularLabel}.`);
    },
  });

  useEffect(() => {
    if (!isDrawerOpen) return;
    requestAnimationFrame(() => amountInputRef.current?.focus());
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isCreating && !isUpdating) closeDrawer();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isDrawerOpen, isCreating, isUpdating]);

  useEffect(() => {
    if (!txToDelete) return;
    requestAnimationFrame(() => cancelDeleteBtnRef.current?.focus());
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        setTxToDelete(null);
        requestAnimationFrame(() => lastTriggerRef.current?.focus());
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [txToDelete, isDeleting]);

  const openAddDrawer = (trigger?: HTMLElement | null) => {
    lastTriggerRef.current = trigger || null;
    setEditingTx(null);
    setAmountInput('');
    setCategoryInput('');
    setDateInput(new Date().toISOString().split('T')[0]);
    setDescriptionInput('');
    setDrawerError('');
    setIsDrawerOpen(true);
  };

  const openEditDrawer = (tx: TransactionRecord, trigger?: HTMLElement | null) => {
    lastTriggerRef.current = trigger || null;
    setEditingTx(tx);
    setAmountInput(String(tx.amount));
    setCategoryInput(tx.category || (isIncome ? 'salary' : 'food'));
    setDateInput(toDateInputValue(tx.date));
    setDescriptionInput(tx.description || '');
    setDrawerError('');
    setIsDrawerOpen(true);
  };

  const handleDrawerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreating || isUpdating) return;

    const parsedAmount = Number(amountInput);
    if (!amountInput || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setDrawerError('Enter an amount greater than ₹0.');
      return;
    }
    if (!categoryInput) {
      setDrawerError(`Select a ${categoryLabel.toLowerCase()}.`);
      return;
    }
    if (!dateInput) {
      setDrawerError('Select a valid date.');
      return;
    }

    setDrawerError('');
    const payload = {
      amount: parsedAmount,
      category: categoryInput,
      date: toNoonUtcIso(dateInput),
      description: descriptionInput.trim() || (isIncome ? 'Income' : 'Expense'),
    };

    if (editingTx) {
      const txId = editingTx.id || editingTx._id;
      if (!txId) {
        setDrawerError('Record identifier is missing.');
        return;
      }
      updateMutate({ id: txId, data: payload });
    } else {
      createMutate({ ...payload, type: transactionType });
    }
  };

  const hasActiveFilters = Boolean(
    searchQuery.trim() || filterCategory || filterMonth || filterYear
  );

  const monthOptions = [
    { value: '1', label: 'January' },
    { value: '2', label: 'February' },
    { value: '3', label: 'March' },
    { value: '4', label: 'April' },
    { value: '5', label: 'May' },
    { value: '6', label: 'June' },
    { value: '7', label: 'July' },
    { value: '8', label: 'August' },
    { value: '9', label: 'September' },
    { value: '10', label: 'October' },
    { value: '11', label: 'November' },
    { value: '12', label: 'December' },
  ];

  const yearOptions = useMemo(() => {
    const years = new Set<number>([new Date().getFullYear()]);
    records.forEach((tx) => {
      const d = new Date(tx.date);
      if (!Number.isNaN(d.getTime())) years.add(d.getFullYear());
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((tx) => {
      if (filterCategory && tx.category !== filterCategory) return false;
      if (filterMonth || filterYear) {
        const d = new Date(tx.date);
        if (Number.isNaN(d.getTime())) return false;
        if (filterMonth && d.getMonth() + 1 !== Number(filterMonth)) return false;
        if (filterYear && d.getFullYear() !== Number(filterYear)) return false;
      }
      if (q) {
        const descMatch = (tx.description || '').toLowerCase().includes(q);
        const catLabel = formatCategoryLabel(tx.category, transactionType).toLowerCase();
        const catMatch = tx.category.toLowerCase().includes(q) || catLabel.includes(q);
        if (!descMatch && !catMatch) return false;
      }
      return true;
    });
  }, [records, searchQuery, filterCategory, filterMonth, filterYear, transactionType]);

  const allTimeTotal = useMemo(() => records.reduce((sum, tx) => sum + tx.amount, 0), [records]);
  const filteredTotal = useMemo(
    () => filteredRecords.reduce((sum, tx) => sum + tx.amount, 0),
    [filteredRecords]
  );

  const isSubmitting = isCreating || isUpdating;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#F4F6FA] leading-tight">
            {pageTitle}
          </h1>
          {isLoading ? (
            <p className="text-sm text-[#B4BED0]">Loading records...</p>
          ) : error ? (
            <p className="text-sm text-[#FDA4AF]">Unable to load totals.</p>
          ) : (
            <p className="text-sm text-[#B4BED0]">
              {hasActiveFilters ? (
                <>
                  Showing <span className="font-semibold text-[#F4F6FA]">{filteredRecords.length}</span>{' '}
                  of {records.length} {records.length === 1 ? 'record' : 'records'} · Filtered total:{' '}
                  <span className="font-semibold text-[#F4F6FA] tabular-nums">
                    {formatINR(filteredTotal)}
                  </span>{' '}
                  <span className="text-[#94A3B8] tabular-nums">
                    (All-time: {formatINR(allTimeTotal)})
                  </span>
                </>
              ) : (
                <>
                  {records.length} {records.length === 1 ? 'record' : 'records'} · Total:{' '}
                  <span className="font-semibold text-[#F4F6FA] tabular-nums">
                    {formatINR(allTimeTotal)}
                  </span>
                </>
              )}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => openAddDrawer(e.currentTarget)}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-[10px] bg-[#C7D2FE] hover:bg-[#E0E7FF] px-4 text-sm font-semibold text-[#111425] transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{isIncome ? 'Add income' : 'Add expense'}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <section
        aria-label={`Filter ${singularLabel} records`}
        className="luminous-card rounded-2xl p-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-4 space-y-1.5">
            <Label htmlFor={`${queryKeyName}-search`} className="text-xs font-medium text-[#B4BED0]">
              Search description or {categoryLabel.toLowerCase()}
            </Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                aria-hidden="true"
              />
              <Input
                id={`${queryKeyName}-search`}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isIncome ? 'e.g. Salary, Freelance...' : 'e.g. Groceries, Rent...'}
                className="pl-9"
              />
            </div>
          </div>

          <div className="lg:col-span-2 space-y-1.5">
            <Label htmlFor={`${queryKeyName}-cat-filter`} className="text-xs font-medium text-[#B4BED0]">
              {categoryLabel}
            </Label>
            <select
              id={`${queryKeyName}-cat-filter`}
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-white/12 bg-[#0D111A] px-3 text-sm text-[#F4F6FA]"
            >
              <option value="">All {categoryLabel.toLowerCase()}s</option>
              {categoryOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.emoji} {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1.5">
            <Label htmlFor={`${queryKeyName}-month-filter`} className="text-xs font-medium text-[#B4BED0]">
              Month
            </Label>
            <select
              id={`${queryKeyName}-month-filter`}
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-white/12 bg-[#0D111A] px-3 text-sm text-[#F4F6FA]"
            >
              <option value="">All months</option>
              {monthOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1.5">
            <Label htmlFor={`${queryKeyName}-year-filter`} className="text-xs font-medium text-[#B4BED0]">
              Year
            </Label>
            <select
              id={`${queryKeyName}-year-filter`}
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-white/12 bg-[#0D111A] px-3 text-sm text-[#F4F6FA]"
            >
              <option value="">All years</option>
              {yearOptions.map((yr) => (
                <option key={yr} value={String(yr)}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <Button
              type="button"
              variant="outline"
              disabled={!hasActiveFilters}
              onClick={() => {
                setSearchQuery('');
                setFilterCategory('');
                setFilterMonth('');
                setFilterYear('');
              }}
              className="w-full cursor-pointer"
            >
              Clear filters
            </Button>
          </div>
        </div>
      </section>

      {/* Records List / Table */}
      <section className="luminous-card rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16" role="status" aria-live="polite">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/15 border-t-[#818CF8]" />
            <span className="ml-3 text-sm font-medium text-[#B4BED0]">
              Loading {pageTitle.toLowerCase()}...
            </span>
          </div>
        ) : error ? (
          <div role="alert" className="p-8 text-center text-sm font-medium text-[#FDA4AF]">
            Unable to load {pageTitle.toLowerCase()}. Please verify your connection and try again.
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-3">
            <p className="text-sm font-medium text-[#F4F6FA]">
              {hasActiveFilters
                ? `No ${singularLabel} records match your current filters.`
                : `No ${singularLabel} records logged yet.`}
            </p>
            <p className="text-xs text-[#94A3B8]">
              {hasActiveFilters
                ? 'Try clearing or adjusting your search, category, month, or year filter.'
                : `Use "${isIncome ? 'Add income' : 'Add expense'}" above to log your first entry.`}
            </p>
            {hasActiveFilters && (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterCategory('');
                    setFilterMonth('');
                    setFilterYear('');
                  }}
                  className="cursor-pointer"
                >
                  Clear filters
                </Button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/8 bg-[#171C28]/70 text-xs font-semibold text-[#94A3B8]">
                  <tr>
                    <th scope="col" className="px-6 py-3.5">
                      Description &amp; {categoryLabel}
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Date
                    </th>
                    <th scope="col" className="px-6 py-3.5 text-right">
                      Amount
                    </th>
                    <th scope="col" className="px-6 py-3.5 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {filteredRecords.map((tx) => {
                    const txId = tx.id || tx._id || '';
                    const dateLabel = formatDisplayDate(tx.date);
                    return (
                      <tr
                        key={txId}
                        className="hover:bg-[#171C28]/70 transition-colors focus-within:bg-[#171C28]/70"
                      >
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-medium text-[#F4F6FA]">{tx.description}</span>
                            <span className="rounded-full border border-white/10 bg-[#171C28] px-2.5 py-0.5 text-xs font-medium text-[#B4BED0]">
                              {formatCategoryLabel(tx.category, transactionType)}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-[#B4BED0] tabular-nums whitespace-nowrap">
                          {dateLabel}
                        </td>
                        <td
                          className={`px-6 py-4 text-right font-semibold tabular-nums whitespace-nowrap ${
                            isIncome ? 'text-[#6EE7B7]' : 'text-[#FDA4AF]'
                          }`}
                        >
                          {isIncome ? `+${formatINR(tx.amount)}` : `−${formatINR(tx.amount)}`}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={(e) => openEditDrawer(tx, e.currentTarget)}
                              aria-label={`Edit ${tx.description}`}
                              className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[#B4BED0] hover:bg-[#1D2433] hover:text-[#F4F6FA] transition-colors cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                lastTriggerRef.current = e.currentTarget;
                                setTxToDelete(tx);
                              }}
                              aria-label={`Delete ${tx.description}`}
                              className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[#94A3B8] hover:bg-rose-500/15 hover:text-[#FDA4AF] transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Transaction Cards */}
            <div className="divide-y divide-white/8 md:hidden">
              {filteredRecords.map((tx) => {
                const txId = tx.id || tx._id || '';
                const dateLabel = formatDisplayDate(tx.date);
                return (
                  <div key={txId} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="font-medium text-[#F4F6FA] truncate">{tx.description}</p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                          <span className="rounded-full border border-white/10 bg-[#171C28] px-2.5 py-0.5 font-medium text-[#B4BED0]">
                            {formatCategoryLabel(tx.category, transactionType)}
                          </span>
                          <span className="tabular-nums">{dateLabel}</span>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-sm font-semibold tabular-nums ${
                          isIncome ? 'text-[#6EE7B7]' : 'text-[#FDA4AF]'
                        }`}
                      >
                        {isIncome ? `+${formatINR(tx.amount)}` : `−${formatINR(tx.amount)}`}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={(e) => openEditDrawer(tx, e.currentTarget)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-white/12 bg-[#171C28] px-3 text-xs font-medium text-[#F4F6FA] hover:bg-[#1D2433] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          lastTriggerRef.current = e.currentTarget;
                          setTxToDelete(tx);
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-medium text-[#FDA4AF] hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Right-Side Drawer (Desktop) / Full-Screen Sheet (Mobile) */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ledger-drawer-title"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => {
              if (!isSubmitting) closeDrawer();
            }}
            aria-hidden="true"
          />

          <div className="relative z-10 flex h-full w-full flex-col bg-[#11151F] sm:max-w-md sm:border-l sm:border-white/12 shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-white/8 px-6">
              <h2 id="ledger-drawer-title" className="text-lg font-semibold text-[#F4F6FA]">
                {editingTx
                  ? `Edit ${singularLabel}`
                  : isIncome
                  ? 'Add income'
                  : 'Add expense'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  if (!isSubmitting) closeDrawer();
                }}
                aria-label="Close panel"
                className="flex h-11 w-11 items-center justify-center rounded-[10px] text-[#94A3B8] hover:bg-[#171C28] hover:text-[#F4F6FA] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleDrawerSubmit}
              noValidate
              className="flex flex-1 flex-col justify-between overflow-y-auto p-6 space-y-6"
            >
              <div className="space-y-4">
                {drawerError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-[10px] border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-[#FDA4AF]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{drawerError}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="tx-amount">Amount (INR)</Label>
                  <Input
                    ref={amountInputRef}
                    id="tx-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="0.00"
                    className="tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tx-category">{categoryLabel}</Label>
                  <select
                    id="tx-category"
                    required
                    value={categoryInput}
                    onChange={(e) => setCategoryInput(e.target.value)}
                    className="min-h-[44px] w-full rounded-[10px] border border-white/12 bg-[#0D111A] px-3 text-sm text-[#F4F6FA]"
                  >
                    <option value="" disabled>
                      Select {categoryLabel.toLowerCase()}
                    </option>
                    {categoryOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tx-date">Date</Label>
                  <Input
                    id="tx-date"
                    type="date"
                    required
                    value={dateInput}
                    onChange={(e) => setDateInput(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="tx-description">Description (optional)</Label>
                    <button
                      type="button"
                      disabled={isAutoCategorizing || descriptionInput.trim().length < 3}
                      onClick={async () => {
                        setIsAutoCategorizing(true);
                        try {
                          const res = await categorizeTransactionText(
                            descriptionInput.trim(),
                            transactionType
                          );
                          const isValidOption = categoryOptions.some(
                            (opt) => opt.value === res.category
                          );
                          if (isValidOption) {
                            setCategoryInput(res.category);
                            toast.success(
                              `Detected ${formatCategoryLabel(res.category, transactionType)}`
                            );
                          } else {
                            toast.info('Could not match a specific category; please select manually.');
                          }
                        } catch {
                          toast.error('Auto-categorize service unavailable');
                        } finally {
                          setIsAutoCategorizing(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#A5B4FC] hover:text-[#C7D2FE] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isAutoCategorizing ? 'Detecting...' : 'Auto-detect category'}</span>
                    </button>
                  </div>
                  <Input
                    id="tx-description"
                    type="text"
                    value={descriptionInput}
                    onChange={(e) => setDescriptionInput(e.target.value)}
                    placeholder={isIncome ? 'e.g. Monthly Salary' : 'e.g. Swiggy / Grocery Store'}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-white/8 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={closeDrawer}
                  className="cursor-pointer"
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="cursor-pointer font-semibold">
                  {isSubmitting
                    ? editingTx
                      ? 'Saving...'
                      : 'Adding...'
                    : editingTx
                    ? 'Save changes'
                    : isIncome
                    ? 'Add income'
                    : 'Add expense'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {txToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => {
              if (!isDeleting) {
                setTxToDelete(null);
                requestAnimationFrame(() => lastTriggerRef.current?.focus());
              }
            }}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-sm luminous-card rounded-2xl p-6 shadow-2xl space-y-5">
            <div className="space-y-2">
              <h2 id="delete-dialog-title" className="text-lg font-semibold text-[#F4F6FA]">
                {isIncome ? 'Delete this income?' : 'Delete this expense?'}
              </h2>
              <p className="text-sm text-[#B4BED0] leading-relaxed">
                This record will be permanently removed and cannot be recovered.
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#171C28] px-4 py-3 flex items-center justify-between gap-3 text-sm">
              <span className="font-medium text-[#F4F6FA] truncate">{txToDelete.description}</span>
              <span className="font-semibold text-[#F4F6FA] tabular-nums shrink-0">
                {formatINR(txToDelete.amount)}
              </span>
            </div>

            <div className="flex items-center justify-end gap-3">
              <Button
                ref={cancelDeleteBtnRef}
                type="button"
                variant="outline"
                disabled={isDeleting}
                onClick={() => {
                  setTxToDelete(null);
                  requestAnimationFrame(() => lastTriggerRef.current?.focus());
                }}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isDeleting}
                onClick={() => {
                  const txId = txToDelete.id || txToDelete._id;
                  if (txId) deleteMutate(txId);
                }}
                className="cursor-pointer"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
