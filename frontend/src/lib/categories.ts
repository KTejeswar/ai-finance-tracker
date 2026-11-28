export interface CategoryOption {
  value: string;
  label: string;
  emoji: string;
}

export const INCOME_CATEGORY_OPTIONS: CategoryOption[] = [
  { value: 'salary', label: 'Salary', emoji: '💼' },
  { value: 'freelance', label: 'Freelance', emoji: '💻' },
  { value: 'business', label: 'Business', emoji: '🏢' },
  { value: 'investment', label: 'Investment', emoji: '📈' },
  { value: 'rental', label: 'Rental', emoji: '🏠' },
  { value: 'gift', label: 'Gift', emoji: '🎁' },
  { value: 'refund', label: 'Refund', emoji: '↩️' },
  { value: 'interest', label: 'Interest', emoji: '🏦' },
  { value: 'other_income', label: 'Other Income', emoji: '💰' },
  { value: 'other', label: 'Other', emoji: '🪙' },
];

export const EXPENSE_CATEGORY_OPTIONS: CategoryOption[] = [
  { value: 'food', label: 'Food', emoji: '🍽️' },
  { value: 'housing', label: 'Housing', emoji: '🏡' },
  { value: 'utilities', label: 'Utilities', emoji: '⚡' },
  { value: 'transportation', label: 'Transportation', emoji: '🚗' },
  { value: 'healthcare', label: 'Healthcare', emoji: '🩺' },
  { value: 'entertainment', label: 'Entertainment', emoji: '🎬' },
  { value: 'shopping', label: 'Shopping', emoji: '🛍️' },
  { value: 'education', label: 'Education', emoji: '📚' },
  { value: 'travel', label: 'Travel', emoji: '✈️' },
  { value: 'personal_care', label: 'Personal Care', emoji: '🧴' },
  { value: 'debt_loan', label: 'Debt / Loan', emoji: '💳' },
  { value: 'savings_investment', label: 'Savings & Investment', emoji: '🐖' },
  { value: 'donations', label: 'Donations', emoji: '🤝' },
  { value: 'other_expense', label: 'Other Expense', emoji: '🧾' },
  { value: 'other', label: 'Other', emoji: '📦' },
];

export const INCOME_CATEGORY_SET = new Set(INCOME_CATEGORY_OPTIONS.map((c) => c.value));
export const EXPENSE_CATEGORY_SET = new Set(EXPENSE_CATEGORY_OPTIONS.map((c) => c.value));

export function getCategoryOption(category: string, type?: string): CategoryOption {
  const pool =
    type === 'income'
      ? INCOME_CATEGORY_OPTIONS
      : type === 'expense'
      ? EXPENSE_CATEGORY_OPTIONS
      : [...EXPENSE_CATEGORY_OPTIONS, ...INCOME_CATEGORY_OPTIONS];

  const found = pool.find((o) => o.value === category);
  if (found) return found;

  return {
    value: category,
    label: category.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    emoji: type === 'income' ? '💰' : '📦',
  };
}

export function formatCategoryWithEmoji(category: string, type?: string): string {
  const opt = getCategoryOption(category, type);
  return `${opt.emoji} ${opt.label}`;
}
