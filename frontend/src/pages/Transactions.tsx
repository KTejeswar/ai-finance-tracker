'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchTransactions, createTransaction, deleteTransaction } from '@/lib/api/transactions';
import { API_BASE_URL } from '@/lib/constants';
import { Button } from '@/components/button';
import { Trash2, Plus, Upload, Loader2, Calendar, Tag, DollarSign, FileText } from 'lucide-react';
import { toast } from 'sonner';

export default function TransactionsPage() {
  const queryClient = useQueryClient();
  
  // Local state for filters
  const [filterCategory, setFilterCategory] = useState('');
  const [filterType, setFilterType] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Modals state
  const [isAdding, setIsAdding] = useState(false);
  const [isUploadingReceipt, setIsUploadingReceipt] = useState(false);
  const [transactionToDelete, setTransactionToDelete] = useState<string | null>(null);

  // Add Form state
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('expense');
  const [category, setCategory] = useState('food');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');

  // Receipt parsed data state
  const [parsedReceipt, setParsedReceipt] = useState<any>(null);
  const [isProcessingReceipt, setIsProcessingReceipt] = useState(false);

  // Queries & Mutations
  const { data: transactions = [], isLoading, error } = useQuery({
    queryKey: ['transactions', filterCategory, filterType, startDate, endDate],
    queryFn: () =>
      fetchTransactions({
        category: filterCategory || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        transaction_type: filterType || undefined,
      }),
  });

  const { mutate: deleteTxMutate, isPending: isDeleting } = useMutation({
    mutationFn: deleteTransaction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      toast.success('Transaction deleted');
      setTransactionToDelete(null);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete transaction');
    },
  });

  const { mutate: createTxMutate, isPending: isCreating } = useMutation({
    mutationFn: createTransaction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      toast.success('Transaction added');
      // Reset forms
      setIsAdding(false);
      setIsUploadingReceipt(false);
      setParsedReceipt(null);
      setDescription('');
      setAmount('');
      setType('expense');
      setCategory('food');
      setDate(new Date().toISOString().split('T')[0]);
      setNotes('');
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to add transaction');
    },
  });

  // Action handlers
  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description || !amount || !date) {
      toast.error('Please fill in all required fields');
      return;
    }
    createTxMutate({
      description,
      amount: parseFloat(amount),
      type,
      category,
      date: new Date(date).toISOString(),
      notes,
    });
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingReceipt(true);
    setParsedReceipt(null);
    
    try {
      const formData = new FormData();
      formData.append('file', file);

      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/v1/receipts/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to upload and parse receipt');
      }

      const data = await response.json();
      setParsedReceipt(data);
      toast.success('Receipt parsed successfully!');
    } catch (err: any) {
      toast.error(err.message || 'Receipt parsing failed');
    } finally {
      setIsProcessingReceipt(false);
    }
  };

  const handleAddParsedReceipt = () => {
    if (!parsedReceipt) return;
    const parsed = parsedReceipt.parsed_data || {};
    createTxMutate({
      amount: parsed.amount || 0,
      category: parsed.category || 'other',
      description: parsed.description || 'Receipt Upload',
      date: parsed.date || new Date().toISOString(),
      type: 'expense',
      receipt_url: parsedReceipt.receipt_url,
      notes: parsedReceipt.raw_text ? `OCR Extracted Text:\n${parsedReceipt.raw_text.substring(0, 300)}...` : 'Extracted from receipt',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">
          Transactions
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <button 
            onClick={() => {
              setType('expense');
              setCategory('food');
              setIsAdding(true);
            }} 
            className="flex items-center px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm cursor-pointer"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Add Expense
          </button>
          <button 
            onClick={() => {
              setType('income');
              setCategory('salary');
              setIsAdding(true);
            }} 
            className="flex items-center px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm cursor-pointer"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Add Income
          </button>
          <Button 
            onClick={() => setIsUploadingReceipt(true)} 
            variant="outline" 
            className="flex items-center cursor-pointer border-slate-200 hover:bg-slate-50"
          >
            <Upload className="mr-1.5 h-4 w-4" /> Upload Receipt
          </Button>
        </div>
      </div>

      {/* Filters Card */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-col space-y-1">
            <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Category</label>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 p-2 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
            >
              <option value="">All Categories</option>
              <option value="food">Food</option>
              <option value="shopping">Shopping</option>
              <option value="bills">Bills</option>
              <option value="transport">Transport</option>
              <option value="health">Health</option>
              <option value="entertainment">Entertainment</option>
              <option value="salary">Salary</option>
              <option value="investment">Investment</option>
              <option value="education">Education</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div className="flex flex-col space-y-1">
            <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Type</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 p-2 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
            >
              <option value="">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </div>

          <div className="flex flex-col space-y-1">
            <label className="text-xs font-medium text-gray-500 dark:text-gray-400">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 p-2 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
          </div>

          <div className="flex flex-col space-y-1">
            <label className="text-xs font-medium text-gray-500 dark:text-gray-400">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 p-2 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
          </div>

          <div className="flex items-end h-full pt-5">
            <Button
              onClick={() => {
                setFilterCategory('');
                setFilterType('');
                setStartDate('');
                setEndDate('');
              }}
              variant="outline"
              size="sm"
            >
              Reset Filters
            </Button>
          </div>
        </div>
      </div>

      {/* Transactions List */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="text-center py-12 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
              <p className="text-gray-500">Loading your transactions...</p>
            </div>
          ) : error ? (
            <div className="text-center py-12 text-red-500">
              Failed to load transactions. Please check database connection.
            </div>
          ) : (
            <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
              <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                <tr>
                  <th scope="col" className="px-6 py-4">Date</th>
                  <th scope="col" className="px-6 py-4">Description</th>
                  <th scope="col" className="px-6 py-4">Category</th>
                  <th scope="col" className="px-6 py-4">Type</th>
                  <th scope="col" className="px-6 py-4">Amount</th>
                  <th scope="col" className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {transactions.length > 0 ? (
                  transactions.map((tx: any) => (
                    <tr key={tx.id} className="bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750">
                      <td className="px-6 py-4 font-medium text-gray-900 dark:text-white whitespace-nowrap">
                        {new Date(tx.date).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                      <td className="px-6 py-4 font-semibold text-gray-900 dark:text-gray-200">
                        {tx.description}
                      </td>
                      <td className="px-6 py-4">
                        <span className="capitalize px-2.5 py-1 text-xs rounded-full bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-300">
                          {tx.category}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-medium">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                          tx.type === 'income' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                        }`}>
                          {tx.type === 'income' ? 'Income' : 'Expense'}
                        </span>
                      </td>
                      <td className={`px-6 py-4 font-bold text-base ${
                        tx.type === 'income' ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {tx.type === 'income' ? `+₹${tx.amount.toLocaleString()}` : `-₹${tx.amount.toLocaleString()}`}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => setTransactionToDelete(tx.id)}
                          className="text-red-600 hover:text-red-950 dark:hover:text-red-400 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                          title="Delete transaction"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                      No transactions found. Add a transaction or upload a receipt to begin tracking.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* MODAL: Add Transaction */}
      {isAdding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white border border-slate-200 shadow-2xl rounded-2xl w-full max-w-md p-6 relative">
            <h2 className="text-xl font-bold text-slate-905 mb-4">Add {type === 'income' ? 'Income' : 'Expense'}</h2>
            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Dmart Groceries"
                  className="mt-1 w-full bg-gray-50 border border-gray-300 rounded-lg p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="mt-1 w-full bg-gray-50 border border-gray-300 rounded-lg p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Type</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="mt-1 w-full bg-gray-50 border border-gray-300 rounded-lg p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1 w-full bg-gray-50 border border-gray-300 rounded-lg p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  >
                    <option value="food">Food</option>
                    <option value="shopping">Shopping</option>
                    <option value="bills">Bills</option>
                    <option value="transport">Transport</option>
                    <option value="health">Health</option>
                    <option value="entertainment">Entertainment</option>
                    <option value="salary">Salary</option>
                    <option value="investment">Investment</option>
                    <option value="education">Education</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1 w-full bg-gray-50 border border-gray-300 rounded-lg p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Notes (Optional)</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Additional details..."
                  className="mt-1 w-full bg-gray-50 border border-gray-300 rounded-lg p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  rows={2}
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4">
                <Button type="button" variant="outline" onClick={() => setIsAdding(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isCreating}>
                  {isCreating ? 'Adding...' : 'Add Transaction'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Upload Receipt */}
      {isUploadingReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-gray-800 border dark:border-gray-700 shadow-2xl rounded-2xl w-full max-w-md p-6 relative">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Upload Receipt (OCR)</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Select an image of your receipt to automatically extract the amount, date, and description.
            </p>

            <div className="space-y-4">
              <div className="flex items-center justify-center w-full">
                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100 dark:hover:bg-gray-700 dark:bg-gray-800 dark:border-gray-600">
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <Upload className="w-8 h-8 mb-3 text-gray-400" />
                    <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                      <span className="font-semibold">Click to upload</span> image file
                    </p>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleReceiptUpload}
                    disabled={isProcessingReceipt}
                    className="hidden"
                  />
                </label>
              </div>

              {isProcessingReceipt && (
                <div className="flex items-center justify-center py-6 text-blue-500 space-x-2">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  <span className="text-sm font-medium">Extracting details via OCR...</span>
                </div>
              )}

              {parsedReceipt && !isProcessingReceipt && (
                <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 bg-gray-50 dark:bg-gray-900 space-y-3">
                  <h3 className="font-bold text-gray-900 dark:text-white text-sm">Extracted Details:</h3>
                  <div className="space-y-1.5 text-xs text-gray-600 dark:text-gray-300">
                    <div className="flex justify-between">
                      <span className="font-medium">Description:</span>
                      <span>{parsedReceipt.parsed_data?.description || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Amount:</span>
                      <span className="font-bold text-gray-900 dark:text-white">₹{parsedReceipt.parsed_data?.amount || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Category:</span>
                      <span className="capitalize">{parsedReceipt.parsed_data?.category || 'other'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Date:</span>
                      <span>{parsedReceipt.parsed_data?.date ? new Date(parsedReceipt.parsed_data.date).toLocaleDateString() : 'N/A'}</span>
                    </div>
                  </div>

                  <div className="flex justify-end space-x-2 pt-2">
                    <Button variant="outline" size="sm" onClick={() => setParsedReceipt(null)}>
                      Clear
                    </Button>
                    <Button size="sm" onClick={handleAddParsedReceipt} disabled={isCreating}>
                      {isCreating ? 'Saving...' : 'Add to Transactions'}
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <Button variant="outline" onClick={() => {
                  setIsUploadingReceipt(false);
                  setParsedReceipt(null);
                }}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Delete Confirmation */}
      {transactionToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-gray-800 border dark:border-gray-700 shadow-2xl rounded-2xl w-full max-w-sm p-6 relative">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Delete Transaction</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              Are you sure you want to delete this transaction? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end space-x-3">
              <Button variant="outline" onClick={() => setTransactionToDelete(null)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={() => deleteTxMutate(transactionToDelete)} disabled={isDeleting}>
                {isDeleting ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}