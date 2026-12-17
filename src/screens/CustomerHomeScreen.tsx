import { useMemo, useState } from 'react';
import {
  CalendarPlus,
  Clock,
  MapPin,
  MessageCircle,
  Moon,
  QrCode,
  Sun,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Booking } from '../types';
import {
  formatRupiah,
  formatTanggalLengkap,
  getTimeGreeting,
  getTodayDateStr,
  getVenueLiveStatus,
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
  const greeting = useMemo(() => getTimeGreeting(), []);
  const liveStatus = useMemo(
    () => getVenueLiveStatus(venue.openHour, venue.closeHour),
    [venue.openHour, venue.closeHour]
  );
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
    <div className="club-reveal space-y-6 pb-6 lg:pb-8">
      {/* Editorial Customer Welcome Banner */}
      <header className="relative overflow-hidden border-b border-[#DED7CA] bg-[#141A17] px-4 pt-safe pb-6 text-white dark:border-[#2D3832] lg:rounded-2xl lg:border lg:px-6 lg:py-7">
        <img
          src={getHeroImage(venue)}
          alt={`Lapangan ${venue.name}`}
          width={1280}
          height={480}
          fetchPriority="high"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B100D]/95 via-[#0B100D]/68 to-[#0B100D]/40"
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
              <p className="text-xs font-bold text-[#FDBA74]">
                {greeting}, {currentUser?.name}
              </p>
              <h1 className="font-display mt-0.5 text-2xl font-extrabold leading-tight text-white sm:text-3xl">
                {venue.name}
              </h1>
              <p className="mt-0.5 truncate text-xs text-[#D3DDD6]">{venue.tagline}</p>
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

        <div className="relative mt-5 flex flex-col gap-3 border-t border-white/15 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#E7ECE8]">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#FDBA74]" aria-hidden="true" />
              {venue.address}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono-num">
              <Clock className="h-3.5 w-3.5 text-[#6EE7B7]" aria-hidden="true" />
              {liveStatus.label} ({String(venue.openHour).padStart(2, '0')}:00 -{' '}
              {String(venue.closeHour).padStart(2, '0')}:00)
            </span>
          </div>

          <button
            type="button"
            onClick={() => setBookingModal({ open: true })}
            className="club-btn-accent flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-xs font-extrabold"
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            Pesan Lapangan Sekarang
          </button>
        </div>
      </header>

      <div className="space-y-6 px-4 lg:px-0">
        {/* Jadwal Main Berikutnya */}
        {nextUpcoming && (
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                Jadwal main Anda berikutnya
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('pesanan')}
                className="min-h-[36px] text-xs font-bold text-[#14532D] underline underline-offset-4 dark:text-[#6EE7B7]"
              >
                Semua pesanan
              </button>
            </div>
            <div className="club-card-elevated rounded-2xl p-4 sm:p-5">
              <button
                type="button"
                onClick={() => setDetailBooking(nextUpcoming)}
                className="flex w-full items-start justify-between gap-2 text-left"
              >
                <div>
                  <p className="text-xs font-bold text-[#14532D] dark:text-[#6EE7B7]">
                    {formatTanggalLengkap(nextUpcoming.date)}
                  </p>
                  <p className="font-display mt-0.5 text-base font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                    {nextUpcoming.courtName} ·{' '}
                    <span className="font-mono-num">
                      {nextUpcoming.startTime} - {nextUpcoming.endTime}
                    </span>
                  </p>
                  <p className="font-mono-num text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                    {nextUpcoming.invoiceNo}
                  </p>
                </div>
                <StatusBadge status={nextUpcoming.status} />
              </button>

              {nextUpcoming.grandTotal > nextUpcoming.paidAmount && (
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FDEADF] px-3.5 py-2.5 dark:bg-[#C2410C]/20">
                  <span className="text-xs font-bold text-[#9A3109] dark:text-[#FDBA74]">
                    {nextUpcoming.qrisPendingVerification
                      ? 'Pembayaran QRIS sedang menunggu verifikasi kasir'
                      : `Sisa tagihan: ${formatRupiah(nextUpcoming.grandTotal - nextUpcoming.paidAmount)}`}
                  </span>
                  {!nextUpcoming.qrisPendingVerification && (
                    <button
                      type="button"
                      onClick={() =>
                        setPendingQris({
                          booking: nextUpcoming,
                          amount: nextUpcoming.grandTotal - nextUpcoming.paidAmount,
                        })
                      }
                      className="club-btn-accent flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold"
                    >
                      <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                      Bayar QRIS
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Pilihan Lapangan */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
              Pilih lapangan di {venue.name}
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('jadwal')}
              className="min-h-[36px] text-xs font-bold text-[#14532D] underline underline-offset-4 dark:text-[#6EE7B7]"
            >
              Lihat kalender penuh
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {courtAvailabilityToday.map(({ court, freeSlots }) => (
              <article
                key={court.id}
                className="club-card club-lift flex flex-col overflow-hidden rounded-2xl"
              >
                <div className="relative aspect-[16/9] overflow-hidden bg-[#141A17]">
                  <img
                    src={getCourtImage(court)}
                    alt={`Foto ${court.name}`}
                    width={960}
                    height={540}
                    className="h-full w-full object-cover"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#0B100D]/90 via-[#0B100D]/30 to-transparent"
                    aria-hidden="true"
                  />
                  <span className="absolute right-3 top-3 rounded-md bg-[#FFFDF8] px-2.5 py-1 text-xs font-bold text-[#14532D] dark:bg-[#19201C] dark:text-[#6EE7B7]">
                    {freeSlots.length} slot kosong hari ini
                  </span>
                  <div className="absolute inset-x-4 bottom-3 text-white">
                    <h3 className="font-display text-lg font-extrabold">{court.name}</h3>
                    <p className="text-xs text-[#D7E2DA]">Lantai {court.surface}</p>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div className="club-well grid grid-cols-2 gap-3 rounded-xl p-3 text-xs">
                    <div>
                      <p className="text-[11px] font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
                        Tarif siang
                      </p>
                      <p className="font-mono-num mt-0.5 font-bold text-[#181C19] dark:text-[#F4F0E8]">
                        {formatRupiah(court.regularPrice)}
                        <span className="font-sans text-[11px] font-normal text-[#4E5650] dark:text-[#B2BCB5]">
                          /jam
                        </span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-[#4E5650] dark:text-[#B2BCB5]">
                        Malam ({String(court.primeStartHour).padStart(2, '0')}:00+)
                      </p>
                      <p className="font-mono-num mt-0.5 font-bold text-[#14532D] dark:text-[#6EE7B7]">
                        {formatRupiah(court.primePrice)}
                        <span className="font-sans text-[11px] font-normal text-[#4E5650] dark:text-[#B2BCB5]">
                          /jam
                        </span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setBookingModal({ open: true, courtId: court.id })}
                    className="club-btn-primary mt-3.5 flex min-h-[46px] w-full items-center justify-center rounded-xl text-xs font-extrabold"
                  >
                    Booking {court.name}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Bantuan Admin WA */}
        {venue.phone && (
          <div className="club-card flex flex-col items-start justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                Butuh jadwal turnamen atau member rutin?
              </p>
              <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                Hubungi pengelola {venue.name} langsung melalui WhatsApp.
              </p>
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
              className="club-btn-primary flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-4 text-xs font-bold"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Chat WhatsApp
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
