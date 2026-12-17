import { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, Eye, LayoutGrid, List, Lock, Plus, Search, Share2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Booking } from '../types';
import {
  addDays,
  formatRupiah,
  formatTanggalLengkap,
  getDayShort,
  getTodayDateStr,
  parseDateStr,
} from '../utils/formatters';
import { calculateCourtPrice, findBookingConflict, isSlotInPast } from '../utils/pricing';
import { getBookingPaymentSummary } from '../utils/payments';
import { buildAvailableSlotsText } from '../utils/whatsapp';
import { renderAvailableSlotsCardPng } from '../utils/canvasCards';
import { StatusBadge } from '../components/common/StatusBadge';
import { NewBookingModal } from '../components/common/NewBookingModal';
import { BookingDetailModal } from '../components/common/BookingDetailModal';
import { SharePreviewModal } from '../components/common/SharePreviewModal';
import { QrisPaymentModal } from '../components/common/QrisPaymentModal';

export function ScheduleScreen() {
  const {
    venue,
    courts,
    bookings,
    currentUser,
    pendingPublicSlot,
    setPendingPublicSlot,
    submitCustomerQrisPayment,
    recordBookingPayment,
  } = useApp();

  const isPelanggan = currentUser?.role === 'pelanggan';
  const isOwner = currentUser?.role === 'owner';
  const canBook = !isOwner;
  const today = getTodayDateStr();
  const activeCourts = useMemo(() => courts.filter((c) => c.active), [courts]);

  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedCourtId, setSelectedCourtId] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'slots' | 'list'>('slots');
  const [searchQuery, setSearchQuery] = useState('');

  const [bookingModalState, setBookingModalState] = useState<{
    open: boolean;
    courtId?: string;
    startTime?: string;
  }>({ open: false });
  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);
  const [shareSlots, setShareSlots] = useState<{ text: string; png: string } | null>(null);
  const [qrisModal, setQrisModal] = useState<{ booking: Booking; amount: number } | null>(null);

  // Jika pelanggan baru login dari klik jadwal publik di halaman utama, langsung buka modal booking slot tersebut!
  useEffect(() => {
    if (!pendingPublicSlot || isOwner) return;
    setSelectedDate(pendingPublicSlot.date);
    setBookingModalState({
      open: true,
      courtId: pendingPublicSlot.courtId,
      startTime: pendingPublicSlot.startTime,
    });
    setPendingPublicSlot(null);
  }, [pendingPublicSlot, isOwner, setPendingPublicSlot]);

  const isOwnBooking = (b: Booking) => {
    if (!currentUser) return false;
    return (
      b.customerId === currentUser.customerId ||
      b.customerName.toLowerCase() === currentUser.name.toLowerCase()
    );
  };

  const dateStrip = useMemo(() => {
    const base = selectedDate < today ? selectedDate : today;
    return Array.from({ length: 10 }, (_, idx) => addDays(base, idx));
  }, [today, selectedDate]);

  const visibleCourts = useMemo(
    () =>
      selectedCourtId === 'all'
        ? activeCourts
        : activeCourts.filter((c) => c.id === selectedCourtId),
    [activeCourts, selectedCourtId]
  );

  const dayBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings
      .filter((b) => (q ? true : b.date === selectedDate))
      .filter((b) => selectedCourtId === 'all' || b.courtId === selectedCourtId)
      .filter((b) => (!isPelanggan ? true : isOwnBooking(b)))
      .filter(
        (b) =>
          !q ||
          b.customerName.toLowerCase().includes(q) ||
          b.invoiceNo.toLowerCase().includes(q) ||
          b.courtName.toLowerCase().includes(q)
      )
      .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  }, [bookings, selectedDate, selectedCourtId, searchQuery, isPelanggan, currentUser]);

  const hours = useMemo(() => {
    const arr: number[] = [];
    for (let h = venue.openHour; h < venue.closeHour; h++) {
      arr.push(h);
    }
    return arr;
  }, [venue.openHour, venue.closeHour]);

  const handleOpenShareSlots = async () => {
    const text = buildAvailableSlotsText(venue, activeCourts, bookings, selectedDate);
    const png = await renderAvailableSlotsCardPng(venue, activeCourts, bookings, selectedDate);
    setShareSlots({ text, png });
  };

  return (
    <div className="club-reveal space-y-4 pb-6 lg:pb-8">
      {/* Top Sticky Header */}
      <div className="club-header sticky top-0 z-20 border-b px-4 pt-safe pb-3 lg:rounded-2xl lg:border">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display flex items-center gap-1.5 text-lg font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
              {isOwner
                ? 'Pantau Jadwal & Lapangan'
                : isPelanggan
                ? `Cek Jadwal · ${venue.name}`
                : 'Jadwal Booking'}
            </h1>
            <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">
              {formatTanggalLengkap(selectedDate)}
              {isOwner && ' · Mode Pantau'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {!isPelanggan && (
              <button
                type="button"
                onClick={handleOpenShareSlots}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#14532D] bg-[#E6F0EA] px-3 text-xs font-bold text-[#14532D] transition hover:bg-[#D5E6DC] dark:border-[#6EE7B7]/40 dark:bg-[#1F7A44]/20 dark:text-[#6EE7B7]"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Slot Kosong
              </button>
            )}
            {canBook && (
              <button
                type="button"
                onClick={() =>
                  setBookingModalState({
                    open: true,
                    courtId: selectedCourtId === 'all' ? activeCourts[0]?.id : selectedCourtId,
                  })
                }
                className="club-btn-accent flex min-h-[42px] items-center gap-1 rounded-xl px-3.5 text-xs font-bold"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {isPelanggan ? 'Pesan' : 'Booking'}
              </button>
            )}
          </div>
        </div>

        {/* Pencarian Booking (Kasir & Owner) */}
        {!isPelanggan && (
          <div className="relative mt-2.5">
            <Search
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#4E5650] dark:text-[#B2BCB5]"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Cari booking berdasarkan nama tim atau nomor nota"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value.trim()) setViewMode('list');
              }}
              placeholder="Cari nama tim atau nomor nota INV-..."
              className="club-input min-h-[42px] w-full rounded-xl py-2 pl-9 pr-3 text-xs"
            />
          </div>
        )}

        {/* Date Strip + Picker */}
        <div className="mt-3 flex items-center gap-2">
          <div className="no-scrollbar flex flex-1 gap-1.5 overflow-x-auto pb-0.5">
            {dateStrip.map((d) => {
              const dt = parseDateStr(d);
              const active = d === selectedDate;
              const count = bookings.filter((b) => b.date === d && b.status !== 'cancelled').length;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setSelectedDate(d);
                    setSearchQuery('');
                  }}
                  aria-pressed={active}
                  className={`flex min-h-[52px] min-w-[52px] shrink-0 flex-col items-center justify-center rounded-xl transition ${
                    active
                      ? 'bg-[#14532D] text-white dark:bg-[#1F7A44]'
                      : 'bg-[#EDE7DC] text-[#181C19] hover:bg-[#DED7CA] dark:bg-[#232C27] dark:text-[#F4F0E8]'
                  }`}
                >
                  <span
                    className={`text-[10px] font-semibold ${
                      active ? 'text-[#D7E2DA]' : 'text-[#4E5650] dark:text-[#B2BCB5]'
                    }`}
                  >
                    {d === today ? 'Hr Ini' : getDayShort(d)}
                  </span>
                  <span className="font-mono-num text-sm font-bold">{dt.getDate()}</span>
                  <span
                    className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                      count > 0 ? (active ? 'bg-[#FDBA74]' : 'bg-[#14532D] dark:bg-[#6EE7B7]') : 'bg-transparent'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
          <label
            aria-label="Pilih tanggal di kalender"
            className="relative flex h-[52px] w-11 shrink-0 items-center justify-center rounded-xl border border-[#DED7CA] bg-[#F6F3EC] text-[#181C19] dark:border-[#2D3832] dark:bg-[#232C27] dark:text-[#F4F0E8]"
          >
            <Calendar className="h-4 w-4" aria-hidden="true" />
            <input
              type="date"
              aria-label="Pilih tanggal jadwal"
              min={isPelanggan ? today : undefined}
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedDate(e.target.value);
                  setSearchQuery('');
                }
              }}
              className="absolute inset-0 opacity-0"
            />
          </label>
        </div>

        {/* Filter Lapangan + Tombol Perpindahan Tampilan Berlabel Jelas */}
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSelectedCourtId('all')}
              aria-pressed={selectedCourtId === 'all'}
              className={`min-h-[38px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition ${
                selectedCourtId === 'all'
                  ? 'bg-[#181C19] text-white dark:bg-[#F4F0E8] dark:text-[#111613]'
                  : 'bg-[#EDE7DC] text-[#4E5650] hover:text-[#181C19] dark:bg-[#232C27] dark:text-[#B2BCB5]'
              }`}
            >
              Semua ({activeCourts.length})
            </button>
            {activeCourts.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCourtId(c.id)}
                aria-pressed={selectedCourtId === c.id}
                className={`min-h-[38px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition ${
                  selectedCourtId === c.id
                    ? 'bg-[#14532D] text-white dark:bg-[#1F7A44]'
                    : 'bg-[#EDE7DC] text-[#4E5650] hover:text-[#181C19] dark:bg-[#232C27] dark:text-[#B2BCB5]'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {!isPelanggan && (
            <div className="grid shrink-0 grid-cols-2 gap-1 rounded-xl bg-[#EDE7DC] p-1 dark:bg-[#232C27]">
              <button
                type="button"
                onClick={() => setViewMode('slots')}
                aria-pressed={viewMode === 'slots'}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
                  viewMode === 'slots'
                    ? 'bg-[#14532D] text-white dark:bg-[#1F7A44]'
                    : 'text-[#4E5650] dark:text-[#B2BCB5]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                Slot Per Jam
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
                  viewMode === 'list'
                    ? 'bg-[#14532D] text-white dark:bg-[#1F7A44]'
                    : 'text-[#4E5650] dark:text-[#B2BCB5]'
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                Daftar Booking
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="px-4 lg:px-0">
        {viewMode === 'slots' ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {visibleCourts.map((court) => (
              <div key={court.id} className="club-card overflow-hidden rounded-2xl">
                <div className="flex items-center justify-between border-b border-[#DED7CA] bg-[#EDE7DC]/70 px-4 py-3 dark:border-[#2D3832] dark:bg-[#232C27]/80">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: court.color || '#14532D' }}
                      aria-hidden="true"
                    />
                    <div>
                      <h2 className="font-display text-sm font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                        {court.name}
                      </h2>
                      <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                        {court.surface} · Siang {formatRupiah(court.regularPrice)} · Malam (
                        {String(court.primeStartHour).padStart(2, '0')}:00+){' '}
                        {formatRupiah(court.primePrice)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-[#DED7CA] dark:divide-[#2D3832]">
                  {hours.map((h) => {
                    const slotStart = `${String(h).padStart(2, '0')}:00`;
                    const slotEnd = `${String(h + 1).padStart(2, '0')}:00`;
                    const past = isSlotInPast(selectedDate, slotStart);
                    const conflict = findBookingConflict(
                      bookings,
                      court.id,
                      selectedDate,
                      slotStart,
                      slotEnd
                    );
                    const slotPrice = calculateCourtPrice(court, selectedDate, slotStart, 1);

                    if (conflict) {
                      const mine = isOwnBooking(conflict);
                      if (isPelanggan && !mine) {
                        return (
                          <div
                            key={h}
                            className="flex w-full items-center justify-between bg-slate-50/90 px-4 py-2.5 text-left dark:bg-slate-800/40"
                          >
                            <div className="flex items-center gap-3">
                              <span className="font-mono-num w-12 text-xs font-bold text-slate-400">
                                {slotStart}
                              </span>
                              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                                <Lock className="h-3.5 w-3.5" />
                                Sudah Dibooking
                              </span>
                            </div>
                            <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                              Terisi
                            </span>
                          </div>
                        );
                      }

                      const pay = getBookingPaymentSummary(conflict);
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setDetailBooking(conflict)}
                          className="flex min-h-[50px] w-full items-center justify-between bg-[#E6F0EA]/60 px-4 py-2.5 text-left transition hover:bg-[#E6F0EA] dark:bg-[#1F7A44]/10 dark:hover:bg-[#1F7A44]/20"
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-mono-num w-12 text-xs font-bold text-[#181C19] dark:text-[#F4F0E8]">
                              {slotStart}
                            </span>
                            <div>
                              <p className="text-xs font-bold text-[#181C19] dark:text-[#F4F0E8]">
                                {isPelanggan ? 'Jadwal Saya' : conflict.customerName}
                                {conflict.isMemberBooking && (
                                  <span className="ml-1.5 rounded bg-[#FDEADF] px-1.5 py-0.5 text-[10px] font-bold text-[#9A3109] dark:bg-[#C2410C]/25 dark:text-[#FDBA74]">
                                    Member
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-[#4E5650] dark:text-[#B2BCB5]">
                                {conflict.startTime}-{conflict.endTime}
                                {conflict.qrisPendingVerification
                                  ? ' · Verifikasi QRIS'
                                  : pay.remaining > 0
                                  ? ` · Sisa ${formatRupiah(pay.remaining)}`
                                  : ` · Lunas (${pay.methodSummaryLabel})`}
                              </p>
                            </div>
                          </div>
                          <StatusBadge status={conflict.status} />
                        </button>
                      );
                    }

                    if (past) {
                      return (
                        <div
                          key={h}
                          className="flex min-h-[46px] w-full cursor-not-allowed items-center justify-between bg-[#EDE7DC]/70 px-4 py-2.5 opacity-65 dark:bg-[#232C27]/55"
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-mono-num w-12 text-xs font-bold text-[#4E5650] dark:text-[#B2BCB5]">
                              {slotStart}
                            </span>
                            <span className="text-xs font-medium text-[#4E5650] dark:text-[#B2BCB5]">
                              Waktu sudah lewat
                            </span>
                          </div>
                          <span className="rounded-md bg-[#DED7CA] px-2 py-0.5 text-[11px] font-bold text-[#4E5650] dark:bg-[#2D3832] dark:text-[#B2BCB5]">
                            Lewat
                          </span>
                        </div>
                      );
                    }

                    if (isOwner) {
                      return (
                        <div
                          key={h}
                          className="flex min-h-[46px] w-full items-center justify-between px-4 py-2.5"
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-mono-num w-12 text-xs font-bold text-[#4E5650] dark:text-[#B2BCB5]">
                              {slotStart}
                            </span>
                            <span className="text-xs font-semibold text-[#14532D] dark:text-[#6EE7B7]">
                              Kosong · {formatRupiah(slotPrice.total)}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#E6F0EA] px-2 py-0.5 text-[11px] font-bold text-[#14532D] dark:bg-[#1F7A44]/20 dark:text-[#6EE7B7]">
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            Tersedia
                          </span>
                        </div>
                      );
                    }

                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() =>
                          setBookingModalState({
                            open: true,
                            courtId: court.id,
                            startTime: slotStart,
                          })
                        }
                        className="flex min-h-[48px] w-full items-center justify-between px-4 py-2.5 text-left transition hover:bg-[#EDE7DC]/70 active:bg-[#E6F0EA] dark:hover:bg-[#232C27]"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono-num w-12 text-xs font-bold text-[#181C19] dark:text-[#F4F0E8]">
                            {slotStart}
                          </span>
                          <span className="text-xs font-semibold text-[#14532D] dark:text-[#6EE7B7]">
                            Tersedia · {formatRupiah(slotPrice.total)}
                          </span>
                        </div>
                        <span className="rounded-lg bg-[#E6F0EA] px-2.5 py-1 text-xs font-bold text-[#14532D] dark:bg-[#1F7A44]/25 dark:text-[#6EE7B7]">
                          + Pesan
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5">
            {dayBookings.length === 0 ? (
              <div className="club-card rounded-2xl border-dashed p-8 text-center">
                <Clock className="mx-auto h-7 w-7 text-[#4E5650] opacity-60" aria-hidden="true" />
                <p className="mt-2 text-sm font-bold text-[#181C19] dark:text-[#F4F0E8]">
                  {searchQuery ? 'Tidak ada booking yang cocok' : 'Belum ada booking pada tanggal ini'}
                </p>
                {canBook && (
                  <button
                    type="button"
                    onClick={() => setBookingModalState({ open: true })}
                    className="club-btn-accent mt-3 min-h-[42px] rounded-xl px-4 text-xs font-bold"
                  >
                    + Buat Booking Baru
                  </button>
                )}
              </div>
            ) : (
              dayBookings.map((b) => {
                const pay = getBookingPaymentSummary(b);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setDetailBooking(b)}
                    className="club-card club-lift w-full rounded-2xl p-4 text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                          {b.customerName}
                        </p>
                        <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                          {b.courtName} · {b.date} · {b.startTime}-{b.endTime} ({b.durationHours} jam)
                        </p>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-[#DED7CA] pt-2.5 text-xs dark:border-[#2D3832]">
                      <span className="font-mono-num text-[#4E5650] dark:text-[#B2BCB5]">
                        {b.invoiceNo} · {pay.methodSummaryLabel}
                      </span>
                      <span className="font-mono-num font-bold text-[#181C19] dark:text-[#F4F0E8]">
                        {formatRupiah(b.grandTotal)}
                        {pay.remaining > 0 && (
                          <span className="ml-1.5 text-[#B83B0B] dark:text-[#FDBA74]">
                            (Sisa {formatRupiah(pay.remaining)})
                          </span>
                        )}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {canBook && (
        <NewBookingModal
          open={bookingModalState.open}
          onClose={() => setBookingModalState({ open: false })}
          defaultCourtId={bookingModalState.courtId}
          defaultDate={selectedDate}
          defaultStartTime={bookingModalState.startTime}
          onCreated={(b, qrisAmt) => {
            if (qrisAmt && qrisAmt > 0) {
              setQrisModal({ booking: b, amount: qrisAmt });
            } else {
              setDetailBooking(b);
            }
          }}
        />
      )}

      <BookingDetailModal booking={detailBooking} onClose={() => setDetailBooking(null)} />

      {shareSlots && (
        <SharePreviewModal
          open={Boolean(shareSlots)}
          onClose={() => setShareSlots(null)}
          title={`Slot Kosong • ${formatTanggalLengkap(selectedDate)}`}
          textContent={shareSlots.text}
          imageDataUrl={shareSlots.png}
          imageFileName={`Jadwal_Kosong_${selectedDate}.png`}
        />
      )}

      {qrisModal && (
        <QrisPaymentModal
          open={true}
          onClose={() => setQrisModal(null)}
          amount={qrisModal.amount}
          title={`${qrisModal.booking.courtName} (${qrisModal.booking.startTime}-${qrisModal.booking.endTime})`}
          reference={qrisModal.booking.invoiceNo}
          onConfirmPaid={async () => {
            if (isPelanggan) {
              await submitCustomerQrisPayment(qrisModal.booking.id, qrisModal.amount);
            } else {
              const pay = getBookingPaymentSummary(qrisModal.booking);
              if (pay.remaining > 0) {
                await recordBookingPayment(qrisModal.booking.id, qrisModal.amount, 'QRIS');
              }
            }
          }}
        />
      )}
    </div>
  );
}
