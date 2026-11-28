import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
import { Input } from '@/components/input';
import { Button } from '@/components/button';
import { Label } from '@/components/label';
import { AuthLayout } from '@/components/AuthLayout';
import { resetPassword } from '@/lib/api/auth';
import { toast } from 'sonner';

interface ResetPasswordPageProps {
  onSuccess: () => void;
}

function getTokenFromHash(): string | null {
  const hash = window.location.hash;
  const queryIndex = hash.indexOf('?');
  if (queryIndex === -1) return null;

  const queryString = hash.substring(queryIndex + 1);
  const params = new URLSearchParams(queryString);
  const token = params.get('token');
  return token && token.trim() ? token.trim() : null;
}

export default function ResetPasswordPage({ onSuccess }: ResetPasswordPageProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [tokenFailed, setTokenFailed] = useState(false);

  const errorRef = useRef<HTMLDivElement>(null);
  const token = getTokenFromHash();

  const { mutate: performReset, isPending } = useMutation({
    mutationFn: ({ resetToken, pass }: { resetToken: string; pass: string }) =>
      resetPassword(resetToken, pass),
    onSuccess: (data) => {
      setFormError('');
      toast.success(data.msg || 'Password reset successfully! Sign in with your new password.');
      onSuccess();
    },
    onError: (error: Error) => {
      const msg = error.message || 'Unable to reset password.';
      const lower = msg.toLowerCase();
      if (lower.includes('expired') || lower.includes('invalid')) {
        setTokenFailed(true);
      }
      setFormError(msg);
      requestAnimationFrame(() => errorRef.current?.focus());
    },
  });

  const handleRequestNewLink = () => {
    window.location.hash = 'login?forgot=1';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) return;

    if (!token) {
      setFormError('Reset token is missing. Request a new reset link below.');
      setTokenFailed(true);
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }

    if (password.length < 8 || password.length > 128) {
      setFormError('Password must be between 8 and 128 characters.');
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }

    setFormError('');
    performReset({ resetToken: token, pass: password });
  };

  return (
    <AuthLayout>
      <div className="luminous-card rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-[#F4F6FA]">
            Choose a new password
          </h1>
          <p className="text-sm text-[#B4BED0]">
            Enter and confirm a new password for your FinTrack account.
          </p>
        </div>

        {!token ? (
          <div className="space-y-4">
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[10px] border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-[#FDA4AF]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>This password reset link is missing a valid token.</span>
            </div>
            <Button
              type="button"
              onClick={handleRequestNewLink}
              className="w-full cursor-pointer font-semibold"
            >
              Request a new reset link
            </Button>
          </div>
        ) : (
          <>
            {formError && (
              <div
                ref={errorRef}
                tabIndex={-1}
                role="alert"
                className="space-y-2 rounded-[10px] border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-[#FDA4AF]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
                {tokenFailed && (
                  <button
                    type="button"
                    onClick={handleRequestNewLink}
                    className="text-xs font-semibold text-[#FDA4AF] underline hover:text-white cursor-pointer"
                  >
                    Request a new reset link
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reset-new-password">New password</Label>
                <div className="relative">
                  <Input
                    id="reset-new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-describedby="reset-password-hint"
                    placeholder="8 to 128 characters"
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
                <p id="reset-password-hint" className="text-xs text-[#94A3B8]">
                  Must be 8 to 128 characters.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reset-confirm-password">Confirm new password</Label>
                <div className="relative">
                  <Input
                    id="reset-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                    }
                    className="absolute right-0 top-0 flex h-[44px] w-[44px] items-center justify-center text-[#94A3B8] hover:text-[#F4F6FA] cursor-pointer rounded-r-[10px]"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isPending}
                className="w-full cursor-pointer font-semibold"
              >
                {isPending ? 'Resetting password...' : 'Reset password'}
              </Button>
            </form>
          </>
        )}

        <div className="pt-4 border-t border-white/8 text-center flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onSuccess}
            className="min-h-[44px] px-2 text-sm font-medium text-[#A5B4FC] hover:text-[#C7D2FE] cursor-pointer"
          >
            Back to sign in
          </button>
          <button
            type="button"
            onClick={handleRequestNewLink}
            className="min-h-[44px] px-2 text-sm font-medium text-[#B4BED0] hover:text-[#F4F6FA] cursor-pointer"
          >
            Request a new reset link
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}
