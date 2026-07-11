import { API_BASE_URL } from '@/lib/constants';

export const fetchDashboardData = async () => {
  // Get the token from localStorage
  const token = localStorage.getItem('token');

  if (!token) {
    // Return empty data if no token (user not logged in)
    return {
      financialHealthScore: 0,
      monthlyIncome: 0,
      monthlyExpenses: 0,
      savingsRate: 0,
      trend: 'stable',
      recommendations: [],
      income: [],
      expenses: [],
      totalIncome: 0,
      totalExpenses: 0,
      savings: 0,
      recentTransactions: []
    };
  }

  const response = await fetch(`${API_BASE_URL}/api/v1/dashboard/summary`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Failed to fetch dashboard data');
  }

  return response.json();
};

// Keep the mock function for development/testing when backend is not available
export const fetchDashboardDataMock = async () => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        financialHealthScore: 85,
        monthlyIncome: 5500,
        monthlyExpenses: 3200,
        savingsRate: 42,
        trend: 'up',
        recommendations: [
          {
            id: '1',
            title: 'Reduce dining out expenses',
            description: 'You spent 30% more on dining out this month compared to last month. Consider cooking more meals at home.',
            priority: 'high'
          },
          {
            id: '2',
            title: 'Increase emergency fund',
            description: 'Your emergency fund covers 2.5 months of expenses. Aim for 3-6 months for better financial security.',
            priority: 'medium'
          },
          {
            id: '3',
            title: 'Review subscription services',
            description: 'You have 5 active subscriptions totaling $45/month. Consider canceling unused ones.',
            priority: 'low'
          }
        ],
        income: [
          { month: 'Jan', amount: 5000 },
          { month: 'Feb', amount: 5200 },
          { month: 'Mar', amount: 4800 },
          { month: 'Apr', amount: 5500 },
          { month: 'May', amount: 5300 },
          { month: 'Jun', amount: 5500 }
        ],
        expenses: [
          { month: 'Jan', amount: 3000 },
          { month: 'Feb', amount: 3200 },
          { month: 'Mar', amount: 2900 },
          { month: 'Apr', amount: 3100 },
          { month: 'May', amount: 3300 },
          { month: 'Jun', amount: 3200 }
        ],
        totalIncome: 5500,
        totalExpenses: 3200,
        savings: 2300,
        recentTransactions: [
          {
            id: '1',
            amount: 25.50,
            category: 'food',
            description: 'Lunch at restaurant',
            date: '2024-06-15T12:30:00Z',
            type: 'expense'
          },
          {
            id: '2',
            amount: 120.00,
            category: 'shopping',
            description: 'New clothes',
            date: '2024-06-14T15:45:00Z',
            type: 'expense'
          },
          {
            id: '3',
            amount: 2500.00,
            category: 'salary',
            description: 'Monthly salary',
            date: '2024-06-01T09:00:00Z',
            type: 'income'
          },
          {
            id: '4',
            amount: 45.00,
            category: 'transport',
            description: 'Gas refill',
            date: '2024-06-13T18:20:00Z',
            type: 'expense'
          }
        ]
      });
    }, 1000);
  });
};