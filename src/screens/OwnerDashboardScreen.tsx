import { useMemo, useState } from 'react';
import {
  Activity,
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
  getTimeGreeting,
  getTodayDateStr,
  timeToMinutes,
} from '../utils/formatters';
import { getBookingPaymentSummary } from '../utils/payments';
import { getCourtImage, getHeroImage, getVenueLogo } from '../utils/courtVisuals';
import { StatusBadge } from '../components/common/StatusBadge';
import { BookingDetailModal } from '../components/common/BookingDetailModal';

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
  const greeting = useMemo(() => getTimeGreeting(), []);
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

  const kasirTodayPerformance = useMemo(() => {
    const kasirs = users.filter((u) => u.role === 'kasir');
    return kasirs.map((k) => {
      const handled = transactions.filter(
        (t) =>
          t.date === today &&
          t.type === 'income' &&
          (t.recordedById === k.id || t.recordedBy === k.name)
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
    <div className="club-reveal space-y-6 pb-6 lg:pb-8">
      {/* Warm Clubhouse Header + Arena Context */}
      <header className="relative overflow-hidden border-b border-[#DED7CA] bg-[#141A17] px-4 pt-safe pb-5 text-white dark:border-[#2D3832] lg:rounded-2xl lg:border lg:px-6 lg:py-6">
        <img
          src={getHeroImage(venue)}
          alt={`Suasana arena ${venue.name}`}
          width={1280}
          height={420}
          fetchPriority="high"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0E1511]/95 via-[#0E1511]/82 to-[#0E1511]/70"
          aria-hidden="true"
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={getVenueLogo(venue.logoDataUrl)}
              alt={`Logo ${venue.name}`}
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-xl border border-white/25 object-cover"
            />
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#FDBA74]">
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                {greeting}, {currentUser?.name}
              </p>
              <h1 className="font-display mt-0.5 text-lg font-extrabold leading-tight text-white sm:text-2xl">
                Ringkasan Operasional {venue.name}
              </h1>
              <p className="mt-0.5 text-xs text-[#D3DDD6]">{formatTanggalLengkap(today)}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={venue.theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-[#19201C]/85 text-white transition hover:bg-[#232C27]"
            >
              {venue.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#FDBA74]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={logout}
              aria-label="Keluar dari akun Owner"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-[#19201C]/85 text-[#FDA4AF] transition hover:bg-[#9F1239] hover:text-white lg:hidden"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <div className="space-y-6 px-4 lg:px-0">
        {/* Focal Point: Net Profit & Cash Position + Compact Operational Counts */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="club-card-elevated rounded-2xl p-5 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#14532D] dark:text-[#6EE7B7]">
                  Laba bersih hari ini
                </p>
                <p className="font-mono-num mt-1 text-3xl font-bold tracking-tight text-[#181C19] dark:text-[#F4F0E8]">
                  {formatRupiah(kpi.todayNet)}
                </p>
                <p className="mt-1 text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                  Akumulasi bulan ini:{' '}
                  <b className="font-mono-num text-[#181C19] dark:text-[#F4F0E8]">
                    {formatRupiah(kpi.monthNet)}
                  </b>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('keuangan')}
                className="club-btn-accent min-h-[44px] shrink-0 rounded-xl px-4 text-xs font-bold"
              >
                Buka Laporan Keuangan
              </button>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-[#DED7CA] pt-4 dark:border-[#2D3832]">
              <div>
                <p className="flex items-center gap-1 text-[11px] font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
                  <TrendingUp className="h-3.5 w-3.5 text-[#14532D] dark:text-[#6EE7B7]" aria-hidden="true" />
                  Uang masuk
                </p>
                <p className="font-mono-num mt-1 text-sm font-bold text-[#181C19] dark:text-[#F4F0E8]">
                  {formatRupiahCompact(kpi.todayIncome)}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-[11px] font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
                  <TrendingDown className="h-3.5 w-3.5 text-[#9F1239] dark:text-[#FDA4AF]" aria-hidden="true" />
                  Pengeluaran
                </p>
                <p className="font-mono-num mt-1 text-sm font-bold text-[#181C19] dark:text-[#F4F0E8]">
                  {formatRupiahCompact(kpi.todayExpense)}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-[11px] font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
                  <Wallet className="h-3.5 w-3.5 text-[#B83B0B] dark:text-[#FB923C]" aria-hidden="true" />
                  Sisa tagihan DP
                </p>
                <p className="font-mono-num mt-1 text-sm font-bold text-[#B83B0B] dark:text-[#FDBA74]">
                  {formatRupiahCompact(kpi.unpaidDp)}
                </p>
              </div>
            </div>
          </div>

          {/* 2x2 Quick Navigation Metrics */}
          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            <button
              type="button"
              onClick={() => setActiveTab('jadwal')}
              className="club-card club-lift flex min-h-[96px] flex-col justify-between rounded-2xl p-4 text-left"
            >
              <Clock className="h-4 w-4 text-[#14532D] dark:text-[#6EE7B7]" aria-hidden="true" />
              <div>
                <p className="font-mono-num text-2xl font-bold text-[#181C19] dark:text-[#F4F0E8]">
                  {todayBookings.length}
                </p>
                <p className="text-xs font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
                  Jadwal hari ini
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('aktivitas')}
              className="club-card club-lift flex min-h-[96px] flex-col justify-between rounded-2xl p-4 text-left"
            >
              <Users className="h-4 w-4 text-[#B83B0B] dark:text-[#FB923C]" aria-hidden="true" />
              <div>
                <p className="font-mono-num text-2xl font-bold text-[#181C19] dark:text-[#F4F0E8]">
                  {kpi.memberCount}
                  <span className="text-xs font-medium text-[#4E5650] dark:text-[#B2BCB5]">
                    /{kpi.totalCustomers}
                  </span>
                </p>
                <p className="text-xs font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
                  Member aktif
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('aktivitas')}
              className="club-card club-lift flex min-h-[96px] flex-col justify-between rounded-2xl p-4 text-left"
            >
              <WalletCards className="h-4 w-4 text-[#14532D] dark:text-[#6EE7B7]" aria-hidden="true" />
              <div>
                <p className="font-mono-num text-2xl font-bold text-[#181C19] dark:text-[#F4F0E8]">
                  {kpi.kasirCount}
                </p>
                <p className="text-xs font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
                  Kasir aktif
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('aktivitas')}
              className="club-card club-lift flex min-h-[96px] flex-col justify-between rounded-2xl p-4 text-left"
            >
              <Activity className="h-4 w-4 text-[#B83B0B] dark:text-[#FB923C]" aria-hidden="true" />
              <div>
                <p className="font-mono-num text-2xl font-bold text-[#181C19] dark:text-[#F4F0E8]">
                  {activityLogs.filter((l) => l.date === today).length}
                </p>
                <p className="text-xs font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
                  Aktivitas hari ini
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Status Lapangan Live */}
        <section>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display flex items-center gap-2 text-base font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
              <Eye className="h-4 w-4 text-[#14532D] dark:text-[#6EE7B7]" aria-hidden="true" />
              Status lapangan sekarang
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('jadwal')}
              className="min-h-[36px] text-xs font-bold text-[#14532D] underline underline-offset-4 hover:text-[#B83B0B] dark:text-[#6EE7B7] dark:hover:text-[#FDBA74]"
            >
              Lihat semua jadwal
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {courtStatuses.map(({ court, playingNow, nextUpcoming, totalToday, timer }) => (
              <div key={court.id} className="club-card overflow-hidden rounded-2xl">
                <div className="relative aspect-[16/8] overflow-hidden bg-[#141A17]">
                  <img
                    src={getCourtImage(court)}
                    alt={`Foto ${court.name}`}
                    width={960}
                    height={480}
                    className="h-full w-full object-cover"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#0B100D]/90 via-[#0B100D]/30 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="absolute right-3 top-3 flex gap-1.5">
                    {timer?.running && (
                      <span className="font-mono-num inline-flex items-center gap-1 rounded-md bg-[#181C19]/90 px-2 py-1 text-[11px] font-bold text-[#FDBA74]">
                        <Timer className="h-3 w-3" aria-hidden="true" />
                        {formatClock(timer.remainingSeconds)}
                      </span>
                    )}
                    {playingNow ? (
                      <span className="rounded-md bg-[#B83B0B] px-2.5 py-1 text-[11px] font-bold text-white">
                        Sedang Main
                      </span>
                    ) : (
                      <span className="rounded-md bg-[#FFFDF8] px-2.5 py-1 text-[11px] font-bold text-[#14532D]">
                        Kosong
                      </span>
                    )}
                  </div>
                  <div className="absolute inset-x-4 bottom-3 text-white">
                    <h3 className="font-display text-base font-extrabold">{court.name}</h3>
                    <p className="text-xs text-[#D7E2DA]">
                      {court.surface} · {totalToday} sesi hari ini
                    </p>
                  </div>
                </div>

                <div className="p-3.5 text-xs">
                  {playingNow ? (
                    <button
                      type="button"
                      onClick={() => setInspectBooking(playingNow)}
                      className="flex min-h-[48px] w-full items-center justify-between rounded-xl bg-[#E6F0EA] px-3.5 py-2 text-left transition hover:bg-[#D5E6DC] dark:bg-[#1F7A44]/20 dark:hover:bg-[#1F7A44]/30"
                    >
                      <div>
                        <p className="font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                          {playingNow.customerName}
                        </p>
                        <p className="font-mono-num text-[11px] text-[#4E5650] dark:text-[#B2BCB5]">
                          {playingNow.startTime} - {playingNow.endTime}
                        </p>
                      </div>
                      <StatusBadge status={playingNow.status} />
                    </button>
                  ) : (
                    <div className="club-well rounded-xl px-3.5 py-2.5 text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                      {nextUpcoming ? (
                        <>
                          Sesi berikutnya:{' '}
                          <b className="font-mono-num text-[#181C19] dark:text-[#F4F0E8]">
                            {nextUpcoming.startTime}
                          </b>{' '}
                          ({nextUpcoming.customerName})
                        </>
                      ) : (
                        'Belum ada jadwal tersisa untuk hari ini.'
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom Editorial Split: Kinerja Kasir & Log Aktivitas */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="lg:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                Kasir shift hari ini
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('aktivitas')}
                className="min-h-[36px] text-xs font-bold text-[#14532D] underline underline-offset-4 dark:text-[#6EE7B7]"
              >
                Detail kasir
              </button>
            </div>
            {kasirTodayPerformance.length === 0 ? (
              <div className="club-card rounded-2xl p-5 text-xs">
                <p className="font-bold text-[#181C19] dark:text-[#F4F0E8]">
                  Belum ada akun kasir aktif
                </p>
                <p className="mt-1 text-[#4E5650] dark:text-[#B2BCB5]">
                  Buat akun petugas kasir terlebih dahulu agar transaksi shift tercatat per petugas.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('kelola')}
                  className="club-btn-primary mt-3 min-h-[40px] rounded-xl px-4 text-xs font-bold"
                >
                  Tambah akun kasir di Kelola
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {kasirTodayPerformance.map(({ kasir, txCount, totalCollected, tunai, qris }) => (
                  <div key={kasir.id} className="club-card rounded-2xl p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                          {kasir.name}
                        </p>
                        <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                          @{kasir.username} · {txCount} transaksi hari ini
                        </p>
                      </div>
                      <span className="font-mono-num text-sm font-bold text-[#14532D] dark:text-[#6EE7B7]">
                        {formatRupiah(totalCollected)}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-md bg-[#FDEADF] px-2.5 py-1 font-semibold text-[#9A3109] dark:bg-[#C2410C]/20 dark:text-[#FDBA74]">
                        Tunai: {formatRupiahCompact(tunai)}
                      </span>
                      <span className="rounded-md bg-[#E6F0EA] px-2.5 py-1 font-semibold text-[#14532D] dark:bg-[#1F7A44]/20 dark:text-[#6EE7B7]">
                        QRIS: {formatRupiahCompact(qris)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                Catatan aktivitas terbaru
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('aktivitas')}
                className="min-h-[36px] text-xs font-bold text-[#14532D] underline underline-offset-4 dark:text-[#6EE7B7]"
              >
                Semua log
              </button>
            </div>
            <div className="club-card divide-y divide-[#DED7CA] overflow-hidden rounded-2xl dark:divide-[#2D3832]">
              {activityLogs.length === 0 ? (
                <div className="px-5 py-7 text-center text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                  Belum ada catatan aktivitas operasional. Setiap booking, pembayaran, atau perubahan pengaturan akan tercatat otomatis di sini.
                </div>
              ) : (
                activityLogs.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-3 px-4 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#181C19] dark:text-[#F4F0E8]">{log.action}</p>
                      <p className="mt-0.5 text-[#4E5650] dark:text-[#B2BCB5]">{log.details}</p>
                      <p className="mt-1 text-[11px] font-semibold text-[#14532D] dark:text-[#6EE7B7]">
                        {log.actorName} ({log.actorRole})
                      </p>
                    </div>
                    <span className="font-mono-num shrink-0 text-[11px] font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
                      {log.time}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      <BookingDetailModal booking={inspectBooking} onClose={() => setInspectBooking(null)} />
    </div>
  );
}
