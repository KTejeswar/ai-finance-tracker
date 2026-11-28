import { useEffect, useState } from 'react';
import { ArrowRight, ArrowLeftRight, BarChart3, Wallet } from 'lucide-react';
import { FinTrackLogo } from '@/components/FinTrackLogo';

type LandingPageProps = {
  onGetStarted: () => void;
  onSignIn: () => void;
};

const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);

const SAMPLE_CASH_FLOW = [
  { month: 'Aug', income: 60000, expense: 44000 },
  { month: 'Sep', income: 62000, expense: 45500 },
  { month: 'Oct', income: 64000, expense: 48000 },
  { month: 'Nov', income: 65000, expense: 46500 },
];

const FEATURES = [
  {
    title: 'Track income and expenses',
    description: 'Keep income sources and expense categories organized in one structured ledger.',
    icon: Wallet,
  },
  {
    title: 'Review SMS and CSV imports',
    description: 'Parse bank alerts or CSV statements and verify every row before saving.',
    icon: ArrowLeftRight,
  },
  {
    title: 'Understand spending patterns',
    description: 'Compare monthly cash flow and category totals with clear INR charts.',
    icon: BarChart3,
  },
];

const RESTING_TILT = { rx: 1.5, ry: -2.5 };

export default function LandingPage({ onGetStarted, onSignIn }: LandingPageProps) {
  const [enableTilt, setEnableTilt] = useState(false);
  const [tilt, setTilt] = useState(RESTING_TILT);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setEnableTilt(finePointer && !reducedMotion);
  }, []);

  const scrollToFeatures = () => {
    const target = document.getElementById('features');
    if (!target) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const handlePreviewMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!enableTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: RESTING_TILT.rx + ny * -3.5,
      ry: RESTING_TILT.ry + nx * 3.5,
    });
  };

  const handlePreviewMouseLeave = () => {
    if (!enableTilt) return;
    setTilt(RESTING_TILT);
  };

  return (
    <div className="min-h-screen bg-[#090B10] text-[#F4F6FA] flex flex-col relative overflow-x-clip">
      {/* Secondary faint cool-blue ambient light near lower edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[420px]"
        style={{
          background:
            'radial-gradient(800px circle at 50% 100%, rgba(99, 102, 241, 0.08), transparent 70%)',
        }}
      />

      {/* 1. Dark Translucent Navbar */}
      <div className="sticky top-4 z-40 px-4 sm:px-6 lg:px-8">
        <header className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0D1018]/85 px-4 sm:px-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-md">
          <a
            href="#landing"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            className="flex items-center rounded-lg"
            aria-label="FinTrack Home"
          >
            <FinTrackLogo size="sm" showDescriptor={false} theme="dark" />
          </a>

          <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-5">
            <button
              type="button"
              onClick={scrollToFeatures}
              className="hidden sm:inline-flex min-h-[44px] items-center px-2 text-sm font-medium text-[#B4BED0] hover:text-[#F4F6FA] transition-colors cursor-pointer"
            >
              Features
            </button>
            <button
              type="button"
              onClick={onSignIn}
              className="hidden sm:inline-flex min-h-[44px] items-center px-2.5 text-sm font-medium text-[#B4BED0] hover:text-[#F4F6FA] transition-colors cursor-pointer"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#C7D2FE] hover:bg-[#E0E7FF] px-4 text-sm font-semibold text-[#111425] transition-colors cursor-pointer"
            >
              Get started
            </button>
          </nav>
        </header>
      </div>

      <main className="flex-1 relative z-10">
        {/* 2. Hero Section */}
        <section className="mx-auto max-w-[1200px] px-4 pt-14 pb-20 sm:px-6 sm:pt-20 sm:pb-24 lg:px-8 lg:pt-24 lg:pb-28">
          <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-12 lg:gap-12">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#818CF8]">
                Personal finance, made clear
              </p>

              <h1 className="text-[40px] font-bold tracking-[-0.03em] leading-[1.06] text-[#F4F6FA] sm:text-[56px] lg:text-[66px]">
                Your money.
                <br />
                A clearer picture.
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-[#B4BED0] sm:text-lg">
                Track income, understand expenses, and bring your everyday transactions into one
                clear workspace.
              </p>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:gap-4">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] bg-[#C7D2FE] hover:bg-[#E0E7FF] px-6 py-3 text-base font-semibold text-[#111425] transition-colors cursor-pointer"
                >
                  <span>Get started free</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={scrollToFeatures}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-white/14 bg-[#11151F] hover:bg-[#171C28] px-5 py-3 text-base font-medium text-[#F4F6FA] transition-colors cursor-pointer"
                >
                  Explore the features
                </button>
              </div>

              <div className="sm:hidden pt-1">
                <button
                  type="button"
                  onClick={onSignIn}
                  className="min-h-[44px] text-sm font-medium text-[#B4BED0] hover:text-[#F4F6FA] underline underline-offset-4 cursor-pointer"
                >
                  Already have an account? Sign in
                </button>
              </div>
            </div>

            {/* Right Dimensional Dark Preview */}
            <div className="lg:col-span-6 relative">
              {/* Soft Indigo Radial Spotlight behind preview */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-12 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle at 50% 45%, rgba(129, 140, 248, 0.20) 0%, rgba(9, 11, 16, 0) 68%)',
                }}
              />

              <div
                onMouseMove={handlePreviewMouseMove}
                onMouseLeave={handlePreviewMouseLeave}
                style={
                  enableTilt
                    ? {
                        transform: `perspective(1200px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                      }
                    : undefined
                }
                className="relative z-10 mx-auto max-w-[460px] transition-transform duration-200 ease-out"
              >
                {/* Selective Conic Rim on Main Hero Preview */}
                <div className="conic-rim shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
                  <div
                    className="conic-rim-inner p-6 sm:p-7 space-y-5"
                    aria-label="Sample monthly financial overview"
                  >
                    <div className="flex items-center justify-between border-b border-white/8 pb-3.5">
                      <span className="text-sm font-semibold text-[#F4F6FA]">This month</span>
                      <span className="rounded-full border border-white/12 bg-[#171C28] px-2.5 py-0.5 text-xs font-medium text-[#B4BED0]">
                        Sample data
                      </span>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-[#94A3B8]">Net savings</p>
                      <p className="mt-1 text-3xl sm:text-[34px] font-bold tracking-tight text-[#F4F6FA] tabular-nums">
                        {formatINR(18500)}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4 rounded-xl border border-white/8 bg-[#171C28] p-4">
                      <div>
                        <p className="text-xs font-medium text-[#94A3B8]">Income</p>
                        <p className="mt-1 text-lg font-semibold text-[#6EE7B7] tabular-nums">
                          {formatINR(65000)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#94A3B8]">Expenses</p>
                        <p className="mt-1 text-lg font-semibold text-[#FDA4AF] tabular-nums">
                          {formatINR(46500)}
                        </p>
                      </div>
                    </div>

                    {/* Data Visualization Fade Bars */}
                    <div className="rounded-xl border border-white/8 bg-[#0D111A] p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                        <span className="font-medium text-[#F4F6FA]">Cash flow</span>
                        <div className="flex items-center gap-3.5">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="h-2.5 w-2.5 rounded-sm bg-[#6EE7B7]"
                              aria-hidden="true"
                            />
                            Income
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="h-2.5 w-2.5 rounded-sm bg-[#FDA4AF]"
                              aria-hidden="true"
                            />
                            Expenses
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-3 items-end h-24 pt-2" aria-hidden="true">
                        {SAMPLE_CASH_FLOW.map((m) => (
                          <div
                            key={m.month}
                            className="flex h-full flex-col items-center justify-end gap-1.5"
                          >
                            <div className="flex h-16 w-full items-end justify-center gap-1.5">
                              <div
                                className="w-3 rounded-t"
                                style={{
                                  height: `${Math.round((m.income / 70000) * 100)}%`,
                                  background:
                                    'linear-gradient(180deg, #6EE7B7 0%, rgba(110, 231, 183, 0.35) 100%)',
                                }}
                              />
                              <div
                                className="w-3 rounded-t"
                                style={{
                                  height: `${Math.round((m.expense / 70000) * 100)}%`,
                                  background:
                                    'linear-gradient(180deg, #FDA4AF 0%, rgba(253, 164, 175, 0.35) 100%)',
                                }}
                              />
                            </div>
                            <span className="text-xs text-[#94A3B8]">{m.month}</span>
                          </div>
                        ))}
                      </div>
                      <p className="sr-only">
                        Sample 4-month cash flow: August income ₹60,000 and expenses ₹44,000;
                        September income ₹62,000 and expenses ₹45,500; October income ₹64,000 and
                        expenses ₹48,000; November income ₹65,000 and expenses ₹46,500.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Three Concise Features */}
        <section id="features" className="scroll-mt-24 border-y border-white/8 bg-[#0B0D14]">
          <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24 space-y-12">
            <div className="max-w-xl space-y-2.5">
              <h2 className="text-2xl font-semibold tracking-tight text-[#F4F6FA] sm:text-3xl">
                Everything you need. Nothing extra.
              </h2>
              <p className="text-base text-[#B4BED0] sm:text-lg">
                Designed around accurate rupee tracking and calm daily review.
              </p>
            </div>

            <div className="grid grid-cols-1 divide-y divide-white/8 md:grid-cols-3 md:divide-y-0 md:divide-x">
              {FEATURES.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className={`py-6 md:py-2 space-y-3 ${
                      idx === 0 ? 'md:pr-8' : idx === 1 ? 'md:px-8' : 'md:pl-8'
                    }`}
                  >
                    <Icon
                      className="h-5 w-5 text-[#818CF8]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <h3 className="text-base font-semibold text-[#F4F6FA]">{item.title}</h3>
                    <p className="text-base leading-relaxed text-[#B4BED0]">{item.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. Closing CTA */}
        <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div
            className="luminous-card relative overflow-hidden rounded-2xl p-8 sm:p-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center"
            style={{
              backgroundImage:
                'radial-gradient(500px circle at 85% 50%, rgba(129, 140, 248, 0.12), transparent 65%)',
            }}
          >
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight text-[#F4F6FA] sm:text-3xl">
                A clearer picture starts here.
              </h2>
              <p className="text-base text-[#B4BED0]">
                Make your next money decision with more confidence.
              </p>
            </div>
            <button
              type="button"
              onClick={onGetStarted}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[10px] bg-[#C7D2FE] hover:bg-[#E0E7FF] px-6 py-3 text-base font-semibold text-[#111425] transition-colors cursor-pointer"
            >
              Create your account
            </button>
          </div>
        </section>
      </main>

      {/* 5. Minimal Footer */}
      <footer className="border-t border-white/8 bg-[#090B10] relative z-10">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:gap-3">
            <FinTrackLogo size="sm" showDescriptor={false} theme="dark" />
            <span className="text-sm text-[#94A3B8]">Personal finance, made clear.</span>
          </div>
          <p className="text-sm text-[#94A3B8]">&copy; {new Date().getFullYear()} FinTrack</p>
        </div>
      </footer>
    </div>
  );
}
