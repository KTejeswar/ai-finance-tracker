'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchBudgets, createBudget, deleteBudget } from '@/lib/api/budgets';
import { fetchTransactions } from '@/lib/api/transactions';
import { Button } from '@/components/button';
import { Trash2, Plus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Label } from '@/components/label';

export default function BudgetsPage() {
  const queryClient = useQueryClient();

  // Filters state
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState('');

  // Modals state
  const [isAdding, setIsAdding] = useState(false);
  const [budgetToDelete, setBudgetToDelete] = useState<string | null>(null);

  // Form state
  const [category, setCategory] = useState('food');
  const [amount, setAmount] = useState('');
  const [month, setMonth] = useState((new Date().getMonth() + 1).toString());
  const [year, setYear] = useState(new Date().getFullYear().toString());

  // Queries & Mutations
  const { data: budgets = [], isLoading, error } = useQuery({
    queryKey: ['budgets', filterMonth, filterYear],
    queryFn: () =>
      fetchBudgets({
        month: filterMonth ? parseInt(filterMonth) : undefined,
        year: filterYear ? parseInt(filterYear) : undefined,
      }),
  });

  // Fetch all transactions to compute budget spend progress
  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions-all-budgets'],
    queryFn: () => fetchTransactions({ limit: 1000, transaction_type: 'expense' }),
  });

  const { mutate: createBudgetMutate, isPending: isCreating } = useMutation({
    mutationFn: createBudget,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      toast.success('Budget set successfully!');
      setIsAdding(false);
      setCategory('food');
      setAmount('');
      setMonth((new Date().getMonth() + 1).toString());
      setYear(new Date().getFullYear().toString());
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to create budget');
    },
  });

  const { mutate: deleteBudgetMutate, isPending: isDeleting } = useMutation({
    mutationFn: deleteBudget,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      toast.success('Budget deleted');
      setBudgetToDelete(null);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete budget');
    },
  });

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !category || !month || !year) {
      toast.error('All fields are required');
      return;
    }
    createBudgetMutate({
      category,
      amount: parseFloat(amount),
      month: parseInt(month),
      year: parseInt(year),
    });
  };

  // Helper to compute total actual spend in category/period
  const getSpentAmount = (cat: string, mNum: number, yNum: number) => {
    return transactions
      .filter((tx: any) => 
        tx.type === 'expense' && 
        tx.category === cat &&
        new Date(tx.date).getMonth() + 1 === mNum &&
        new Date(tx.date).getFullYear() === yNum
      )
      .reduce((sum: number, tx: any) => sum + tx.amount, 0);
  };

  const hasOverrun = budgets.some((b: any) => {
    const spent = getSpentAmount(b.category, b.month, b.year);
    return spent > b.amount;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Budgets</h1>
          <p className="text-sm text-slate-500 mt-1">Set limits on categories and monitor your monthly spending velocity.</p>
        </div>
        <button 
          onClick={() => setIsAdding(true)} 
          className="flex items-center px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm cursor-pointer"
        >
          <Plus className="mr-1.5 h-4 w-4" /> Add Budget
        </button>
      </div>

      {/* Warning Banner */}
      {!isLoading && !error && hasOverrun && (
        <div className="bg-rose-50 border border-rose-150 p-4 rounded-2xl flex items-center space-x-3 text-rose-800 text-sm shadow-sm">
          <div className="h-2 w-2 rounded-full bg-rose-500 animate-ping flex-shrink-0" />
          <p className="font-semibold">
            <strong>Budget Overrun Alert:</strong> You have exceeded your limits in one or more categories. Review the progress metrics below.
          </p>
        </div>
      )}

      {/* Filters Card */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-col space-y-1">
            <Label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Month</Label>
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-sm rounded-xl p-2 outline-none"
            >
              <option value="">All Months</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
                <option key={m} value={m.toString()}>
                  {new Date(0, m - 1).toLocaleString('default', { month: 'long' })}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col space-y-1">
            <Label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Year</Label>
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-sm rounded-xl p-2 outline-none"
            >
              <option value="">All Years</option>
              {[2024, 2025, 2026, 2027].map((y) => (
                <option key={y} value={y.toString()}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end h-full pt-5">
            <Button
              onClick={() => {
                setFilterMonth('');
                setFilterYear('');
              }}
              variant="outline"
              size="sm"
              className="cursor-pointer font-bold border-slate-200 hover:bg-slate-50 rounded-xl"
            >
              Reset Filters
            </Button>
          </div>
        </div>
      </div>

      {/* Budgets List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="text-center py-12 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
              <p className="text-slate-500 font-medium">Loading your budgets...</p>
            </div>
          ) : error ? (
            <div className="text-center py-12 text-rose-600 font-semibold">
              Failed to load budgets. Please check database connection.
            </div>
          ) : (
            <table className="w-full text-sm text-left text-slate-500">
              <thead className="text-xs text-slate-450 uppercase bg-slate-50 border-b border-slate-200">
                <tr>
                  <th scope="col" className="px-6 py-4 font-bold text-slate-500">Category</th>
                  <th scope="col" className="px-6 py-4 font-bold text-slate-500">Limit Amount</th>
                  <th scope="col" className="px-6 py-4 font-bold text-slate-500">Actual Spent</th>
                  <th scope="col" className="px-6 py-4 font-bold text-slate-500">Progress</th>
                  <th scope="col" className="px-6 py-4 font-bold text-slate-500">Period</th>
                  <th scope="col" className="px-6 py-4 font-bold text-slate-500 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {budgets.length > 0 ? (
                  budgets.map((b: any) => {
                    const spent = getSpentAmount(b.category, b.month, b.year);
                    const limit = b.amount;
                    const ratio = limit > 0 ? spent / limit : 0;
                    const percent = Math.min(ratio * 100, 100);
                    
                    let progressBarColor = 'bg-emerald-500';
                    if (ratio >= 1.0) {
                      progressBarColor = 'bg-rose-500';
                    } else if (ratio >= 0.75) {
                      progressBarColor = 'bg-amber-500';
                    }

                    return (
                      <tr key={b._id || b.id} className="hover:bg-slate-50/55 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-900 capitalize">
                          {b.category}
                        </td>
                        <td className="px-6 py-4 font-bold text-slate-950 text-base">
                          ₹{limit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className={`px-6 py-4 font-extrabold text-base ${ratio >= 1.0 ? 'text-rose-600' : 'text-slate-800'}`}>
                          ₹{spent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="px-6 py-4 w-72">
                          <div className="flex flex-col space-y-1">
                            <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden border border-slate-200/50">
                              <div 
                                className={`h-full rounded-full transition-all duration-500 ${progressBarColor}`}
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                            <div className="flex justify-between items-center text-[10px] font-bold">
                              <span className={ratio >= 1.0 ? 'text-rose-600' : 'text-slate-400'}>
                                {Math.round(ratio * 100)}% Used
                              </span>
                              {ratio >= 1.0 && (
                                <span className="bg-rose-50 text-rose-600 px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider">
                                  Overspent by ₹{(spent - limit).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-xs font-semibold text-slate-500 whitespace-nowrap">
                          {new Date(0, b.month - 1).toLocaleString('default', { month: 'short' })} {b.year}
                        </td>
                        <td className="px-6 py-4 text-right flex justify-end items-center">
                          <button
                            onClick={() => setBudgetToDelete(b._id || b.id)}
                            className="text-rose-600 hover:text-rose-750 p-1.5 rounded-lg hover:bg-rose-50 cursor-pointer"
                            title="Delete budget"
                          >
                            <Trash2 className="h-4.5 w-4.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-400 font-medium">
                      No budgets set. Set your first budget limit to start monitoring your category spends!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* MODAL: Add Budget */}
      {isAdding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in">
          <div className="bg-white border border-slate-200 shadow-2xl rounded-2xl w-full max-w-md p-6 relative">
            <h2 className="text-xl font-bold text-slate-900 mb-4">Set Category Budget</h2>
            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <Label htmlFor="cat">Category</Label>
                <select
                  id="cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 w-full bg-white border border-slate-200 rounded-xl p-2.5 outline-none text-sm text-slate-800"
                >
                  <option value="food">Food</option>
                  <option value="housing">Housing</option>
                  <option value="utilities">Utilities</option>
                  <option value="healthcare">Healthcare</option>
                  <option value="transportation">Transportation</option>
                  <option value="entertainment">Entertainment</option>
                  <option value="shopping">Shopping</option>
                  <option value="education">Education</option>
                  <option value="travel">Travel</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <Label htmlFor="amt">Limit Amount (₹)</Label>
                <input
                  id="amt"
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 w-full bg-white border border-slate-200 rounded-xl p-2.5 outline-none text-sm text-slate-800"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="mth">Month</Label>
                  <select
                    id="mth"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="mt-1 w-full bg-white border border-slate-200 rounded-xl p-2.5 outline-none text-sm text-slate-800"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
                      <option key={m} value={m.toString()}>
                        {new Date(0, m - 1).toLocaleString('default', { month: 'long' })}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="yr">Year</Label>
                  <select
                    id="yr"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="mt-1 w-full bg-white border border-slate-200 rounded-xl p-2.5 outline-none text-sm text-slate-800"
                  >
                    {[2024, 2025, 2026, 2027].map((y) => (
                      <option key={y} value={y.toString()}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setIsAdding(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isCreating} className="bg-indigo-600 hover:bg-indigo-700 text-white border-none">
                  {isCreating ? 'Setting...' : 'Set Budget'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      {budgetToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 animate-fade-in">
          <div className="bg-white border border-slate-200 shadow-2xl rounded-2xl max-w-sm p-6 w-full text-center space-y-4">
            <div className="h-12 w-12 rounded-full bg-rose-50 text-rose-650 flex items-center justify-center mx-auto">
              <Trash2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Delete Budget?</h3>
              <p className="text-xs text-slate-500 mt-1">This action cannot be undone. The budget limit will be permanently removed.</p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button variant="outline" onClick={() => setBudgetToDelete(null)} disabled={isDeleting}>
                Cancel
              </Button>
              <button
                onClick={() => deleteBudgetMutate(budgetToDelete)}
                disabled={isDeleting}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}