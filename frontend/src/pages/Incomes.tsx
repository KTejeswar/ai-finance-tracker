'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchTransactions, createTransaction, updateTransaction, deleteTransaction } from '@/lib/api/transactions';
import { Button } from '@/components/button';
import { Input } from '@/components/input';
import { Label } from '@/components/label';
import { Trash2, Plus, Loader2, Calendar, Tag, TrendingUp, Pencil } from 'lucide-react';
import { toast } from 'sonner';

export default function IncomesPage() {
  const queryClient = useQueryClient();
  


  // Modals state
  const [isAdding, setIsAdding] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<any>(null);
  const [incomeToDelete, setIncomeToDelete] = useState<string | null>(null);

  // Add Form state
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');

  // Edit Form state
  const [editDescription, setEditDescription] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Fetch only incomes from backend
  const { data: incomes = [], isLoading, error } = useQuery({
    queryKey: ['incomes'],
    queryFn: () =>
      fetchTransactions({
        transaction_type: 'income',
      }),
  });

  const { mutate: createIncomeMutate, isPending: isCreating } = useMutation({
    mutationFn: createTransaction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['incomes'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Income added successfully!');
      setIsAdding(false);
      setDescription('');
      setAmount('');
      setCategory('');
      setDate(new Date().toISOString().split('T')[0]);
      setNotes('');
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to add income');
    },
  });

  const { mutate: updateIncomeMutate, isPending: isUpdating } = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => updateTransaction(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['incomes'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Income updated successfully!');
      setEditingTransaction(null);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update income');
    },
  });

  const { mutate: deleteIncomeMutate, isPending: isDeleting } = useMutation({
    mutationFn: deleteTransaction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['incomes'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Income deleted successfully!');
      setIncomeToDelete(null);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete income');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !date) {
      toast.error('Amount and date are required');
      return;
    }
    createIncomeMutate({
      description: description.trim() || 'Income',
      amount: parseFloat(amount),
      type: 'income',
      category,
      date: new Date(date).toISOString(),
      notes,
    });
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAmount || !editDate) {
      toast.error('Amount and date are required');
      return;
    }
    updateIncomeMutate({
      id: editingTransaction._id,
      data: {
        description: editDescription.trim() || 'Income',
        amount: parseFloat(editAmount),
        category: editCategory,
        date: new Date(editDate).toISOString(),
        notes: editNotes,
      }
    });
  };

  const handleOpenEdit = (tx: any) => {
    setEditingTransaction(tx);
    setEditDescription(tx.description);
    setEditAmount(tx.amount.toString());
    setEditCategory(tx.category || 'salary');
    setEditDate(tx.date ? new Date(tx.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
    setEditNotes(tx.notes || '');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Incomes</h1>
          {isLoading ? (
            <p className="text-sm text-slate-500 mt-1">Loading...</p>
          ) : error ? (
            <p className="text-sm text-slate-500 mt-1">Error loading totals</p>
          ) : (
            <p className="text-sm font-semibold text-slate-500 mt-1">
              {incomes.length} {incomes.length === 1 ? 'record' : 'records'} · Total: ₹{incomes.reduce((sum: number, tx: any) => sum + tx.amount, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          )}
        </div>
        <button 
          onClick={() => setIsAdding(true)} 
          className="flex items-center px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm cursor-pointer"
        >
          <Plus className="mr-1.5 h-4 w-4" /> Add Income
        </button>
      </div>

      {/* Incomes Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="text-center py-12 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
              <p className="text-slate-500 font-medium">Loading incomes...</p>
            </div>
          ) : error ? (
            <div className="text-center py-12 text-rose-600 font-semibold">
              Failed to load incomes. Please check database connectivity.
            </div>
          ) : (
            <table className="w-full text-sm text-left text-slate-500">
              <thead className="text-xs text-slate-450 uppercase bg-slate-50 border-b border-slate-200">
                <tr>
                  <th scope="col" className="px-6 py-4 font-bold text-slate-500">Source</th>
                  <th scope="col" className="px-6 py-4 font-bold text-slate-500">Description</th>
                  <th scope="col" className="px-6 py-4 font-bold text-slate-500">Date</th>
                  <th scope="col" className="px-6 py-4 font-bold text-slate-500">Amount</th>
                  <th scope="col" className="px-6 py-4 font-bold text-slate-500 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                 {incomes.length > 0 ? (
                  incomes.map((tx: any) => (
                    <tr key={tx._id} className="hover:bg-slate-50/55 transition-colors">
                      <td className="px-6 py-4">
                        <span className="capitalize px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-700">
                          {tx.category}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-900">
                        {tx.description}
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-900 whitespace-nowrap">
                        {new Date(tx.date).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                      <td className="px-6 py-4 font-bold text-emerald-600 text-base">
                        +₹{tx.amount.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-right flex justify-end items-center space-x-1.5">
                        <button
                          onClick={() => handleOpenEdit(tx)}
                          className="text-indigo-600 hover:text-indigo-750 p-1.5 rounded-lg hover:bg-indigo-50 cursor-pointer"
                          title="Edit income"
                        >
                          <Pencil className="h-4.5 w-4.5" />
                        </button>
                        <button
                          onClick={() => setIncomeToDelete(tx._id)}
                          className="text-rose-600 hover:text-rose-750 p-1.5 rounded-lg hover:bg-rose-50 cursor-pointer"
                          title="Delete income"
                        >
                          <Trash2 className="h-4.5 w-4.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-400 font-medium">
                      No incomes logged for selected filters. Click "Add Income" to begin tracking.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>

      </div>

      {/* MODAL: Add Income */}
      {isAdding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 animate-fade-in">
          <div className="bg-white border border-slate-200 shadow-2xl rounded-2xl w-full max-w-md p-6 relative animate-zoom-in">
            <h2 className="text-xl font-bold text-slate-900 mb-4">Add Income</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="cat">Source</Label>
                <select
                  id="cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 w-full bg-white border border-slate-200 rounded-xl p-2.5 outline-none text-sm text-slate-800"
                  required
                >
                  <option value="" disabled>Select source</option>
                  <option value="salary">Salary</option>
                  <option value="freelance">Freelance</option>
                  <option value="investment">Investment</option>
                  <option value="business">Business</option>
                  <option value="gift">Gift</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <Label htmlFor="amt">Amount</Label>
                <Input
                  id="amt"
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="mt-1"
                  required
                />
              </div>

              <div>
                <Label htmlFor="date">Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1"
                  required
                />
              </div>

              <div>
                <Label htmlFor="desc">Description (Optional)</Label>
                <Input
                  id="desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Monthly Salary Credit"
                  className="mt-1"
                />
              </div>



              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setIsAdding(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isCreating} className="bg-emerald-600 hover:bg-emerald-700 text-white border-none">
                  {isCreating ? 'Adding...' : 'Add Income'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Income */}
      {editingTransaction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 animate-fade-in">
          <div className="bg-white border border-slate-200 shadow-2xl rounded-2xl w-full max-w-md p-6 relative animate-zoom-in">
            <h2 className="text-xl font-bold text-slate-900 mb-4">Edit Income</h2>
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <Label htmlFor="edit-cat">Source</Label>
                <select
                  id="edit-cat"
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="mt-1 w-full bg-white border border-slate-200 rounded-xl p-2.5 outline-none text-sm text-slate-800"
                  required
                >
                  <option value="" disabled>Select source</option>
                  <option value="salary">Salary</option>
                  <option value="freelance">Freelance</option>
                  <option value="investment">Investment</option>
                  <option value="business">Business</option>
                  <option value="gift">Gift</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <Label htmlFor="edit-amt">Amount</Label>
                <Input
                  id="edit-amt"
                  type="number"
                  step="0.01"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  placeholder="0.00"
                  className="mt-1"
                  required
                />
              </div>

              <div>
                <Label htmlFor="edit-date">Date</Label>
                <Input
                  id="edit-date"
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="mt-1"
                  required
                />
              </div>

              <div>
                <Label htmlFor="edit-desc">Description (Optional)</Label>
                <Input
                  id="edit-desc"
                  type="text"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="e.g. Monthly Salary Credit"
                  className="mt-1"
                />
              </div>



              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setEditingTransaction(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isUpdating} className="bg-emerald-600 hover:bg-emerald-700 text-white border-none">
                  {isUpdating ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      {incomeToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 animate-fade-in">
          <div className="bg-white border border-slate-200 shadow-2xl rounded-2xl max-w-sm p-6 w-full text-center space-y-4">
            <div className="h-12 w-12 rounded-full bg-rose-50 text-rose-650 flex items-center justify-center mx-auto">
              <Trash2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Delete Income?</h3>
              <p className="text-xs text-slate-500 mt-1">This action cannot be undone. The transaction will be permanently removed from MongoDB.</p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button variant="outline" onClick={() => setIncomeToDelete(null)} disabled={isDeleting}>
                Cancel
              </Button>
              <button
                onClick={() => deleteIncomeMutate(incomeToDelete)}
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
