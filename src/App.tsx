import { useEffect } from 'react';
import {
  Activity,
  BellOff,
  BellRing,
  CalendarCheck2,
  CalendarDays,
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
import { getHeroImage, getVenueLogo } from './utils/courtVisuals';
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
  icon: typeof Home;
}

const ROLE_NAV: Record<UserRole, NavItem[]> = {
  // OWNER: Pantau Operasional & Keuangan + Kelola Penuh Website & Pengaturan
  owner: [
    { key: 'beranda', label: 'Pantau', icon: Eye },
    { key: 'jadwal', label: 'Jadwal', icon: CalendarDays },
    { key: 'keuangan', label: 'Keuangan', icon: Wallet },
    { key: 'aktivitas', label: 'Aktivitas', icon: Activity },
    { key: 'kelola', label: 'Kelola', icon: Settings },
  ],
  // KASIR: Operasional Lengkap Lapangan
  kasir: [
    { key: 'beranda', label: 'Beranda', icon: Home },
    { key: 'jadwal', label: 'Jadwal', icon: CalendarDays },
    { key: 'kasir', label: 'Kasir', icon: ShoppingBag },
    { key: 'timer', label: 'Timer', icon: Timer },
    { key: 'kelola', label: 'Kelola', icon: Settings },
  ],
  // PELANGGAN: Portal Booking Mandiri
  pelanggan: [
    { key: 'beranda', label: 'Beranda', icon: Home },
    { key: 'jadwal', label: 'Jadwal', icon: CalendarDays },
    { key: 'pesanan', label: 'Pesanan', icon: CalendarCheck2 },
    { key: 'profil', label: 'Profil', icon: User },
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

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab]);

  useEffect(() => {
    document.title = `${venue.name} — Portal Resmi`;
  }, [venue.name]);

  const logoSrc = getVenueLogo(venue.logoDataUrl);

  if (!ready) {
    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-slate-950 text-white">
        <img
          src={getHeroImage(venue)}
          alt={venue.name}
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-emerald-950/70 to-slate-950" />
        <div className="relative flex flex-col items-center">
          <img
            src={logoSrc}
            alt={venue.name}
            className="h-16 w-16 animate-bounce rounded-3xl object-cover shadow-[0_0_40px_rgba(16,185,129,0.5)]"
          />
          <h1 className="mt-4 text-xl font-extrabold tracking-tight">{venue.name}</h1>
          <p className="mt-1 text-xs text-emerald-200/80">Menyiapkan portal arena...</p>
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
          <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
            <div
              className={`max-w-sm rounded-2xl px-4 py-2.5 text-center text-xs font-bold text-white shadow-2xl backdrop-blur-md ${
                toast.tone === 'error'
                  ? 'bg-rose-600/95'
                  : toast.tone === 'info'
                  ? 'bg-slate-800/95'
                  : 'bg-emerald-600/95'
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

    // OWNER: Pantau Operasional + Kelola Website & Pengaturan
    if (activeTab === 'jadwal') return <ScheduleScreen />;
    if (activeTab === 'keuangan') return <FinanceScreen />;
    if (activeTab === 'aktivitas') return <OwnerActivityScreen />;
    if (activeTab === 'kelola') return <SettingsScreen />;
    return <OwnerDashboardScreen />;
  };

  return (
    <div className="min-h-dvh bg-[#f3f6f5] text-slate-900 dark:bg-[#070b12] dark:text-slate-100">
      <div className="mx-auto flex min-h-dvh max-w-[1280px]">
        {/* Modern Obsidian-Glass Desktop Sidebar */}
        <aside className="hidden w-[268px] shrink-0 flex-col justify-between p-4 lg:sticky lg:top-0 lg:flex lg:h-dvh">
          <div className="flex h-full flex-col justify-between overflow-hidden rounded-[28px] border border-slate-200/80 bg-white/90 p-4 shadow-[0_12px_36px_-16px_rgba(15,23,42,0.12)] backdrop-blur-xl dark:border-white/[0.08] dark:bg-slate-900/80">
            <div>
              {/* Mini Arena Brand Banner + Venue Logo in Sidebar */}
              <div className="relative overflow-hidden rounded-2xl p-3.5 text-white shadow-md">
                <img
                  src={getHeroImage(venue)}
                  alt={venue.name}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-br from-slate-950/80 via-emerald-950/70 to-slate-950/85" />
                <div className="relative flex items-center gap-2.5">
                  <img
                    src={logoSrc}
                    alt={`Logo ${venue.name}`}
                    className="h-10 w-10 shrink-0 rounded-xl object-cover shadow ring-1 ring-emerald-400/50"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold tracking-tight text-white">
                      {venue.name}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      {currentUser.role === 'owner' ? (
                        <Crown className="h-3 w-3 text-amber-300" />
                      ) : currentUser.role === 'kasir' ? (
                        <WalletCards className="h-3 w-3 text-sky-300" />
                      ) : (
                        <User className="h-3 w-3 text-emerald-300" />
                      )}
                      {roleLabel}
                    </span>
                  </div>
                </div>
              </div>

              <nav className="mt-5 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveTab(item.key)}
                      className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[13px] font-bold transition-all ${
                        active
                          ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-[0_6px_20px_-6px_rgba(16,185,129,0.65)]'
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-2.5 border-t border-slate-200/80 pt-3.5 dark:border-white/[0.08]">
              <div className="rounded-2xl bg-slate-50 px-3 py-2.5 dark:bg-white/[0.04]">
                <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                  {currentUser.name}
                </p>
                <p className="text-[10px] text-slate-500">
                  @{currentUser.username} • {roleLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200/80 bg-rose-50 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-100 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar / Ganti User
              </button>
              <p className="text-center text-[10px] font-semibold text-slate-400">
                © 2026 by IbraDev
              </p>
            </div>
          </div>
        </aside>

        {/* Main Viewport */}
        <div className="flex min-w-0 flex-1 flex-col lg:py-4 lg:pr-5 lg:pl-1">
          {/* Global Pulsing Alarm Banner jika waktu salah satu lapangan habis! */}
          {currentUser.role !== 'pelanggan' && ringingTimers.length > 0 && (
            <div className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-rose-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg lg:mb-3 lg:rounded-2xl">
              <span className="flex items-center gap-2">
                <BellRing className="h-4 w-4 animate-bounce" />
                WAKTU HABIS: {ringingTimers.map((t) => t.courtName).join(', ')}!
              </span>
              {currentUser.role === 'kasir' && (
                <button
                  type="button"
                  onClick={stopAllAlarms}
                  className="flex shrink-0 items-center gap-1 rounded-xl bg-white px-3 py-1 text-[11px] font-black text-rose-700 shadow"
                >
                  <BellOff className="h-3.5 w-3.5" />
                  Matikan Alarm
                </button>
              )}
            </div>
          )}

          {/* Global Live Running Timer Pill saat kasir di tab selain Timer */}
          {currentUser.role === 'kasir' &&
            ringingTimers.length === 0 &&
            runningTimers.length > 0 &&
            activeTab !== 'timer' && (
              <button
                type="button"
                onClick={() => setActiveTab('timer')}
                className="sticky top-0 z-30 flex items-center justify-between bg-slate-950/95 px-4 py-2 text-xs font-bold text-white shadow-lg backdrop-blur-md lg:mb-3 lg:rounded-2xl lg:border lg:border-emerald-500/30"
              >
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
                  TIMER AKTIF:{' '}
                  {runningTimers
                    .map((t) => `${t.courtName} (${formatClock(t.remainingSeconds)})`)
                    .join(' • ')}
                </span>
                <span className="text-emerald-400">Buka →</span>
              </button>
            )}

          <main className="mx-auto w-full max-w-lg flex-1 lg:max-w-none">{renderScreen()}</main>

          <footer className="pb-24 text-center text-[10px] font-semibold text-slate-400 lg:hidden">
            © 2026 by IbraDev • {venue.name}
          </footer>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-6">
          <div
            className={`max-w-sm rounded-2xl px-4 py-2.5 text-center text-xs font-bold text-white shadow-2xl backdrop-blur-md ${
              toast.tone === 'error'
                ? 'bg-rose-600/95'
                : toast.tone === 'info'
                ? 'bg-slate-900/95'
                : 'bg-emerald-600/95'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* Floating Traktir Developer Button */}
      <SupportDeveloperButton hasBottomDock={true} />

      {/* Modern Floating Glass Bottom Dock (Mobile) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-safe lg:hidden">
        <nav className="pointer-events-auto mx-auto max-w-md rounded-[22px] border border-slate-200/90 bg-white/90 px-1.5 py-1.5 shadow-[0_12px_36px_rgba(15,23,42,0.16)] backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/90 dark:shadow-[0_14px_40px_rgba(0,0,0,0.65)]">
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
                  className={`flex flex-col items-center gap-0.5 rounded-2xl py-1.5 transition-all active:scale-95 ${
                    active
                      ? 'bg-gradient-to-b from-emerald-500/15 to-teal-500/10 text-emerald-600 dark:from-emerald-400/20 dark:to-teal-500/10 dark:text-emerald-300'
                      : 'text-slate-400 hover:text-slate-600 dark:text-slate-500'
                  }`}
                >
                  <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.5 : 2} />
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
