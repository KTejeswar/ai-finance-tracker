import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  ChevronDown,
  Sparkles,
} from 'lucide-react';
import { fetchAllTransactions, predictExpenses } from '@/lib/api/transactions';
import { fetchAiInsights } from '@/lib/api/ai';
import { fetchDashboardData } from '@/lib/api/dashboard';
import { fetchUserProfile } from '@/lib/api/users';
import { formatDisplayDate } from '@/lib/date';
import { formatCategoryWithEmoji } from '@/lib/categories';

type DashboardPageProps = {
  onNavigate?: (tab: string) => void;
};

interface TransactionRecord {
  id?: string;
  _id?: string;
  amount: number;
  category: string;
  description: string;
  date: string;
  type: 'income' | 'expense' | string;
}

const formatINR = (amount: number, decimals = 0) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);

const formatCategoryLabel = (cat: string, type?: string) =>
  formatCategoryWithEmoji(cat, type);

function getCurrentMonthValue(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonth(monthValue: string, delta: number): string {
  const [y, m] = monthValue.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getMonthLabel(monthValue: string): string {
  const [y, m] = monthValue.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

function getHealthLabel(score: number, monthlyIncome: number): {
  label: string;
  toneClass: string;
  badgeClass: string;
} {
  if (monthlyIncome <= 0) {
    return {
      label: 'Insufficient income data',
      toneClass: 'text-[#B4BED0]',
      badgeClass: 'bg-[#171C28] text-[#B4BED0] border-white/12',
    };
  }
  if (score >= 75) {
    return {
      label: 'Strong',
      toneClass: 'text-[#6EE7B7]',
      badgeClass: 'bg-emerald-500/15 text-[#6EE7B7] border-emerald-400/30',
    };
  }
  if (score >= 45) {
    return {
      label: 'Steady',
      toneClass: 'text-[#A5B4FC]',
      badgeClass: 'bg-[#818CF8]/15 text-[#C7D2FE] border-[#818CF8]/30',
    };
  }
  return {
    label: 'Needs attention',
    toneClass: 'text-[#FCD34D]',
    badgeClass: 'bg-amber-400/15 text-[#FCD34D] border-amber-400/30',
  };
}

const DARK_TOOLTIP_STYLE = {
  backgroundColor: '#171C28',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '10px',
  color: '#F4F6FA',
  fontSize: '13px',
};

export default function DashboardPage({ onNavigate }: DashboardPageProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthValue);
  const [showHealthDetails, setShowHealthDetails] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ['userProfile'],
    queryFn: fetchUserProfile,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const windowBounds = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const start = new Date(y, m - 6, 1, 0, 0, 0, 0);
    const end = new Date(y, m, 0, 23, 59, 59, 999);
    return {
      startIso: start.toISOString(),
      endIso: end.toISOString(),
    };
  }, [selectedMonth]);

  const {
    data: windowTransactions = [],
    isLoading,
    error,
  } = useQuery<TransactionRecord[]>({
    queryKey: ['dashboardWindow', selectedMonth],
    queryFn: () =>
      fetchAllTransactions({
        start_date: windowBounds.startIso,
        end_date: windowBounds.endIso,
      }),
  });

  const { data: summaryData } = useQuery({
    queryKey: ['dashboard'],
    queryFn: fetchDashboardData,
    retry: 1,
  });

  const prevMonthValue = useMemo(() => shiftMonth(selectedMonth, -1), [selectedMonth]);
  const nextMonthValue = useMemo(() => shiftMonth(selectedMonth, 1), [selectedMonth]);

  const {
    selectedTxs,
    prevTxs,
    trendSeries,
    categorySeries,
    expenseHistoryForPrediction,
  } = useMemo(() => {
    const [selY, selM] = selectedMonth.split('-').map(Number);
    const [prevY, prevM] = prevMonthValue.split('-').map(Number);

    const selList: TransactionRecord[] = [];
    const prevList: TransactionRecord[] = [];
    const catTotals: Record<string, number> = {};

    const monthBuckets: Array<{
      key: string;
      label: string;
      income: number;
      expenses: number;
    }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(selY, selM - 1 - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthBuckets.push({
        key,
        label: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
        income: 0,
        expenses: 0,
      });
    }
    const bucketMap = new Map(monthBuckets.map((b) => [b.key, b]));
    const expenseRecords: TransactionRecord[] = [];

    windowTransactions.forEach((tx) => {
      const d = new Date(tx.date);
      if (Number.isNaN(d.getTime())) return;
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const key = `${y}-${String(m).padStart(2, '0')}`;

      const bucket = bucketMap.get(key);
      if (bucket) {
        if (tx.type === 'income') {
          bucket.income += tx.amount;
        } else {
          bucket.expenses += tx.amount;
        }
      }

      if (tx.type === 'expense') {
        expenseRecords.push(tx);
      }

      if (y === selY && m === selM) {
        selList.push(tx);
        if (tx.type === 'expense') {
          catTotals[tx.category] = (catTotals[tx.category] || 0) + tx.amount;
        }
      } else if (y === prevY && m === prevM) {
        prevList.push(tx);
      }
    });

    const catData = Object.entries(catTotals)
      .map(([category, amount]) => ({
        category: formatCategoryLabel(category, 'expense'),
        amount,
      }))
      .sort((a, b) => b.amount - a.amount);

    return {
      selectedTxs: selList,
      prevTxs: prevList,
      trendSeries: monthBuckets,
      categorySeries: catData,
      expenseHistoryForPrediction: expenseRecords,
    };
  }, [windowTransactions, selectedMonth, prevMonthValue]);

  const distinctExpenseDays = useMemo(() => {
    const days = new Set<string>();
    expenseHistoryForPrediction.forEach((tx) => {
      const d = new Date(tx.date);
      if (!Number.isNaN(d.getTime())) {
        days.add(d.toISOString().split('T')[0]);
      }
    });
    return days.size;
  }, [expenseHistoryForPrediction]);

  const hasSufficientPredictionData =
    expenseHistoryForPrediction.length >= 3 && distinctExpenseDays >= 2;

  const {
    data: predictionData,
    isLoading: isPredicting,
    isError: isPredictionError,
  } = useQuery({
    queryKey: ['expensePrediction', selectedMonth, expenseHistoryForPrediction.length],
    queryFn: () =>
      predictExpenses({
        user_id: String(profile?.id || profile?._id || 'current'),
        transactions: expenseHistoryForPrediction.map((tx) => ({
          amount: tx.amount,
          category: tx.category,
          description: tx.description,
          date: tx.date,
          type: tx.type,
        })),
        months_to_predict: 1,
      }),
    enabled: hasSufficientPredictionData && Boolean(profile?.id || profile?._id),
    retry: 0,
    staleTime: 5 * 60 * 1000,
  });

  const { data: aiInsights } = useQuery({
    queryKey: ['aiInsights', windowTransactions.length],
    queryFn: () => fetchAiInsights(3),
    enabled: windowTransactions.length > 0 && Boolean(profile?.id || profile?._id),
    retry: 0,
    staleTime: 5 * 60 * 1000,
  });

  const totalIncome = selectedTxs
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const totalExpenses = selectedTxs
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const netSavings = totalIncome - totalExpenses;

  const prevIncome = prevTxs
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const prevExpenses = prevTxs
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const prevSavings = prevIncome - prevExpenses;

  const formatComparison = (current: number, previous: number): string => {
    if (previous <= 0) {
      return `No prior baseline in ${getMonthLabel(prevMonthValue)}`;
    }
    const pct = ((current - previous) / previous) * 100;
    const sign = pct >= 0 ? '+' : '';
    return `${sign}${pct.toFixed(1)}% vs. ${getMonthLabel(prevMonthValue)}`;
  };

  const savingsRateText =
    totalIncome > 0
      ? `${((netSavings / totalIncome) * 100).toFixed(1)}% savings rate`
      : prevSavings > 0
      ? `Prior month net: ${formatINR(prevSavings)}`
      : 'Income minus expenses';

  const firstName = profile?.full_name?.trim().split(/\s+/)[0];
  const reportingLabel = getMonthLabel(selectedMonth);
  const nextMonthLabel = getMonthLabel(nextMonthValue);
  const recentList = selectedTxs.slice(0, 10);

  const healthScore: number | null =
    typeof summaryData?.financialHealthScore === 'number'
      ? summaryData.financialHealthScore
      : null;
  const summaryMonthlyIncome = Number(summaryData?.monthlyIncome ?? 0);
  const summaryMonthlyExpenses = Number(summaryData?.monthlyExpenses ?? 0);
  const summarySavingsRate = Number(summaryData?.savingsRate ?? 0);
  const healthMeta = getHealthLabel(healthScore ?? 0, summaryMonthlyIncome);
  const expenseRatio =
    summaryMonthlyIncome > 0
      ? Math.round((summaryMonthlyExpenses / summaryMonthlyIncome) * 100)
      : null;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20" role="status" aria-live="polite">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/15 border-t-[#818CF8]" />
        <span className="ml-3 text-sm font-medium text-[#B4BED0]">Loading dashboard...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm font-medium text-[#FDA4AF]"
      >
        Unable to load dashboard records. Please verify your connection and try again.
      </div>
    );
  }

  const hasTrendData = trendSeries.some((m) => m.income > 0 || m.expenses > 0);
  const predictedAmount = predictionData?.predictions?.[0];
  const predictedRange = predictionData?.confidence_intervals?.[0];

  return (
    <div className="space-y-6">
      {/* Header with Greeting & Month Selector */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#F4F6FA] leading-tight">
            Dashboard
          </h1>
          <p className="text-sm text-[#B4BED0]">
            {firstName ? `Welcome back, ${firstName}. ` : ''}
            Reporting period: <span className="font-medium text-[#F4F6FA]">{reportingLabel}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
            aria-label="Previous month"
            className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-white/12 bg-[#11151F] text-[#B4BED0] hover:bg-[#171C28] hover:text-[#F4F6FA] transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <label htmlFor="dashboard-month-picker" className="sr-only">
            Select reporting month
          </label>
          <input
            id="dashboard-month-picker"
            type="month"
            value={selectedMonth}
            onChange={(e) => {
              if (e.target.value) setSelectedMonth(e.target.value);
            }}
            className="min-h-[44px] rounded-[10px] border border-white/12 bg-[#0D111A] px-3 text-sm font-medium text-[#F4F6FA]"
          />

          <button
            type="button"
            onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
            aria-label="Next month"
            className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-white/12 bg-[#11151F] text-[#B4BED0] hover:bg-[#171C28] hover:text-[#F4F6FA] transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Deficit Alert */}
      {netSavings < 0 && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3 text-sm text-[#FDA4AF]">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#FDA4AF] mt-0.5" aria-hidden="true" />
            <p>
              <span className="font-semibold text-[#F4F6FA]">Monthly cash deficit:</span> Expenses
              in {reportingLabel} exceed income by{' '}
              <span className="font-bold tabular-nums text-[#F4F6FA]">
                {formatINR(Math.abs(netSavings), 2)}
              </span>
              .
            </p>
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[10px] border border-rose-400/40 bg-[#171C28] px-4 text-sm font-medium text-[#FDA4AF] hover:bg-[#1D2433] transition-colors cursor-pointer"
            >
              Review expenses
            </button>
          )}
        </div>
      )}

      {/* KPI Row: 3 Primary Cards */}
      <section aria-label="Monthly summary" className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:gap-6">
        <div className="luminous-card rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-[#B4BED0]">Total income</p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('incomes')}
                className="text-xs font-medium text-[#A5B4FC] hover:text-[#C7D2FE] cursor-pointer"
              >
                View details &rarr;
              </button>
            )}
          </div>
          <p className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#6EE7B7] tabular-nums">
            {formatINR(totalIncome, 2)}
          </p>
          <p className="text-xs text-[#94A3B8]">{formatComparison(totalIncome, prevIncome)}</p>
        </div>

        <div className="luminous-card rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-[#B4BED0]">Total expenses</p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('expenses')}
                className="text-xs font-medium text-[#A5B4FC] hover:text-[#C7D2FE] cursor-pointer"
              >
                View details &rarr;
              </button>
            )}
          </div>
          <p className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#FDA4AF] tabular-nums">
            {formatINR(totalExpenses, 2)}
          </p>
          <p className="text-xs text-[#94A3B8]">{formatComparison(totalExpenses, prevExpenses)}</p>
        </div>

        <div className="luminous-card rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-[#B4BED0]">
              {netSavings < 0 ? 'Monthly cash deficit' : 'Net savings'}
            </p>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                netSavings < 0
                  ? 'border-rose-400/35 bg-rose-500/15 text-[#FDA4AF]'
                  : 'border-emerald-400/35 bg-emerald-500/15 text-[#6EE7B7]'
              }`}
            >
              {netSavings < 0 ? 'Deficit' : 'Surplus'}
            </span>
          </div>
          <p
            className={`text-[28px] sm:text-[32px] font-bold tracking-tight tabular-nums ${
              netSavings < 0 ? 'text-[#FDA4AF]' : 'text-[#F4F6FA]'
            }`}
          >
            {netSavings < 0 ? `−${formatINR(Math.abs(netSavings), 2)}` : formatINR(netSavings, 2)}
          </p>
          <p className="text-xs text-[#94A3B8]">{savingsRateText}</p>
        </div>
      </section>

      {/* Row 1: Wide Income vs Expenses Trend (8 cols) + Financial Health Panel (4 cols with selective conic rim) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Income vs Expenses Trend with Fade Gradients */}
        <section
          aria-label="Income versus expenses trend"
          className="lg:col-span-8 luminous-card rounded-2xl p-6 space-y-4"
        >
          <div>
            <h2 className="text-lg font-semibold text-[#F4F6FA]">Income vs. Expenses Trend</h2>
            <p className="text-xs text-[#94A3B8]">6-month window ending {reportingLabel}</p>
          </div>

          {hasTrendData ? (
            <>
              <div className="h-[280px] w-full" aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendSeries} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                    <defs>
                      <linearGradient id="dashIncomeFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6EE7B7" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="#6EE7B7" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="dashExpenseFill" x1="0" y1="0" x2="0" y2="1">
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
                      dataKey="label"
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
                      formatter={(value) => formatINR(Number(value), 2)}
                      contentStyle={DARK_TOOLTIP_STYLE}
                    />
                    <Legend verticalAlign="top" height={32} iconType="circle" />
                    <Area
                      type="monotone"
                      dataKey="income"
                      name="Income (solid)"
                      stroke="#6EE7B7"
                      strokeWidth={2.25}
                      fill="url(#dashIncomeFill)"
                      dot={{ r: 3, fill: '#6EE7B7' }}
                      activeDot={{ r: 5 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="expenses"
                      name="Expenses (dashed)"
                      stroke="#FDA4AF"
                      strokeWidth={2.25}
                      strokeDasharray="5 4"
                      fill="url(#dashExpenseFill)"
                      dot={{ r: 3, fill: '#FDA4AF' }}
                      activeDot={{ r: 5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="sr-only">
                6-month income versus expenses summary ending {reportingLabel}:{' '}
                {trendSeries
                  .map(
                    (m) =>
                      `${m.label}: income ${formatINR(m.income)}, expenses ${formatINR(m.expenses)}`
                  )
                  .join('; ')}
                .
              </p>
            </>
          ) : (
            <div className="flex h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-white/12 bg-[#0D111A] p-6 text-center">
              <p className="text-sm font-medium text-[#F4F6FA]">
                No transactions in this 6-month window
              </p>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Add income or expenses to see your monthly cash-flow trend.
              </p>
            </div>
          )}
        </section>

        {/* Financial Health Panel (Selective Conic Rim) */}
        <section aria-label="Financial health" className="lg:col-span-4 conic-rim">
          <div className="conic-rim-inner h-full p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-[#F4F6FA]">Financial Health</h2>
                  <p className="text-xs text-[#94A3B8]">Current calendar month</p>
                </div>
                {healthScore !== null && (
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${healthMeta.badgeClass}`}
                  >
                    {healthMeta.label}
                  </span>
                )}
              </div>

              {healthScore !== null && summaryMonthlyIncome > 0 ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className={`text-4xl font-bold tabular-nums ${healthMeta.toneClass}`}>
                      {healthScore}
                    </span>
                    <span className="text-sm font-medium text-[#94A3B8]">/ 100</span>
                  </div>

                  <div className="h-2 w-full rounded-full bg-[#171C28]">
                    <div
                      className="h-2 rounded-full bg-[#818CF8]"
                      style={{ width: `${Math.min(Math.max(healthScore, 0), 100)}%` }}
                    />
                  </div>

                  <dl className="space-y-2 border-t border-white/8 pt-3 text-sm">
                    <div className="flex items-center justify-between">
                      <dt className="text-[#B4BED0]">Savings rate</dt>
                      <dd className="font-semibold text-[#F4F6FA] tabular-nums">
                        {summarySavingsRate.toFixed(1)}%
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-[#B4BED0]">Expense-to-income ratio</dt>
                      <dd className="font-semibold text-[#F4F6FA] tabular-nums">
                        {expenseRatio !== null ? `${expenseRatio}%` : '—'}
                      </dd>
                    </div>
                  </dl>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-white/12 bg-[#0D111A] p-4 text-sm text-[#B4BED0]">
                  Add at least one income record in the current month to compute an explainable
                  financial health score.
                </div>
              )}
            </div>

            <div className="border-t border-white/8 pt-3">
              <button
                type="button"
                onClick={() => setShowHealthDetails((prev) => !prev)}
                aria-expanded={showHealthDetails}
                className="flex w-full items-center justify-between min-h-[44px] text-xs font-medium text-[#B4BED0] hover:text-[#F4F6FA] cursor-pointer"
              >
                <span>How this is calculated</span>
                <ChevronDown
                  className={`h-4 w-4 text-[#94A3B8] transition-transform ${
                    showHealthDetails ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {showHealthDetails && (
                <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                  Computed by the backend summary service for the current month: 40% weight on
                  savings rate (capped at 50% savings) and 60% weight on keeping expenses below
                  income. Returns 0 when current-month income is zero.
                </p>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Row 2: Spending by Category (6 cols) + Next-Month Spending Estimate (6 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          aria-label="Spending by category"
          className="lg:col-span-6 luminous-card rounded-2xl p-6 space-y-4"
        >
          <div>
            <h2 className="text-lg font-semibold text-[#F4F6FA]">Spending by Category</h2>
            <p className="text-xs text-[#94A3B8]">{reportingLabel}</p>
          </div>

          {categorySeries.length > 0 ? (
            <>
              <div className="h-[260px] w-full" aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    layout="vertical"
                    data={categorySeries.slice(0, 8)}
                    margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="dashCatBarGrad" x1="0" y1="0" x2="1" y2="0">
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
                      dataKey="category"
                      width={116}
                      tick={{ fontSize: 12, fill: '#F4F6FA' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val) => formatINR(Number(val), 2)}
                      contentStyle={DARK_TOOLTIP_STYLE}
                    />
                    <Bar
                      dataKey="amount"
                      name="Expenses"
                      fill="url(#dashCatBarGrad)"
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="sr-only">
                Expenses by category for {reportingLabel}:{' '}
                {categorySeries.map((c) => `${c.category} ${formatINR(c.amount)}`).join(', ')}.
              </p>
            </>
          ) : (
            <div className="flex h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-white/12 bg-[#0D111A] p-6 text-center">
              <p className="text-sm font-medium text-[#F4F6FA]">
                No expenses recorded for {reportingLabel}
              </p>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Log expenses or import a statement to view category distribution.
              </p>
            </div>
          )}
        </section>

        <section
          aria-label="Spending estimate"
          className="lg:col-span-6 luminous-card rounded-2xl p-6 flex flex-col justify-between space-y-4"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-[#F4F6FA]">
                  Next-Month Spending Estimate
                </h2>
                <p className="text-xs text-[#94A3B8]">Target period: {nextMonthLabel}</p>
              </div>
              <span className="rounded-full border border-white/12 bg-[#171C28] px-2.5 py-0.5 text-xs font-medium text-[#B4BED0]">
                ML Forecast
              </span>
            </div>

            {!hasSufficientPredictionData ? (
              <div className="rounded-xl border border-dashed border-white/12 bg-[#0D111A] p-5 space-y-2">
                <p className="text-sm font-medium text-[#F4F6FA]">Insufficient data for forecast</p>
                <p className="text-xs leading-relaxed text-[#94A3B8]">
                  At least 3 expense transactions across 2 or more dates in your 6-month window are
                  required before generating a time-series estimate. Currently:{' '}
                  {expenseHistoryForPrediction.length} expense(s) across {distinctExpenseDays}{' '}
                  date(s).
                </p>
              </div>
            ) : isPredicting ? (
              <div className="py-10 text-sm text-[#B4BED0]">Calculating spending estimate...</div>
            ) : isPredictionError || typeof predictedAmount !== 'number' ? (
              <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-5 space-y-1.5">
                <p className="text-sm font-medium text-[#FCD34D]">
                  Prediction service unavailable
                </p>
                <p className="text-xs text-[#FCD34D]/85">
                  The ML prediction service did not return a forecast. Your recorded transactions
                  and totals remain unaffected.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="text-3xl font-bold tracking-tight text-[#F4F6FA] tabular-nums">
                    {formatINR(Math.max(0, predictedAmount), 2)}
                  </p>
                  {Array.isArray(predictedRange) && predictedRange.length === 2 && (
                    <p className="mt-1 text-xs text-[#B4BED0] tabular-nums">
                      Model interval: {formatINR(Math.max(0, predictedRange[0]), 0)} &ndash;{' '}
                      {formatINR(Math.max(0, predictedRange[1]), 0)}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-white/8 bg-[#171C28] p-3.5 text-xs text-[#B4BED0] leading-relaxed">
                  <span className="font-medium text-[#F4F6FA]">Data basis &amp; limitations:</span>{' '}
                  Estimated using Prophet on {expenseHistoryForPrediction.length} expense records
                  from the 6-month window ending {reportingLabel}. Forecasts do not account for
                  unlogged upcoming bills or one-time purchases.
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Row 2.5: AI Financial Insights & Anomaly Alerts */}
      {aiInsights && aiInsights.transaction_count > 0 && (
        <section
          aria-label="AI insights and anomaly alerts"
          className="luminous-card rounded-2xl p-6 space-y-4"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#A5B4FC]" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-[#F4F6FA]">
                AI Insights &amp; Spending Alerts
              </h2>
            </div>
            <span className="text-xs text-[#94A3B8]">
              Powered by IsolationForest &amp; {aiInsights.recommendations.source} advisor
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Recommendations */}
            <div className="lg:col-span-7 rounded-xl border border-white/8 bg-[#171C28]/70 p-4 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4FC]">
                Personalized Recommendations
              </p>
              <ul className="space-y-2 text-sm text-[#B4BED0] list-disc pl-5">
                {aiInsights.recommendations.recommendations.map((rec) => (
                  <li key={rec}>{rec}</li>
                ))}
              </ul>
            </div>

            {/* Anomaly & Spike Alerts */}
            <div className="lg:col-span-5 rounded-xl border border-white/8 bg-[#171C28]/70 p-4 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#FCD34D]">
                Unusual Spend &amp; Category Spikes
              </p>
              {aiInsights.anomalies.category_spikes.length === 0 &&
              aiInsights.anomalies.anomalies.length === 0 ? (
                <p className="text-sm text-[#94A3B8]">
                  No unusual spending spikes detected across your recent expense history.
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {aiInsights.anomalies.category_spikes.slice(0, 3).map((spike) => (
                    <li
                      key={spike.category}
                      className="rounded-lg border border-amber-400/20 bg-amber-400/8 px-3 py-2 text-[#FCD34D]"
                    >
                      {spike.message}
                    </li>
                  ))}
                  {aiInsights.anomalies.anomalies.slice(0, 2).map((item, idx) => (
                    <li
                      key={`${item.date}-${idx}`}
                      className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-[#FDA4AF]"
                    >
                      <span className="font-semibold">
                        {formatCategoryLabel(item.category, 'expense')} ({formatINR(item.amount, 0)}):
                      </span>{' '}
                      {item.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Row 3: Recent Transactions (up to 10) */}
      <section
        aria-label="Recent transactions"
        className="luminous-card rounded-2xl overflow-hidden"
      >
        <div className="flex flex-col gap-2 border-b border-white/8 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#F4F6FA]">Recent Transactions</h2>
            <p className="text-xs text-[#94A3B8]">
              Showing up to 10 records for {reportingLabel}
            </p>
          </div>
          {onNavigate && (
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('incomes')}
                className="text-xs font-medium text-[#A5B4FC] hover:text-[#C7D2FE] cursor-pointer"
              >
                All incomes &rarr;
              </button>
              <button
                type="button"
                onClick={() => onNavigate('expenses')}
                className="text-xs font-medium text-[#A5B4FC] hover:text-[#C7D2FE] cursor-pointer"
              >
                All expenses &rarr;
              </button>
            </div>
          )}
        </div>

        {recentList.length > 0 ? (
          <div className="divide-y divide-white/8">
            {recentList.map((tx, idx) => {
              const isIncome = tx.type === 'income';
              const dateLabel = formatDisplayDate(tx.date);
              return (
                <div
                  key={tx.id || tx._id || idx}
                  className="flex items-center justify-between gap-4 px-6 py-3.5 hover:bg-[#171C28]/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        isIncome
                          ? 'border-emerald-400/25 bg-emerald-500/10 text-[#6EE7B7]'
                          : 'border-white/10 bg-[#171C28] text-[#FDA4AF]'
                      }`}
                      aria-hidden="true"
                    >
                      {isIncome ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#F4F6FA]">
                        {tx.description}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                        <span className="rounded-full border border-white/10 bg-[#171C28] px-2 py-0.5 font-medium text-[#B4BED0]">
                          {formatCategoryLabel(tx.category, tx.type)}
                        </span>
                        <span>{isIncome ? 'Income' : 'Expense'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{dateLabel}</span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 text-sm font-semibold tabular-nums ${
                      isIncome ? 'text-[#6EE7B7]' : 'text-[#FDA4AF]'
                    }`}
                  >
                    {isIncome ? `+${formatINR(tx.amount, 2)}` : `−${formatINR(tx.amount, 2)}`}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-6 py-12 text-center space-y-2">
            <p className="text-sm font-medium text-[#F4F6FA]">
              No transactions recorded in {reportingLabel}
            </p>
            <p className="text-xs text-[#94A3B8]">
              Add income or expenses, or import bank SMS alerts and CSV statements.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
