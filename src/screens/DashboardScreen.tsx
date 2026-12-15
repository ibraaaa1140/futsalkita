import { useMemo, useState } from 'react';
import {
  CalendarPlus,
  Clock,
  Moon,
  Plus,
  QrCode,
  Receipt,
  ShieldAlert,
  ShoppingBag,
  Sun,
  Timer,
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
import { NewBookingModal } from '../components/common/NewBookingModal';
import { BookingDetailModal } from '../components/common/BookingDetailModal';
import { AddTransactionModal } from '../components/common/AddTransactionModal';
import { QrisPaymentModal } from '../components/common/QrisPaymentModal';

export function DashboardScreen() {
  const {
    venue,
    courts,
    bookings,
    transactions,
    courtTimers,
    currentUser,
    setActiveTab,
    toggleTheme,
    recordBookingPayment,
    verifyBookingQrisPayment,
    launchTimerFromBooking,
  } = useApp();

  const today = getTodayDateStr();
  const nowMinutes = timeToMinutes(getCurrentTimeStr());

  const [showNewBooking, setShowNewBooking] = useState(false);
  const [quickCourtId, setQuickCourtId] = useState<string | undefined>(undefined);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [showExpense, setShowExpense] = useState(false);
  const [quickQris, setQuickQris] = useState<{ booking: Booking; amount: number } | null>(null);

  const todayBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.date === today && b.status !== 'cancelled')
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [bookings, today]
  );

  const pendingQrisBookings = useMemo(
    () => bookings.filter((b) => b.qrisPendingVerification && b.status !== 'cancelled'),
    [bookings]
  );

  const todayStats = useMemo(() => {
    const todayTx = transactions.filter((t) => t.date === today);
    const incomeTx = todayTx.filter((t) => t.type === 'income');
    const income = incomeTx.reduce((s, t) => s + t.amount, 0);
    const unpaidDp = bookings
      .filter((b) => b.status !== 'cancelled')
      .reduce((s, b) => s + getBookingPaymentSummary(b).remaining, 0);
    const tunai = incomeTx.filter((t) => t.paymentMethod === 'Tunai').reduce((s, t) => s + t.amount, 0);
    const qris = incomeTx.filter((t) => t.paymentMethod === 'QRIS').reduce((s, t) => s + t.amount, 0);
    return { income, unpaidDp, tunai, qris };
  }, [transactions, bookings, today]);

  const unpaidBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.status !== 'cancelled' && getBookingPaymentSummary(b).remaining > 0)
        .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
        .slice(0, 5),
    [bookings]
  );

  const activeCourts = useMemo(() => courts.filter((c) => c.active), [courts]);

  const courtStatuses = useMemo(() => {
    return activeCourts.map((court) => {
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
    });
  }, [activeCourts, todayBookings, nowMinutes, courtTimers]);

  return (
    <div className="animate-fade-up space-y-5 pb-6 lg:pb-8">
      {/* Cinematic Futsal Arena Hero — Kasir Shift */}
      <div className="relative overflow-hidden rounded-b-[2rem] bg-slate-950 px-5 pt-safe pb-6 text-white shadow-xl lg:rounded-[28px]">
        <img
          src={getHeroImage(venue)}
          alt={venue.name}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/60 to-slate-950/92" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-emerald-950/75 via-transparent to-teal-900/30" />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={getVenueLogo(venue.logoDataUrl)}
              alt={`Logo ${venue.name}`}
              className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-lg ring-2 ring-emerald-400/50"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-sky-200">
                  <WalletCards className="h-3 w-3 text-sky-300" />
                  Operasional Kasir
                </span>
                <span className="text-[11px] font-medium text-slate-300">
                  {formatTanggalLengkap(today)}
                </span>
              </div>
              <h1 className="mt-1 truncate text-2xl font-extrabold tracking-tight text-white">
                {venue.name}
              </h1>
              <p className="truncate text-xs text-slate-300">
                Petugas Shift: <b className="text-emerald-300">{currentUser?.name}</b>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Ganti tema"
            className="glass-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white transition hover:bg-white/20 active:scale-95"
          >
            {venue.theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-300" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Penerimaan Shift Kasir */}
        <div className="relative mt-5 rounded-2xl border border-white/15 bg-slate-950/55 p-4 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-300/90">
                Penerimaan Kasir Hari Ini
              </p>
              <p className="font-mono-num mt-0.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {formatRupiah(todayStats.income)}
              </p>
            </div>
            <span className="rounded-xl border border-emerald-400/30 bg-emerald-500/20 px-3 py-1.5 text-xs font-extrabold text-emerald-200">
              {todayBookings.length} Sesi Aktif
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3">
            <div className="rounded-xl bg-white/[0.06] px-2.5 py-2">
              <p className="text-[10px] font-semibold text-slate-300">Tunai Laci</p>
              <p className="font-mono-num mt-0.5 text-xs font-extrabold text-white">
                {formatRupiahCompact(todayStats.tunai)}
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.06] px-2.5 py-2">
              <p className="text-[10px] font-semibold text-slate-300">QRIS Masuk</p>
              <p className="font-mono-num mt-0.5 text-xs font-extrabold text-emerald-300">
                {formatRupiahCompact(todayStats.qris)}
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.06] px-2.5 py-2">
              <p className="text-[10px] font-semibold text-slate-300">Sisa DP</p>
              <p className="font-mono-num mt-0.5 text-xs font-extrabold text-amber-300">
                {formatRupiahCompact(todayStats.unpaidDp)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-5 px-4 lg:px-0">
        {/* Alert Verifikasi QRIS Pelanggan */}
        {pendingQrisBookings.length > 0 && (
          <section className="rounded-3xl border border-sky-300/80 bg-sky-50/90 p-4 shadow-sm dark:border-sky-500/30 dark:bg-sky-500/10">
            <div className="mb-2.5 flex items-center gap-2 text-xs font-extrabold text-sky-900 dark:text-sky-200">
              <ShieldAlert className="h-4 w-4 text-sky-600" />
              Verifikasi Pembayaran QRIS Pelanggan ({pendingQrisBookings.length})
            </div>
            <div className="space-y-2">
              {pendingQrisBookings.map((b) => {
                const amt = b.qrisPendingAmount || getBookingPaymentSummary(b).remaining;
                return (
                  <div
                    key={b.id}
                    className="flex flex-col justify-between gap-2.5 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-sky-200/80 dark:bg-slate-900 dark:ring-sky-500/25 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {b.customerName} •{' '}
                        <span className="font-mono-num text-emerald-600 dark:text-emerald-400">
                          {formatRupiah(amt)}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {b.courtName} • {b.date} ({b.startTime}–{b.endTime}) • {b.invoiceNo}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => verifyBookingQrisPayment(b.id, true)}
                        className="flex-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm active:scale-95 sm:flex-none"
                      >
                        ✓ Terima QRIS
                      </button>
                      <button
                        type="button"
                        onClick={() => verifyBookingQrisPayment(b.id, false)}
                        className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600 active:scale-95 dark:bg-rose-500/15"
                      >
                        Tolak
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Quick Actions Kasir */}
        <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              setQuickCourtId(undefined);
              setShowNewBooking(true);
            }}
            className="bento-card flex flex-col items-center gap-2 rounded-2xl p-3 transition hover:-translate-y-0.5 active:scale-95"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25">
              <CalendarPlus className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
              + Booking
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('kasir')}
            className="bento-card flex flex-col items-center gap-2 rounded-2xl p-3 transition hover:-translate-y-0.5 active:scale-95"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-amber-500/25">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
              Kasir POS
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowExpense(true)}
            className="bento-card flex flex-col items-center gap-2 rounded-2xl p-3 transition hover:-translate-y-0.5 active:scale-95"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-md shadow-rose-500/25">
              <Receipt className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
              + Keluar
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('timer')}
            className="bento-card flex flex-col items-center gap-2 rounded-2xl p-3 transition hover:-translate-y-0.5 active:scale-95"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-md shadow-sky-500/25">
              <Timer className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
              Timer Main
            </span>
          </button>
        </div>

        {/* Status Lapangan Live */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
              Status Lapangan Live
            </h2>
            <span className="rounded-full bg-emerald-100/80 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
              {todayBookings.length} sesi hari ini
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {courtStatuses.map(({ court, playingNow, nextUpcoming, totalToday, timer }) => (
              <div
                key={court.id}
                className="bento-card group overflow-hidden rounded-3xl transition hover:-translate-y-0.5"
              >
                <div className="relative h-28 overflow-hidden">
                  <img
                    src={getCourtImage(court)}
                    alt={court.name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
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
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-2.5 py-1 text-[10px] font-extrabold text-white shadow-lg">
                        <span className="h-1.5 w-1.5 animate-ping rounded-full bg-white" />
                        SEDANG MAIN
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-400 px-2.5 py-1 text-[10px] font-extrabold text-slate-950 shadow-lg">
                        TERSEDIA
                      </span>
                    )}
                  </div>
                  <div className="absolute bottom-2.5 left-3.5 right-3.5">
                    <h3 className="text-base font-extrabold text-white">{court.name}</h3>
                    <p className="text-[11px] font-medium text-emerald-200/90">
                      {court.surface} • {totalToday} jadwal hari ini
                    </p>
                  </div>
                </div>

                <div className="p-3.5">
                  {playingNow ? (
                    <div className="flex items-center justify-between gap-2 rounded-2xl bg-sky-50 px-3 py-2.5 dark:bg-sky-500/10">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                          {playingNow.customerName}
                        </p>
                        <p className="font-mono-num text-[11px] text-slate-500">
                          {playingNow.startTime} – {playingNow.endTime}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => launchTimerFromBooking(playingNow)}
                        className="flex shrink-0 items-center gap-1 rounded-xl bg-sky-600 px-3 py-1.5 text-[11px] font-bold text-white shadow active:scale-95"
                      >
                        <Timer className="h-3.5 w-3.5" />
                        Timer
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3 py-2.5 dark:bg-white/[0.04]">
                      <div className="min-w-0 text-[11px] text-slate-600 dark:text-slate-300">
                        {nextUpcoming ? (
                          <p className="truncate">
                            Next: <b className="font-mono-num">{nextUpcoming.startTime}</b> (
                            {nextUpcoming.customerName})
                          </p>
                        ) : (
                          <span>Belum ada jadwal tersisa hari ini</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickCourtId(court.id);
                          setShowNewBooking(true);
                        }}
                        className="flex shrink-0 items-center gap-0.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm active:scale-95"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Pesan
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Pengingat DP Belum Lunas */}
        {unpaidBookings.length > 0 && (
          <section>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                Belum Lunas (DP)
              </h2>
              <span className="font-mono-num text-xs font-extrabold text-amber-600 dark:text-amber-400">
                {formatRupiah(todayStats.unpaidDp)}
              </span>
            </div>
            <div className="space-y-2.5">
              {unpaidBookings.map((b) => {
                const rem = getBookingPaymentSummary(b).remaining;
                return (
                  <div
                    key={b.id}
                    onClick={() => setSelectedBooking(b)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-amber-200/90 bg-amber-50/80 p-3.5 transition hover:border-amber-300 active:scale-[0.99] dark:border-amber-500/25 dark:bg-amber-500/10"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                        {b.customerName}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        {b.courtName} • {b.date === today ? 'Hari Ini' : b.date} ({b.startTime}–
                        {b.endTime})
                      </p>
                      <p className="font-mono-num mt-0.5 text-xs font-extrabold text-amber-700 dark:text-amber-300">
                        Sisa: {formatRupiah(rem)}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setQuickQris({ booking: b, amount: rem });
                        }}
                        className="flex items-center gap-1 rounded-xl bg-slate-900 px-2.5 py-2 text-xs font-bold text-white shadow-sm active:scale-95 dark:bg-sky-600"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        QRIS
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          recordBookingPayment(b.id, rem, 'Tunai');
                        }}
                        className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-sm active:scale-95"
                      >
                        Tunai
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Daftar Jadwal Hari Ini */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
              Jadwal Hari Ini
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('jadwal')}
              className="text-xs font-bold text-emerald-600 dark:text-emerald-400"
            >
              Lihat Semua →
            </button>
          </div>

          {todayBookings.length === 0 ? (
            <div className="bento-card rounded-3xl border-dashed p-7 text-center">
              <Clock className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">
                Belum ada jadwal hari ini
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Ketuk tombol + Booking untuk menambahkan pesanan baru.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {todayBookings.map((b) => (
                <div
                  key={b.id}
                  onClick={() => setSelectedBooking(b)}
                  className="bento-card flex cursor-pointer items-center justify-between rounded-2xl p-3.5 transition hover:-translate-y-0.5 active:scale-[0.99]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex shrink-0 flex-col items-center justify-center rounded-xl bg-emerald-500/12 px-2.5 py-2 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                      <span className="font-mono-num text-xs font-extrabold">{b.startTime}</span>
                      <span className="font-mono-num text-[10px] font-semibold opacity-80">
                        {b.endTime}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                        {b.customerName}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {b.courtName} •{' '}
                        <span className="font-mono-num font-bold text-slate-700 dark:text-slate-300">
                          {formatRupiah(b.grandTotal)}
                        </span>
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Modals */}
      <NewBookingModal
        open={showNewBooking}
        onClose={() => setShowNewBooking(false)}
        defaultCourtId={quickCourtId}
        defaultDate={today}
        onCreated={(b, qrisAmt) => {
          if (qrisAmt && qrisAmt > 0) {
            setQuickQris({ booking: b, amount: qrisAmt });
          } else {
            setSelectedBooking(b);
          }
        }}
      />
      <BookingDetailModal booking={selectedBooking} onClose={() => setSelectedBooking(null)} />
      <AddTransactionModal
        open={showExpense}
        onClose={() => setShowExpense(false)}
        defaultType="expense"
      />
      {quickQris && (
        <QrisPaymentModal
          open={true}
          onClose={() => setQuickQris(null)}
          amount={quickQris.amount}
          title={`${quickQris.booking.courtName} (${quickQris.booking.startTime}-${quickQris.booking.endTime})`}
          reference={quickQris.booking.invoiceNo}
          onConfirmPaid={async () => {
            const rem = getBookingPaymentSummary(quickQris.booking).remaining;
            if (rem > 0) {
              await recordBookingPayment(quickQris.booking.id, quickQris.amount, 'QRIS');
            }
          }}
        />
      )}
    </div>
  );
}
