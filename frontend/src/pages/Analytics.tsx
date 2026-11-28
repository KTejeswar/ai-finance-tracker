import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { AlertCircle, Download } from 'lucide-react';
import { fetchAllTransactions } from '@/lib/api/transactions';
import { Button } from '@/components/button';
import { Label } from '@/components/label';
import { formatCategoryWithEmoji } from '@/lib/categories';
import { toDateInputValue } from '@/lib/date';

type PresetKey = 'this_month' | 'last_month' | 'last_6_months' | 'custom';

interface TransactionRecord {
  id?: string;
  _id?: string;
  amount: number;
  category: string;
  description: string;
  date: string;
  type: 'income' | 'expense' | string;
}

const CHART_COLORS = [
  '#818CF8',
  '#6EE7B7',
  '#38BDF8',
  '#FCD34D',
  '#C084FC',
  '#FDA4AF',
  '#2DD4BF',
  '#94A3B8',
];

const DARK_TOOLTIP_STYLE = {
  backgroundColor: '#171C28',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '10px',
  color: '#F4F6FA',
  fontSize: '13px',
};

const formatINR = (amount: number, decimals = 2) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);

const formatCategoryLabel = (cat: string, type?: string) =>
  formatCategoryWithEmoji(cat, type);

function toIsoDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getPresetDates(preset: Exclude<PresetKey, 'custom'>): { from: string; to: string } {
  const now = new Date();
  if (preset === 'this_month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { from: toIsoDateInput(start), to: toIsoDateInput(end) };
  }
  if (preset === 'last_month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: toIsoDateInput(start), to: toIsoDateInput(end) };
  }
  const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { from: toIsoDateInput(start), to: toIsoDateInput(end) };
}

