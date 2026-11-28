import { API_BASE_URL } from '@/lib/constants';

export interface AiForecastResult {
  predictions: number[];
  confidence_intervals: [number, number][];
  model_used?: string;
}

export interface AiAnomalyItem {
  date: string;
  category: string;
  description: string;
  amount: number;
  reason: string;
}

export interface AiCategorySpike {
  category: string;
  current_month_spend: number;
  historical_avg: number;
  multiplier: number;
  message: string;
}

export interface AiInsightsResponse {
  transaction_count: number;
  forecast: AiForecastResult;
  anomalies: {
    anomalies: AiAnomalyItem[];
    category_spikes: AiCategorySpike[];
    model_used?: string;
  };
  financial_health: {
    financial_health_score: number;
    monthly_income: number;
    monthly_expenses: number;
    savings_rate: number;
  };
  recommendations: {
    recommendations: string[];
    source: string;
  };
}

export interface BudgetSuggestionItem {
  category: string;
  suggested_amount: number;
  predicted_spend: number;
  avg_3m_spend: number;
  rationale: string;
}

export interface SuggestedBudgetsResponse {
  suggested_budgets: BudgetSuggestionItem[];
  projected_total_spend: number;
  estimated_monthly_income?: number | null;
  savings_target_pct: number;
}

export interface CategorizeResponse {
  category: string;
  confidence?: number;
  source?: string;
}

export const fetchAiInsights = async (monthsToPredict = 3): Promise<AiInsightsResponse> => {
  const token = localStorage.getItem('token');
  const response = await fetch(
    `${API_BASE_URL}/api/v1/ai/insights?months_to_predict=${monthsToPredict}`,
    {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Failed to load AI insights');
  }

  return response.json();
};

export const fetchSuggestedBudgets = async (
  savingsTargetPct = 0.2
): Promise<SuggestedBudgetsResponse> => {
  const token = localStorage.getItem('token');
  const response = await fetch(
    `${API_BASE_URL}/api/v1/ai/suggest-budgets?savings_target_pct=${savingsTargetPct}`,
    {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Failed to generate AI budget suggestions');
  }

  return response.json();
};

export const categorizeTransactionText = async (
  description: string,
  transactionType: 'income' | 'expense'
): Promise<CategorizeResponse> => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE_URL}/api/v1/ai/categorize`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      description,
      transaction_type: transactionType,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Failed to classify transaction');
  }

  return response.json();
};
