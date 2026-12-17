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
  getTimeGreeting,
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
  const greeting = useMemo(() => getTimeGreeting(), []);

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
    <div className="club-reveal space-y-6 pb-6 lg:pb-8">
      {/* Warm Shift Header */}
      <header className="relative overflow-hidden border-b border-[#DED7CA] bg-[#141A17] px-4 pt-safe pb-5 text-white dark:border-[#2D3832] lg:rounded-2xl lg:border lg:px-6 lg:py-6">
        <img
          src={getHeroImage(venue)}
          alt={`Arena ${venue.name}`}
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
                <WalletCards className="h-3.5 w-3.5" aria-hidden="true" />
                {greeting}, petugas shift {currentUser?.name}
              </p>
              <h1 className="font-display mt-0.5 text-lg font-extrabold leading-tight text-white sm:text-2xl">
                Meja Kasir {venue.name}
              </h1>
              <p className="mt-0.5 text-xs text-[#D3DDD6]">{formatTanggalLengkap(today)}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={venue.theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-[#19201C]/85 text-white transition hover:bg-[#232C27]"
          >
            {venue.theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#FDBA74]" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <div className="space-y-6 px-4 lg:px-0">
        {/* Shift Cash Summary + Primary Shift Actions */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="club-card-elevated rounded-2xl p-5 lg:col-span-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#14532D] dark:text-[#6EE7B7]">
                  Penerimaan shift hari ini
                </p>
                <p className="font-mono-num mt-1 text-3xl font-bold text-[#181C19] dark:text-[#F4F0E8]">
                  {formatRupiah(todayStats.income)}
                </p>
              </div>
              <span className="rounded-md bg-[#E6F0EA] px-2.5 py-1 text-xs font-bold text-[#14532D] dark:bg-[#1F7A44]/25 dark:text-[#6EE7B7]">
                {todayBookings.length} sesi hari ini
              </span>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-[#DED7CA] pt-4 dark:border-[#2D3832]">
              <div>
                <p className="text-[11px] font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
                  Tunai di laci
                </p>
                <p className="font-mono-num mt-1 text-sm font-bold text-[#181C19] dark:text-[#F4F0E8]">
                  {formatRupiahCompact(todayStats.tunai)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
                  QRIS masuk
                </p>
                <p className="font-mono-num mt-1 text-sm font-bold text-[#14532D] dark:text-[#6EE7B7]">
                  {formatRupiahCompact(todayStats.qris)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
                  Sisa DP
                </p>
                <p className="font-mono-num mt-1 text-sm font-bold text-[#B83B0B] dark:text-[#FDBA74]">
                  {formatRupiahCompact(todayStats.unpaidDp)}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:col-span-5">
            <button
              type="button"
              onClick={() => {
                setQuickCourtId(undefined);
                setShowNewBooking(true);
              }}
              className="club-btn-accent flex min-h-[72px] flex-col items-start justify-between rounded-2xl p-4 text-left"
            >
              <CalendarPlus className="h-5 w-5" aria-hidden="true" />
              <span className="text-xs font-extrabold">+ Booking Baru</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('kasir')}
              className="club-card club-lift flex min-h-[72px] flex-col items-start justify-between rounded-2xl p-4 text-left"
            >
              <ShoppingBag className="h-5 w-5 text-[#14532D] dark:text-[#6EE7B7]" aria-hidden="true" />
              <span className="text-xs font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                Kasir Kantin
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowExpense(true)}
              className="club-card club-lift flex min-h-[72px] flex-col items-start justify-between rounded-2xl p-4 text-left"
            >
              <Receipt className="h-5 w-5 text-[#9F1239] dark:text-[#FDA4AF]" aria-hidden="true" />
              <span className="text-xs font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                Catat Pengeluaran
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('timer')}
              className="club-card club-lift flex min-h-[72px] flex-col items-start justify-between rounded-2xl p-4 text-left"
            >
              <Timer className="h-5 w-5 text-[#B83B0B] dark:text-[#FB923C]" aria-hidden="true" />
              <span className="text-xs font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                Timer Lapangan
              </span>
            </button>
          </div>
        </section>

        {/* Verifikasi QRIS Pelanggan */}
        {pendingQrisBookings.length > 0 && (
          <section className="rounded-2xl border border-[#F6C8AE] bg-[#FDEADF] p-4 dark:border-[#C2410C]/40 dark:bg-[#C2410C]/15">
            <h2 className="mb-3 flex items-center gap-2 text-xs font-extrabold text-[#9A3109] dark:text-[#FDBA74]">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              Menunggu verifikasi QRIS pelanggan ({pendingQrisBookings.length})
            </h2>
            <div className="space-y-2.5">
              {pendingQrisBookings.map((b) => {
                const amt = b.qrisPendingAmount || getBookingPaymentSummary(b).remaining;
                return (
                  <div
                    key={b.id}
                    className="club-card flex flex-col justify-between gap-3 rounded-xl p-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-xs font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                        {b.customerName} ·{' '}
                        <span className="font-mono-num text-[#14532D] dark:text-[#6EE7B7]">
                          {formatRupiah(amt)}
                        </span>
                      </p>
                      <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                        {b.courtName} · {b.date} ({b.startTime}-{b.endTime}) · {b.invoiceNo}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => verifyBookingQrisPayment(b.id, true)}
                        className="club-btn-primary min-h-[40px] flex-1 rounded-xl px-4 text-xs font-bold sm:flex-none"
                      >
                        Terima QRIS
                      </button>
                      <button
                        type="button"
                        onClick={() => verifyBookingQrisPayment(b.id, false)}
                        className="min-h-[40px] rounded-xl border border-[#F4C2BE] bg-[#FCE8E6] px-3.5 text-xs font-bold text-[#9F1239] dark:border-[#9F1239]/40 dark:bg-[#9F1239]/20 dark:text-[#FDA4AF]"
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

        {/* Status Lapangan Live */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
              Status lapangan sekarang
            </h2>
            <span className="text-xs font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
              {todayBookings.length} jadwal hari ini
            </span>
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
                        Tersedia
                      </span>
                    )}
                  </div>
                  <div className="absolute inset-x-4 bottom-3 text-white">
                    <h3 className="font-display text-base font-extrabold">{court.name}</h3>
                    <p className="text-xs text-[#D7E2DA]">
                      {court.surface} · {totalToday} jadwal hari ini
                    </p>
                  </div>
                </div>

                <div className="p-3.5">
                  {playingNow ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#E6F0EA] px-3.5 py-2.5 dark:bg-[#1F7A44]/20">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                          {playingNow.customerName}
                        </p>
                        <p className="font-mono-num text-[11px] text-[#4E5650] dark:text-[#B2BCB5]">
                          {playingNow.startTime} - {playingNow.endTime}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => launchTimerFromBooking(playingNow)}
                        className="club-btn-primary flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold"
                      >
                        <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                        Timer
                      </button>
                    </div>
                  ) : (
                    <div className="club-well flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5">
                      <div className="min-w-0 text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                        {nextUpcoming ? (
                          <p className="truncate">
                            Berikutnya:{' '}
                            <b className="font-mono-num text-[#181C19] dark:text-[#F4F0E8]">
                              {nextUpcoming.startTime}
                            </b>{' '}
                            ({nextUpcoming.customerName})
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
                        className="club-btn-primary flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Pesan
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Belum Lunas (DP) */}
        {unpaidBookings.length > 0 && (
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                Belum lunas (DP)
              </h2>
              <span className="font-mono-num text-xs font-bold text-[#B83B0B] dark:text-[#FDBA74]">
                Total sisa {formatRupiah(todayStats.unpaidDp)}
              </span>
            </div>
            <div className="space-y-2.5">
              {unpaidBookings.map((b) => {
                const rem = getBookingPaymentSummary(b).remaining;
                return (
                  <div
                    key={b.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[#F6C8AE] bg-[#FDEADF]/75 p-4 dark:border-[#C2410C]/40 dark:bg-[#C2410C]/15 sm:flex-row sm:items-center"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedBooking(b)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-sm font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                        {b.customerName}
                      </p>
                      <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                        {b.courtName} · {b.date === today ? 'Hari ini' : b.date} ({b.startTime}-
                        {b.endTime})
                      </p>
                      <p className="font-mono-num mt-1 text-xs font-bold text-[#9A3109] dark:text-[#FDBA74]">
                        Sisa tagihan: {formatRupiah(rem)}
                      </p>
                    </button>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => setQuickQris({ booking: b, amount: rem })}
                        className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#181C19] px-3.5 text-xs font-bold text-white transition hover:bg-[#2B332E] dark:bg-[#232C27] dark:hover:bg-[#2D3832]"
                      >
                        <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                        QRIS
                      </button>
                      <button
                        type="button"
                        onClick={() => recordBookingPayment(b.id, rem, 'Tunai')}
                        className="club-btn-primary min-h-[42px] rounded-xl px-4 text-xs font-bold"
                      >
                        Lunas Tunai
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
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
              Jadwal hari ini
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('jadwal')}
              className="min-h-[36px] text-xs font-bold text-[#14532D] underline underline-offset-4 dark:text-[#6EE7B7]"
            >
              Lihat semua jadwal
            </button>
          </div>

          {todayBookings.length === 0 ? (
            <div className="club-card rounded-2xl border-dashed p-7 text-center">
              <Clock className="mx-auto h-7 w-7 text-[#4E5650] opacity-60" aria-hidden="true" />
              <p className="mt-2 text-sm font-bold text-[#181C19] dark:text-[#F4F0E8]">
                Belum ada jadwal masuk hari ini
              </p>
              <p className="mt-1 text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                Tambahkan pesanan lapangan pertama lewat tombol di bawah.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuickCourtId(undefined);
                  setShowNewBooking(true);
                }}
                className="club-btn-accent mt-3.5 min-h-[42px] rounded-xl px-4 text-xs font-bold"
              >
                + Tambah Booking Baru
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {todayBookings.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBooking(b)}
                  className="club-card club-lift flex min-h-[68px] w-full items-center justify-between gap-3 rounded-2xl p-3.5 text-left"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex shrink-0 flex-col items-center justify-center rounded-xl bg-[#E6F0EA] px-2.5 py-2 text-[#14532D] dark:bg-[#1F7A44]/25 dark:text-[#6EE7B7]">
                      <span className="font-mono-num text-xs font-bold">{b.startTime}</span>
                      <span className="font-mono-num text-[10px] opacity-85">{b.endTime}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                        {b.customerName}
                      </p>
                      <p className="truncate text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                        {b.courtName} ·{' '}
                        <span className="font-mono-num font-bold text-[#181C19] dark:text-[#F4F0E8]">
                          {formatRupiah(b.grandTotal)}
                        </span>
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={b.status} />
                </button>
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
