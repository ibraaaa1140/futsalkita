import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Clock,
  Crown,
  Eye,
  LogOut,
  Moon,
  Sun,
  Timer,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  WalletCards,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Booking } from '../types';
import {
  formatClock,
  formatRupiah,
  formatRupiahCompact,
  formatTanggalLengkap,
  getCurrentTimeStr,
  getTodayDateStr,
  timeToMinutes,
} from '../utils/formatters';
import { getBookingPaymentSummary } from '../utils/payments';
import { getCourtImage, getHeroImage, getVenueLogo } from '../utils/courtVisuals';
import { StatusBadge } from '../components/common/StatusBadge';
import { BookingDetailModal } from '../components/common/BookingDetailModal';

/**
 * Dashboard Khusus OWNER — 100% Mode Pantau (Read-Only Monitoring)
 * Memantau Lapangan Live, Jadwal, Keuangan, Aktivitas, Member, dan Kinerja Kasir.
 */
export function OwnerDashboardScreen() {
  const {
    venue,
    courts,
    bookings,
    transactions,
    customers,
    users,
    activityLogs,
    courtTimers,
    currentUser,
    setActiveTab,
    toggleTheme,
    logout,
  } = useApp();

  const today = getTodayDateStr();
  const monthPrefix = today.slice(0, 7);
  const nowMinutes = timeToMinutes(getCurrentTimeStr());
  const [inspectBooking, setInspectBooking] = useState<Booking | null>(null);

  const todayBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.date === today && b.status !== 'cancelled')
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [bookings, today]
  );

  const kpi = useMemo(() => {
    const todayTx = transactions.filter((t) => t.date === today);
    const monthTx = transactions.filter((t) => t.date.startsWith(monthPrefix));
    const todayIncome = todayTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const todayExpense = todayTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const monthIncome = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const monthExpense = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const unpaidDp = bookings
      .filter((b) => b.status !== 'cancelled')
      .reduce((s, b) => s + getBookingPaymentSummary(b).remaining, 0);
    const memberCount = customers.filter((c) => c.isMember).length;
    const kasirCount = users.filter((u) => u.role === 'kasir' && u.active).length;

    return {
      todayIncome,
      todayExpense,
      todayNet: todayIncome - todayExpense,
      monthNet: monthIncome - monthExpense,
      unpaidDp,
      memberCount,
      totalCustomers: customers.length,
      kasirCount,
    };
  }, [transactions, bookings, customers, users, today, monthPrefix]);

  const activeCourts = useMemo(() => courts.filter((c) => c.active), [courts]);

  const courtStatuses = useMemo(
    () =>
      activeCourts.map((court) => {
        const courtToday = todayBookings.filter((b) => b.courtId === court.id);
        const playingNow =
          courtToday.find((b) => b.status === 'playing') ||
          courtToday.find(
            (b) =>
              b.status !== 'completed' &&
              timeToMinutes(b.startTime) <= nowMinutes &&
              nowMinutes < timeToMinutes(b.endTime)
          );
        const nextUpcoming = courtToday.find(
          (b) => b.status !== 'completed' && timeToMinutes(b.startTime) > nowMinutes
        );
        const timer = courtTimers[court.id];
        return { court, playingNow, nextUpcoming, totalToday: courtToday.length, timer };
      }),
    [activeCourts, todayBookings, nowMinutes, courtTimers]
  );

  // Ringkasan kinerja kasir hari ini
  const kasirTodayPerformance = useMemo(() => {
    const kasirs = users.filter((u) => u.role === 'kasir');
    return kasirs.map((k) => {
      const handled = transactions.filter(
        (t) => t.date === today && t.type === 'income' && (t.recordedById === k.id || t.recordedBy === k.name)
      );
      return {
        kasir: k,
        txCount: handled.length,
        totalCollected: handled.reduce((s, t) => s + t.amount, 0),
        tunai: handled.filter((t) => t.paymentMethod === 'Tunai').reduce((s, t) => s + t.amount, 0),
        qris: handled.filter((t) => t.paymentMethod === 'QRIS').reduce((s, t) => s + t.amount, 0),
      };
    });
  }, [users, transactions, today]);

  return (
    <div className="animate-fade-up space-y-5 pb-6 lg:pb-8">
      {/* Executive Owner Hero */}
      <div className="relative overflow-hidden rounded-b-[2rem] bg-slate-950 px-5 pt-safe pb-6 text-white shadow-xl lg:rounded-[28px]">
        <img
          src={getHeroImage(venue)}
          alt={venue.name}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/85 via-slate-950/65 to-slate-950/95" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-amber-950/45 via-transparent to-emerald-950/50" />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={getVenueLogo(venue.logoDataUrl)}
              alt={`Logo ${venue.name}`}
              className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-lg ring-2 ring-amber-400/50"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                  <Crown className="h-3 w-3 text-amber-300" />
                  Panel Owner
                </span>
              </div>
              <h1 className="mt-1 truncate text-xl font-extrabold tracking-tight sm:text-2xl">
                {venue.name}
              </h1>
              <p className="text-[11px] text-slate-300">
                {formatTanggalLengkap(today)} • {currentUser?.name}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Ganti tema"
              className="glass-pill flex h-9 w-9 items-center justify-center rounded-xl text-white active:scale-95"
            >
              {venue.theme === 'dark' ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={logout}
              aria-label="Keluar"
              className="glass-pill flex h-9 w-9 items-center justify-center rounded-xl text-rose-300 active:scale-95 lg:hidden"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Executive KPI Bento */}
        <div className="relative mt-5 rounded-2xl border border-white/15 bg-slate-950/60 p-4 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Laba Bersih Hari Ini
              </p>
              <p className="font-mono-num mt-0.5 text-2xl font-black text-white sm:text-3xl">
                {formatRupiah(kpi.todayNet)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-300">
                Akumulasi Bulan Ini:{' '}
                <b className="font-mono-num text-emerald-300">{formatRupiah(kpi.monthNet)}</b>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('keuangan')}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow active:scale-95"
            >
              Keuangan
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3">
            <div className="rounded-xl bg-white/[0.06] px-2.5 py-2">
              <p className="flex items-center gap-1 text-[10px] text-slate-300">
                <TrendingUp className="h-3 w-3 text-emerald-400" /> Masuk
              </p>
              <p className="font-mono-num mt-0.5 text-xs font-extrabold text-white">
                {formatRupiahCompact(kpi.todayIncome)}
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.06] px-2.5 py-2">
              <p className="flex items-center gap-1 text-[10px] text-slate-300">
                <TrendingDown className="h-3 w-3 text-rose-400" /> Keluar
              </p>
              <p className="font-mono-num mt-0.5 text-xs font-extrabold text-white">
                {formatRupiahCompact(kpi.todayExpense)}
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.06] px-2.5 py-2">
              <p className="flex items-center gap-1 text-[10px] text-slate-300">
                <Wallet className="h-3 w-3 text-amber-400" /> Sisa DP
              </p>
              <p className="font-mono-num mt-0.5 text-xs font-extrabold text-amber-300">
                {formatRupiahCompact(kpi.unpaidDp)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-5 px-4 lg:px-0">
        {/* Ringkasan 4 Modul Pantau */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => setActiveTab('jadwal')}
            className="bento-card rounded-2xl p-3.5 text-left transition hover:-translate-y-0.5"
          >
            <Clock className="h-4 w-4 text-emerald-600" />
            <p className="font-mono-num mt-1.5 text-xl font-black text-slate-900 dark:text-white">
              {todayBookings.length}
            </p>
            <p className="text-[11px] font-semibold text-slate-500">Jadwal Hari Ini</p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('aktivitas')}
            className="bento-card rounded-2xl p-3.5 text-left transition hover:-translate-y-0.5"
          >
            <Users className="h-4 w-4 text-amber-500" />
            <p className="font-mono-num mt-1.5 text-xl font-black text-slate-900 dark:text-white">
              {kpi.memberCount}
              <span className="text-xs font-semibold text-slate-400">/{kpi.totalCustomers}</span>
            </p>
            <p className="text-[11px] font-semibold text-slate-500">Member Aktif</p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('aktivitas')}
            className="bento-card rounded-2xl p-3.5 text-left transition hover:-translate-y-0.5"
          >
            <WalletCards className="h-4 w-4 text-sky-600" />
            <p className="font-mono-num mt-1.5 text-xl font-black text-slate-900 dark:text-white">
              {kpi.kasirCount}
            </p>
            <p className="text-[11px] font-semibold text-slate-500">Kasir Aktif</p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('aktivitas')}
            className="bento-card rounded-2xl p-3.5 text-left transition hover:-translate-y-0.5"
          >
            <Activity className="h-4 w-4 text-violet-600" />
            <p className="font-mono-num mt-1.5 text-xl font-black text-slate-900 dark:text-white">
              {activityLogs.filter((l) => l.date === today).length}
            </p>
            <p className="text-[11px] font-semibold text-slate-500">Aktivitas Hari Ini</p>
          </button>
        </div>

        {/* Pantau Lapangan Live + Timer */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-white">
              <Eye className="h-4 w-4 text-emerald-600" />
              Pantau Status Lapangan Live
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('jadwal')}
              className="text-xs font-bold text-emerald-600"
            >
              Lihat Jadwal →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {courtStatuses.map(({ court, playingNow, nextUpcoming, totalToday, timer }) => (
              <div key={court.id} className="bento-card overflow-hidden rounded-3xl">
                <div className="relative h-28 overflow-hidden">
                  <img
                    src={getCourtImage(court)}
                    alt={court.name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
                  <div className="absolute right-3 top-3 flex gap-1.5">
                    {timer?.running && (
                      <span className="font-mono-num inline-flex items-center gap-1 rounded-full bg-slate-950/85 px-2.5 py-1 text-[10px] font-extrabold text-emerald-300 ring-1 ring-emerald-400/40">
                        <Timer className="h-3 w-3" />
                        {formatClock(timer.remainingSeconds)}
                      </span>
                    )}
                    {playingNow ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500 px-2.5 py-1 text-[10px] font-extrabold text-white">
                        SEDANG MAIN
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-400 px-2.5 py-1 text-[10px] font-extrabold text-slate-950">
                        KOSONG
                      </span>
                    )}
                  </div>
                  <div className="absolute bottom-2.5 left-3.5">
                    <h3 className="text-base font-extrabold text-white">{court.name}</h3>
                    <p className="text-[11px] text-emerald-200">
                      {court.surface} • {totalToday} sesi hari ini
                    </p>
                  </div>
                </div>
                <div className="p-3.5 text-xs">
                  {playingNow ? (
                    <button
                      type="button"
                      onClick={() => setInspectBooking(playingNow)}
                      className="flex w-full items-center justify-between rounded-xl bg-sky-50 px-3 py-2 text-left dark:bg-sky-500/10"
                    >
                      <div>
                        <p className="font-extrabold text-slate-900 dark:text-white">
                          {playingNow.customerName}
                        </p>
                        <p className="font-mono-num text-[11px] text-slate-500">
                          {playingNow.startTime} – {playingNow.endTime}
                        </p>
                      </div>
                      <StatusBadge status={playingNow.status} />
                    </button>
                  ) : (
                    <div className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:bg-white/[0.04] dark:text-slate-300">
                      {nextUpcoming ? (
                        <>
                          Jadwal Berikutnya: <b>{nextUpcoming.startTime}</b> ({nextUpcoming.customerName})
                        </>
                      ) : (
                        'Tidak ada jadwal tersisa hari ini'
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Pantau Kinerja Kasir Hari Ini */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Pantau Kasir Hari Ini
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('aktivitas')}
              className="text-xs font-bold text-emerald-600"
            >
              Detail Kasir &amp; Log →
            </button>
          </div>
          {kasirTodayPerformance.length === 0 ? (
            <div className="bento-card flex items-center justify-between gap-3 rounded-2xl p-4 text-xs text-slate-500">
              <span>Belum ada akun Kasir. Buat akun Kasir di menu Kelola.</span>
              <button
                type="button"
                onClick={() => setActiveTab('kelola')}
                className="shrink-0 rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white"
              >
                Kelola →
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {kasirTodayPerformance.map(({ kasir, txCount, totalCollected, tunai, qris }) => (
                <div key={kasir.id} className="bento-card rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {kasir.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        @{kasir.username} • {txCount} transaksi hari ini
                      </p>
                    </div>
                    <span className="font-mono-num text-sm font-black text-emerald-600 dark:text-emerald-400">
                      {formatRupiah(totalCollected)}
                    </span>
                  </div>
                  <div className="mt-2.5 flex gap-2 text-[11px]">
                    <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                      Tunai: {formatRupiahCompact(tunai)}
                    </span>
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                      QRIS: {formatRupiahCompact(qris)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Log Aktivitas Terbaru */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Aktivitas Operasional Terbaru
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('aktivitas')}
              className="text-xs font-bold text-emerald-600"
            >
              Semua Log →
            </button>
          </div>
          <div className="bento-card divide-y divide-slate-100 overflow-hidden rounded-2xl dark:divide-slate-800">
            {activityLogs.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-slate-500">
                Belum ada catatan aktivitas operasional.
              </p>
            ) : (
              activityLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="flex items-start justify-between gap-3 px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-extrabold text-slate-900 dark:text-white">{log.action}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{log.details}</p>
                    <p className="mt-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Oleh: {log.actorName} ({log.actorRole})
                    </p>
                  </div>
                  <span className="font-mono-num shrink-0 text-[10px] font-bold text-slate-400">
                    {log.time}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <BookingDetailModal booking={inspectBooking} onClose={() => setInspectBooking(null)} />
    </div>
  );
}
