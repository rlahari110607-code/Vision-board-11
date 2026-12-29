import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  Bell,
  Calendar,
  Heart,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  Moon,
  Palette,
  Settings,
  Sun,
  Target,
  X,
  FolderKanban,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { LanguageSelector } from './LanguageSelector';
import { SafeImage } from './SafeImage';

export function AppLayout({ children, title }: { children: ReactNode; title: string }) {
  const { t, theme, toggleTheme } = useI18n();
  const { user, profile, logout, needsVerification, resendVerification, refreshProfile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState('');

  const navItems = [
    { to: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    { to: '/boards', label: t('nav.boards'), icon: FolderKanban },
    { to: '/templates', label: t('nav.templates'), icon: LayoutTemplate },
    { to: '/studio', label: t('nav.studio'), icon: Palette },
    { to: '/goals', label: t('nav.goals'), icon: Target },
    { to: '/calendar', label: t('nav.calendar'), icon: Calendar },
    { to: '/reminders', label: t('nav.reminders'), icon: Bell },
    { to: '/analytics', label: t('nav.analytics'), icon: BarChart3 },
    { to: '/motivation', label: t('nav.motivation'), icon: Heart },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const handleResend = async () => {
    try {
      await resendVerification();
      setVerifyMsg(t('auth.verifySent'));
    } catch {
      setVerifyMsg(t('common.errorGeneric'));
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#FFF9F0] dark:bg-[#1C1A18] border-r border-stone-200/80 dark:border-stone-800 w-60 shrink-0">
      <div className="h-16 px-6 flex items-center justify-between border-b border-stone-200/70 dark:border-stone-800">
        <Link
          to="/dashboard"
          className="font-display text-xl font-semibold tracking-tight text-[#292524] dark:text-[#F5F2EE] whitespace-nowrap shrink-0"
          onClick={() => setMobileOpen(false)}
        >
          DREAVIQUE
        </Link>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-stone-800"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            location.pathname === item.to ||
            (item.to === '/studio' && location.pathname.startsWith('/studio/'));
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#EDE9FE] text-[#4C1D95] dark:bg-[#312651] dark:text-[#DDD6FE]'
                  : 'text-stone-700 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-stone-800/70'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" strokeWidth={1.7} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-stone-200/70 dark:border-stone-800 space-y-3">
        <div className="flex items-center gap-3 min-w-0">
          {profile?.avatarUrl || user?.photoURL ? (
            <SafeImage
              src={profile?.avatarUrl || user?.photoURL || undefined}
              alt={profile?.fullName || 'User avatar'}
              className="w-9 h-9 rounded-full object-cover shrink-0 border border-stone-200 dark:border-stone-700"
              fallbackLabel=""
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-[#EDE9FE] dark:bg-[#312651] text-[#4C1D95] dark:text-[#DDD6FE] flex items-center justify-center text-sm font-semibold shrink-0">
              {(profile?.fullName || user?.displayName || 'D').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#292524] dark:text-[#F5F2EE] truncate">
              {profile?.fullName || user?.displayName || 'Dreamer'}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
              {user?.email}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t('nav.logout')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FAF9F6] dark:bg-[#161413] text-[#292524] dark:text-[#F5F2EE]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex no-print">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex">{sidebarContent}</div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 border-b border-stone-200/80 dark:border-stone-800 bg-[#FAF9F6]/90 dark:bg-[#161413]/90 backdrop-blur sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden p-2 rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-lg sm:text-xl font-semibold tracking-tight truncate">
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSelector compact />
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              aria-label={theme === 'dark' ? t('set.light') : t('set.dark')}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {needsVerification && (
          <div className="no-print bg-[#FFEDE0] dark:bg-[#3A271B] border-b border-[#FFCBA4] dark:border-[#6B4226] px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-[#7C2D12] dark:text-[#FFEDD5]">
            <span>{verifyMsg || t('auth.verifyNotice')}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleResend()}
                className="px-3 py-1.5 rounded-lg bg-[#292524] text-white text-xs font-medium hover:opacity-90"
              >
                {t('auth.resendVerify')}
              </button>
              <button
                type="button"
                onClick={() => void refreshProfile()}
                className="px-3 py-1.5 rounded-lg border border-[#7C2D12]/30 text-xs font-medium hover:bg-white/40"
              >
                I verified
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
