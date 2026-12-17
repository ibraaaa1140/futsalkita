import { useEffect, useState } from 'react';
import {
  Activity,
  BellOff,
  BellRing,
  CalendarCheck2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  Home,
  LogOut,
  Settings,
  ShoppingBag,
  Timer,
  User,
  Wallet,
  WalletCards,
} from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import type { TabKey, UserRole } from './types';
import { formatClock } from './utils/formatters';
import { getVenueLogo } from './utils/courtVisuals';
import { LoginScreen } from './screens/LoginScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { OwnerDashboardScreen } from './screens/OwnerDashboardScreen';
import { OwnerActivityScreen } from './screens/OwnerActivityScreen';
import { CustomerHomeScreen } from './screens/CustomerHomeScreen';
import { CustomerOrdersScreen } from './screens/CustomerOrdersScreen';
import { ScheduleScreen } from './screens/ScheduleScreen';
import { PosScreen } from './screens/PosScreen';
import { TimerScreen } from './screens/TimerScreen';
import { FinanceScreen } from './screens/FinanceScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { ProfileAccountScreen } from './screens/ProfileAccountScreen';
import { SupportDeveloperButton } from './components/common/SupportDeveloperButton';

interface NavItem {
  key: TabKey;
  label: string;
  group: string;
  icon: typeof Home;
}

const ROLE_NAV: Record<UserRole, NavItem[]> = {
  owner: [
    { key: 'beranda', label: 'Pantau', group: 'Pemantauan', icon: Eye },
    { key: 'jadwal', label: 'Jadwal', group: 'Pemantauan', icon: CalendarDays },
    { key: 'keuangan', label: 'Keuangan', group: 'Pemantauan', icon: Wallet },
    { key: 'aktivitas', label: 'Aktivitas', group: 'Pemantauan', icon: Activity },
    { key: 'kelola', label: 'Kelola', group: 'Pengaturan', icon: Settings },
  ],
  kasir: [
    { key: 'beranda', label: 'Beranda', group: 'Operasional', icon: Home },
    { key: 'jadwal', label: 'Jadwal', group: 'Operasional', icon: CalendarDays },
    { key: 'kasir', label: 'Kasir', group: 'Operasional', icon: ShoppingBag },
    { key: 'timer', label: 'Timer', group: 'Operasional', icon: Timer },
    { key: 'kelola', label: 'Kelola', group: 'Pengelolaan', icon: Settings },
  ],
  pelanggan: [
    { key: 'beranda', label: 'Beranda', group: 'Portal Main', icon: Home },
    { key: 'jadwal', label: 'Jadwal', group: 'Portal Main', icon: CalendarDays },
    { key: 'pesanan', label: 'Pesanan', group: 'Portal Main', icon: CalendarCheck2 },
    { key: 'profil', label: 'Profil', group: 'Akun', icon: User },
  ],
};

