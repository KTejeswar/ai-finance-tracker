import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { TrendingUp, TrendingDown } from 'lucide-react';

type FinancialHealthScoreProps = {
  data?: {
    financialHealthScore?: number;
    monthlyIncome?: number;
    monthlyExpenses?: number;
    savingsRate?: number;
    trend?: 'up' | 'down' | 'stable';
  } | null;
};

export const FinancialHealthScore = ({ data }: FinancialHealthScoreProps) => {
  const {
    financialHealthScore = 0,
    monthlyIncome = 0,
    monthlyExpenses = 0,
    savingsRate = 0,
    trend = 'stable',
  } = data || {};

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <TrendingUp className="h-4 w-4 text-green-500" />
            <h3>Financial Health Score</h3>
          </div>
          <span className={`text-xl font-bold ${
            financialHealthScore >= 80
              ? 'text-green-600'
              : financialHealthScore >= 60
              ? 'text-yellow-600'
              : 'text-red-600'
          }`}>
            {financialHealthScore}/100
          </span>
        </CardTitle>
        <CardDescription>
          Your overall financial health based on income, expenses, and savings.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm text-gray-500">
          <div>
            <span>Monthly Income</span>
            <p className="font-medium">₹{monthlyIncome.toLocaleString()}</p>
          </div>
          <div>
            <span>Monthly Expenses</span>
            <p className="font-medium">₹{monthlyExpenses.toLocaleString()}</p>
          </div>
          <div>
            <span>Savings Rate</span>
            <p className="font-medium">{savingsRate}%</p>
          </div>
          <div>
            <span>Trend</span>
            <p className={`font-medium ${
              trend === 'up' ? 'text-green-600' : 'text-red-600'
            }`}>
              {trend === 'up' ? 'Improving' : 'Declining'}
            </p>
          </div>
        </div>
        <div className="h-24">
          {/* Sparkline visualization placeholder */}
          <div className="text-sm text-gray-500">Trend visualization</div>
        </div>
      </CardContent>
    </Card>
  );
};