import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Clock, CreditCard, PiggyBank, TrendingUp } from 'lucide-react';

type AnalyticsCardsProps = {
  data?: {
    income?: Array<{ month: string; amount: number }>;
    expenses?: Array<{ month: string; amount: number }>;
    totalIncome?: number;
    totalExpenses?: number;
    savings?: number;
  } | null;
};

export const AnalyticsCards = ({ data }: AnalyticsCardsProps) => {
  const {
    income = [],
    expenses = [],
    totalIncome = 0,
    totalExpenses = 0,
    savings = 0,
  } = data || {};

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
      {/* Total Income Card */}
      <Card className="h-full bg-white border border-slate-200 shadow-sm rounded-2xl">
        <CardHeader className="flex items-center justify-between pb-4">
          <div className="flex items-center space-x-2">
            <CreditCard className="h-5 w-5 text-emerald-500" />
            <h3 className="text-sm font-semibold text-slate-500">Total Income</h3>
          </div>
        </CardHeader>
        <CardContent className="text-center pb-6">
          <p className="text-2xl font-black text-slate-900">
            ₹{totalIncome.toLocaleString()}
          </p>
          <p className="text-xs text-slate-400 mt-1">This month</p>
        </CardContent>
      </Card>

      {/* Total Expenses Card */}
      <Card className="h-full bg-white border border-slate-200 shadow-sm rounded-2xl">
        <CardHeader className="flex items-center justify-between pb-4">
          <div className="flex items-center space-x-2">
            <CreditCard className="h-5 w-5 text-rose-500" />
            <h3 className="text-sm font-semibold text-slate-500">Total Expenses</h3>
          </div>
        </CardHeader>
        <CardContent className="text-center pb-6">
          <p className="text-2xl font-black text-slate-900">
            ₹{totalExpenses.toLocaleString()}
          </p>
          <p className="text-xs text-slate-400 mt-1">This month</p>
        </CardContent>
      </Card>

      {/* Savings Card */}
      <Card className="h-full bg-white border border-slate-200 shadow-sm rounded-2xl">
        <CardHeader className="flex items-center justify-between pb-4">
          <div className="flex items-center space-x-2">
            <PiggyBank className="h-5 w-5 text-indigo-500" />
            <h3 className="text-sm font-semibold text-slate-500">Savings</h3>
          </div>
        </CardHeader>
        <CardContent className="text-center pb-6">
          <p className="text-2xl font-black text-slate-900">
            ₹{savings.toLocaleString()}
          </p>
          <p className="text-xs text-slate-400 mt-1">Income - Expenses</p>
        </CardContent>
      </Card>

      {/* Income vs Expenses Chart Card */}
      <Card className="h-full">
        <CardHeader className="flex items-center justify-between pb-4">
          <div className="flex items-center space-x-2">
            <TrendingUp className="h-5 w-5 text-green-500" />
            <h3 className="text-sm font-medium text-gray-500">Income vs Expenses</h3>
          </div>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={income.map((item, index) => ({
              month: item.month,
              income: item.amount,
              expenses: expenses[index]?.amount || 0,
            }))}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Legend verticalAlign="top" height={30} />
              <Bar dataKey="income" fill="#8884d8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expenses" fill="#82ca9d" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
};