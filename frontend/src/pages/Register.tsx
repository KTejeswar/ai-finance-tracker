import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
import { Input } from '@/components/input';
import { Button } from '@/components/button';
import { Label } from '@/components/label';
import { AuthLayout } from '@/components/AuthLayout';
import { registerUser } from '@/lib/api/auth';
import { toast } from 'sonner';

interface RegisterPageProps {
  onRegisterSuccess: () => void;
  onToggleView: () => void;
}

export default function RegisterPage({ onRegisterSuccess, onToggleView }: RegisterPageProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formError, setFormError] = useState('');

  const errorRef = useRef<HTMLDivElement>(null);

  const { mutate: register, isPending } = useMutation({
    mutationFn: registerUser,
    onSuccess: () => {
      setFormError('');
      toast.success('Account created successfully! Please sign in.');
      onRegisterSuccess();
    },
    onError: (error: Error) => {
      setFormError(error.message || 'Registration failed. Please check your details.');
      requestAnimationFrame(() => errorRef.current?.focus());
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) return;

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setFormError('Enter your full name.');
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }
    if (!trimmedEmail) {
      setFormError('Enter a valid email address.');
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
    register({ email: trimmedEmail, password, full_name: trimmedName });
  };

  return (
    <AuthLayout>
      <div className="luminous-card rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-[#F4F6FA]">
            Create your account
          </h1>
          <p className="text-sm text-[#B4BED0]">
            Set up your personal finance workspace in INR.
          </p>
        </div>

        {formError && (
          <div
            ref={errorRef}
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
            <Label htmlFor="register-full-name">Full name</Label>
            <Input
              id="register-full-name"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Sharma"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-email">Email address</Label>
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-password">Password</Label>
            <div className="relative">
              <Input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby="register-password-hint"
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
            <p id="register-password-hint" className="text-xs text-[#94A3B8]">
              Must be 8 to 128 characters.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-confirm-password">Confirm password</Label>
            <div className="relative">
              <Input
                id="register-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="pr-12"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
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

          <Button type="submit" disabled={isPending} className="w-full cursor-pointer font-semibold">
            {isPending ? 'Creating account...' : 'Create free account'}
          </Button>
        </form>

        <div className="pt-4 border-t border-white/8 text-center">
          <p className="text-sm text-[#B4BED0]">
            Already have an account?{' '}
            <button
              type="button"
              onClick={onToggleView}
              className="font-medium text-[#A5B4FC] hover:text-[#C7D2FE] cursor-pointer"
            >
              Sign in
            </button>
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
