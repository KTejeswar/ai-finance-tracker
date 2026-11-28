import { useRef, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Eye, EyeOff, AlertCircle, CheckCircle2, LogOut } from 'lucide-react';
import { fetchUserProfile, changePassword } from '@/lib/api/users';
import { fetchAllTransactions } from '@/lib/api/transactions';
import { API_BASE_URL } from '@/lib/constants';
import { Button } from '@/components/button';
import { Label } from '@/components/label';
import { Input } from '@/components/input';
import { toast } from 'sonner';

type ProfilePageProps = {
  onLogout: () => void;
};

interface TransactionRecord {
  amount: number;
  type: 'income' | 'expense' | string;
}

const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

function getInitials(name?: string, email?: string): string {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function ProfilePage({ onLogout }: ProfilePageProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const passwordErrorRef = useRef<HTMLDivElement>(null);

  const {
    data: profile,
    isLoading: isProfileLoading,
    error: profileError,
  } = useQuery({
    queryKey: ['userProfile'],
    queryFn: fetchUserProfile,
  });

  const { data: transactions = [], isLoading: isTxLoading } = useQuery<TransactionRecord[]>({
    queryKey: ['transactions'],
    queryFn: () => fetchAllTransactions({}),
  });

  const { data: isServiceOnline, isPending: isCheckingService } = useQuery({
    queryKey: ['serviceHealth'],
    queryFn: async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      try {
        const res = await fetch(`${API_BASE_URL}/`, { signal: controller.signal });
        return res.ok;
      } catch {
        return false;
      } finally {
        clearTimeout(timeout);
      }
    },
    refetchInterval: 30000,
    retry: 0,
  });

  const { mutate: changePassMutate, isPending: isUpdatingPass } = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      setPasswordError('');
      setPasswordSuccess('Your password has been updated.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated successfully.');
    },
    onError: (err: Error) => {
      setPasswordSuccess('');
      setPasswordError(err.message || 'Unable to update password. Verify your current password.');
      requestAnimationFrame(() => passwordErrorRef.current?.focus());
    },
  });

  const handleChangePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isUpdatingPass) return;

    setPasswordSuccess('');

    if (!currentPassword) {
      setPasswordError('Enter your current password.');
      requestAnimationFrame(() => passwordErrorRef.current?.focus());
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      setPasswordError('New password must be between 8 and 128 characters.');
      requestAnimationFrame(() => passwordErrorRef.current?.focus());
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      requestAnimationFrame(() => passwordErrorRef.current?.focus());
      return;
    }

    setPasswordError('');
    changePassMutate({
      current_password: currentPassword,
      new_password: newPassword,
    });
  };

  if (isProfileLoading || isTxLoading) {
    return (
      <div className="flex items-center justify-center py-20" role="status" aria-live="polite">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/15 border-t-[#818CF8]" />
        <span className="ml-3 text-sm font-medium text-[#B4BED0]">Loading settings...</span>
      </div>
    );
  }

  if (profileError) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm font-medium text-[#FDA4AF]"
      >
        Unable to load your profile. Please sign in again or verify your connection.
      </div>
    );
  }

  const expenses = transactions.filter((tx) => tx.type === 'expense');
  const incomes = transactions.filter((tx) => tx.type === 'income');
  const totalSpent = expenses.reduce((sum, tx) => sum + tx.amount, 0);
  const totalEarned = incomes.reduce((sum, tx) => sum + tx.amount, 0);

  const joinDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'Unavailable';

  const initials = getInitials(profile?.full_name, profile?.email);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#F4F6FA] leading-tight">
          Profile &amp; Settings
        </h1>
        <p className="text-sm text-[#B4BED0]">
          Review your account details, update your password, and manage your active session.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
        {/* 1. Personal Information */}
        <section
          aria-labelledby="personal-info-heading"
          className="h-full flex flex-col justify-between luminous-card rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center gap-4 border-b border-white/8 pb-5">
            <div
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#818CF8]/20 border border-[#818CF8]/30 text-sm font-semibold text-[#C7D2FE]"
            >
              {initials}
            </div>
            <div className="min-w-0">
              <h2 id="personal-info-heading" className="text-lg font-semibold text-[#F4F6FA]">
                Personal information
              </h2>
              <p className="text-xs text-[#94A3B8]">Account identity details</p>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
            <div className="min-w-0">
              <dt className="text-xs font-medium text-[#94A3B8]">Full name</dt>
              <dd className="mt-1 font-medium text-[#F4F6FA] break-words">
                {profile?.full_name || '—'}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-[#94A3B8]">Email address</dt>
              <dd className="mt-1 font-medium text-[#F4F6FA] break-all">
                {profile?.email || '—'}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-[#94A3B8]">Member since</dt>
              <dd className="mt-1 font-medium text-[#F4F6FA] tabular-nums">{joinDate}</dd>
            </div>
            {profile?.is_superuser && (
              <div className="min-w-0">
                <dt className="text-xs font-medium text-[#94A3B8]">Permissions</dt>
                <dd className="mt-1 font-medium text-[#F4F6FA]">Administrator</dd>
              </div>
            )}
          </dl>
        </section>

        {/* 2. Security */}
        <section
          aria-labelledby="security-heading"
          className="h-full flex flex-col justify-between luminous-card rounded-2xl p-6 space-y-5"
        >
          <div className="space-y-1 border-b border-white/8 pb-4">
            <h2 id="security-heading" className="text-lg font-semibold text-[#F4F6FA]">
              Security
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Update your password. New passwords must be 8 to 128 characters.
            </p>
          </div>

          {passwordError && (
            <div
              ref={passwordErrorRef}
              tabIndex={-1}
              role="alert"
              className="flex items-start gap-2.5 rounded-[10px] border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-[#FDA4AF]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{passwordError}</span>
            </div>
          )}

          {passwordSuccess && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[10px] border border-emerald-400/30 bg-emerald-500/10 p-3.5 text-sm text-[#6EE7B7]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          <form onSubmit={handleChangePasswordSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="profile-current-pass">Current password</Label>
                <div className="relative">
                  <Input
                    id="profile-current-pass"
                    type={showCurrent ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((prev) => !prev)}
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                    className="absolute right-0 top-0 flex h-[44px] w-[44px] items-center justify-center text-[#94A3B8] hover:text-[#F4F6FA] cursor-pointer"
                  >
                    {showCurrent ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-new-pass">New password</Label>
                <div className="relative">
                  <Input
                    id="profile-new-pass"
                    type={showNew ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((prev) => !prev)}
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                    className="absolute right-0 top-0 flex h-[44px] w-[44px] items-center justify-center text-[#94A3B8] hover:text-[#F4F6FA] cursor-pointer"
                  >
                    {showNew ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-confirm-pass">Confirm new password</Label>
                <div className="relative">
                  <Input
                    id="profile-confirm-pass"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-0 top-0 flex h-[44px] w-[44px] items-center justify-center text-[#94A3B8] hover:text-[#F4F6FA] cursor-pointer"
                  >
                    {showConfirm ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <Button type="submit" disabled={isUpdatingPass} className="cursor-pointer font-semibold">
                {isUpdatingPass ? 'Updating password...' : 'Update password'}
              </Button>
            </div>
          </form>
        </section>

        {/* 3. Account Statistics */}
        <section
          aria-labelledby="account-stats-heading"
          className="h-full flex flex-col justify-between luminous-card rounded-2xl p-6 space-y-5"
        >
          <div className="space-y-1 border-b border-white/8 pb-4">
            <h2 id="account-stats-heading" className="text-lg font-semibold text-[#F4F6FA]">
              Account statistics
            </h2>
            <p className="text-xs text-[#94A3B8]">All-time totals across your recorded ledger.</p>
          </div>

          <dl className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="min-w-0 rounded-xl border border-white/8 bg-[#171C28] p-4">
              <dt className="text-xs font-medium text-[#94A3B8]">Expenses logged</dt>
              <dd className="mt-1 text-lg sm:text-xl font-bold text-[#F4F6FA] tabular-nums break-words">
                {expenses.length}
              </dd>
            </div>
            <div className="min-w-0 rounded-xl border border-white/8 bg-[#171C28] p-4">
              <dt className="text-xs font-medium text-[#94A3B8]">Income entries</dt>
              <dd className="mt-1 text-lg sm:text-xl font-bold text-[#F4F6FA] tabular-nums break-words">
                {incomes.length}
              </dd>
            </div>
            <div className="min-w-0 rounded-xl border border-white/8 bg-[#171C28] p-4">
              <dt className="text-xs font-medium text-[#94A3B8]">Total spent</dt>
              <dd className="mt-1 text-lg sm:text-xl font-bold text-[#FDA4AF] tabular-nums break-words">
                {formatINR(totalSpent)}
              </dd>
            </div>
            <div className="min-w-0 rounded-xl border border-white/8 bg-[#171C28] p-4">
              <dt className="text-xs font-medium text-[#94A3B8]">Total earned</dt>
              <dd className="mt-1 text-lg sm:text-xl font-bold text-[#6EE7B7] tabular-nums break-words">
                {formatINR(totalEarned)}
              </dd>
            </div>
          </dl>
        </section>

        {/* 4. Data & Session */}
        <section
          aria-labelledby="data-session-heading"
          className="h-full flex flex-col justify-between luminous-card rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-white/8 pb-4">
            <div className="space-y-1">
              <h2 id="data-session-heading" className="text-lg font-semibold text-[#F4F6FA]">
                Data and session
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Your transaction records are stored in your FinTrack workspace account.
              </p>
            </div>

            <div
              className="inline-flex items-center gap-2 self-start rounded-full border border-white/10 bg-[#171C28] px-3 py-1.5 text-xs font-medium text-[#B4BED0]"
              aria-live="polite"
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  isCheckingService
                    ? 'bg-[#94A3B8]'
                    : isServiceOnline
                    ? 'bg-[#6EE7B7]'
                    : 'bg-[#FDA4AF]'
                }`}
              />
              <span>
                {isCheckingService
                  ? 'Checking service'
                  : isServiceOnline
                  ? 'Service online'
                  : 'Connection unavailable'}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#B4BED0]">
              Signing out clears your session token and cached workspace data from this browser.
            </p>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-[10px] border border-rose-500/35 bg-rose-500/10 px-4 text-sm font-medium text-[#FDA4AF] hover:bg-rose-500/20 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
