import type { ReactNode } from 'react';
import { FinTrackLogo } from '@/components/FinTrackLogo';

interface AuthLayoutProps {
  children: ReactNode;
}

const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-[#090B10] text-[#F4F6FA] grid grid-cols-1 lg:grid-cols-12 relative">
      {/* Subtle Ambient Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(650px circle at 82% 14%, rgba(129, 140, 248, 0.09), transparent 60%)',
        }}
      />

      {/* Desktop Left Brand Panel (hidden on mobile for instant form access) */}
      <aside
        aria-label="FinTrack overview"
        className="relative z-10 hidden lg:flex lg:col-span-5 flex-col justify-between border-r border-white/8 bg-[#0B0D14] p-10 xl:p-12"
      >
        <div>
          <a
            href="#landing"
            className="inline-flex items-center rounded-lg"
            aria-label="Back to FinTrack home"
          >
            <FinTrackLogo size="md" theme="dark" />
          </a>
        </div>

        <div className="space-y-8 max-w-md">
          <div className="space-y-3">
            <h2 className="text-2xl font-semibold tracking-tight text-[#F4F6FA]">
              Calm, accurate tracking for every rupee.
            </h2>
            <p className="text-sm leading-relaxed text-[#B4BED0]">
              Record income and expenses, import SMS alerts or CSV statements, and inspect your
              monthly cash flow without clutter.
            </p>
          </div>

          <div className="luminous-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/8 pb-3">
              <span className="text-xs font-medium text-[#B4BED0]">Monthly Summary</span>
              <span className="text-[11px] text-[#94A3B8]">Sample data</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-[11px] text-[#94A3B8]">Income</p>
                <p className="mt-0.5 text-sm font-semibold text-[#6EE7B7] tabular-nums">
                  {formatINR(65000)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#94A3B8]">Expenses</p>
                <p className="mt-0.5 text-sm font-semibold text-[#FDA4AF] tabular-nums">
                  {formatINR(46500)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#94A3B8]">Net savings</p>
                <p className="mt-0.5 text-sm font-semibold text-[#C7D2FE] tabular-nums">
                  {formatINR(18500)}
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#94A3B8]">Standardized in Indian Rupees (INR)</p>
      </aside>

      {/* Right Focused Form Column */}
      <main className="relative z-10 lg:col-span-7 flex flex-col items-center justify-center px-4 py-8 sm:px-6 lg:px-12">
        <div className="w-full max-w-[420px] space-y-6">
          {/* Compact Mobile Logo */}
          <div className="flex justify-center lg:hidden">
            <a
              href="#landing"
              className="inline-flex items-center rounded-lg"
              aria-label="Back to FinTrack home"
            >
              <FinTrackLogo size="sm" theme="dark" showDescriptor={false} />
            </a>
          </div>

          {children}

          <p className="text-center text-xs text-[#94A3B8]">
            <a href="#landing" className="hover:text-[#F4F6FA] transition-colors">
              &larr; Back to FinTrack home
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
