import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  ArrowDownLeft,
  Receipt,
  Target,
  ArrowLeftRight,
  BarChart3,
  User,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronUp,
  ChevronRight,
  Upload,
} from 'lucide-react';
import { FinTrackLogo } from '@/components/FinTrackLogo';
import { fetchUserProfile } from '@/lib/api/users';
import { API_BASE_URL } from '@/lib/constants';

export type WorkspaceTab =
  | 'dashboard'
  | 'incomes'
  | 'expenses'
  | 'budgets'
  | 'bank-sync'
  | 'analytics'
  | 'profile';

interface NavItem {
  id: WorkspaceTab;
  label: string;
  group: 'WORKSPACE' | 'ACCOUNT';
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', group: 'WORKSPACE', icon: LayoutDashboard },
  { id: 'incomes', label: 'Incomes', group: 'WORKSPACE', icon: ArrowDownLeft },
  { id: 'expenses', label: 'Expenses', group: 'WORKSPACE', icon: Receipt },
  { id: 'budgets', label: 'Budgets', group: 'WORKSPACE', icon: Target },
  { id: 'bank-sync', label: 'Bank & UPI Sync', group: 'WORKSPACE', icon: ArrowLeftRight },
  { id: 'analytics', label: 'Analytics', group: 'WORKSPACE', icon: BarChart3 },
  { id: 'profile', label: 'Profile', group: 'ACCOUNT', icon: User },
];

const TAB_LABELS: Record<WorkspaceTab, { section: string; title: string }> = {
  dashboard: { section: 'Workspace', title: 'Dashboard' },
  incomes: { section: 'Workspace', title: 'Incomes' },
  expenses: { section: 'Workspace', title: 'Expenses' },
  budgets: { section: 'Workspace', title: 'Budgets' },
  'bank-sync': { section: 'Workspace', title: 'Bank & UPI Sync' },
  analytics: { section: 'Workspace', title: 'Analytics' },
  profile: { section: 'Account', title: 'Profile' },
};

interface AppShellProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onLogout: () => void;
  children: ReactNode;
}

