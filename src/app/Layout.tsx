import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRightLeft,
  Banknote,
  BarChart3,
  BookOpen,
  CalendarCheck2,
  ClipboardEdit,
  ClipboardList,
  CloudOff,
  FileSpreadsheet,
  Globe,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Printer,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Table2,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from './AppContext';
import { t, TranslationKey } from '../domain/i18n';
import { DEFAULT_FEATURE_FLAGS, FeatureFlags } from '../domain/types';
import { canAccessRoute, ROLE_META } from '../domain/rbac';
import { getDeveloperCredit, LIFETIME_COPYRIGHT_BN, LIFETIME_COPYRIGHT_EN } from '../domain/credits';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface NavItem {
  to: string;
  labelKey: TranslationKey;
  icon: React.FC<{ className?: string }>;
  flag?: keyof FeatureFlags;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', labelKey: 'navDashboard', icon: LayoutDashboard },
  { to: '/teacher-dashboard', labelKey: 'navTeacherDashboard', icon: LayoutDashboard },
  { to: '/student-dashboard', labelKey: 'navStudentDashboard', icon: GraduationCap },
  { to: '/students', labelKey: 'navStudents', icon: Users },
  { to: '/attendance', labelKey: 'navAttendance', icon: CalendarCheck2 },
  { to: '/enquiries', labelKey: 'navEnquiries', icon: ClipboardList, flag: 'enquiriesEnabled' },
  { to: '/subjects', labelKey: 'navSubjects', icon: BookOpen },
  { to: '/marks-entry', labelKey: 'navMarksEntry', icon: ClipboardEdit },
  { to: '/marks-matrix', labelKey: 'navMarksMatrix', icon: Table2 },
  { to: '/results', labelKey: 'navResults', icon: FileSpreadsheet },
  { to: '/documents', labelKey: 'navDocuments', icon: Printer },
  { to: '/fees', labelKey: 'navFees', icon: Banknote, flag: 'feesEnabled' },
  { to: '/expenses', labelKey: 'navExpenses', icon: Wallet, flag: 'expensesEnabled' },
  { to: '/seat-map', labelKey: 'navSeatMap', icon: LayoutGrid, flag: 'seatMapEnabled' },
  { to: '/reports', labelKey: 'navReports', icon: BarChart3 },
  { to: '/promotion', labelKey: 'navPromotion', icon: ArrowRightLeft },
  { to: '/public-result', labelKey: 'navPublicResult', icon: Globe },
  { to: '/users', labelKey: 'navUsers', icon: UserCog },
  { to: '/ai-assistant', labelKey: 'navAiStudio', icon: Sparkles },
  { to: '/settings', labelKey: 'navSettings', icon: Settings },
  { to: '/help', labelKey: 'navHelp', icon: HelpCircle },
];

