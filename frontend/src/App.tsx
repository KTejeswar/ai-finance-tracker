import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster, toast } from 'sonner';
import LoginPage from './pages/Login';
import RegisterPage from './pages/Register';
import LandingPage from './pages/Landing';
import ExpensesPage from './pages/Expenses';
import IncomesPage from './pages/Incomes';
import BankSyncPage from './pages/BankSync';
import AnalyticsPage from './pages/Analytics';
import ProfilePage from './pages/Profile';
import DashboardPage from './dashboard/page';
import ResetPasswordPage from './pages/ResetPassword';

// Lucide icons
import { 
  TrendingUp, 
  LayoutDashboard, 
  LogOut, 
  User,
  Menu,
  X,
  CreditCard,
  RefreshCw,
  BarChart3
} from 'lucide-react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function AppContent() {
  const [token, setToken] = useState<string | null>(null);
  const [view, setView] = useState<'landing' | 'login' | 'register' | 'reset-password' | 'dashboard'>('landing');
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Check auth token and listen for hash changes
  useEffect(() => {
    // Force light theme on page document root
    document.documentElement.classList.remove('dark');
    
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      const savedToken = localStorage.getItem('token');
      
      const basePath = hash.split('?')[0];

      if (!basePath) {
        if (savedToken) {
          setToken(savedToken);
          setView('dashboard');
          setActiveTab('dashboard');
          window.location.hash = 'dashboard';
        } else {
          setView('landing');
          window.location.hash = 'landing';
        }
        return;
      }

      if (basePath === 'landing') {
        setView('landing');
      } else if (basePath === 'login') {
        setView('login');
      } else if (basePath === 'register') {
        setView('register');
      } else if (basePath === 'reset-password') {
        setView('reset-password');
      } else if (['dashboard', 'incomes', 'expenses', 'bank-sync', 'analytics', 'profile'].includes(basePath)) {
        if (savedToken) {
          setToken(savedToken);
          setView('dashboard');
          setActiveTab(basePath);
        } else {
          setView('login');
          window.location.hash = 'login';
        }
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    
    // Initial mount check
    const initialHash = window.location.hash.replace('#', '');
    const savedToken = localStorage.getItem('token');

    if (savedToken) {
      setToken(savedToken);
    }

    if (initialHash) {
      handleHashChange();
    } else {
      if (savedToken) {
        setView('dashboard');
        setActiveTab('dashboard');
        window.location.hash = 'dashboard';
      } else {
        setView('landing');
        window.location.hash = 'landing';
      }
    }

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  const handleLoginSuccess = () => {
    const savedToken = localStorage.getItem('token');
    setToken(savedToken);
    setView('dashboard');
    setActiveTab('dashboard');
    window.location.hash = 'dashboard';
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setView('landing');
    window.location.hash = 'landing';
    toast.success('Signed out successfully');
  };

  // Auth pages view
  if (view === 'landing') {
    return (
      <LandingPage 
        onGetStarted={() => { setView('register'); window.location.hash = 'register'; }} 
        onSignIn={() => { setView('login'); window.location.hash = 'login'; }} 
      />
    );
  }

  if (view === 'login') {
    return (
      <LoginPage 
        onLoginSuccess={handleLoginSuccess} 
        onToggleView={() => { setView('register'); window.location.hash = 'register'; }} 
      />
    );
  }

  if (view === 'register') {
    return (
      <RegisterPage 
        onRegisterSuccess={() => { setView('login'); window.location.hash = 'login'; }} 
        onToggleView={() => { setView('login'); window.location.hash = 'login'; }} 
      />
    );
  }

  if (view === 'reset-password') {
    return (
      <ResetPasswordPage 
        onSuccess={() => { setView('login'); window.location.hash = 'login'; }} 
      />
    );
  }

  // Active view renderer
  const renderActiveView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage onNavigate={(tab) => {
          setActiveTab(tab);
          window.location.hash = tab;
        }} />;
      case 'incomes':
        return <IncomesPage />;
      case 'expenses':
        return <ExpensesPage />;
      case 'bank-sync':
        return <BankSyncPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'profile':
        return <ProfilePage onLogout={handleLogout} />;
      default:
        return <DashboardPage onNavigate={(tab) => {
          setActiveTab(tab);
          window.location.hash = tab;
        }} />;
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 text-slate-900 font-sans">
      {/* Sidebar Navigation - Dark theme sidebar with light text */}
      <aside 
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#0B0D17] text-slate-350 border-r border-[#121626] transition-transform duration-300 md:static md:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Logo block */}
        <div className="flex h-16 items-center justify-between px-6 border-b border-slate-900 bg-[#0B0D17]">
          <div className="flex items-center space-x-2.5">
            <TrendingUp className="h-6 w-6 text-indigo-400" />
            <div>
              <span className="text-xl font-extrabold text-white tracking-wide">FinTrack</span>
              <span className="block text-[9px] font-bold text-indigo-400 tracking-widest uppercase">AI Analytics</span>
            </div>
          </div>
          <button 
            className="md:hidden text-slate-400 hover:text-white cursor-pointer"
            onClick={() => setIsSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Links list */}
        <nav className="flex-1 space-y-1.5 px-4 py-6 overflow-y-auto bg-[#0B0D17]">
          {[
            { id: 'dashboard', name: 'Dashboard', icon: LayoutDashboard },
            { id: 'incomes', name: 'Incomes', icon: TrendingUp },
            { id: 'expenses', name: 'Expenses', icon: CreditCard },
            { id: 'bank-sync', name: 'Bank & UPI Sync', icon: RefreshCw },
            { id: 'analytics', name: 'Analytics', icon: BarChart3 },
            { id: 'profile', name: 'Profile', icon: User }
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  window.location.hash = item.id;
                  // Auto close on mobile
                  if (window.innerWidth < 768) {
                    setIsSidebarOpen(false);
                  }
                }}
                className={`flex w-full items-center space-x-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                  isActive 
                    ? 'bg-indigo-600 text-white shadow-sm' 
                    : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer info & Logout */}
        <div className="p-4 border-t border-slate-900 bg-[#07080F]">
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center space-x-2 px-4 py-2.5 rounded-lg border border-rose-900/50 bg-rose-950/20 text-rose-400 hover:bg-rose-900/20 hover:text-rose-350 text-xs font-bold transition-all cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area - White theme with dark text */}
      <div className="flex flex-1 flex-col overflow-hidden bg-slate-50">
        {/* Navbar */}
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6 z-10 shadow-sm">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 md:hidden cursor-pointer"
            >
              <Menu className="h-6 w-6" />
            </button>

          </div>
          <div className="flex items-center space-x-3 text-xs text-slate-400 font-medium">
            <span>Status: Connected</span>
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></div>
          </div>
        </header>

        {/* Content view window */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-slate-50">
          <div className="mx-auto max-w-6xl">
            {renderActiveView()}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
      <Toaster position="top-right" richColors />
    </QueryClientProvider>
  );
}
