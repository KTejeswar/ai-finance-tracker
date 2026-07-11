import { API_BASE_URL } from '@/lib/constants';

export const fetchBudgets = async (params: {
  skip?: number;
  limit?: number;
  month?: number;
  year?: number
}) => {
  const token = localStorage.getItem('token');
  const queryParams = new URLSearchParams();
  if (params.skip) queryParams.append('skip', params.skip.toString());
  if (params.limit) queryParams.append('limit', params.limit.toString());
  if (params.month) queryParams.append('month', params.month.toString());
  if (params.year) queryParams.append('year', params.year.toString());

  const response = await fetch(`${API_BASE_URL}/api/v1/budgets?${queryParams.toString()}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Failed to fetch budgets');
  }

  return response.json();
};

export const createBudget = async (budgetData: {
  amount: number;
  category: string;
  month: number;
  year: number
}) => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE_URL}/api/v1/budgets`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(budgetData),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Failed to create budget');
  }

  return response.json();
};

export const updateBudget = async (budgetId: string, budgetData: {
  amount?: number;
  category?: string;
  month?: number;
  year?: number
}) => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE_URL}/api/v1/budgets/${budgetId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(budgetData),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Failed to update budget');
  }

  return response.json();
};

export const deleteBudget = async (budgetId: string) => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE_URL}/api/v1/budgets/${budgetId}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Failed to delete budget');
  }

  return response.json();
};