function getInitials(name?: string, email?: string): string {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AppShell({ activeTab, onSelectTab, onLogout, children }: AppShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [hoverTip, setHoverTip] = useState<{ label: string; top: number } | null>(null);

  const mobileMenuBtnRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const { data: profile } = useQuery({
    queryKey: ['userProfile'],
    queryFn: fetchUserProfile,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const { data: isBackendOnline, isPending: isCheckingHealth } = useQuery({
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

  useEffect(() => {
    if (!isMobileOpen) return;
    const firstFocusable = mobileDrawerRef.current?.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    firstFocusable?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileOpen(false);
        mobileMenuBtnRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen]);

  useEffect(() => {
    if (!isAccountMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsAccountMenuOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isAccountMenuOpen]);

  const handleNavClick = (tab: WorkspaceTab) => {
    setHoverTip(null);
    onSelectTab(tab);
    setIsMobileOpen(false);
    setIsAccountMenuOpen(false);
  };

  const showCollapsedTip = (label: string, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    setHoverTip({ label, top: rect.top + rect.height / 2 });
  };

  const displayName = profile?.full_name || profile?.email || 'Account';
  const displayEmail = profile?.email || '';
  const initials = getInitials(profile?.full_name, profile?.email);
  const meta = TAB_LABELS[activeTab];

  const renderSidebarContent = (collapsed: boolean, isMobile = false) => {
    const workspaceItems = NAV_ITEMS.filter((i) => i.group === 'WORKSPACE');
    const accountItems = NAV_ITEMS.filter((i) => i.group === 'ACCOUNT');

    const renderNavButton = (item: NavItem) => {
      const Icon = item.icon;
      const isActive = activeTab === item.id;
      return (
        <div key={item.id} className="relative">
          <button
            type="button"
            onClick={() => handleNavClick(item.id)}
            onMouseEnter={(e) => {
              if (collapsed && !isMobile) showCollapsedTip(item.label, e.currentTarget);
            }}
            onMouseLeave={() => setHoverTip(null)}
            onFocus={(e) => {
              if (collapsed && !isMobile) showCollapsedTip(item.label, e.currentTarget);
            }}
            onBlur={() => setHoverTip(null)}
            aria-current={isActive ? 'page' : undefined}
            aria-label={collapsed ? item.label : undefined}
            title={collapsed && !isMobile ? item.label : undefined}
            className={`group relative flex w-full items-center min-h-[44px] rounded-[10px] text-sm font-medium transition-colors duration-150 cursor-pointer ${
              collapsed ? 'justify-center px-0' : 'gap-3 px-3'
            } ${
              isActive
                ? 'bg-[#818CF8]/14 text-[#F4F6FA] border border-white/10'
                : 'text-[#B4BED0] hover:bg-[#171C28] hover:text-[#F4F6FA] border border-transparent'
            }`}
          >
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-[#818CF8]"
              />
            )}
            <Icon
              className={`h-[18px] w-[18px] shrink-0 ${
                isActive ? 'text-[#A5B4FC]' : 'text-[#94A3B8] group-hover:text-[#F4F6FA]'
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </button>
        </div>
      );
    };

    return (
      <div className="flex h-full flex-col overflow-x-hidden bg-[#0B0D14] text-[#B4BED0] select-none">
        {/* Brand Header */}
        <div
          className={`flex h-16 items-center border-b border-white/8 px-4 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <a
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('dashboard');
            }}
            className="flex items-center min-w-0 rounded-lg"
            aria-label="FinTrack Dashboard"
          >
            <FinTrackLogo size="sm" showText={!collapsed} theme="dark" />
          </a>

          {isMobile && (
            <button
              type="button"
              onClick={() => {
                setIsMobileOpen(false);
                mobileMenuBtnRef.current?.focus();
              }}
              aria-label="Close navigation menu"
              className="flex h-11 w-11 items-center justify-center rounded-[10px] text-[#94A3B8] hover:bg-[#171C28] hover:text-[#F4F6FA] cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav
          aria-label="Main navigation"
          className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-5 space-y-6"
        >
          <div>
            {!collapsed && (
              <p className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
                Workspace
              </p>
            )}
            <div className="space-y-1">{workspaceItems.map(renderNavButton)}</div>
          </div>

          <div>
            {!collapsed && (
              <p className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
                Account
              </p>
            )}
            <div className="space-y-1">{accountItems.map(renderNavButton)}</div>
          </div>
        </nav>

        {/* Desktop Collapse Toggle */}
        {!isMobile && (
          <div className="px-3 pb-2">
            <button
              type="button"
              onClick={() => {
                setHoverTip(null);
                setIsCollapsed((prev) => !prev);
              }}
              onMouseEnter={(e) => {
                if (collapsed) showCollapsedTip('Expand sidebar', e.currentTarget);
              }}
              onMouseLeave={() => setHoverTip(null)}
              onFocus={(e) => {
                if (collapsed) showCollapsedTip('Expand sidebar', e.currentTarget);
              }}
              onBlur={() => setHoverTip(null)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`flex w-full items-center min-h-[44px] rounded-[10px] text-xs font-medium text-[#94A3B8] hover:bg-[#171C28] hover:text-[#F4F6FA] transition-colors cursor-pointer ${
                collapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
              }`}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <>
                  <PanelLeftClose className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                  <span>Collapse sidebar</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Bottom Account Menu */}
        <div ref={accountMenuRef} className="relative border-t border-white/8 p-3">
          {isAccountMenuOpen && (
            <div
              role="menu"
              aria-label="Account actions"
              className={`absolute bottom-full mb-2 z-50 rounded-xl border border-white/14 bg-[#171C28] p-1.5 shadow-xl ${
                collapsed ? 'left-3 w-48' : 'left-3 right-3'
              }`}
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => handleNavClick('profile')}
                className="flex w-full items-center gap-2.5 min-h-[44px] rounded-lg px-3 text-sm font-medium text-[#F4F6FA] hover:bg-[#1D2433] transition-colors cursor-pointer"
              >
                <User className="h-4 w-4 text-[#94A3B8]" strokeWidth={1.75} aria-hidden="true" />
                <span>Profile</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsAccountMenuOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center gap-2.5 min-h-[44px] rounded-lg px-3 text-sm font-medium text-[#FDA4AF] hover:bg-rose-500/15 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsAccountMenuOpen((prev) => !prev)}
            onMouseEnter={(e) => {
              if (collapsed && !isMobile) showCollapsedTip(displayName, e.currentTarget);
            }}
            onMouseLeave={() => setHoverTip(null)}
            aria-expanded={isAccountMenuOpen}
            aria-haspopup="menu"
            aria-label={collapsed ? `Account menu for ${displayName}` : undefined}
            className={`flex w-full items-center min-h-[44px] rounded-[10px] hover:bg-[#171C28] transition-colors cursor-pointer ${
              collapsed ? 'justify-center p-1' : 'justify-between gap-2.5 px-2.5 py-1.5'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#818CF8]/20 border border-[#818CF8]/30 text-xs font-semibold text-[#C7D2FE]"
              >
                {initials}
              </span>
              {!collapsed && (
                <div className="min-w-0 text-left">
                  <p className="truncate text-sm font-medium text-[#F4F6FA]">{displayName}</p>
                  {displayEmail && (
                    <p className="truncate text-xs text-[#94A3B8]">{displayEmail}</p>
                  )}
                </div>
              )}
            </div>
            {!collapsed && (
              <ChevronUp
                className={`h-4 w-4 shrink-0 text-[#94A3B8] transition-transform ${
                  isAccountMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen w-full bg-[#090B10] text-[#F4F6FA] relative">
      {/* Subtle Top-Right Ambient Radial Spotlight (Authenticated App) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(650px circle at 92% 4%, rgba(129, 140, 248, 0.08), transparent 60%)',
        }}
      />

      {/* Fixed Desktop Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 md:z-40 overflow-hidden border-r border-white/8 bg-[#0B0D14] ${
          isCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(isCollapsed, false)}
      </aside>

      {/* Fixed Hover Tooltip for Collapsed Desktop Rail */}
      {isCollapsed && hoverTip && (
        <div
          role="tooltip"
          style={{ top: hoverTip.top, left: 82 }}
          className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-lg border border-white/14 bg-[#171C28] px-2.5 py-1.5 text-xs font-medium text-[#F4F6FA] shadow-lg hidden md:block"
        >
          {hoverTip.label}
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => {
              setIsMobileOpen(false);
              mobileMenuBtnRef.current?.focus();
            }}
            aria-hidden="true"
          />
          <aside ref={mobileDrawerRef} className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div
        className={`relative z-10 flex min-h-screen flex-col min-w-0 ${
          isCollapsed ? 'md:pl-[72px]' : 'md:pl-64'
        }`}
      >
        {/* Dark Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-white/8 bg-[#0D1018]/90 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              ref={mobileMenuBtnRef}
              type="button"
              onClick={() => setIsMobileOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-11 w-11 items-center justify-center rounded-[10px] text-[#B4BED0] hover:bg-[#171C28] hover:text-[#F4F6FA] md:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
              <a
                href="#dashboard"
                onClick={(e) => {
                  e.preventDefault();
                  onSelectTab('dashboard');
                }}
                className="text-[#94A3B8] hover:text-[#F4F6FA] font-medium transition-colors truncate"
              >
                {meta.section}
              </a>
              <ChevronRight className="h-4 w-4 text-[#64748B] shrink-0" aria-hidden="true" />
              <span className="font-semibold text-[#F4F6FA] truncate">{meta.title}</span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Real Backend Health Indicator */}
            <div
              className="hidden sm:flex items-center gap-2 rounded-full border border-white/10 bg-[#11151F] px-3 py-1.5 text-xs font-medium text-[#B4BED0]"
              aria-live="polite"
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  isCheckingHealth
                    ? 'bg-[#94A3B8]'
                    : isBackendOnline
                    ? 'bg-[#6EE7B7]'
                    : 'bg-[#FDA4AF]'
                }`}
              />
              <span>
                {isCheckingHealth
                  ? 'Checking service'
                  : isBackendOnline
                  ? 'Service online'
                  : 'Connection unavailable'}
              </span>
            </div>

            {/* Context-appropriate shortcut to import transactions */}
            {activeTab !== 'bank-sync' && (
              <a
                href="#bank-sync"
                onClick={(e) => {
                  e.preventDefault();
                  onSelectTab('bank-sync');
                }}
                className="inline-flex items-center gap-1.5 min-h-[44px] rounded-[10px] border border-white/14 bg-[#171C28] px-3.5 text-sm font-medium text-[#F4F6FA] hover:bg-[#1D2433] transition-colors"
              >
                <Upload className="h-4 w-4 text-[#A5B4FC]" strokeWidth={1.75} aria-hidden="true" />
                <span className="hidden sm:inline">Import</span>
              </a>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full">
          <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