function formatReadableDate(isoDate: string): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function escapeCsvCell(val: string | number): string {
  const str = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AnalyticsPage() {
  const initialRange = useMemo(() => getPresetDates('last_6_months'), []);
  const [preset, setPreset] = useState<PresetKey>('last_6_months');
  const [fromDate, setFromDate] = useState<string>(initialRange.from);
  const [toDate, setToDate] = useState<string>(initialRange.to);

  const {
    data: allTransactions = [],
    isLoading,
    error,
    refetch,
  } = useQuery<TransactionRecord[]>({
    queryKey: ['transactions'],
    queryFn: () => fetchAllTransactions({}),
  });

  const handleSelectPreset = (nextPreset: PresetKey) => {
    setPreset(nextPreset);
    if (nextPreset !== 'custom') {
      const range = getPresetDates(nextPreset);
      setFromDate(range.from);
      setToDate(range.to);
    }
  };

  const handleReset = () => {
    const range = getPresetDates('last_6_months');
    setPreset('last_6_months');
    setFromDate(range.from);
    setToDate(range.to);
  };

  const dateRangeError = useMemo(() => {
    if (fromDate && toDate && fromDate > toDate) {
      return '"From" date must be on or before "To" date.';
    }
    return '';
  }, [fromDate, toDate]);

  const filteredTxs = useMemo(() => {
    if (dateRangeError) return [];
    const startBound = fromDate ? new Date(`${fromDate}T00:00:00.000`) : null;
    const endBound = toDate ? new Date(`${toDate}T23:59:59.999`) : null;

    return allTransactions.filter((tx) => {
      const txDate = new Date(tx.date);
      if (Number.isNaN(txDate.getTime())) return false;
      if (startBound && txDate < startBound) return false;
      if (endBound && txDate > endBound) return false;
      return true;
    });
  }, [allTransactions, fromDate, toDate, dateRangeError]);

  const {
    monthlyTrend,
    hasMissingMonths,
    activeMonthCount,
    expenseCategories,
    incomeSources,
    totalIncome,
    totalExpenses,
    facts,
  } = useMemo(() => {
    const monthTotals = new Map<string, { income: number; expenses: number; count: number }>();
    const expMap: Record<string, number> = {};
    const incMap: Record<string, number> = {};
    let incSum = 0;
    let expSum = 0;

    filteredTxs.forEach((tx) => {
      const d = new Date(tx.date);
      if (Number.isNaN(d.getTime())) return;
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const existing = monthTotals.get(ym) || { income: 0, expenses: 0, count: 0 };
      existing.count += 1;

      if (tx.type === 'income') {
        existing.income += tx.amount;
        incSum += tx.amount;
        incMap[tx.category] = (incMap[tx.category] || 0) + tx.amount;
      } else {
        existing.expenses += tx.amount;
        expSum += tx.amount;
        expMap[tx.category] = (expMap[tx.category] || 0) + tx.amount;
      }
      monthTotals.set(ym, existing);
    });

    const startRef = fromDate
      ? new Date(`${fromDate}T00:00:00`)
      : filteredTxs.length > 0
      ? new Date(Math.min(...filteredTxs.map((t) => new Date(t.date).getTime())))
      : new Date();
    const endRef = toDate
      ? new Date(`${toDate}T00:00:00`)
      : filteredTxs.length > 0
      ? new Date(Math.max(...filteredTxs.map((t) => new Date(t.date).getTime())))
      : new Date();

    const startMonth = new Date(startRef.getFullYear(), startRef.getMonth(), 1);
    const endMonth = new Date(endRef.getFullYear(), endRef.getMonth(), 1);

    const trend: Array<{
      key: string;
      month: string;
      income: number | null;
      expenses: number | null;
      net: number | null;
    }> = [];

    let missingFlag = false;
    let activeMonths = 0;
    const cursor = new Date(startMonth);
    let safety = 0;
    while (cursor <= endMonth && safety < 36) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
      const label = cursor.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const data = monthTotals.get(key);
      if (!data || data.count === 0) {
        missingFlag = true;
        trend.push({ key, month: label, income: null, expenses: null, net: null });
      } else {
        activeMonths += 1;
        trend.push({
          key,
          month: label,
          income: data.income,
          expenses: data.expenses,
          net: data.income - data.expenses,
        });
      }
      cursor.setMonth(cursor.getMonth() + 1);
      safety++;
    }

    const sortedExpenses = Object.entries(expMap)
      .map(([cat, amount]) => ({
        key: cat,
        name: formatCategoryLabel(cat, 'expense'),
        amount,
        share: expSum > 0 ? (amount / expSum) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const sortedIncomes = Object.entries(incMap)
      .map(([cat, amount]) => ({
        key: cat,
        name: formatCategoryLabel(cat, 'income'),
        amount,
        share: incSum > 0 ? (amount / incSum) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const observations: string[] = [];
    if (sortedExpenses.length > 0) {
      const topExp = sortedExpenses[0];
      observations.push(
        `${topExp.name} represents ${topExp.share.toFixed(1)}% of recorded expenses in this period (${formatINR(topExp.amount)}).`
      );
    }
    if (sortedIncomes.length > 0) {
      const topInc = sortedIncomes[0];
      observations.push(
        `${topInc.name} accounts for ${topInc.share.toFixed(1)}% of recorded income in this period (${formatINR(topInc.amount)}).`
      );
    }
    if (incSum > 0 || expSum > 0) {
      const net = incSum - expSum;
      observations.push(
        net >= 0
          ? `Recorded income exceeded expenses by ${formatINR(net)} across ${filteredTxs.length} transaction${filteredTxs.length === 1 ? '' : 's'}.`
          : `Recorded expenses exceeded income by ${formatINR(Math.abs(net))} across ${filteredTxs.length} transaction${filteredTxs.length === 1 ? '' : 's'}.`
      );
    }

    return {
      monthlyTrend: trend,
      hasMissingMonths: missingFlag,
      activeMonthCount: activeMonths,
      expenseCategories: sortedExpenses,
      incomeSources: sortedIncomes,
      totalIncome: incSum,
      totalExpenses: expSum,
      facts: observations,
    };
  }, [filteredTxs, fromDate, toDate]);

  const handleExportCsv = () => {
    if (filteredTxs.length === 0) return;
    const header = ['Date', 'Type', 'Category', 'Description', 'Amount (INR)'].join(',');
    const rows = filteredTxs.map((tx) =>
      [
        escapeCsvCell(toDateInputValue(tx.date)),
        escapeCsvCell(tx.type),
        escapeCsvCell(tx.category),
        escapeCsvCell(tx.description),
        escapeCsvCell(tx.amount.toFixed(2)),
      ].join(',')
    );
    const csvContent = [header, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fintrack-analytics-${fromDate || 'all'}-to-${toDate || 'all'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const periodDescription =
    fromDate && toDate && !dateRangeError
      ? `Reporting period: ${formatReadableDate(fromDate)} – ${formatReadableDate(toDate)}`
      : 'Select a valid date range to inspect cash flow and category breakdowns.';

  const netCashFlow = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? (netCashFlow / totalIncome) * 100 : null;
  const avgMonthlyExpense = activeMonthCount > 0 ? totalExpenses / activeMonthCount : 0;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#F4F6FA] leading-tight">
              Analytics
            </h1>
            <p className="text-sm text-[#B4BED0]">{periodDescription}</p>
          </div>

          {filteredTxs.length > 0 && !dateRangeError && (
            <Button
              type="button"
              variant="outline"
              onClick={handleExportCsv}
              className="gap-2 self-start sm:self-auto cursor-pointer"
            >
              <Download className="h-4 w-4 text-[#A5B4FC]" aria-hidden="true" />
              <span>Export CSV ({filteredTxs.length})</span>
            </Button>
          )}
        </div>

        <div className="luminous-card rounded-2xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Date presets">
              {[
                { key: 'this_month' as const, label: 'This month' },
                { key: 'last_month' as const, label: 'Last month' },
                { key: 'last_6_months' as const, label: 'Last 6 months' },
                { key: 'custom' as const, label: 'Custom' },
              ].map((item) => {
                const active = preset === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectPreset(item.key)}
                    className={`min-h-[44px] rounded-[10px] px-3.5 text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#C7D2FE] text-[#111425] font-semibold'
                        : 'border border-white/12 bg-[#171C28] text-[#B4BED0] hover:bg-[#1D2433] hover:text-[#F4F6FA]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <Label htmlFor="analytics-from" className="text-xs font-medium text-[#B4BED0]">
                  From
                </Label>
                <input
                  id="analytics-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setPreset('custom');
                    setFromDate(e.target.value);
                  }}
                  className="min-h-[44px] rounded-[10px] border border-white/12 bg-[#0D111A] px-3 text-sm text-[#F4F6FA] tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="analytics-to" className="text-xs font-medium text-[#B4BED0]">
                  To
                </Label>
                <input
                  id="analytics-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setPreset('custom');
                    setToDate(e.target.value);
                  }}
                  className="min-h-[44px] rounded-[10px] border border-white/12 bg-[#0D111A] px-3 text-sm text-[#F4F6FA] tabular-nums"
                />
              </div>
              <Button type="button" variant="outline" onClick={handleReset} className="cursor-pointer">
                Reset
              </Button>
            </div>
          </div>

          {dateRangeError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[10px] border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-[#FDA4AF]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{dateRangeError}</span>
            </div>
          )}
        </div>
      </div>

      {/* States */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20" role="status" aria-live="polite">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/15 border-t-[#818CF8]" />
          <span className="ml-3 text-sm font-medium text-[#B4BED0]">Loading analytics...</span>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center space-y-3"
        >
          <p className="text-sm font-semibold text-[#FDA4AF]">Analytics could not load</p>
          <p className="text-xs text-[#FDA4AF]/85">
            There was a problem retrieving your transaction records from the server.
          </p>
          <div>
            <Button type="button" variant="outline" onClick={() => refetch()} className="cursor-pointer">
              Try again
            </Button>
          </div>
        </div>
      ) : allTransactions.length === 0 ? (
        <div className="luminous-card rounded-2xl p-10 text-center space-y-4">
          <h2 className="text-lg font-semibold text-[#F4F6FA]">No transactions have been added</h2>
          <p className="text-sm text-[#B4BED0] max-w-md mx-auto">
            Record your first income or expense, or import bank SMS alerts and CSV statements to see
            trends and breakdowns here.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="#incomes"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#C7D2FE] hover:bg-[#E0E7FF] px-4 text-sm font-semibold text-[#111425] transition-colors"
            >
              Add income
            </a>
            <a
              href="#expenses"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-white/14 bg-[#171C28] hover:bg-[#1D2433] px-4 text-sm font-medium text-[#F4F6FA] transition-colors"
            >
              Add expense
            </a>
            <a
              href="#bank-sync"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-white/14 bg-[#171C28] hover:bg-[#1D2433] px-4 text-sm font-medium text-[#F4F6FA] transition-colors"
            >
              Import SMS / CSV
            </a>
          </div>
        </div>
      ) : !dateRangeError && filteredTxs.length === 0 ? (
        <div className="luminous-card rounded-2xl p-10 text-center space-y-4">
          <h2 className="text-lg font-semibold text-[#F4F6FA]">
            No results match the selected dates
          </h2>
          <p className="text-sm text-[#B4BED0] max-w-md mx-auto">
            You have {allTransactions.length} recorded transaction
            {allTransactions.length === 1 ? '' : 's'}, but none fall between{' '}
            {formatReadableDate(fromDate)} and {formatReadableDate(toDate)}.
          </p>
          <div>
            <Button type="button" variant="outline" onClick={handleReset} className="cursor-pointer">
              Reset date range
            </Button>
          </div>
        </div>
      ) : (
        !dateRangeError && (
          <div className="space-y-6">
            {/* Period KPI Summary Strip */}
            <section aria-label="Period totals" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="luminous-card rounded-2xl p-5 space-y-1.5">
                <p className="text-xs font-medium text-[#94A3B8]">Period income</p>
                <p className="text-2xl font-bold text-[#6EE7B7] tabular-nums">
                  {formatINR(totalIncome)}
                </p>
              </div>
              <div className="luminous-card rounded-2xl p-5 space-y-1.5">
                <p className="text-xs font-medium text-[#94A3B8]">Period expenses</p>
                <p className="text-2xl font-bold text-[#FDA4AF] tabular-nums">
                  {formatINR(totalExpenses)}
                </p>
              </div>
              <div className="luminous-card rounded-2xl p-5 space-y-1.5">
                <p className="text-xs font-medium text-[#94A3B8]">Net cash flow</p>
                <p
                  className={`text-2xl font-bold tabular-nums ${
                    netCashFlow >= 0 ? 'text-[#F4F6FA]' : 'text-[#FDA4AF]'
                  }`}
                >
                  {netCashFlow >= 0
                    ? `+${formatINR(netCashFlow)}`
                    : `−${formatINR(Math.abs(netCashFlow))}`}
                </p>
                {savingsRate !== null && (
                  <p className="text-xs text-[#94A3B8] tabular-nums">
                    {savingsRate.toFixed(1)}% savings rate
                  </p>
                )}
              </div>
              <div className="luminous-card rounded-2xl p-5 space-y-1.5">
                <p className="text-xs font-medium text-[#94A3B8]">Avg. active month spend</p>
                <p className="text-2xl font-bold text-[#F4F6FA] tabular-nums">
                  {formatINR(avgMonthlyExpense)}
                </p>
                <p className="text-xs text-[#94A3B8]">
                  Across {activeMonthCount} active month{activeMonthCount === 1 ? '' : 's'}
                </p>
              </div>
            </section>

            {facts.length > 0 && (
              <section
                aria-label="Period summary observations"
                className="luminous-card rounded-2xl p-5 space-y-2"
              >
                <h2 className="text-sm font-semibold text-[#F4F6FA]">Key observations</h2>
                <ul className="space-y-1 text-sm text-[#B4BED0] list-disc pl-5">
                  {facts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
              </section>
            )}

            {/* 1. Wide Monthly Income vs Expenses */}
            <section
              aria-label="Monthly income versus expenses"
              className="luminous-card rounded-2xl p-6 space-y-4"
            >
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-[#F4F6FA]">
                    Monthly Income vs. Expenses
                  </h2>
                  <p className="text-xs text-[#94A3B8]">{periodDescription}</p>
                </div>
              </div>

              <div className="h-[290px] w-full" aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyTrend} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
                    <defs>
                      <linearGradient id="anaIncomeFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6EE7B7" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="#6EE7B7" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="anaExpenseFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FDA4AF" stopOpacity={0.2} />
                        <stop offset="100%" stopColor="#FDA4AF" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(255,255,255,0.06)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 12, fill: '#94A3B8' }}
                      axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#94A3B8' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`}
                    />
                    <Tooltip
                      formatter={(value) =>
                        value === null || value === undefined
                          ? 'No recorded activity'
                          : formatINR(Number(value))
                      }
                      contentStyle={DARK_TOOLTIP_STYLE}
                    />
                    <Legend verticalAlign="top" height={32} />
                    <Area
                      type="monotone"
                      dataKey="income"
                      name="Income (solid)"
                      stroke="#6EE7B7"
                      strokeWidth={2.25}
                      fill="url(#anaIncomeFill)"
                      dot={{ r: 3.5, fill: '#6EE7B7' }}
                      connectNulls={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="expenses"
                      name="Expenses (dashed)"
                      stroke="#FDA4AF"
                      strokeWidth={2.25}
                      strokeDasharray="5 4"
                      fill="url(#anaExpenseFill)"
                      dot={{ r: 3.5, fill: '#FDA4AF' }}
                      connectNulls={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {hasMissingMonths && (
                <p className="text-xs text-[#94A3B8]">
                  Months with no recorded transactions are shown as gaps rather than ₹0.
                </p>
              )}

              <p className="sr-only">
                Monthly cash flow for {periodDescription}:{' '}
                {monthlyTrend
                  .map((m) =>
                    m.income === null
                      ? `${m.month}: no recorded data`
                      : `${m.month}: income ${formatINR(m.income)}, expenses ${formatINR(m.expenses ?? 0)}`
                  )
                  .join('; ')}
                .
              </p>
            </section>

            {/* 2. Ranked Expense Categories + 3. Income Distribution */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section
                aria-label="Ranked expense categories"
                className="lg:col-span-6 luminous-card rounded-2xl p-6 space-y-5"
              >
                <div>
                  <h2 className="text-lg font-semibold text-[#F4F6FA]">Expense Categories</h2>
                  <p className="text-xs text-[#94A3B8]">
                    Ranked by amount · Total {formatINR(totalExpenses)}
                  </p>
                </div>

                {expenseCategories.length > 0 ? (
                  <>
                    <div
                      className="w-full"
                      style={{ height: Math.max(220, expenseCategories.length * 36) }}
                      aria-hidden="true"
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          layout="vertical"
                          data={expenseCategories}
                          margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                        >
                          <defs>
                            <linearGradient id="anaCatBarGrad" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="rgba(129, 140, 248, 0.55)" />
                              <stop offset="100%" stopColor="#818CF8" />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            horizontal={false}
                            stroke="rgba(255,255,255,0.06)"
                          />
                          <XAxis
                            type="number"
                            tick={{ fontSize: 12, fill: '#94A3B8' }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`}
                          />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={145}
                            tick={{ fontSize: 12, fill: '#F4F6FA' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            formatter={(val) => formatINR(Number(val))}
                            contentStyle={DARK_TOOLTIP_STYLE}
                          />
                          <Bar
                            dataKey="amount"
                            name="Amount"
                            fill="url(#anaCatBarGrad)"
                            radius={[0, 6, 6, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="divide-y divide-white/8 border-t border-white/8 text-sm">
                      {expenseCategories.map((cat) => (
                        <div key={cat.key} className="py-2.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-[#F4F6FA]">{cat.name}</span>
                            <span className="tabular-nums text-[#F4F6FA] font-semibold">
                              {formatINR(cat.amount)}{' '}
                              <span className="text-xs font-normal text-[#94A3B8]">
                                ({cat.share.toFixed(1)}%)
                              </span>
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#171C28]">
                            <div
                              className="h-1.5 rounded-full bg-[#818CF8]"
                              style={{ width: `${Math.min(100, Math.max(2, cat.share))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="py-10 text-center text-sm text-[#94A3B8]">
                    No expense transactions in this date range.
                  </p>
                )}
              </section>

              <section
                aria-label="Income distribution"
                className="lg:col-span-6 luminous-card rounded-2xl p-6 space-y-5"
              >
                <div>
                  <h2 className="text-lg font-semibold text-[#F4F6FA]">Income Distribution</h2>
                  <p className="text-xs text-[#94A3B8]">
                    By source · Total {formatINR(totalIncome)}
                  </p>
                </div>

                {incomeSources.length > 0 ? (
                  <>
                    <div className="h-[240px] w-full" aria-hidden="true">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={incomeSources}
                            dataKey="amount"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={54}
                            outerRadius={84}
                            paddingAngle={2}
                            stroke="#11151F"
                            strokeWidth={2}
                          >
                            {incomeSources.map((entry, idx) => (
                              <Cell
                                key={entry.key}
                                fill={CHART_COLORS[idx % CHART_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val) => formatINR(Number(val))}
                            contentStyle={DARK_TOOLTIP_STYLE}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="divide-y divide-white/8 border-t border-white/8 text-sm">
                      {incomeSources.map((src, idx) => (
                        <div
                          key={src.key}
                          className="flex items-center justify-between gap-3 py-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              aria-hidden="true"
                              className="h-3 w-3 shrink-0 rounded-sm"
                              style={{
                                backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                              }}
                            />
                            <span className="font-medium text-[#F4F6FA] truncate">{src.name}</span>
                          </div>
                          <span className="tabular-nums text-[#F4F6FA] font-semibold shrink-0">
                            {formatINR(src.amount)}{' '}
                            <span className="text-xs font-normal text-[#94A3B8]">
                              ({src.share.toFixed(1)}%)
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="py-10 text-center text-sm text-[#94A3B8]">
                    No income transactions in this date range.
                  </p>
                )}
              </section>
            </div>
          </div>
        )
      )}
    </div>
  );
}