export const Layout: React.FC = () => {
  const {
    settings,
    updateSettings,
    isOnline,
    firebaseUser,
    syncStatus,
    syncNow,
    outbox,
    logout,
    signInGoogle,
    needsCredentialUpdate,
    currentUser,
    currentRole,
  } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const lang = settings.language;
  const roleMeta = ROLE_META[currentRole];
  const flags = { ...DEFAULT_FEATURE_FLAGS, ...(settings.featureFlags ?? {}) };
  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.flag && !flags[item.flag]) return false;
    if (item.to === '/teacher-dashboard' && currentRole !== 'teacher') return false;
    if (item.to === '/student-dashboard' && currentRole !== 'student') return false;
    return canAccessRoute(currentRole, item.to);
  });

  const schoolTitle =
    (lang === 'bn' ? settings.schoolNameBn || settings.schoolName : settings.schoolName || settings.schoolNameBn) ||
    t(lang, 'appTitle');

  const pendingCount = outbox.filter((i) => i.state === 'pending' || i.state === 'failed').length;
  const conflictCount = outbox.filter((i) => i.state === 'conflict').length;

  const currentNav = NAV_ITEMS.find((n) =>
    n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)
  );

  return (
    <div className="min-h-screen flex bg-[#E9EEF0] dark:bg-[#0F1A1E] text-[#16313A] dark:text-[#E8F0F2]">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-black/40 lg:hidden animate-modal-backdrop"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Persistent Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 w-64 bg-[#0A4349] text-white flex flex-col transform transition-transform duration-200 lg:translate-x-0 lg:static lg:shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            {settings.logoDataUrl ? (
              <img
                src={settings.logoDataUrl}
                alt="School crest"
                className="w-8 h-8 rounded object-cover bg-white shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded bg-white/15 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
            )}
            <span className="font-semibold text-sm truncate">{schoolTitle}</span>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-white/75 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
          {visibleNavItems.map(({ to, labelKey, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#0E5A61] text-white'
                    : 'text-white/78 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0 opacity-90" />
              <span className="truncate">{t(lang, labelKey)}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          <div className="px-2 py-1 text-xs text-white/75 space-y-1">
            <div className="flex items-center justify-between">
              <span>{t(lang, 'academicYear')}</span>
              <span className="font-mono font-medium text-white tabular-nums">{settings.academicYear}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {!isOnline || !firebaseUser ? (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-[#E0A22A] shrink-0" />
                  <span className="truncate">{t(lang, 'offlineLocal')}</span>
                </>
              ) : (
                <span className="truncate">
                  {syncStatus === 'syncing'
                    ? 'Syncing...'
                    : syncStatus === 'error'
                      ? conflictCount > 0
                        ? `${conflictCount} conflict(s)`
                        : 'Sync error'
                      : syncStatus === 'pending'
                        ? `Pending (${pendingCount})`
                        : 'Synced · Online'}
                </span>
              )}
            </div>
          </div>

          <div className="px-2 py-1.5 rounded-lg bg-white/10 space-y-1">
            <div className="text-xs font-medium text-white truncate">
              {currentUser?.fullName || firebaseUser?.displayName || firebaseUser?.email || currentUser?.username || 'User'}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono text-white/70 truncate">
                @{currentUser?.username || firebaseUser?.email?.split('@')[0] || 'guest'}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${roleMeta.badgeCls}`}>
                {lang === 'bn' ? roleMeta.labelBn : roleMeta.label}
              </span>
            </div>
          </div>

          {firebaseUser ? (
            <div className="px-2 text-[11px] text-white/70 truncate">{firebaseUser.email}</div>
          ) : currentRole === 'admin' ? (
            <button
              onClick={signInGoogle}
              className="w-full py-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition"
            >
              {lang === 'bn' ? 'Google সিঙ্ক সংযোগ' : 'Connect Google Sync'}
            </button>
          ) : null}

          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-white/15 hover:bg-white/10 text-xs font-medium text-white/90 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t(lang, 'logout')}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 h-16 bg-white dark:bg-[#15242A] border-b border-[#D4DEE1] dark:border-[#274049] px-4 lg:px-7 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#16313A] dark:text-[#E8F0F2] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base lg:text-lg font-semibold text-[#16313A] dark:text-[#E8F0F2] truncate">
                {currentNav ? t(lang, currentNav.labelKey) : schoolTitle}
              </h1>
              <p className="hidden sm:block text-xs text-[#526B73] dark:text-[#99B0B8] truncate">
                {schoolTitle} · {t(lang, 'academicYear')} {settings.academicYear}
                {settings.eiin ? ` · EIIN ${settings.eiin}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${roleMeta.badgeCls}`}
            >
              {lang === 'bn' ? roleMeta.labelBn : roleMeta.label}
            </span>
            <PWAInstallButton />
            {firebaseUser && (
              <button
                onClick={syncNow}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium text-[#16313A] dark:text-[#E8F0F2] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] transition whitespace-nowrap"
                title={t(lang, 'syncNow')}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{t(lang, 'syncNow')}</span>
                {pendingCount > 0 && <span className="font-mono text-[#0E5A61] dark:text-[#7CD0D8]">({pendingCount})</span>}
              </button>
            )}
            <button
              onClick={() => updateSettings({ ...settings, language: lang === 'bn' ? 'en' : 'bn' })}
              className="px-2.5 py-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium text-[#16313A] dark:text-[#E8F0F2] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] transition whitespace-nowrap"
              title="Toggle language"
            >
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
            <button
              onClick={() => updateSettings({ ...settings, theme: settings.theme === 'dark' ? 'light' : 'dark' })}
              className="p-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-[#16313A] dark:text-[#E8F0F2] hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35] transition"
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1460px] mx-auto p-4 sm:p-6 lg:p-7">
          {currentRole === 'admin' && needsCredentialUpdate && location.pathname !== '/settings' && (
            <div className="no-print mb-5 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-700/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-sm text-amber-900 dark:text-amber-100">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    {lang === 'bn'
                      ? 'নিরাপত্তা সতর্কতা: অ্যাডমিন পাসওয়ার্ড এখনো সেট বা পরিবর্তন করা হয়নি'
                      : 'Security Notice: Admin credentials are still initial or unset'}
                  </p>
                  <p className="text-xs text-amber-800/90 dark:text-amber-200/80 mt-0.5">
                    {lang === 'bn'
                      ? 'অফলাইন নিরাপদ অ্যাক্সেসের জন্য অনুগ্রহ করে অবিলম্বে আপনার লোকাল অ্যাডমিন ইউজারনেম ও শক্তিশালী পাসওয়ার্ড আপডেট করুন।'
                      : 'Please update your local admin username and set a strong password immediately to protect school records.'}
                  </p>
                </div>
              </div>
              <Link
                to="/settings?tab=security"
                className="shrink-0 inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition whitespace-nowrap"
              >
                {lang === 'bn' ? 'পাসওয়ার্ড পরিবর্তন করুন' : 'Change Password'}
              </Link>
            </div>
          )}
          <Outlet />
        </main>
        <footer className="no-print border-t border-[#D4DEE1] dark:border-[#274049] bg-white/75 dark:bg-[#15242A]/75 px-4 py-2 text-center text-[11px] text-[#526B73] dark:text-[#99B0B8] space-y-0.5">
          <div>{lang === 'bn' ? LIFETIME_COPYRIGHT_BN : LIFETIME_COPYRIGHT_EN}</div>
          <div className="text-[10px] opacity-80">{getDeveloperCredit(settings)}</div>
        </footer>
      </div>
    </div>
  );
};
