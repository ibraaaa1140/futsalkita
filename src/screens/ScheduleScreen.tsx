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
    <div className="animate-fade-up space-y-4 pb-6 lg:pb-8">
      {/* Top Sticky Header */}
      <div className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 px-4 pt-safe pb-3 backdrop-blur-xl dark:border-white/[0.08] dark:bg-slate-900/85 lg:rounded-3xl lg:border">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="flex items-center gap-1.5 text-lg font-extrabold text-slate-900 dark:text-white">
              {isOwner
                ? 'Pantau Jadwal & Lapangan'
                : isPelanggan
                ? `Cek Jadwal • ${venue.name}`
                : 'Jadwal Booking'}
            </h1>
            <p className="text-xs text-slate-500">
              {formatTanggalLengkap(selectedDate)}
              {isOwner && ' • Mode Pantau (Read-Only)'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {!isPelanggan && (
              <button
                type="button"
                onClick={handleOpenShareSlots}
                className="flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 active:scale-95 dark:bg-emerald-500/15 dark:text-emerald-300"
              >
                <Share2 className="h-3.5 w-3.5" />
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
                className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-sm active:scale-95"
              >
                <Plus className="h-4 w-4" />
                {isPelanggan ? 'Pesan' : 'Booking'}
              </button>
            )}
          </div>
        </div>

        {/* Pencarian Booking (Kasir & Owner) */}
        {!isPelanggan && (
          <div className="relative mt-2.5">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value.trim()) setViewMode('list');
              }}
              placeholder="Cari nama tim / nomor nota INV-..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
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
                  className={`flex min-w-[50px] shrink-0 flex-col items-center rounded-xl py-1.5 transition ${
                    active
                      ? 'bg-emerald-600 text-white shadow'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <span
                    className={`text-[10px] font-semibold ${active ? 'text-emerald-100' : 'text-slate-500'}`}
                  >
                    {d === today ? 'Hr Ini' : getDayShort(d)}
                  </span>
                  <span className="text-sm font-extrabold">{dt.getDate()}</span>
                  <span
                    className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                      count > 0 ? (active ? 'bg-amber-300' : 'bg-emerald-500') : 'bg-transparent'
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <label className="relative flex h-12 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <Calendar className="h-4 w-4" />
            <input
              type="date"
              min={isPelanggan ? today : undefined}
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedDate(e.target.value);
                  setSearchQuery('');
                }
              }}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        </div>

        {/* Filter Lapangan + Tombol Perpindahan Tampilan Berlabel Jelas */}
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSelectedCourtId('all')}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                selectedCourtId === 'all'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Semua ({activeCourts.length})
            </button>
            {activeCourts.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCourtId(c.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                  selectedCourtId === c.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {/* Tombol Berlabel Jelas: Slot Per Jam vs Daftar Booking */}
          {!isPelanggan && (
            <div className="grid shrink-0 grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('slots')}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                  viewMode === 'slots'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Slot Per Jam
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                  viewMode === 'list'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <List className="h-3.5 w-3.5" />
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
              <div
                key={court.id}
                className="bento-card overflow-hidden rounded-3xl"
              >
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/60">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: court.color || '#059669' }}
                    />
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {court.name}
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        {court.surface} • Siang {formatRupiah(court.regularPrice)} • Malam (
                        {String(court.primeStartHour).padStart(2, '0')}:00+){' '}
                        {formatRupiah(court.primePrice)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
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
                          className="flex w-full items-center justify-between bg-emerald-50/50 px-4 py-2.5 text-left transition hover:bg-emerald-50 dark:bg-emerald-500/5 dark:hover:bg-emerald-500/10"
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-mono-num w-12 text-xs font-extrabold text-slate-700 dark:text-slate-200">
                              {slotStart}
                            </span>
                            <div>
                              <p className="text-xs font-bold text-slate-900 dark:text-white">
                                {isPelanggan ? 'Jadwal Saya' : conflict.customerName}
                                {conflict.isMemberBooking && (
                                  <span className="ml-1 text-amber-500">★</span>
                                )}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                {conflict.startTime}–{conflict.endTime}
                                {conflict.qrisPendingVerification
                                  ? ' • Verifikasi QRIS'
                                  : pay.remaining > 0
                                  ? ` • Sisa ${formatRupiah(pay.remaining)}`
                                  : ` • Lunas (${pay.methodSummaryLabel})`}
                              </p>
                            </div>
                          </div>
                          <StatusBadge status={conflict.status} />
                        </button>
                      );
                    }

                    // Slot yang sudah lewat dari jam real-time -> NONAKTIF & TIDAK BISA DIPENCET!
                    if (past) {
                      return (
                        <div
                          key={h}
                          className="flex w-full cursor-not-allowed items-center justify-between bg-slate-100/75 px-4 py-2.5 opacity-55 dark:bg-slate-800/35"
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-mono-num w-12 text-xs font-bold text-slate-400">
                              {slotStart}
                            </span>
                            <span className="text-xs font-medium text-slate-400">
                              Waktu Sudah Lewat
                            </span>
                          </div>
                          <span className="rounded-lg bg-slate-200/80 px-2.5 py-1 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-500">
                            Lewat
                          </span>
                        </div>
                      );
                    }

                    // Owner Read-Only: tidak ada tombol + Pesan pada slot kosong
                    if (isOwner) {
                      return (
                        <div
                          key={h}
                          className="flex w-full items-center justify-between px-4 py-2.5"
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-mono-num w-12 text-xs font-bold text-slate-500">
                              {slotStart}
                            </span>
                            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              Kosong • {formatRupiah(slotPrice.total)}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                            <Eye className="h-3 w-3" />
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
                        className="flex w-full items-center justify-between px-4 py-2.5 text-left transition hover:bg-slate-50 active:bg-emerald-50 dark:hover:bg-slate-800/60"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono-num w-12 text-xs font-bold text-slate-500 dark:text-slate-400">
                            {slotStart}
                          </span>
                          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            Tersedia • {formatRupiah(slotPrice.total)}
                          </span>
                        </div>
                        <span className="rounded-lg bg-emerald-600/10 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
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
              <div className="bento-card rounded-3xl border-dashed p-8 text-center">
                <Clock className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">
                  {searchQuery ? 'Tidak ada booking yang cocok' : 'Belum ada booking pada tanggal ini'}
                </p>
                {canBook && (
                  <button
                    type="button"
                    onClick={() => setBookingModalState({ open: true })}
                    className="mt-3 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
                  >
                    + Buat Booking Baru
                  </button>
                )}
              </div>
            ) : (
              dayBookings.map((b) => {
                const pay = getBookingPaymentSummary(b);
                return (
                  <div
                    key={b.id}
                    onClick={() => setDetailBooking(b)}
                    className="bento-card cursor-pointer rounded-2xl p-4 transition hover:-translate-y-0.5 active:scale-[0.99]"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {b.customerName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {b.courtName} • {b.date} • {b.startTime}–{b.endTime} ({b.durationHours} jam)
                        </p>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800">
                      <span className="font-mono-num text-slate-500">
                        {b.invoiceNo} • {pay.methodSummaryLabel}
                      </span>
                      <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                        {formatRupiah(b.grandTotal)}
                        {pay.remaining > 0 && (
                          <span className="ml-1.5 text-amber-600">
                            (Sisa {formatRupiah(pay.remaining)})
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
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