function AppShell() {
  const {
    ready,
    currentUser,
    venue,
    activeTab,
    setActiveTab,
    courtTimers,
    stopAllAlarms,
    toast,
    logout,
  } = useApp();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab]);

  useEffect(() => {
    document.title = `${venue.name} | Portal Resmi`;
  }, [venue.name]);

  const logoSrc = getVenueLogo(venue.logoDataUrl);

  if (!ready) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F6F3EC] px-6 text-[#181C19] dark:bg-[#111613] dark:text-[#F4F0E8]">
        <div
          role="status"
          aria-live="polite"
          className="club-card flex flex-col items-center rounded-2xl px-8 py-7 text-center"
        >
          <img
            src={logoSrc}
            alt={`Logo ${venue.name}`}
            width={56}
            height={56}
            className="h-14 w-14 rounded-xl border border-[#DED7CA] object-cover dark:border-[#2D3832]"
          />
          <h1 className="font-display mt-3.5 text-xl font-extrabold">{venue.name}</h1>
          <p className="mt-1 text-xs text-[#4E5650] dark:text-[#B2BCB5]">
            Memuat jadwal dan data arena...
          </p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginScreen />
        <SupportDeveloperButton hasBottomDock={false} />
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 sm:bottom-6"
          >
            <div
              className={`max-w-sm rounded-xl px-4 py-2.5 text-center text-xs font-bold text-white shadow-lg ${
                toast.tone === 'error'
                  ? 'bg-[#9F1239]'
                  : toast.tone === 'info'
                  ? 'bg-[#181C19]'
                  : 'bg-[#14532D]'
              }`}
            >
              {toast.text}
            </div>
          </div>
        )}
      </>
    );
  }

  const navItems = ROLE_NAV[currentUser.role] || ROLE_NAV.pelanggan;
  const navGroups = Array.from(new Set(navItems.map((n) => n.group)));
  const roleLabel =
    currentUser.role === 'owner'
      ? 'Owner'
      : currentUser.role === 'kasir'
      ? 'Kasir'
      : 'Pelanggan';

  const ringingTimers = Object.values(courtTimers).filter((t) => t.alarmRinging);
  const runningTimers = Object.values(courtTimers).filter((t) => t.running);

  const renderScreen = () => {
    if (currentUser.role === 'pelanggan') {
      if (activeTab === 'jadwal') return <ScheduleScreen />;
      if (activeTab === 'pesanan') return <CustomerOrdersScreen />;
      if (activeTab === 'profil') return <ProfileAccountScreen />;
      return <CustomerHomeScreen />;
    }

    if (currentUser.role === 'kasir') {
      if (activeTab === 'jadwal') return <ScheduleScreen />;
      if (activeTab === 'kasir') return <PosScreen />;
      if (activeTab === 'timer') return <TimerScreen />;
      if (activeTab === 'kelola') return <SettingsScreen />;
      return <DashboardScreen />;
    }

    if (activeTab === 'jadwal') return <ScheduleScreen />;
    if (activeTab === 'keuangan') return <FinanceScreen />;
    if (activeTab === 'aktivitas') return <OwnerActivityScreen />;
    if (activeTab === 'kelola') return <SettingsScreen />;
    return <OwnerDashboardScreen />;
  };

  return (
    <div className="min-h-dvh bg-[#F6F3EC] text-[#181C19] dark:bg-[#111613] dark:text-[#F4F0E8]">
      <a href="#main-content" className="skip-link">
        Langsung ke konten utama
      </a>

      <div className="mx-auto flex min-h-dvh max-w-[1320px]">
        {/* Designed Collapsible Clubhouse Desktop Sidebar */}
        <aside
          aria-label="Navigasi samping"
          className={`hidden shrink-0 flex-col justify-between border-r border-[#DED7CA] bg-[#FFFDF8] transition-[width] duration-200 dark:border-[#2D3832] dark:bg-[#19201C] lg:sticky lg:top-0 lg:flex lg:h-dvh ${
            sidebarCollapsed ? 'w-[84px] px-2.5 py-4' : 'w-[264px] p-4'
          }`}
        >
          <div className="flex flex-col gap-5">
            {/* Brand Header + Collapse Control */}
            <div
              className={`flex items-center ${
                sidebarCollapsed ? 'flex-col gap-2.5' : 'justify-between gap-2'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src={logoSrc}
                  alt={`Logo ${venue.name}`}
                  width={40}
                  height={40}
                  className="h-10 w-10 shrink-0 rounded-xl border border-[#DED7CA] object-cover dark:border-[#2D3832]"
                />
                {!sidebarCollapsed && (
                  <div className="min-w-0">
                    <p className="font-display truncate text-sm font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                      {venue.name}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#14532D] dark:text-[#6EE7B7]">
                      {currentUser.role === 'owner' ? (
                        <Crown className="h-3 w-3 text-[#B83B0B] dark:text-[#FB923C]" aria-hidden="true" />
                      ) : currentUser.role === 'kasir' ? (
                        <WalletCards className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <User className="h-3 w-3" aria-hidden="true" />
                      )}
                      {roleLabel}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSidebarCollapsed((v) => !v)}
                aria-expanded={!sidebarCollapsed}
                aria-label={sidebarCollapsed ? 'Perluas bilah navigasi' : 'Ringkas bilah navigasi'}
                title={sidebarCollapsed ? 'Perluas menu' : 'Ringkas menu'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DED7CA] bg-[#F6F3EC] text-[#4E5650] transition hover:bg-[#EDE7DC] hover:text-[#181C19] dark:border-[#2D3832] dark:bg-[#232C27] dark:text-[#B2BCB5] dark:hover:text-[#F4F0E8]"
              >
                {sidebarCollapsed ? (
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Grouped Navigation with Shape + Weight + Color Active Marker */}
            <nav aria-label="Menu utama" className="space-y-4">
              {navGroups.map((groupName) => (
                <div key={groupName}>
                  {!sidebarCollapsed && (
                    <p className="mb-1.5 px-3 text-[11px] font-bold text-[#4E5650] dark:text-[#B2BCB5]">
                      {groupName}
                    </p>
                  )}
                  <div className="space-y-1">
                    {navItems
                      .filter((item) => item.group === groupName)
                      .map((item) => {
                        const Icon = item.icon;
                        const active = activeTab === item.key;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => setActiveTab(item.key)}
                            aria-current={active ? 'page' : undefined}
                            aria-label={item.label}
                            title={sidebarCollapsed ? item.label : undefined}
                            className={`relative flex min-h-[44px] w-full items-center rounded-xl transition ${
                              sidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3.5'
                            } ${
                              active
                                ? 'bg-[#14532D] font-extrabold text-white dark:bg-[#1F7A44]'
                                : 'font-semibold text-[#4E5650] hover:bg-[#EDE7DC] hover:text-[#181C19] dark:text-[#B2BCB5] dark:hover:bg-[#232C27] dark:hover:text-[#F4F0E8]'
                            }`}
                          >
                            {active && (
                              <span
                                className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#FDBA74]"
                                aria-hidden="true"
                              />
                            )}
                            <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                            {!sidebarCollapsed && <span className="text-[13px]">{item.label}</span>}
                          </button>
                        );
                      })}
                  </div>
                </div>
              ))}
            </nav>
          </div>

          {/* Account Footer */}
          <div className="space-y-2.5 border-t border-[#DED7CA] pt-3.5 dark:border-[#2D3832]">
            {!sidebarCollapsed && (
              <div className="rounded-xl bg-[#F6F3EC] px-3 py-2.5 dark:bg-[#232C27]">
                <p className="truncate text-xs font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                  {currentUser.name}
                </p>
                <p className="text-[11px] text-[#4E5650] dark:text-[#B2BCB5]">
                  @{currentUser.username} · {roleLabel}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={logout}
              aria-label="Keluar atau ganti akun"
              title={sidebarCollapsed ? 'Keluar / Ganti Akun' : undefined}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#F4C2BE] bg-[#FCE8E6] px-3 text-xs font-bold text-[#9F1239] transition hover:bg-[#F9D3D0] dark:border-[#9F1239]/40 dark:bg-[#9F1239]/20 dark:text-[#FDA4AF]"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!sidebarCollapsed && <span>Keluar / Ganti Akun</span>}
            </button>
            {!sidebarCollapsed && (
              <p className="text-center text-[11px] font-medium text-[#4E5650] dark:text-[#B2BCB5]">
                © 2026 by IbraDev
              </p>
            )}
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col lg:px-6 lg:py-5">
          {/* Global Time-Up Alarm Banner (solid high-contrast, zero bouncing/nausea loops) */}
          {currentUser.role !== 'pelanggan' && ringingTimers.length > 0 && (
            <div
              role="alert"
              className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-[#9F1239] px-4 py-3 text-xs font-extrabold text-white shadow-md lg:mb-4 lg:rounded-xl"
            >
              <span className="flex items-center gap-2">
                <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
                Waktu bermain habis: {ringingTimers.map((t) => t.courtName).join(', ')}
              </span>
              {currentUser.role === 'kasir' && (
                <button
                  type="button"
                  onClick={stopAllAlarms}
                  className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-extrabold text-[#9F1239]"
                >
                  <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Matikan Alarm
                </button>
              )}
            </div>
          )}

          {/* Global Active Timer Pill for Kasir */}
          {currentUser.role === 'kasir' &&
            ringingTimers.length === 0 &&
            runningTimers.length > 0 &&
            activeTab !== 'timer' && (
              <button
                type="button"
                onClick={() => setActiveTab('timer')}
                className="sticky top-0 z-30 flex min-h-[44px] items-center justify-between bg-[#14532D] px-4 py-2 text-xs font-bold text-white shadow-sm lg:mb-4 lg:rounded-xl"
              >
                <span className="flex items-center gap-2 truncate">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#FDBA74]" aria-hidden="true" />
                  <span className="truncate">
                    Timer aktif:{' '}
                    {runningTimers
                      .map((t) => `${t.courtName} (${formatClock(t.remainingSeconds)})`)
                      .join(' · ')}
                  </span>
                </span>
                <span className="shrink-0 font-extrabold text-[#FDBA74]">Buka Timer</span>
              </button>
            )}

          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-2xl flex-1 pb-32 lg:max-w-none lg:pb-16"
          >
            {renderScreen()}
          </main>

          <footer className="pb-28 text-center text-[11px] font-medium text-[#4E5650] dark:text-[#B2BCB5] lg:hidden">
            © 2026 by IbraDev · {venue.name}
          </footer>
        </div>
      </div>

      {/* Live Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-6"
        >
          <div
            className={`max-w-sm rounded-xl px-4 py-2.5 text-center text-xs font-bold text-white shadow-lg ${
              toast.tone === 'error'
                ? 'bg-[#9F1239]'
                : toast.tone === 'info'
                ? 'bg-[#181C19]'
                : 'bg-[#14532D]'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* Floating Traktir Developer Button */}
      <SupportDeveloperButton hasBottomDock={true} />

      {/* Mobile Bottom Navigation Bar (1 of 2 allowed subtle backdrop-blur surfaces) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-safe lg:hidden">
        <nav
          aria-label="Navigasi utama"
          className="pointer-events-auto mx-auto max-w-md rounded-2xl border border-[#DED7CA] bg-[#FFFDF8]/95 px-1.5 py-1.5 shadow-[0_8px_24px_rgba(24,28,25,0.14)] backdrop-blur-md dark:border-[#2D3832] dark:bg-[#19201C]/95 dark:shadow-[0_10px_28px_rgba(0,0,0,0.55)]"
        >
          <div
            className={`grid gap-0.5 ${
              navItems.length === 4 ? 'grid-cols-4' : 'grid-cols-5'
            }`}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition active:scale-95 ${
                    active
                      ? 'bg-[#E6F0EA] text-[#14532D] dark:bg-[#1F7A44]/25 dark:text-[#6EE7B7]'
                      : 'text-[#4E5650] hover:text-[#181C19] dark:text-[#B2BCB5] dark:hover:text-[#F4F0E8]'
                  }`}
                >
                  {active && (
                    <span
                      className="absolute top-0 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-[#B83B0B] dark:bg-[#FB923C]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                  <span
                    className={`text-[10px] leading-tight ${active ? 'font-extrabold' : 'font-semibold'}`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
