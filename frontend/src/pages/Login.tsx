import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
import { Input } from '@/components/input';
import { Button } from '@/components/button';
import { Label } from '@/components/label';
import { AuthLayout } from '@/components/AuthLayout';
import { loginUser, forgotPassword } from '@/lib/api/auth';
import { toast } from 'sonner';

interface LoginPageProps {
  onLoginSuccess: () => void;
  onToggleView: () => void;
}

export default function LoginPage({ onLoginSuccess, onToggleView }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');

  const [isForgot, setIsForgot] = useState(() => window.location.hash.includes('forgot=1'));
  const [resetEmail, setResetEmail] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [forgotSubmitted, setForgotSubmitted] = useState(false);
  const [devResetLink, setDevResetLink] = useState('');

  const loginErrorRef = useRef<HTMLDivElement>(null);
  const forgotErrorRef = useRef<HTMLDivElement>(null);
  const forgotSuccessRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.location.hash.includes('forgot=1')) {
      setIsForgot(true);
    }
  }, []);

  const { mutate: login, isPending } = useMutation({
    mutationFn: loginUser,
    onSuccess: (data) => {
      setFormError('');
      localStorage.setItem('token', data.access_token);
      toast.success('Signed in successfully!');
      onLoginSuccess();
    },
    onError: (error: Error) => {
      setFormError(error.message || 'Sign in failed. Check your email and password.');
      requestAnimationFrame(() => loginErrorRef.current?.focus());
    },
  });

  const { mutate: sendReset, isPending: isSendingReset } = useMutation({
    mutationFn: forgotPassword,
    onSuccess: (data) => {
      setForgotError('');
      setForgotSubmitted(true);
      if (import.meta.env.DEV && data.reset_link) {
        setDevResetLink(data.reset_link);
      } else {
        setDevResetLink('');
      }
      requestAnimationFrame(() => forgotSuccessRef.current?.focus());
    },
    onError: (error: Error) => {
      if (error.message && error.message.toLowerCase().includes('no account found')) {
        setForgotError('');
        setForgotSubmitted(true);
        setDevResetLink('');
        requestAnimationFrame(() => forgotSuccessRef.current?.focus());
        return;
      }
      setForgotError(error.message || 'Unable to process reset request right now.');
      requestAnimationFrame(() => forgotErrorRef.current?.focus());
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setFormError('Enter both your email address and password.');
      requestAnimationFrame(() => loginErrorRef.current?.focus());
      return;
    }

    setFormError('');
    login({ email: trimmedEmail, password });
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSendingReset) return;

    const trimmedResetEmail = resetEmail.trim();
    if (!trimmedResetEmail) {
      setForgotError('Enter your email address.');
      requestAnimationFrame(() => forgotErrorRef.current?.focus());
      return;
    }

    setForgotError('');
    sendReset(trimmedResetEmail);
  };

  if (isForgot) {
    return (
      <AuthLayout>
        <div className="luminous-card rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#F4F6FA]">
              Reset your password
            </h1>
            <p className="text-sm text-[#B4BED0]">
              Enter your email address to receive password reset instructions.
            </p>
          </div>

          {forgotError && (
            <div
              ref={forgotErrorRef}
              tabIndex={-1}
              role="alert"
              className="flex items-start gap-2.5 rounded-[10px] border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-[#FDA4AF]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{forgotError}</span>
            </div>
          )}

          {forgotSubmitted ? (
            <div className="space-y-4">
              <div
                ref={forgotSuccessRef}
                tabIndex={-1}
                role="status"
                className="rounded-[10px] border border-white/10 bg-[#171C28] p-4 text-sm text-[#F4F6FA]"
              >
                <p className="font-medium">
                  If an account exists for this email, you&rsquo;ll receive reset instructions.
                </p>
              </div>

              {import.meta.env.DEV && devResetLink && (
                <div className="rounded-[10px] border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-[#FCD34D] space-y-2.5">
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    Development only
                  </span>
                  <p className="text-xs text-[#FCD34D]/90 leading-relaxed">
                    Local email delivery is not configured. Use the development link below to test
                    password reset:
                  </p>
                  <a
                    href={devResetLink}
                    className="inline-flex w-full min-h-[44px] items-center justify-center rounded-[10px] bg-[#C7D2FE] hover:bg-[#E0E7FF] px-4 text-sm font-semibold text-[#111425] transition-colors"
                  >
                    Open reset password page
                  </a>
                </div>
              )}

              <div className="pt-2 border-t border-white/8 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setForgotSubmitted(false);
                    setDevResetLink('');
                    setForgotError('');
                    setIsForgot(false);
                    if (window.location.hash.includes('forgot=1')) {
                      window.location.hash = 'login';
                    }
                  }}
                  className="min-h-[44px] px-3 text-sm font-medium text-[#A5B4FC] hover:text-[#C7D2FE] cursor-pointer"
                >
                  Back to sign in
                </button>
              </div>
            </div>
          ) : (
            <>
              <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reset-email">Email address</Label>
                  <Input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>

                <Button type="submit" disabled={isSendingReset} className="w-full cursor-pointer">
                  {isSendingReset ? 'Sending instructions...' : 'Send reset instructions'}
                </Button>
              </form>

              <div className="pt-2 border-t border-white/8 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setForgotError('');
                    setIsForgot(false);
                    if (window.location.hash.includes('forgot=1')) {
                      window.location.hash = 'login';
                    }
                  }}
                  className="min-h-[44px] px-3 text-sm font-medium text-[#A5B4FC] hover:text-[#C7D2FE] cursor-pointer"
                >
                  Back to sign in
                </button>
              </div>
            </>
          )}
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="luminous-card rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-[#F4F6FA]">Welcome back</h1>
          <p className="text-sm text-[#B4BED0]">Sign in to your financial workspace.</p>
        </div>

        {formError && (
          <div
            ref={loginErrorRef}
            tabIndex={-1}
            role="alert"
            className="flex items-start gap-2.5 rounded-[10px] border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-[#FDA4AF]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-email">Email address</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="login-password">Password</Label>
              <button
                type="button"
                onClick={() => {
                  setResetEmail(email);
                  setForgotError('');
                  setForgotSubmitted(false);
                  setIsForgot(true);
                }}
                className="text-xs font-medium text-[#A5B4FC] hover:text-[#C7D2FE] py-1 cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-0 top-0 flex h-[44px] w-[44px] items-center justify-center text-[#94A3B8] hover:text-[#F4F6FA] cursor-pointer rounded-r-[10px]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <Button type="submit" disabled={isPending} className="w-full cursor-pointer font-semibold">
            {isPending ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <div className="pt-4 border-t border-white/8 text-center">
          <p className="text-sm text-[#B4BED0]">
            Don&rsquo;t have an account?{' '}
            <button
              type="button"
              onClick={onToggleView}
              className="font-medium text-[#A5B4FC] hover:text-[#C7D2FE] cursor-pointer"
            >
              Create free account
            </button>
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
