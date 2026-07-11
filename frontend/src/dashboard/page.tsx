'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchTransactions } from '@/lib/api/transactions';
import { Card, CardContent, CardHeader } from '@/components/card';
import { PieChart, Pie, BarChart, Bar, XAxis, YAxis, CartesianGrid, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { CreditCard, PiggyBank, Landmark } from 'lucide-react';

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#ec4899', '#8b5cf6', '#6b7280'];

type DashboardPageProps = {
  onNavigate?: (tab: string) => void;
};

export default function DashboardPage({ onNavigate }: DashboardPageProps) {
  // Query all transactions to aggregate dashboard metrics
  const { data: transactions = [], isLoading, error } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => fetchTransactions({ limit: 1000 }),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-650"></div>
        <span className="ml-3 text-slate-500 font-medium">Loading financial overview...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-20 text-rose-655 font-bold">
        Failed to connect to database for dashboard stats.
      </div>
    );
  }

  const hasData = transactions.length > 0;

  // Calculate Summary Metrics
  const incomes = transactions.filter((tx: any) => tx.type === 'income');
  const expenses = transactions.filter((tx: any) => tx.type === 'expense');

  const totalIncome = incomes.reduce((sum: number, tx: any) => sum + tx.amount, 0);
  const totalExpenses = expenses.reduce((sum: number, tx: any) => sum + tx.amount, 0);
  const savings = totalIncome - totalExpenses;

  // Aggregate Expenses by Category
  const expenseMap: Record<string, number> = {};
  expenses.forEach((tx: any) => {
    expenseMap[tx.category] = (expenseMap[tx.category] || 0) + tx.amount;
  });

  const expenseCategoryData = Object.keys(expenseMap).map((cat) => ({
    name: cat,
    value: expenseMap[cat]
  }));

  // Aggregate Income by Source
  const incomeMap: Record<string, number> = {};
  incomes.forEach((tx: any) => {
    incomeMap[tx.category] = (incomeMap[tx.category] || 0) + tx.amount;
  });

  const incomeSourceData = Object.keys(incomeMap).map((cat) => ({
    name: cat,
    value: incomeMap[cat]
  }));

  const recentList = transactions.slice(0, 10);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">Your financial overview at a glance.</p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-6 md:grid-cols-3">
        {/* Total Income */}
        <Card className="h-full bg-white border border-slate-200 shadow-sm rounded-2xl">
          <CardHeader className="flex items-center justify-between pb-4">
            <div className="flex items-center space-x-2">
              <Landmark className="h-5 w-5 text-emerald-500" />
              <h3 className="text-sm font-semibold text-slate-500">Total Income</h3>
            </div>
          </CardHeader>
          <CardContent className="text-left pb-6">
            <p className="text-3xl font-black text-slate-900">
              ₹{totalIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p 
              onClick={() => onNavigate?.('incomes')}
              className="text-xs text-indigo-650 hover:text-indigo-700 font-bold mt-2 flex items-center gap-1 cursor-pointer"
            >
              <span>View details</span>
              <span>&rarr;</span>
            </p>
          </CardContent>
        </Card>

        {/* Total Expenses */}
        <Card className="h-full bg-white border border-slate-200 shadow-sm rounded-2xl">
          <CardHeader className="flex items-center justify-between pb-4">
            <div className="flex items-center space-x-2">
              <CreditCard className="h-5 w-5 text-rose-500" />
              <h3 className="text-sm font-semibold text-slate-500">Total Expenses</h3>
            </div>
          </CardHeader>
          <CardContent className="text-left pb-6">
            <p className="text-3xl font-black text-slate-900">
              ₹{totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p 
              onClick={() => onNavigate?.('expenses')}
              className="text-xs text-indigo-650 hover:text-indigo-700 font-bold mt-2 flex items-center gap-1 cursor-pointer"
            >
              <span>View details</span>
              <span>&rarr;</span>
            </p>
          </CardContent>
        </Card>

        {/* Savings */}
        <Card className="h-full bg-white border border-slate-200 shadow-sm rounded-2xl">
          <CardHeader className="flex items-center justify-between pb-4">
            <div className="flex items-center space-x-2">
              <PiggyBank className={`h-5 w-5 ${savings < 0 ? 'text-rose-500' : 'text-indigo-500'}`} />
              <h3 className="text-sm font-semibold text-slate-500">Savings</h3>
            </div>
          </CardHeader>
          <CardContent className="text-left pb-6">
            <p className={`text-3xl font-black ${savings < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {savings < 0 ? '-' : ''}₹{Math.abs(savings).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-xs text-slate-450 mt-2 font-medium">
              {savings < 0 ? 'Monthly Cash Deficit' : 'Income minus expenses'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Cash Flow Deficit Warning Alert */}
      {savings < 0 && (
        <div className="bg-rose-50 border border-rose-150 p-4 rounded-2xl flex items-center space-x-3 text-rose-800 text-sm shadow-sm">
          <div className="h-2 w-2 rounded-full bg-rose-500 animate-ping flex-shrink-0" />
          <p className="font-semibold text-left">
            <strong>Cash Flow Deficit Alert:</strong> Your monthly expenses exceed your income by <span className="font-extrabold text-rose-700">₹{Math.abs(savings).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>. Consider reviewing your budgets or category spends to avoid deficit growth.
          </p>
        </div>
      )}

      {/* Two Core Overview Charts */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Expenses by Category */}
        <Card className="h-full bg-white border border-slate-200 shadow-sm rounded-2xl">
          <CardHeader className="pb-4 border-b border-slate-100 mb-4">
            <div className="flex items-center space-x-2">
              <CreditCard className="h-5 w-5 text-rose-500" />
              <h3 className="text-sm font-bold text-slate-800">Expenses by Category</h3>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center min-h-[280px]">
            {expenseCategoryData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={expenseCategoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
                  >
                    {expenseCategoryData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => `₹${parseFloat(val as string).toLocaleString()}`} />
                  <Legend verticalAlign="bottom" height={45} iconType="circle" wrapperStyle={{ fontSize: '11px', textTransform: 'capitalize' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-slate-400 font-semibold py-12">No expense transactions recorded yet.</p>
            )}
          </CardContent>
        </Card>

        {/* Income by Source */}
        <Card className="h-full bg-white border border-slate-200 shadow-sm rounded-2xl">
          <CardHeader className="pb-4 border-b border-slate-100 mb-4">
            <div className="flex items-center space-x-2">
              <Landmark className="h-5 w-5 text-emerald-500" />
              <h3 className="text-sm font-bold text-slate-800">Income by Source</h3>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center min-h-[280px]">
            {incomeSourceData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  layout="vertical"
                  data={incomeSourceData}
                  margin={{ top: 10, right: 30, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                  <XAxis type="number" stroke="#94a3b8" fontSize={11} tickFormatter={(val) => `₹${val}`} />
                  <YAxis type="category" dataKey="name" stroke="#94a3b8" fontSize={11} width={80} style={{ textTransform: 'capitalize' }} />
                  <Tooltip formatter={(val) => `₹${parseFloat(val as string).toLocaleString()}`} />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                    {incomeSourceData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-slate-400 font-semibold py-12">No income transactions recorded yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions Card */}
      <Card className="bg-white border border-slate-200 shadow-sm rounded-2xl">
        <CardHeader className="pb-4 border-b border-slate-100 mb-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CreditCard className="h-5 w-5 text-indigo-500" />
            <h3 className="text-sm font-bold text-slate-800">Recent Transactions</h3>
          </div>
          {onNavigate && hasData && (
            <button
              onClick={() => onNavigate('expenses')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer border-none bg-transparent"
            >
              View All Transactions &rarr;
            </button>
          )}
        </CardHeader>
        <CardContent>
          {hasData ? (
            <div className="divide-y divide-slate-100">
              {recentList.map((tx: any, idx: number) => {
                const isIncome = tx.type === 'income';
                const dateObj = new Date(tx.date);
                const formattedDate = dateObj.toLocaleDateString('default', { month: 'short', day: 'numeric' });
                return (
                  <div key={tx.id || idx} className="py-4 flex items-center justify-between first:pt-0 last:pb-0">
                    <div className="flex flex-col text-left">
                      <span className="text-sm font-bold text-slate-900">{tx.description}</span>
                      <span className="text-xs font-semibold text-slate-400 capitalize mt-0.5">{tx.category}</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className={`text-sm font-bold flex items-center gap-1 ${
                        isIncome ? 'text-emerald-600' : 'text-rose-600'
                      }`}>
                        {isIncome ? (
                          <>
                            <span className="text-xs font-bold">↑</span>
                            <span>+₹{tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </>
                        ) : (
                          <>
                            <span className="text-xs font-bold">↓</span>
                            <span>-₹{tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </>
                        )}
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold mt-0.5">{formattedDate}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center text-slate-400 font-semibold text-sm">
              No transactions synced yet. Go to the Bank & UPI Sync or Incomes/Expenses sections to log your first transaction!
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}