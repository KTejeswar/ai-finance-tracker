'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchGoals, createGoal, deleteGoal } from '@/lib/api/goals';
import { Button } from '@/components/button';
import { Trash2, Plus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export default function GoalsPage() {
  const queryClient = useQueryClient();

  // Modals state
  const [isAdding, setIsAdding] = useState(false);
  const [goalToDelete, setGoalToDelete] = useState<string | null>(null);

  // Form state
  const [description, setDescription] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('0');
  const [deadline, setDeadline] = useState('');

  // Queries & Mutations
  const { data: goals = [], isLoading, error } = useQuery({
    queryKey: ['goals'],
    queryFn: () => fetchGoals({}),
  });

  const { mutate: createGoalMutate, isPending: isCreating } = useMutation({
    mutationFn: createGoal,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      toast.success('Savings goal created!');
      setIsAdding(false);
      setDescription('');
      setTargetAmount('');
      setCurrentAmount('0');
      setDeadline('');
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to create goal');
    },
  });

  const { mutate: deleteGoalMutate, isPending: isDeleting } = useMutation({
    mutationFn: deleteGoal,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      toast.success('Goal deleted');
      setGoalToDelete(null);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete goal');
    },
  });

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description || !targetAmount || !deadline) {
      toast.error('Required fields are missing');
      return;
    }
    createGoalMutate({
      description,
      target_amount: parseFloat(targetAmount),
      current_amount: parseFloat(currentAmount || '0'),
      deadline: new Date(deadline).toISOString(),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
          Goals
        </h1>
        <Button onClick={() => setIsAdding(true)} className="flex items-center">
          <Plus className="mr-2 h-4 w-4" /> Add Goal
        </Button>
      </div>

      {/* Goals List */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="text-center py-12 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
              <p className="text-gray-500">Loading your savings goals...</p>
            </div>
          ) : error ? (
            <div className="text-center py-12 text-red-500">
              Failed to load goals. Please check database connection.
            </div>
          ) : (
            <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
              <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                <tr>
                  <th scope="col" className="px-6 py-4">Goal Description</th>
                  <th scope="col" className="px-6 py-4">Target Amount</th>
                  <th scope="col" className="px-6 py-4">Current Saved</th>
                  <th scope="col" className="px-6 py-4">Progress</th>
                  <th scope="col" className="px-6 py-4">Deadline</th>
                  <th scope="col" className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {goals.length > 0 ? (
                  goals.map((g: any) => {
                    const progress = g.target_amount > 0 ? (g.current_amount / g.target_amount) * 100 : 0;
                    return (
                      <tr key={g.id} className="bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750">
                        <td className="px-6 py-4 font-semibold text-gray-900 dark:text-white">
                          {g.description}
                        </td>
                        <td className="px-6 py-4 font-bold text-green-600">
                          ₹{g.target_amount.toLocaleString()}
                        </td>
                        <td className="px-6 py-4 font-bold text-blue-600">
                          ₹{g.current_amount.toLocaleString()}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-3">
                            <div className="w-24 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                              <div
                                className="bg-green-500 h-2 rounded-full"
                                style={{ width: `${Math.min(progress, 100)}%` }}
                              ></div>
                            </div>
                            <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">
                              {progress.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                          {new Date(g.deadline).toLocaleDateString(undefined, {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => setGoalToDelete(g.id)}
                            className="text-red-600 hover:text-red-950 dark:hover:text-red-400 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                            title="Delete goal"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                      No savings goals set. Create a goal to start planning your savings target!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* MODAL: Add Goal */}
      {isAdding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-gray-800 border dark:border-gray-700 shadow-2xl rounded-2xl w-full max-w-md p-6 relative">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Create Savings Goal</h2>
            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Goal Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Save for MacBook Pro"
                  className="mt-1 w-full bg-gray-50 border border-gray-300 rounded-lg p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Target (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="0.00"
                    className="mt-1 w-full bg-gray-50 border border-gray-300 rounded-lg p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Saved (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={currentAmount}
                    onChange={(e) => setCurrentAmount(e.target.value)}
                    placeholder="0.00"
                    className="mt-1 w-full bg-gray-50 border border-gray-300 rounded-lg p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Deadline</label>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="mt-1 w-full bg-gray-50 border border-gray-300 rounded-lg p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  required
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4">
                <Button type="button" variant="outline" onClick={() => setIsAdding(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isCreating}>
                  {isCreating ? 'Creating...' : 'Create Goal'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Delete Confirmation */}
      {goalToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-gray-800 border dark:border-gray-700 shadow-2xl rounded-2xl w-full max-w-sm p-6 relative">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Delete Savings Goal</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              Are you sure you want to delete this savings goal? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end space-x-3">
              <Button variant="outline" onClick={() => setGoalToDelete(null)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={() => deleteGoalMutate(goalToDelete)} disabled={isDeleting}>
                {isDeleting ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}