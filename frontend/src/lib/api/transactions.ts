import { API_BASE_URL } from '@/lib/constants';

export const fetchTransactions = async (params: {
  skip?: number;
  limit?: number;
  category?: string;
  start_date?: string;
  end_date?: string;
  transaction_type?: string
}) => {
  const token = localStorage.getItem('token');
  const queryParams = new URLSearchParams();
  if (params.skip) queryParams.append('skip', params.skip.toString());
  if (params.limit) queryParams.append('limit', params.limit.toString());
  if (params.category) queryParams.append('category', params.category);
  if (params.start_date) queryParams.append('start_date', params.start_date);
  if (params.end_date) queryParams.append('end_date', params.end_date);
  if (params.transaction_type) queryParams.append('transaction_type', params.transaction_type);

  const response = await fetch(`${API_BASE_URL}/api/v1/transactions?${queryParams.toString()}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Failed to fetch transactions');
  }

  return response.json();
};

export const fetchAllTransactions = async (params: {
  category?: string;
  start_date?: string;
  end_date?: string;
  transaction_type?: string;
}) => {
  const pageSize = 500;
  let skip = 0;
  const all: any[] = [];

  while (true) {
    const batch = await fetchTransactions({
      ...params,
      skip,
      limit: pageSize,
    });
    if (!Array.isArray(batch) || batch.length === 0) break;
    all.push(...batch);
    if (batch.length < pageSize) break;
    skip += pageSize;
  }

  return all;
};

export const predictExpenses = async (payload: {
  user_id: string;
  transactions: Array<{
    amount: number;
    category: string;
    description: string;
    date: string;
    type: string;
  }>;
  months_to_predict?: number;
}) => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE_URL}/api/v1/ai/predict-expenses`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({
      ...payload,
      months_to_predict: payload.months_to_predict ?? 1,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Prediction service unavailable');
  }

  return response.json() as Promise<{
    predictions: number[];
    confidence_intervals?: Array<[number, number]>;
  }>;
};

export const createTransaction = async (transactionData: {
  amount: number;
  category: string;
  description: string;
  date: string;
  type: string;
  receipt_url?: string;
  notes?: string
}) => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE_URL}/api/v1/transactions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(transactionData),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Failed to create transaction');
  }

  return response.json();
};

export const updateTransaction = async (transactionId: string, transactionData: {
  amount?: number;
  category?: string;
  description?: string;
  date?: string;
  type?: string;
  receipt_url?: string;
  notes?: string
}) => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE_URL}/api/v1/transactions/${transactionId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(transactionData),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Failed to update transaction');
  }

  return response.json();
};

export const deleteTransaction = async (transactionId: string) => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE_URL}/api/v1/transactions/${transactionId}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Failed to delete transaction');
  }

  // 204 No Content — no body to parse
  return null;
};

export const classifyTransaction = async (description: string, transactionType: string) => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE_URL}/api/v1/ai/classify-transaction`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({ description, transaction_type: transactionType }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Failed to classify transaction');
  }

  return response.json();
};