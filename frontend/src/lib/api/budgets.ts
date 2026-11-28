import { API_BASE_URL } from '@/lib/constants';

export interface BudgetRecord {
  _id?: string;
  id?: string;
  user_id?: string;
  amount: number;
  category: string;
  month: number;
  year: number;
  created_at?: string;
  updated_at?: string;
}

export interface BudgetStatusItem extends BudgetRecord {
  spent: number;
  remaining: number;
  percent_used: number;
  status: 'on_track' | 'warning' | 'exceeded';
  daily_burn_rate: number;
  projected_spend: number;
}

export interface BudgetStatusSummary {
  month: number;
  year: number;
  days_elapsed: number;
  days_in_month: number;
  total_budgeted: number;
  total_spent: number;
  total_remaining: number;
  overall_percent_used: number;
  budgets: BudgetStatusItem[];
}

export const fetchBudgets = async (params: {
  skip?: number;
  limit?: number;
  month?: number;
  year?: number;
}): Promise<BudgetRecord[]> => {
  const token = localStorage.getItem('token');
  const queryParams = new URLSearchParams();
  if (params.skip !== undefined) queryParams.append('skip', params.skip.toString());
  if (params.limit !== undefined) queryParams.append('limit', params.limit.toString());
  if (params.month !== undefined) queryParams.append('month', params.month.toString());
  if (params.year !== undefined) queryParams.append('year', params.year.toString());

  const response = await fetch(`${API_BASE_URL}/api/v1/budgets/?${queryParams.toString()}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Failed to fetch budgets');
  }

  return response.json();
};

export const fetchBudgetStatus = async (params: {
  month?: number;
  year?: number;
}): Promise<BudgetStatusSummary> => {
  const token = localStorage.getItem('token');
  const queryParams = new URLSearchParams();
  if (params.month !== undefined) queryParams.append('month', params.month.toString());
  if (params.year !== undefined) queryParams.append('year', params.year.toString());

  const response = await fetch(`${API_BASE_URL}/api/v1/budgets/status?${queryParams.toString()}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Failed to fetch budget status');
  }

  return response.json();
};

export const createBudget = async (budgetData: {
  amount: number;
  category: string;
  month: number;
  year: number;
}): Promise<BudgetRecord> => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE_URL}/api/v1/budgets/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(budgetData),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Failed to create budget');
  }

  return response.json();
};

export const updateBudget = async (
  budgetId: string,
  budgetData: {
    amount?: number;
    category?: string;
    month?: number;
    year?: number;
  }
): Promise<BudgetRecord> => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE_URL}/api/v1/budgets/${budgetId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(budgetData),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Failed to update budget');
  }

  return response.json();
};

export const deleteBudget = async (budgetId: string): Promise<null> => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE_URL}/api/v1/budgets/${budgetId}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Failed to delete budget');
  }

  if (response.status === 204) {
    return null;
  }

  return response.json().catch(() => null);
};
