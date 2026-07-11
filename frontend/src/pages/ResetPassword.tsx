'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Input } from '@/components/input';
import { Button } from '@/components/button';
import { Label } from '@/components/label';
import { resetPassword } from '@/lib/api/auth';
import { toast } from 'sonner';

interface ResetPasswordPageProps {
  onSuccess: () => void;
}

export default function ResetPasswordPage({ onSuccess }: ResetPasswordPageProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Extract token from hash query parameters e.g., #reset-password?token=XYZ
  const getTokenFromHash = () => {
    const hash = window.location.hash;
    const queryIndex = hash.indexOf('?');
    if (queryIndex === -1) return null;
    
    const queryString = hash.substring(queryIndex + 1);
    const params = new URLSearchParams(queryString);
    return params.get('token');
  };

  const { mutate: performReset, isPending } = useMutation({
    mutationFn: ({ token, pass }: { token: string; pass: string }) => resetPassword(token, pass),
    onSuccess: (data) => {
      toast.success(data.msg || 'Password reset successfully! Log in with your new password.');
      onSuccess();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to reset password. Link may have expired.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const token = getTokenFromHash();
    if (!token) {
      toast.error('Reset token is missing or invalid.');
      return;
    }
    if (!password || !confirmPassword) {
      toast.error('All fields are required');
      return;
    }
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    performReset({ token, pass: password });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 font-sans">
      <div className="w-full max-w-md space-y-6 bg-white p-8 rounded-2xl shadow-xl border border-slate-200">
        <div className="text-center">
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">
            Reset Password
          </h1>
          <p className="text-sm text-slate-500 mt-2 font-medium">
            Enter your new account password
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="password">New Password</Label>
            <Input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1"
              placeholder="••••••••"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="confirmPassword">Confirm New Password</Label>
            <Input
              id="confirmPassword"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1"
              placeholder="••••••••"
            />
          </div>
          <Button
            type="submit"
            className="w-full cursor-pointer bg-indigo-650 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl transition-all shadow-sm"
            disabled={isPending}
          >
            {isPending ? 'Resetting Password...' : 'Reset Password'}
          </Button>
        </form>
        <div className="text-center pt-2 border-t border-slate-100">
          <button
            onClick={onSuccess}
            className="text-sm font-bold text-indigo-650 hover:text-indigo-800 cursor-pointer transition-colors"
          >
            Return to Login
          </button>
        </div>
      </div>
    </div>
  );
}
