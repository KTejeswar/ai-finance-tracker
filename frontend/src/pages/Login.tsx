'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Input } from '@/components/input';
import { Button } from '@/components/button';
import { Label } from '@/components/label';
import { loginUser, forgotPassword } from '@/lib/api/auth';
import { toast } from 'sonner';

interface LoginPageProps {
  onLoginSuccess: () => void;
  onToggleView: () => void;
}

export default function LoginPage({ onLoginSuccess, onToggleView }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Password reset sub-state
  const [isForgot, setIsForgot] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [devResetLink, setDevResetLink] = useState('');

  const { mutate: login, isPending } = useMutation({
    mutationFn: loginUser,
    onSuccess: (data) => {
      localStorage.setItem('token', data.access_token);
      toast.success('Signed in successfully!');
      onLoginSuccess();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Login failed. Please check your credentials.');
      console.error('Login failed:', error);
    },
  });

  const { mutate: sendReset, isPending: isSendingReset } = useMutation({
    mutationFn: forgotPassword,
    onSuccess: (data) => {
      if (data.reset_link) {
        setDevResetLink(data.reset_link);
        toast.success('Reset link generated successfully!');
      } else {
        toast.success(data.msg || 'Password reset link sent to your email.');
        setResetEmail('');
        setIsForgot(false);
      }
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to request reset link.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    login({ email, password });
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) return;
    sendReset(resetEmail);
  };

  if (isForgot) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 font-sans">
        <div className="w-full max-w-md space-y-6 bg-white p-8 rounded-2xl shadow-xl border border-slate-200">
          <div className="text-center">
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">
              Forgot Password
            </h1>
            <p className="text-sm text-slate-500 mt-2 font-medium">
              Enter your email to receive a password reset link
            </p>
          </div>

          {devResetLink ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100 text-slate-700 text-sm space-y-2">
                <p className="font-semibold text-indigo-800">Development Mode Fallback Alert:</p>
                <p className="text-xs">Resend is in sandbox testing mode or we bypassed email dispatcher. You can use the generated link below to reset your password directly:</p>
                <a 
                  href={devResetLink} 
                  className="block text-center mt-3 bg-indigo-600 hover:bg-indigo-750 text-white font-bold py-2.5 rounded-xl transition-all shadow-sm"
                >
                  Click Here to Reset Password
                </a>
              </div>
              <div className="text-center pt-2 border-t border-slate-100">
                <button
                  onClick={() => {
                    setDevResetLink('');
                    setIsForgot(false);
                  }}
                  className="text-sm font-bold text-indigo-650 hover:text-indigo-850 cursor-pointer transition-colors"
                >
                  Return to Sign in
                </button>
              </div>
            </div>
          ) : (
            <>
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div className="space-y-1">
                  <Label htmlFor="reset-email">Email Address</Label>
                  <Input
                    id="reset-email"
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    className="mt-1"
                    placeholder="you@example.com"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl transition-all shadow-sm"
                  disabled={isSendingReset}
                >
                  {isSendingReset ? 'Sending Reset Link...' : 'Send Reset Link'}
                </Button>
              </form>
              <div className="text-center pt-2 border-t border-slate-100">
                <button
                  onClick={() => setIsForgot(false)}
                  className="text-sm font-bold text-indigo-650 hover:text-indigo-850 cursor-pointer transition-colors"
                >
                  Back to Sign in
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 font-sans">
      <div className="w-full max-w-md space-y-6 bg-white p-8 rounded-2xl shadow-xl border border-slate-200">
        <div className="text-center">
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">
            Welcome Back
          </h1>
          <p className="text-sm text-slate-500 mt-2 font-medium">
            Sign in to your account to continue
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="email">Email Address</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1"
              placeholder="you@example.com"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between items-center">
              <Label htmlFor="password">Password</Label>
              <button
                type="button"
                onClick={() => setIsForgot(true)}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1"
              placeholder="••••••••"
            />
          </div>
          <Button
            type="submit"
            className="w-full cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl transition-all shadow-sm"
            disabled={isPending}
          >
            {isPending ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>
        <div className="text-center pt-2 border-t border-slate-100">
          <p className="text-sm text-slate-500 font-medium">
            Don't have an account?{' '}
            <button
              onClick={onToggleView}
              className="font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer transition-colors"
            >
              Sign up
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}