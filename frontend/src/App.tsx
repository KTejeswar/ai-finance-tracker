import { Suspense, lazy, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster, toast } from 'sonner';
import { AppShell, type WorkspaceTab } from '@/components/AppShell';
import { usePageMeta } from '@/lib/usePageMeta';
import { logoutUser } from '@/lib/api/auth';

const LandingPage = lazy(() => import('./pages/Landing'));
const LoginPage = lazy(() => import('./pages/Login'));
const RegisterPage = lazy(() => import('./pages/Register'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPassword'));
const DashboardPage = lazy(() => import('./dashboard/page'));
const IncomesPage = lazy(() => import('./pages/Incomes'));
const ExpensesPage = lazy(() => import('./pages/Expenses'));
const BudgetsPage = lazy(() => import('./pages/Budgets'));
const BankSyncPage = lazy(() => import('./pages/BankSync'));
const AnalyticsPage = lazy(() => import('./pages/Analytics'));
const ProfilePage = lazy(() => import('./pages/Profile'));
const NotFoundPage = lazy(() => import('./pages/NotFound'));

type AppView = 'landing' | 'login' | 'register' | 'reset-password' | 'dashboard' | 'not-found';

const WORKSPACE_TABS: WorkspaceTab[] = [
  'dashboard',
  'incomes',
  'expenses',
  'budgets',
  'bank-sync',
  'analytics',
  'profile',
];

const ROUTE_META: Record<string, { title: string; description: string }> = {
  landing: {
    title: 'FinTrack — Personal Finance & Expense Tracking',
    description:
      'Track income, expenses, SMS and CSV imports, and monthly cash-flow analytics in Indian Rupees (INR).',
  },
  login: {
    title: 'Sign In — FinTrack',
    description: 'Sign in to your FinTrack personal finance workspace.',
  },
  register: {
    title: 'Create Account — FinTrack',
    description: 'Create a free FinTrack account to track your income and expenses in INR.',
  },
  'reset-password': {
    title: 'Reset Password — FinTrack',
    description: 'Reset your FinTrack account password.',
  },
  dashboard: {
    title: 'Overview — FinTrack',
    description: 'Overview of your income, expenses, savings, and recent transactions.',
  },
  incomes: {
    title: 'Income — FinTrack',
    description: 'Record and categorize your income sources in INR.',
  },
  expenses: {
    title: 'Expenses — FinTrack',
    description: 'Track and categorize your expenses in INR.',
  },
  budgets: {
    title: 'Budgets — FinTrack',
    description: 'Set monthly category spending limits and monitor burn rate in INR.',
  },
  'bank-sync': {
    title: 'Bank & UPI — FinTrack',
    description: 'Import transactions from bank SMS alerts and CSV statements.',
  },
  analytics: {
    title: 'Analytics — FinTrack',
    description: 'Monthly income vs. expenses trends and category breakdowns.',
  },
  profile: {
    title: 'Profile — FinTrack',
    description: 'Manage your FinTrack account profile and security settings.',
  },
  'not-found': {
    title: 'Page Not Found — FinTrack',
    description: 'The requested page could not be found.',
  },
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function RouteLoader() {
  return (
    <div
      className="flex min-h-[240px] items-center justify-center py-20 bg-[#090B10]"
      role="status"
      aria-live="polite"
    >
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/15 border-t-[#818CF8]" />
      <span className="ml-3 text-sm font-medium text-[#B4BED0]">Loading...</span>
    </div>
  );
}

function AppContent() {
  const [view, setView] = useState<AppView>('landing');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');

  const currentMetaKey = view === 'dashboard' ? activeTab : view;
  const meta = ROUTE_META[currentMetaKey] || ROUTE_META.landing;
  usePageMeta({
    title: meta.title,
    description: meta.description,
    hash: currentMetaKey,
  });

  useEffect(() => {
    document.documentElement.classList.add('dark');

    const syncRouteFromHash = () => {
      const rawHash = window.location.hash.replace('#', '');
      const basePath = rawHash.split('?')[0];
      const savedToken = localStorage.getItem('token');

      if (!basePath) {
        if (savedToken) {
          setView('dashboard');
          setActiveTab('dashboard');
          window.location.hash = 'dashboard';
        } else {
          setView('landing');
          window.location.hash = 'landing';
        }
        return;
      }

      if (
        basePath === 'landing' ||
        basePath === 'login' ||
        basePath === 'register' ||
        basePath === 'reset-password'
      ) {
        setView(basePath);
        return;
      }

      if (WORKSPACE_TABS.includes(basePath as WorkspaceTab)) {
        if (savedToken) {
          setView('dashboard');
          setActiveTab(basePath as WorkspaceTab);
        } else {
          setView('login');
          window.location.hash = 'login';
        }
        return;
      }

      setView('not-found');
    };

    window.addEventListener('hashchange', syncRouteFromHash);
    syncRouteFromHash();

    return () => {
      window.removeEventListener('hashchange', syncRouteFromHash);
    };
  }, []);

  const navigateToHash = (hash: string) => {
    window.location.hash = hash;
  };

  const handleLoginSuccess = () => {
    queryClient.clear();
    setView('dashboard');
    setActiveTab('dashboard');
    navigateToHash('dashboard');
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {
      // Best-effort server call; client token clearance completes sign-out
    }
    localStorage.removeItem('token');
    queryClient.clear();
    setView('landing');
    navigateToHash('landing');
    toast.success('Signed out successfully');
  };

  if (view === 'landing') {
    return (
      <Suspense fallback={<RouteLoader />}>
        <LandingPage
          onGetStarted={() => navigateToHash('register')}
          onSignIn={() => navigateToHash('login')}
        />
      </Suspense>
    );
  }

  if (view === 'login') {
    return (
      <Suspense fallback={<RouteLoader />}>
        <LoginPage
          onLoginSuccess={handleLoginSuccess}
          onToggleView={() => navigateToHash('register')}
        />
      </Suspense>
    );
  }

  if (view === 'register') {
    return (
      <Suspense fallback={<RouteLoader />}>
        <RegisterPage
          onRegisterSuccess={() => navigateToHash('login')}
          onToggleView={() => navigateToHash('login')}
        />
      </Suspense>
    );
  }

  if (view === 'reset-password') {
    return (
      <Suspense fallback={<RouteLoader />}>
        <ResetPasswordPage onSuccess={() => navigateToHash('login')} />
      </Suspense>
    );
  }

  if (view === 'not-found') {
    const isAuthenticated = Boolean(localStorage.getItem('token'));
    return (
      <Suspense fallback={<RouteLoader />}>
        <NotFoundPage
          isAuthenticated={isAuthenticated}
          onNavigateHome={() => navigateToHash(isAuthenticated ? 'dashboard' : 'landing')}
        />
      </Suspense>
    );
  }

  const renderWorkspaceView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage onNavigate={(tab) => navigateToHash(tab)} />;
      case 'incomes':
        return <IncomesPage />;
      case 'expenses':
        return <ExpensesPage />;
      case 'budgets':
        return <BudgetsPage />;
      case 'bank-sync':
        return <BankSyncPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'profile':
        return <ProfilePage onLogout={handleLogout} />;
      default:
        return <DashboardPage onNavigate={(tab) => navigateToHash(tab)} />;
    }
  };

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={(tab) => navigateToHash(tab)}
      onLogout={handleLogout}
    >
      <Suspense fallback={<RouteLoader />}>{renderWorkspaceView()}</Suspense>
    </AppShell>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
      <Toaster theme="dark" position="top-right" richColors />
    </QueryClientProvider>
  );
}
