import { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Eye,
  FileText,
  Minus,
  Play,
  Plus,
  QrCode,
  Share2,
  ShieldAlert,
  ShoppingBag,
  Timer,
  Wallet,
  XCircle,
} from 'lucide-react';
import { ModalSheet } from './ModalSheet';
import { StatusBadge } from './StatusBadge';
import { SharePreviewModal } from './SharePreviewModal';
import { QrisPaymentModal } from './QrisPaymentModal';
import { useApp } from '../../context/AppContext';
import type { Booking, BookingAddonItem, PaymentMethod } from '../../types';
import { formatRupiah, formatTanggalLengkap, getTodayDateStr } from '../../utils/formatters';
import { getBookingPaymentSummary } from '../../utils/payments';
import { isSlotInPast } from '../../utils/pricing';
import { buildBookingReceiptText } from '../../utils/whatsapp';
import { renderReceiptCardPng } from '../../utils/canvasCards';
import { exportBookingReceiptPdf } from '../../utils/exports';

interface BookingDetailModalProps {
  booking: Booking | null;
  onClose: () => void;
}

const METHODS: PaymentMethod[] = ['Tunai', 'QRIS', 'Transfer'];

export function BookingDetailModal({ booking: initialBooking, onClose }: BookingDetailModalProps) {
  const {
    bookings,
    courts,
    venue,
    products,
    currentUser,
    recordBookingPayment,
    refundOverpayment,
    submitCustomerQrisPayment,
    verifyBookingQrisPayment,
    addAddonsToBooking,
    rescheduleBooking,
    updateBookingStatus,
    cancelBookingWithOption,
    launchTimerFromBooking,
    showToast,
  } = useApp();

  const isPelanggan = currentUser?.role === 'pelanggan';
  const isOwner = currentUser?.role === 'owner';
  const canOperate = currentUser?.role === 'kasir';

  const booking = useMemo(
    () => (initialBooking ? bookings.find((b) => b.id === initialBooking.id) || initialBooking : null),
    [bookings, initialBooking]
  );

  const [payMethod, setPayMethod] = useState<PaymentMethod>('Tunai');
  const [addonPayMethod, setAddonPayMethod] = useState<PaymentMethod>('Tunai');
  const [showAddons, setShowAddons] = useState(false);
  const [draftAddons, setDraftAddons] = useState<BookingAddonItem[]>([]);
  const [payAddonsNow, setPayAddonsNow] = useState(true);
  const [shareData, setShareData] = useState<{ text: string; png: string } | null>(null);
  const [qrisAction, setQrisAction] = useState<{
    amount: number;
    title: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Reschedule state
  const [showReschedule, setShowReschedule] = useState(false);
  const [rsCourtId, setRsCourtId] = useState('');
  const [rsDate, setRsDate] = useState('');
  const [rsStartTime, setRsStartTime] = useState('');
  const [rsDuration, setRsDuration] = useState(1);

  // Cancel Refund vs Forfeit dialog
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>('Tunai');

  if (!booking) return null;

  const paySummary = getBookingPaymentSummary(booking);
  const activeProducts = products.filter((p) => p.active);
  const activeCourts = courts.filter((c) => c.active);

  const timeOptions: string[] = [];
  for (let h = venue.openHour; h < venue.closeHour; h++) {
    timeOptions.push(`${String(h).padStart(2, '0')}:00`);
    timeOptions.push(`${String(h).padStart(2, '0')}:30`);
  }

  const updateDraftQty = (prodId: string, delta: number) => {
    const prod = activeProducts.find((p) => p.id === prodId);
    if (!prod) return;
    setDraftAddons((prev) => {
      const idx = prev.findIndex((i) => i.productId === prodId);
      const cur = idx >= 0 ? prev[idx].qty : 0;
      if (delta > 0 && prod.stock !== null && cur >= prod.stock) {
        showToast(`Stok ${prod.name} tersisa ${prod.stock}.`, 'error');
        return prev;
      }
      if (idx === -1 && delta > 0) {
        return [...prev, { productId: prod.id, name: prod.name, category: prod.category, price: prod.price, qty: 1 }];
      }
      if (idx >= 0) {
        const nextQty = prev[idx].qty + delta;
        if (nextQty <= 0) return prev.filter((i) => i.productId !== prodId);
        return prev.map((i, k) => (k === idx ? { ...i, qty: nextQty } : i));
      }
      return prev;
    });
  };

  const handleOpenReschedule = () => {
    setRsCourtId(booking.courtId);
    setRsDate(booking.date >= getTodayDateStr() ? booking.date : getTodayDateStr());
    setRsStartTime(booking.startTime);
    setRsDuration(booking.durationHours);
    setShowReschedule((v) => !v);
  };

  const handleSubmitReschedule = async () => {
    const res = await rescheduleBooking({
      bookingId: booking.id,
      courtId: rsCourtId,
      date: rsDate,
      startTime: rsStartTime,
      durationHours: rsDuration,
    });
    if (!res.ok) {
      showToast(res.error || 'Gagal memindahkan jadwal.', 'error');
      return;
    }
    setShowReschedule(false);
  };

  const handleOpenShare = async () => {
    const text = buildBookingReceiptText(venue, booking);
    const png = await renderReceiptCardPng(venue, booking);
    setShareData({ text, png });
  };

  const handleExportPdf = async () => {
    const res = await exportBookingReceiptPdf(venue, booking);
    showToast(res.message);
  };

  const handleSaveAddons = async () => {
    if (draftAddons.length === 0) return;
    const subtotal = draftAddons.reduce((s, i) => s + i.price * i.qty, 0);
    if (payAddonsNow && addonPayMethod === 'QRIS' && subtotal > 0) {
      const itemsSnapshot = [...draftAddons];
      setQrisAction({
        amount: subtotal,
        title: `Tambahan Kantin (${itemsSnapshot.map((i) => `${i.name} x${i.qty}`).join(', ')})`,
        onConfirm: async () => {
          await addAddonsToBooking(booking.id, itemsSnapshot, true, 'QRIS');
          setDraftAddons([]);
          setShowAddons(false);
        },
      });
      return;
    }
    await addAddonsToBooking(booking.id, draftAddons, payAddonsNow, addonPayMethod);
    setDraftAddons([]);
    setShowAddons(false);
  };

  const handleStartCourtTimer = async () => {
    if (booking.status !== 'playing' && booking.status !== 'completed') {
      await updateBookingStatus(booking.id, 'playing');
    }
    onClose();
    launchTimerFromBooking(booking);
  };

  return (
    <>
      <ModalSheet
        open={Boolean(booking)}
        onClose={onClose}
        title={booking.customerName}
        subtitle={`${booking.invoiceNo} • ${booking.courtName}`}
      >
        <div className="space-y-4">
          {isOwner && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-300/70 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
              <Eye className="h-4 w-4 shrink-0" />
              Mode Pantau Owner (Hanya Baca • Rincian Transaksi &amp; Struk)
            </div>
          )}

          {/* Banner Verifikasi QRIS dari Pelanggan */}
          {booking.qrisPendingVerification && (
            <div className="rounded-2xl border border-sky-300 bg-sky-50 p-3.5 dark:border-sky-500/40 dark:bg-sky-500/15">
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-sky-600" />
                <div className="flex-1 text-xs">
                  <p className="font-extrabold text-sky-900 dark:text-sky-200">
                    {isPelanggan
                      ? 'Menunggu Verifikasi Kasir'
                      : 'Pelanggan Mengonfirmasi Bayar QRIS'}
                  </p>
                  <p className="mt-0.5 text-sky-800/90 dark:text-sky-300">
                    Nominal QRIS:{' '}
                    <b>{formatRupiah(booking.qrisPendingAmount || paySummary.remaining)}</b>
                  </p>
                  {canOperate && (
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => verifyBookingQrisPayment(booking.id, true)}
                        className="rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white shadow active:scale-95"
                      >
                        ✓ Terima QRIS
                      </button>
                      <button
                        type="button"
                        onClick={() => verifyBookingQrisPayment(booking.id, false)}
                        className="rounded-xl bg-white py-2 text-xs font-bold text-rose-600 ring-1 ring-rose-200 active:scale-95 dark:bg-slate-900"
                      >
                        ✕ Tolak
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Status & Info Jadwal */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center justify-between">
              <StatusBadge status={booking.status} />
              <div className="flex items-center gap-1.5">
                {booking.isMemberBooking && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                    ★ Member
                  </span>
                )}
                {canOperate && booking.status !== 'cancelled' && booking.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={handleOpenReschedule}
                    className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200 active:scale-95 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700"
                  >
                    <CalendarClock className="h-3.5 w-3.5 text-emerald-600" />
                    Reschedule
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-y-2 text-xs">
              <div>
                <p className="text-slate-500">Tanggal</p>
                <p className="font-bold text-slate-900 dark:text-white">
                  {formatTanggalLengkap(booking.date)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Jam &amp; Durasi</p>
                <p className="font-mono-num font-bold text-slate-900 dark:text-white">
                  {booking.startTime} – {booking.endTime} ({booking.durationHours} jam)
                </p>
              </div>
              <div>
                <p className="text-slate-500">Lapangan</p>
                <p className="font-bold text-slate-900 dark:text-white">{booking.courtName}</p>
              </div>
              <div>
                <p className="text-slate-500">WhatsApp</p>
                <p className="font-bold text-slate-900 dark:text-white">
                  {booking.customerPhone || '-'}
                </p>
              </div>
            </div>
            {booking.bookedByName && (
              <p className="mt-2 text-[11px] text-slate-500">
                Dicatat oleh: <b>{booking.bookedByName}</b>
              </p>
            )}
            {booking.notes && (
              <p className="mt-2 rounded-lg bg-white px-3 py-1.5 text-xs italic text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                Catatan: {booking.notes}
              </p>
            )}
            {booking.status === 'cancelled' && booking.cancelReason && (
              <p className="mt-2 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                Alasan Batal: {booking.cancelReason}
                {booking.refundAmount ? ` • Refund: ${formatRupiah(booking.refundAmount)}` : ''}
              </p>
            )}
          </div>

          {/* Panel Reschedule (Kasir) */}
          {showReschedule && canOperate && (
            <div className="space-y-2.5 rounded-2xl border border-emerald-300 bg-emerald-50/70 p-3.5 dark:border-emerald-500/40 dark:bg-emerald-500/10">
              <p className="text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                Ubah Jadwal (Reschedule)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={rsCourtId}
                  onChange={(e) => setRsCourtId(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                >
                  {activeCourts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  min={getTodayDateStr()}
                  value={rsDate}
                  onChange={(e) => setRsDate(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                />
                <select
                  value={rsStartTime}
                  onChange={(e) => setRsStartTime(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                >
                  {timeOptions.map((t) => (
                    <option key={t} value={t} disabled={isSlotInPast(rsDate, t)}>
                      {t} WIB {isSlotInPast(rsDate, t) ? '(Lewat)' : ''}
                    </option>
                  ))}
                </select>
                <select
                  value={rsDuration}
                  onChange={(e) => setRsDuration(Number(e.target.value))}
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                >
                  {[1, 1.5, 2, 2.5, 3].map((d) => (
                    <option key={d} value={d}>
                      {d} jam
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSubmitReschedule}
                  className="flex-1 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white"
                >
                  Simpan Perubahan Jadwal
                </button>
                <button
                  type="button"
                  onClick={() => setShowReschedule(false)}
                  className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          {/* Rincian Tagihan & Multi-Pembayaran */}
          <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              Rincian Tagihan &amp; Pembayaran
            </p>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">
                  Sewa {booking.courtName} ({booking.durationHours} jam)
                </span>
                <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                  {formatRupiah(booking.courtTotal)}
                </span>
              </div>
              {booking.addons.map((item) => (
                <div key={item.productId} className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-300">
                    {item.name} ×{item.qty}
                  </span>
                  <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                    {formatRupiah(item.price * item.qty)}
                  </span>
                </div>
              ))}
              {booking.discount > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Diskon / Potongan</span>
                  <span className="font-mono-num font-semibold">-{formatRupiah(booking.discount)}</span>
                </div>
              )}
              <div className="my-2 border-t border-dashed border-slate-200 dark:border-slate-700" />
              <div className="flex justify-between text-sm font-extrabold">
                <span className="text-slate-900 dark:text-white">Total Tagihan</span>
                <span className="font-mono-num text-emerald-600 dark:text-emerald-400">
                  {formatRupiah(booking.grandTotal)}
                </span>
              </div>

              {/* Multi-Payment Summary Box (Fix QRIS + Tunai) */}
              <div className="mt-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Sudah Dibayar ({paySummary.methodSummaryLabel})
                  </span>
                  <span className="font-mono-num font-extrabold text-slate-900 dark:text-white">
                    {formatRupiah(paySummary.totalPaid)}
                  </span>
                </div>

                {paySummary.records.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-slate-200/80 pt-2 dark:border-slate-700">
                    {paySummary.records.map((rec) => (
                      <div key={rec.id} className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-600 dark:text-slate-300">
                          <span
                            className={`mr-1.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              rec.method === 'QRIS'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : rec.method === 'Tunai'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                : 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300'
                            }`}
                          >
                            {rec.method}
                          </span>
                          {rec.note} ({rec.time})
                        </span>
                        <span
                          className={`font-mono-num font-bold ${
                            rec.amount < 0 ? 'text-rose-600' : 'text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {rec.amount < 0 ? '-' : ''}
                          {formatRupiah(Math.abs(rec.amount))}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-between pt-1 text-xs">
                <span className="text-slate-500">Sisa Belum Lunas</span>
                <span
                  className={`font-mono-num font-extrabold ${
                    paySummary.remaining > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600'
                  }`}
                >
                  {formatRupiah(paySummary.remaining)}
                </span>
              </div>

              {paySummary.overpaid > 0 && (
                <div className="mt-2 flex items-center justify-between rounded-xl border border-sky-300 bg-sky-50 p-2.5 text-xs text-sky-900 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-200">
                  <div>
                    <p className="font-bold">Kelebihan Bayar (Selisih Reschedule)</p>
                    <p className="font-mono-num font-extrabold">{formatRupiah(paySummary.overpaid)}</p>
                  </div>
                  {canOperate && (
                    <button
                      type="button"
                      onClick={() => refundOverpayment(booking.id, 'Tunai')}
                      className="rounded-xl bg-sky-600 px-3 py-1.5 text-[11px] font-bold text-white"
                    >
                      Kembalikan Tunai
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Pembayaran / Pelunasan Sisa Tagihan (Pelanggan & Kasir; BUKAN Owner) */}
            {paySummary.remaining > 0 && booking.status !== 'cancelled' && !isOwner && (
              <div className="mt-4 space-y-2 rounded-xl bg-amber-50 p-3 dark:bg-amber-500/10">
                {isPelanggan ? (
                  <>
                    <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      Bayar Sisa Tagihan dengan QRIS Dinamis
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setQrisAction({
                            amount: paySummary.remaining,
                            title: `Pelunasan ${booking.courtName}`,
                            onConfirm: () => submitCustomerQrisPayment(booking.id, paySummary.remaining),
                          })
                        }
                        className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow active:scale-95"
                      >
                        <QrCode className="h-4 w-4" />
                        Lunas ({formatRupiah(paySummary.remaining)})
                      </button>
                      {paySummary.totalPaid === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const dp = Math.round(paySummary.remaining / 2);
                            setQrisAction({
                              amount: dp,
                              title: `DP 50% ${booking.courtName}`,
                              onConfirm: () => submitCustomerQrisPayment(booking.id, dp),
                            });
                          }}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-white shadow active:scale-95"
                        >
                          <QrCode className="h-4 w-4" />
                          DP 50% ({formatRupiah(Math.round(paySummary.remaining / 2))})
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                        Pelunasan Sisa Tagihan
                      </span>
                      <div className="flex gap-1">
                        {METHODS.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPayMethod(m)}
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              payMethod === m
                                ? 'bg-amber-600 text-white'
                                : 'bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>
                    {payMethod === 'QRIS' ? (
                      <button
                        type="button"
                        onClick={() =>
                          setQrisAction({
                            amount: paySummary.remaining,
                            title: `Pelunasan ${booking.courtName}`,
                            onConfirm: () =>
                              recordBookingPayment(booking.id, paySummary.remaining, 'QRIS'),
                          })
                        }
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow active:scale-95"
                      >
                        <QrCode className="h-4 w-4" />
                        Tampilkan QRIS Dinamis ({formatRupiah(paySummary.remaining)})
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          recordBookingPayment(booking.id, paySummary.remaining, payMethod)
                        }
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow active:scale-95"
                      >
                        <Wallet className="h-4 w-4" />
                        Lunasi Sekarang ({formatRupiah(paySummary.remaining)} • {payMethod})
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Tambah Kantin / Perlengkapan (Kasir saja, dengan pilihan metode Tunai/QRIS/Transfer terpisah) */}
          {canOperate && booking.status !== 'cancelled' && (
            <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowAddons((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100"
              >
                <span className="flex items-center gap-1.5">
                  <ShoppingBag className="h-4 w-4 text-emerald-600" />
                  Tambah Pesanan Kantin / Sewa Perlengkapan
                </span>
                <span className="text-emerald-600">{showAddons ? 'Tutup' : '+ Tambah'}</span>
              </button>

              {showAddons && (
                <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {activeProducts.map((p) => {
                    const qty = draftAddons.find((d) => d.productId === p.id)?.qty || 0;
                    const outOfStock = p.stock !== null && p.stock <= 0;
                    return (
                      <div key={p.id} className="flex items-center justify-between text-xs">
                        <div>
                          <p className="font-semibold text-slate-800 dark:text-slate-100">{p.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {formatRupiah(p.price)}
                            {p.stock !== null ? ` • Stok: ${p.stock}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateDraftQty(p.id, -1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-5 text-center font-bold">{qty}</span>
                          <button
                            type="button"
                            disabled={outOfStock}
                            onClick={() => updateDraftQty(p.id, 1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {draftAddons.length > 0 && (
                    <div className="space-y-2.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={payAddonsNow}
                          onChange={(e) => setPayAddonsNow(e.target.checked)}
                          className="h-4 w-4 accent-emerald-600"
                        />
                        Langsung bayar lunas pesanan kantin ini
                      </label>

                      {payAddonsNow && (
                        <div>
                          <p className="mb-1 text-[11px] font-semibold text-slate-500">
                            Metode Bayar Khusus Tambahan Kantin (tidak menimpa metode sewa sebelumnya):
                          </p>
                          <div className="grid grid-cols-3 gap-1.5">
                            {METHODS.map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setAddonPayMethod(m)}
                                className={`rounded-lg py-1.5 text-xs font-bold ${
                                  addonPayMethod === m
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {m}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleSaveAddons}
                        className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white"
                      >
                        Simpan Item (
                        {formatRupiah(draftAddons.reduce((s, i) => s + i.price * i.qty, 0))}
                        {payAddonsNow ? ` • ${addonPayMethod}` : ' • Masuk Tagihan'})
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Aksi Status & Timer Lapangan (Kasir Saja) */}
          {canOperate && booking.status !== 'cancelled' && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleStartCourtTimer}
                className="flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-3 py-3 text-xs font-bold text-white shadow-sm active:scale-95"
              >
                <Timer className="h-4 w-4" />
                Mulai Timer Main
              </button>
              {booking.status !== 'playing' && booking.status !== 'completed' ? (
                <button
                  type="button"
                  onClick={() => updateBookingStatus(booking.id, 'playing')}
                  className="flex items-center justify-center gap-2 rounded-xl border border-sky-600 bg-sky-50 px-3 py-3 text-xs font-bold text-sky-700 active:scale-95 dark:bg-sky-500/15 dark:text-sky-300"
                >
                  <Play className="h-4 w-4" />
                  Tandai Main
                </button>
              ) : booking.status === 'playing' ? (
                <button
                  type="button"
                  onClick={() => updateBookingStatus(booking.id, 'completed')}
                  className="flex items-center justify-center gap-2 rounded-xl bg-slate-800 px-3 py-3 text-xs font-bold text-white active:scale-95 dark:bg-slate-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Selesai Main
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    updateBookingStatus(booking.id, paySummary.remaining === 0 ? 'lunas' : 'dp')
                  }
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 py-3 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Buka Kembali
                </button>
              )}
            </div>
          )}

          {/* Bagikan Struk & Export PDF */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleOpenShare}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-3 text-xs font-bold text-white shadow-sm active:scale-95"
            >
              <Share2 className="h-4 w-4" />
              Struk Digital / WA
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-3 text-xs font-bold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <FileText className="h-4 w-4 text-rose-500" />
              Export Struk PDF
            </button>
          </div>

          {/* Pembatalan dengan Opsi Refund + Metode Refund (Kasir Saja) */}
          {canOperate && booking.status !== 'cancelled' && (
            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              {showCancelConfirm ? (
                <div className="space-y-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 dark:border-rose-500/30 dark:bg-rose-500/10">
                  <p className="text-xs font-extrabold text-rose-800 dark:text-rose-200">
                    Konfirmasi Pembatalan Booking
                  </p>
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Alasan pembatalan (misal: Hujan / tim batal)"
                    className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  {paySummary.totalPaid > 0 ? (
                    <>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-rose-800 dark:text-rose-200">
                          Metode Pengembalian (Refund):
                        </span>
                        <div className="flex gap-1">
                          {(['Tunai', 'Transfer'] as PaymentMethod[]).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setRefundMethod(m)}
                              className={`rounded-md px-2.5 py-1 text-[10px] font-bold ${
                                refundMethod === m
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await cancelBookingWithOption(
                              booking.id,
                              'refund',
                              refundMethod,
                              cancelReason
                            );
                            setShowCancelConfirm(false);
                          }}
                          className="rounded-xl bg-rose-600 py-2 text-[11px] font-bold text-white"
                        >
                          Refund {formatRupiah(paySummary.totalPaid)} ({refundMethod})
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await cancelBookingWithOption(booking.id, 'forfeit', 'Tunai', cancelReason);
                            setShowCancelConfirm(false);
                          }}
                          className="rounded-xl bg-amber-600 py-2 text-[11px] font-bold text-white"
                        >
                          DP Hangus (Tetap di Kas)
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await cancelBookingWithOption(booking.id, 'forfeit', 'Tunai', cancelReason);
                        setShowCancelConfirm(false);
                      }}
                      className="w-full rounded-xl bg-rose-600 py-2 text-xs font-bold text-white"
                    >
                      Ya, Batalkan Jadwal
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowCancelConfirm(false)}
                    className="w-full text-center text-[11px] font-semibold text-slate-500"
                  >
                    Tutup
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCancelConfirm(true)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline"
                >
                  <XCircle className="h-4 w-4" />
                  Batalkan Jadwal
                </button>
              )}
            </div>
          )}
        </div>
      </ModalSheet>

      {shareData && (
        <SharePreviewModal
          open={Boolean(shareData)}
          onClose={() => setShareData(null)}
          title={`Struk ${booking.invoiceNo}`}
          textContent={shareData.text}
          imageDataUrl={shareData.png}
          imageFileName={`Struk_${booking.invoiceNo}.png`}
          defaultPhone={booking.customerPhone}
        />
      )}

      {qrisAction && (
        <QrisPaymentModal
          open={true}
          onClose={() => setQrisAction(null)}
          amount={qrisAction.amount}
          title={qrisAction.title}
          reference={booking.invoiceNo}
          onConfirmPaid={qrisAction.onConfirm}
        />
      )}
    </>
  );
}
