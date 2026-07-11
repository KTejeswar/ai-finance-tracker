'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { fetchUserProfile, changePassword } from '@/lib/api/users';
import { fetchTransactions } from '@/lib/api/transactions';
import { User, Mail, Calendar, Shield, LogOut, Landmark, Key } from 'lucide-react';
import { Button } from '@/components/button';
import { toast } from 'sonner';
import { Label } from '@/components/label';
import { Input } from '@/components/input';

type ProfilePageProps = {
  onLogout: () => void;
};

export default function ProfilePage({ onLogout }: ProfilePageProps) {
  // Passwords Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Queries
  const { data: profile, isLoading: isProfileLoading, error: profileError } = useQuery({
    queryKey: ['userProfile'],
    queryFn: fetchUserProfile,
  });

  const { data: transactions = [], isLoading: isTxLoading } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => fetchTransactions({ limit: 1000 }),
  });

  // Password Change Mutation
  const { mutate: changePassMutate, isPending: isUpdatingPass } = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      toast.success('Password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update password. Verify current credentials.');
    }
  });

  if (isProfileLoading || isTxLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        <span className="ml-3 text-slate-500 font-medium">Loading profile...</span>
      </div>
    );
  }

  if (profileError) {
    return (
      <div className="text-center py-20 text-rose-600 font-semibold">
        Failed to load profile. Please check authorization.
      </div>
    );
  }

  // Calculate statistics
  const expenses = transactions.filter((tx: any) => tx.type === 'expense');
  const incomes = transactions.filter((tx: any) => tx.type === 'income');

  const totalSpent = expenses.reduce((sum: number, tx: any) => sum + tx.amount, 0);
  const totalEarned = incomes.reduce((sum: number, tx: any) => sum + tx.amount, 0);

  const joinDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'May 6, 2026';

  const handleChangePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error('All fields are required');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    changePassMutate({ current_password: currentPassword, new_password: newPassword });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Profile</h1>
        <p className="text-sm text-slate-500 mt-1">Manage your account credentials and view database statistics.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* User Card */}
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-6">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <User className="h-8 w-8" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">{profile?.full_name || 'User'}</h2>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100 mt-1">
                  Active Member
                </span>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                <Mail className="h-5 w-5 text-indigo-500" />
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Email Address</p>
                  <p className="text-sm font-semibold text-slate-800">{profile?.email || 'user@example.com'}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                <Shield className="h-5 w-5 text-indigo-500" />
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Role / Access</p>
                  <p className="text-sm font-semibold text-slate-800">{profile?.is_superuser ? 'Superuser' : 'User'}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 sm:col-span-2">
                <Calendar className="h-5 w-5 text-indigo-500" />
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Member Since</p>
                  <p className="text-sm font-semibold text-slate-800">{joinDate}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Change Password Card */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-4">
            <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
              <Key className="h-5 w-5 text-indigo-500" />
              <span>Modify Password</span>
            </h3>
            <form onSubmit={handleChangePasswordSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="current-pass">Current Password</Label>
                  <Input
                    id="current-pass"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="new-pass">New Password</Label>
                  <Input
                    id="new-pass"
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="confirm-pass">Confirm Password</Label>
                  <Input
                    id="confirm-pass"
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={isUpdatingPass}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-4 rounded-xl cursor-pointer"
                >
                  {isUpdatingPass ? 'Updating...' : 'Update Password'}
                </Button>
              </div>
            </form>
          </div>
        </div>

        {/* Database Info Card */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 flex flex-col justify-between h-fit space-y-6">
          <div className="space-y-4">
            <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
              <Landmark className="h-5 w-5 text-emerald-600" />
              <span>Storage System</span>
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Your financial transactions and budgets are securely persisted in your local **MongoDB** database instance running on port **27017**.
            </p>
            <div className="bg-emerald-50/50 border border-emerald-100 p-3 rounded-xl flex items-center justify-between text-xs font-semibold text-emerald-800">
              <span>Database Status</span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Connected</span>
              </span>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="w-full py-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-700 text-xs font-bold transition-all flex items-center justify-center space-x-2 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Account Statistics Grid */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-6">
        <div>
          <h3 className="font-bold text-slate-900 text-lg">Account Statistics</h3>
          <p className="text-xs text-slate-400 mt-0.5">Real-time counts calculated from your tracking database.</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="text-center p-4 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-2xl font-black text-slate-800">{expenses.length}</p>
            <p className="text-xs font-semibold text-slate-400 mt-1">Expenses Logged</p>
          </div>

          <div className="text-center p-4 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-2xl font-black text-slate-800">{incomes.length}</p>
            <p className="text-xs font-semibold text-slate-400 mt-1">Incomes Logged</p>
          </div>

          <div className="text-center p-4 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-2xl font-black text-rose-600">₹{totalSpent.toLocaleString()}</p>
            <p className="text-xs font-semibold text-slate-400 mt-1">Total Spent</p>
          </div>

          <div className="text-center p-4 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-2xl font-black text-emerald-600">₹{totalEarned.toLocaleString()}</p>
            <p className="text-xs font-semibold text-slate-400 mt-1">Total Earned</p>
          </div>
        </div>
      </div>
    </div>
  );
}
