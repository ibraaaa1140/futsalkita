import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarPlus,
  Clock,
  MapPin,
  MessageCircle,
  Moon,
  QrCode,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Booking } from '../types';
import {
  formatRupiah,
  formatTanggalLengkap,
  getTodayDateStr,
  normalizeWhatsAppPhone,
} from '../utils/formatters';
import { getAvailableHourlySlots } from '../utils/pricing';
import { getCourtImage, getHeroImage, getVenueLogo } from '../utils/courtVisuals';
import { shareTextToWhatsApp } from '../utils/nativeBridge';
import { StatusBadge } from '../components/common/StatusBadge';
import { NewBookingModal } from '../components/common/NewBookingModal';
import { BookingDetailModal } from '../components/common/BookingDetailModal';
import { QrisPaymentModal } from '../components/common/QrisPaymentModal';

export function CustomerHomeScreen() {
  const {
    venue,
    courts,
    bookings,
    currentUser,
    setActiveTab,
    toggleTheme,
    submitCustomerQrisPayment,
  } = useApp();

  const today = getTodayDateStr();
  const activeCourts = useMemo(() => courts.filter((c) => c.active), [courts]);

  const [bookingModal, setBookingModal] = useState<{ open: boolean; courtId?: string }>({ open: false });
  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);
  const [pendingQris, setPendingQris] = useState<{ booking: Booking; amount: number } | null>(null);

  const myBookings = useMemo(() => {
    if (!currentUser) return [];
    return bookings
      .filter(
        (b) =>
          b.customerId === currentUser.customerId ||
          b.customerName.toLowerCase() === currentUser.name.toLowerCase()
      )
      .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  }, [bookings, currentUser]);

  const nextUpcoming = useMemo(
    () =>
      myBookings.find(
        (b) => b.status !== 'cancelled' && b.status !== 'completed' && b.date >= today
      ),
    [myBookings, today]
  );

  const courtAvailabilityToday = useMemo(
    () =>
      activeCourts.map((c) => ({
        court: c,
        freeSlots: getAvailableHourlySlots(bookings, c.id, today, venue.openHour, venue.closeHour),
      })),
    [activeCourts, bookings, today, venue.openHour, venue.closeHour]
  );

  return (
    <div className="animate-fade-up space-y-5 pb-6 lg:pb-8">
      {/* Cinematic Futsal Arena Hero khusus Pelanggan */}
      <div className="relative overflow-hidden rounded-b-[2rem] bg-slate-950 px-5 pt-safe pb-6 text-white shadow-xl lg:rounded-[28px]">
        <img
          src={getHeroImage(venue)}
          alt={venue.name}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/50 to-slate-950/92" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-emerald-950/70 via-transparent to-teal-900/30" />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={getVenueLogo(venue.logoDataUrl)}
              alt={`Logo ${venue.name}`}
              className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-lg ring-2 ring-emerald-400/50"
            />
            <div className="min-w-0">
              <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-200">
                <Sparkles className="h-3 w-3 text-emerald-300" />
                Portal Pelanggan
              </span>
              <h1 className="mt-1 truncate text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {venue.name}
              </h1>
              <p className="mt-0.5 truncate text-xs text-slate-200/90 sm:text-sm">{venue.tagline}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Ganti tema"
            className="glass-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white active:scale-95"
          >
            {venue.theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-300" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="relative mt-3.5 flex flex-wrap gap-2 text-[11px] text-slate-200">
          <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1">
            <MapPin className="h-3 w-3 text-emerald-300" />
            {venue.address}
          </span>
          <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1">
            <Clock className="h-3 w-3 text-emerald-300" />
            {String(venue.openHour).padStart(2, '0')}:00 – {String(venue.closeHour).padStart(2, '0')}:00 WIB
          </span>
        </div>

        {/* Welcome Glass CTA Box */}
        <div className="relative mt-5 flex flex-col gap-3 rounded-2xl border border-white/15 bg-slate-950/55 p-4 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-medium text-emerald-300">Halo, siap main hari ini?</p>
            <p className="text-base font-extrabold text-white">{currentUser?.name}</p>
            <p className="mt-0.5 text-[11px] text-slate-300">
              Pilih jam kosong &amp; bayar praktis pakai QRIS dinamis sesuai nominal.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBookingModal({ open: true })}
            className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 px-5 py-3 text-xs font-black text-slate-950 shadow-[0_8px_24px_rgba(16,185,129,0.4)] transition hover:brightness-110 active:scale-95"
          >
            <CalendarPlus className="h-4 w-4" />
            Pesan Lapangan
          </button>
        </div>
      </div>

      <div className="space-y-5 px-4 lg:px-0">
        {/* Jadwal Main Berikutnya */}
        {nextUpcoming && (
          <section>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                Jadwal Main Saya Berikutnya
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('pesanan')}
                className="text-xs font-bold text-emerald-600 dark:text-emerald-400"
              >
                Semua Pesanan →
              </button>
            </div>
            <div
              onClick={() => setDetailBooking(nextUpcoming)}
              className="bento-card cursor-pointer rounded-3xl p-4 transition hover:-translate-y-0.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {formatTanggalLengkap(nextUpcoming.date)}
                  </p>
                  <p className="mt-0.5 text-base font-extrabold text-slate-900 dark:text-white">
                    {nextUpcoming.courtName} •{' '}
                    <span className="font-mono-num">
                      {nextUpcoming.startTime}–{nextUpcoming.endTime}
                    </span>
                  </p>
                  <p className="font-mono-num text-[11px] text-slate-500">{nextUpcoming.invoiceNo}</p>
                </div>
                <StatusBadge status={nextUpcoming.status} />
              </div>

              {nextUpcoming.grandTotal > nextUpcoming.paidAmount && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-amber-50 px-3.5 py-2.5 dark:bg-amber-500/15">
                  <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                    {nextUpcoming.qrisPendingVerification
                      ? 'Menunggu Verifikasi QRIS Kasir'
                      : `Sisa: ${formatRupiah(nextUpcoming.grandTotal - nextUpcoming.paidAmount)}`}
                  </span>
                  {!nextUpcoming.qrisPendingVerification && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPendingQris({
                          booking: nextUpcoming,
                          amount: nextUpcoming.grandTotal - nextUpcoming.paidAmount,
                        });
                      }}
                      className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow active:scale-95"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Bayar QRIS
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Pilihan Lapangan dengan Foto Realistis */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
              Pilihan Lapangan • {venue.name}
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('jadwal')}
              className="text-xs font-bold text-emerald-600 dark:text-emerald-400"
            >
              Kalender →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {courtAvailabilityToday.map(({ court, freeSlots }) => (
              <div
                key={court.id}
                className="bento-card group flex flex-col overflow-hidden rounded-3xl transition hover:-translate-y-0.5"
              >
                <div className="relative h-40 overflow-hidden">
                  <img
                    src={getCourtImage(court)}
                    alt={court.name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
                  <span className="absolute right-3 top-3 rounded-full bg-emerald-400 px-2.5 py-1 text-[10px] font-extrabold text-slate-950 shadow-lg">
                    {freeSlots.length} slot kosong hari ini
                  </span>
                  <div className="absolute bottom-3 left-4 right-4">
                    <h3 className="text-lg font-extrabold text-white">{court.name}</h3>
                    <p className="text-xs font-medium text-emerald-200">
                      Lantai {court.surface} • Standar Turnamen
                    </p>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-slate-50 p-3 text-xs dark:bg-white/[0.04]">
                    <div>
                      <p className="text-[10px] font-semibold text-slate-500">Siang (Reguler)</p>
                      <p className="font-mono-num mt-0.5 font-extrabold text-slate-900 dark:text-white">
                        {formatRupiah(court.regularPrice)}
                        <span className="font-sans text-[10px] font-normal text-slate-400">/jam</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-slate-500">
                        Malam ({String(court.primeStartHour).padStart(2, '0')}:00+)
                      </p>
                      <p className="font-mono-num mt-0.5 font-extrabold text-emerald-600 dark:text-emerald-400">
                        {formatRupiah(court.primePrice)}
                        <span className="font-sans text-[10px] font-normal text-slate-400">/jam</span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setBookingModal({ open: true, courtId: court.id })}
                    className="mt-3.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3 text-xs font-extrabold text-white shadow-md shadow-emerald-600/20 transition hover:brightness-110 active:scale-95"
                  >
                    Booking {court.name}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bantuan Admin WA */}
        {venue.phone && (
          <div className="bento-card flex items-center justify-between gap-3 rounded-3xl p-4">
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                Booking Turnamen / Member Rutin?
              </p>
              <p className="text-xs text-slate-500">Hubungi Admin {venue.name} via WhatsApp</p>
            </div>
            <button
              type="button"
              onClick={() =>
                shareTextToWhatsApp(
                  `Halo Admin ${venue.name}, saya ${currentUser?.name} ingin bertanya tentang jadwal lapangan.`,
                  normalizeWhatsAppPhone(venue.phone),
                  true
                )
              }
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3.5 py-2.5 text-xs font-extrabold text-emerald-700 active:scale-95 dark:text-emerald-300"
            >
              <MessageCircle className="h-4 w-4" />
              Chat WA
            </button>
          </div>
        )}
      </div>

      {/* Modals */}
      <NewBookingModal
        open={bookingModal.open}
        onClose={() => setBookingModal({ open: false })}
        defaultCourtId={bookingModal.courtId}
        defaultDate={today}
        onCreated={(booking, qrisAmt) => {
          if (qrisAmt && qrisAmt > 0) {
            setPendingQris({ booking, amount: qrisAmt });
          } else {
            setDetailBooking(booking);
          }
        }}
      />

      <BookingDetailModal booking={detailBooking} onClose={() => setDetailBooking(null)} />

      {pendingQris && (
        <QrisPaymentModal
          open={true}
          onClose={() => setPendingQris(null)}
          amount={pendingQris.amount}
          title={`${pendingQris.booking.courtName} (${pendingQris.booking.startTime}-${pendingQris.booking.endTime})`}
          reference={pendingQris.booking.invoiceNo}
          onConfirmPaid={() =>
            submitCustomerQrisPayment(pendingQris.booking.id, pendingQris.amount)
          }
        />
      )}
    </div>
  );
}
