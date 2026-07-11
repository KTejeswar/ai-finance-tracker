'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchTransactions } from '@/lib/api/transactions';
import { Button } from '@/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/card';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import { PieChart as RechartsPieChart, Pie } from 'recharts';
import { TrendingUp, CreditCard, Sparkles, Landmark } from 'lucide-react';

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#ec4899', '#8b5cf6', '#6b7280'];

export default function AnalyticsPage() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Fetch transactions from backend database
  const { data: transactions = [], isLoading, error } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => fetchTransactions({ limit: 1000 }),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-650"></div>
        <span className="ml-3 text-slate-500 font-medium">Loading analytics...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-20 text-rose-600 font-semibold">
        Failed to load transactions for analytics. Please check database connectivity.
      </div>
    );
  }

  // Get sliding window of the last 6 months (e.g. Jan, Feb, Mar...)
  const getMonthsList = () => {
    const list = [];
    const date = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(date.getFullYear(), date.getMonth() - i, 1);
      list.push({
        name: d.toLocaleString('default', { month: 'short' }),
        year: d.getFullYear(),
        monthNum: d.getMonth()
      });
    }
    return list;
  };

  const monthsInfo = getMonthsList();

  // Filter transactions by date inputs
  const filteredTxs = transactions.filter((tx: any) => {
    const txDate = new Date(tx.date);
    if (startDate && txDate < new Date(startDate)) return false;
    if (endDate && txDate > new Date(endDate)) return false;
    return true;
  });

  // Calculate monthly stats
  const monthlyData = monthsInfo.map((m) => {
    let income = 0;
    let expenses = 0;
    filteredTxs.forEach((tx: any) => {
      const txDate = new Date(tx.date);
      if (txDate.getMonth() === m.monthNum && txDate.getFullYear() === m.year) {
        if (tx.type === 'income') {
          income += tx.amount;
        } else {
          expenses += tx.amount;
        }
      }
    });
    return {
      month: m.name,
      income,
      expenses,
      savings: income - expenses
    };
  });

  const hasData = transactions.length > 0;
  
  // Falls back to beautiful demo data if database is empty
  const finalMonthlyData = hasData ? monthlyData : [
    { month: 'Jan', income: 50000, expenses: 32000, savings: 18000 },
    { month: 'Feb', income: 52000, expenses: 34000, savings: 18000 },
    { month: 'Mar', income: 48000, expenses: 30000, savings: 18000 },
    { month: 'Apr', income: 55000, expenses: 36000, savings: 19000 },
    { month: 'May', income: 53000, expenses: 38000, savings: 15000 },
    { month: 'Jun', income: 60000, expenses: 40000, savings: 20000 }
  ];

  // Category breakdown (expenses) - Expense Breakdown
  const expenseMap: Record<string, number> = {};
  filteredTxs.forEach((tx: any) => {
    if (tx.type === 'expense') {
      expenseMap[tx.category] = (expenseMap[tx.category] || 0) + tx.amount;
    }
  });

  const expenseBreakdownData = Object.keys(expenseMap).length > 0
    ? Object.keys(expenseMap).map((cat) => ({
        name: cat,
        value: expenseMap[cat]
      }))
    : [
        { name: 'food', value: 12000 },
        { name: 'housing', value: 18000 },
        { name: 'utilities', value: 5000 },
        { name: 'healthcare', value: 3000 },
        { name: 'transportation', value: 4000 },
        { name: 'entertainment', value: 5000 },
        { name: 'shopping', value: 8000 },
        { name: 'education', value: 10000 },
        { name: 'travel', value: 15000 },
        { name: 'other', value: 3000 }
      ];

  // Category breakdown (incomes) - Income Distribution
  const incomeMap: Record<string, number> = {};
  filteredTxs.forEach((tx: any) => {
    if (tx.type === 'income') {
      incomeMap[tx.category] = (incomeMap[tx.category] || 0) + tx.amount;
    }
  });

  const incomeDistributionData = Object.keys(incomeMap).length > 0
    ? Object.keys(incomeMap).map((cat) => ({
        name: cat,
        value: incomeMap[cat]
      }))
    : [
        { name: 'salary', value: 65000 },
        { name: 'freelance', value: 15000 },
        { name: 'investment', value: 8000 },
        { name: 'business', value: 12000 },
        { name: 'gift', value: 2000 },
        { name: 'other', value: 3000 }
      ];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header block */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Analytics</h1>
          <p className="text-sm text-slate-500 mt-1">Visualize monthly income, expenses, and category metrics.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">From</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs rounded-xl p-2 shadow-sm focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">To</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs rounded-xl p-2 shadow-sm focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>
          <Button 
            onClick={() => {
              setStartDate('');
              setEndDate('');
            }} 
            variant="outline" 
            size="sm"
            className="cursor-pointer font-bold border-slate-200 hover:bg-slate-50 rounded-xl"
          >
            Reset
          </Button>
        </div>
      </div>

      {/* Demo Data Alert Banner */}
      {!hasData && (
        <div className="bg-indigo-50 border border-indigo-150 p-4 rounded-2xl flex items-center space-x-3 text-indigo-800 text-sm shadow-sm">
          <Sparkles className="h-5 w-5 text-indigo-655 flex-shrink-0 animate-pulse" />
          <p className="font-medium">
            <strong>Showing Preview Data:</strong> You haven't logged any transactions yet. Add some items under the Incomes or Expenses tabs to see real charts!
          </p>
        </div>
      )}

      {/* 3 Core Charts */}
      <div className="space-y-6">
        {/* Chart 1: Monthly Income vs Expenses */}
        <Card className="bg-white border border-slate-200 shadow-sm rounded-2xl">
          <CardHeader className="pb-4 border-b border-slate-100 mb-4">
            <div className="flex items-center space-x-2">
              <TrendingUp className="h-5 w-5 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-800">Monthly Income vs Expenses</h3>
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={finalMonthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(value) => `₹${parseFloat(value as string).toLocaleString()}`} />
                <Legend verticalAlign="top" height={36} iconType="circle" />
                <Line type="monotone" dataKey="income" stroke="#10b981" strokeWidth={2.5} name="Income" activeDot={{ r: 8 }} />
                <Line type="monotone" dataKey="expenses" stroke="#ef4444" strokeWidth={2.5} name="Expenses" activeDot={{ r: 8 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Chart 2: Expense Breakdown */}
          <Card className="bg-white border border-slate-200 shadow-sm rounded-2xl">
            <CardHeader className="pb-4 border-b border-slate-100 mb-4">
              <div className="flex items-center space-x-2">
                <CreditCard className="h-5 w-5 text-rose-500" />
                <h3 className="text-sm font-bold text-slate-800">Expense Breakdown</h3>
              </div>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={expenseBreakdownData}
                  margin={{ top: 10, right: 10, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} style={{ textTransform: 'capitalize' }} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(val) => `₹${val}`} />
                  <Tooltip formatter={(value) => `₹${parseFloat(value as string).toLocaleString()}`} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {expenseBreakdownData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Chart 3: Income Distribution */}
          <Card className="bg-white border border-slate-200 shadow-sm rounded-2xl">
            <CardHeader className="pb-4 border-b border-slate-100 mb-4">
              <div className="flex items-center space-x-2">
                <Landmark className="h-5 w-5 text-emerald-500" />
                <h3 className="text-sm font-bold text-slate-800">Income Distribution</h3>
              </div>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <RechartsPieChart>
                  <Pie
                    data={incomeDistributionData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
                  >
                    {incomeDistributionData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => `₹${parseFloat(value as string).toLocaleString()}`} />
                  <Legend verticalAlign="bottom" height={45} iconType="circle" wrapperStyle={{ fontSize: '11px', textTransform: 'capitalize' }} />
                </RechartsPieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}