import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Input } from '@/components/input';
import { Button } from '@/components/button';
import { Label } from '@/components/label';
import { registerUser } from '@/lib/api/auth';
import { toast } from 'sonner';

interface RegisterPageProps {
  onRegisterSuccess: () => void;
  onToggleView: () => void;
}

export default function RegisterPage({ onRegisterSuccess, onToggleView }: RegisterPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');

  const { mutate: register, isPending } = useMutation({
    mutationFn: registerUser,
    onSuccess: (data) => {
      toast.success('Account created successfully! Please sign in.');
      onRegisterSuccess();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Registration failed. Try a different email.');
      console.error('Registration failed:', error);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !fullName) return;
    register({ email, password, full_name: fullName });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 font-sans">
      <div className="w-full max-w-md space-y-6 bg-white p-8 rounded-2xl shadow-xl border border-slate-200">
        <div className="text-center">
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">
            Create Account
          </h1>
          <p className="text-sm text-slate-500 mt-2 font-medium">
            Sign up to get started
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="full-name">Full Name</Label>
            <Input
              id="full-name"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1"
            />
          </div>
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
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1"
            />
          </div>
          <Button
            type="submit"
            className="w-full cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl transition-all shadow-sm"
            disabled={isPending}
          >
            {isPending ? 'Creating account...' : 'Sign up'}
          </Button>
        </form>
        <div className="text-center pt-2 border-t border-slate-100">
          <p className="text-sm text-slate-500 font-medium">
            Already have an account?{' '}
            <button
              onClick={onToggleView}
              className="font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer transition-colors"
            >
              Sign in
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}