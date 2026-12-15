import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Info,
  Minus,
  Plus,
  QrCode,
  Repeat,
  ShoppingBag,
} from 'lucide-react';
import { ModalSheet } from './ModalSheet';
import { useApp } from '../../context/AppContext';
import type { Booking, BookingAddonItem, PaymentMethod } from '../../types';
import { formatRupiah, getTodayDateStr } from '../../utils/formatters';
import {
  calculateAddonsTotal,
  calculateCourtPrice,
  calculateGrandTotal,
  checkRecurringConflicts,
  clampDiscount,
  computeEndTime,
  findBookingConflict,
  isSlotInPast,
  validateBookingWithinHours,
} from '../../utils/pricing';

interface NewBookingModalProps {
  open: boolean;
  onClose: () => void;
  defaultCourtId?: string;
  defaultDate?: string;
  defaultStartTime?: string;
  onCreated?: (booking: Booking, openQrisForAmount?: number) => void;
}

const DURATIONS = [1, 1.5, 2, 2.5, 3];
const PAYMENT_METHODS: PaymentMethod[] = ['QRIS', 'Tunai', 'Transfer'];

export function NewBookingModal({
  open,
  onClose,
  defaultCourtId,
  defaultDate,
  defaultStartTime,
  onCreated,
}: NewBookingModalProps) {
  const { courts, customers, products, bookings, venue, currentUser, createBooking, showToast } =
    useApp();
  const isPelanggan = currentUser?.role === 'pelanggan';
  const activeCourts = useMemo(() => courts.filter((c) => c.active), [courts]);
  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const [courtId, setCourtId] = useState('');
  const [date, setDate] = useState(getTodayDateStr());
  const [startTime, setStartTime] = useState('18:00');
  const [durationHours, setDurationHours] = useState(1);
  const [customerId, setCustomerId] = useState<string | undefined>(undefined);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [isMemberBooking, setIsMemberBooking] = useState(false);
  const [recurringWeeks, setRecurringWeeks] = useState(1);
  const [addons, setAddons] = useState<BookingAddonItem[]>([]);
  const [showAddonsPicker, setShowAddonsPicker] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [paidMode, setPaidMode] = useState<'lunas' | 'dp50' | 'custom' | 'pay_later'>('lunas');
  const [customPaid, setCustomPaid] = useState(50000);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('QRIS');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const timeOptions = useMemo(() => {
    const opts: string[] = [];
    for (let h = venue.openHour; h < venue.closeHour; h++) {
      opts.push(`${String(h).padStart(2, '0')}:00`);
      opts.push(`${String(h).padStart(2, '0')}:30`);
    }
    return opts;
  }, [venue.openHour, venue.closeHour]);

  useEffect(() => {
    if (!open) return;
    const targetDate = defaultDate || getTodayDateStr();
    setCourtId(defaultCourtId || activeCourts[0]?.id || '');
    setDate(targetDate);

    // Pilih jam pertama yang belum lewat jika defaultStartTime belum ditentukan / sudah lewat
    let initialStart = defaultStartTime || '';
    if (!initialStart || isSlotInPast(targetDate, initialStart)) {
      const firstFuture = timeOptions.find((t) => !isSlotInPast(targetDate, t));
      initialStart = firstFuture || timeOptions[timeOptions.length - 1] || '20:00';
    }
    setStartTime(initialStart);
    setDurationHours(1);

    if (isPelanggan && currentUser) {
      const myCust = customers.find((c) => c.id === currentUser.customerId);
      setCustomerId(currentUser.customerId);
      setCustomerName(currentUser.name);
      setCustomerPhone(currentUser.phone);
      setIsMemberBooking(Boolean(myCust?.isMember));
      setPaymentMethod('QRIS');
      setPaidMode('lunas');
    } else {
      setCustomerId(undefined);
      setCustomerName('');
      setCustomerPhone('');
      setIsMemberBooking(false);
      setPaymentMethod('Tunai');
      setPaidMode('lunas');
    }

    setRecurringWeeks(1);
    setAddons([]);
    setShowAddonsPicker(false);
    setDiscount(0);
    setCustomPaid(50000);
    setNotes('');
  }, [
    open,
    defaultCourtId,
    defaultDate,
    defaultStartTime,
    activeCourts,
    isPelanggan,
    currentUser,
    customers,
    timeOptions,
  ]);

  const selectedCourt = activeCourts.find((c) => c.id === courtId) || activeCourts[0];
  const endTime = computeEndTime(startTime, durationHours);
  const slotIsPast = isSlotInPast(date, startTime);

  const hoursCheck = useMemo(
    () => validateBookingWithinHours(startTime, durationHours, venue.openHour, venue.closeHour),
    [startTime, durationHours, venue.openHour, venue.closeHour]
  );

  const priceInfo = useMemo(() => {
    if (!selectedCourt)
      return { total: 0, regularHours: 0, primeHours: 0, isWeekendApplied: false, label: '' };
    return calculateCourtPrice(selectedCourt, date, startTime, durationHours);
  }, [selectedCourt, date, startTime, durationHours]);

  const addonsTotal = useMemo(() => calculateAddonsTotal(addons), [addons]);
  const safeDiscount = clampDiscount(priceInfo.total, addonsTotal, isPelanggan ? 0 : discount);
  const grandTotal = useMemo(
    () => calculateGrandTotal(priceInfo.total, addonsTotal, safeDiscount),
    [priceInfo.total, addonsTotal, safeDiscount]
  );

  const computedPaidAmount = useMemo(() => {
    if (paidMode === 'pay_later') return 0;
    if (paidMode === 'lunas') return grandTotal;
    if (paidMode === 'dp50') return Math.round(grandTotal / 2);
    return Math.min(grandTotal, Math.max(0, customPaid));
  }, [paidMode, grandTotal, customPaid]);

  const singleConflict = useMemo(() => {
    if (!selectedCourt) return null;
    return findBookingConflict(bookings, selectedCourt.id, date, startTime, endTime);
  }, [bookings, selectedCourt, date, startTime, endTime]);

  const recurringChecks = useMemo(() => {
    if (!selectedCourt || recurringWeeks <= 1) return [];
    return checkRecurringConflicts(bookings, selectedCourt.id, date, startTime, endTime, recurringWeeks);
  }, [bookings, selectedCourt, date, startTime, endTime, recurringWeeks]);

  const hasAnyError =
    slotIsPast ||
    !hoursCheck.valid ||
    Boolean(singleConflict) ||
    recurringChecks.some((r) => Boolean(r.conflict));

  const updateAddonQty = (prodId: string, delta: number) => {
    const prod = activeProducts.find((p) => p.id === prodId);
    if (!prod) return;
    setAddons((prev) => {
      const idx = prev.findIndex((i) => i.productId === prodId);
      const currentQty = idx >= 0 ? prev[idx].qty : 0;
      if (delta > 0 && prod.stock !== null && currentQty >= prod.stock) {
        showToast(`Stok ${prod.name} tersisa ${prod.stock}.`, 'error');
        return prev;
      }
      if (idx === -1 && delta > 0) {
        return [
          ...prev,
          { productId: prod.id, name: prod.name, category: prod.category, price: prod.price, qty: 1 },
        ];
      }
      if (idx >= 0) {
        const nextQty = prev[idx].qty + delta;
        if (nextQty <= 0) return prev.filter((i) => i.productId !== prodId);
        return prev.map((i, k) => (k === idx ? { ...i, qty: nextQty } : i));
      }
      return prev;
    });
  };

  const handleSelectCustomer = (id: string) => {
    if (!id) {
      setCustomerId(undefined);
      return;
    }
    const c = customers.find((item) => item.id === id);
    if (c) {
      setCustomerId(c.id);
      setCustomerName(c.name);
      setCustomerPhone(c.phone);
      setIsMemberBooking(c.isMember);
    }
  };

  const handleSubmit = async () => {
    if (!selectedCourt) {
      showToast('Lapangan belum tersedia.', 'error');
      return;
    }
    if (!customerName.trim()) {
      showToast('Masukkan nama penyewa atau nama tim.', 'error');
      return;
    }
    if (slotIsPast) {
      showToast('Jam yang dipilih sudah lewat dari waktu sekarang.', 'error');
      return;
    }
    if (hasAnyError) {
      showToast(hoursCheck.error || 'Jadwal bentrok! Pilih jam atau lapangan lain.', 'error');
      return;
    }

    const useDynamicQrisNow =
      paymentMethod === 'QRIS' && computedPaidAmount > 0 && paidMode !== 'pay_later';

    setSubmitting(true);
    const res = await createBooking({
      courtId: selectedCourt.id,
      date,
      startTime,
      durationHours,
      customerId,
      customerName,
      customerPhone,
      isMemberBooking,
      addons,
      discount: safeDiscount,
      paidAmount: useDynamicQrisNow && isPelanggan ? 0 : computedPaidAmount,
      paymentMethod: paidMode === 'pay_later' ? 'Tunai' : paymentMethod,
      notes,
      recurringWeeks,
      deferQrisVerification: useDynamicQrisNow && isPelanggan,
      plannedQrisAmount: useDynamicQrisNow ? computedPaidAmount : undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      showToast(res.error || 'Gagal menyimpan booking.', 'error');
      return;
    }

    onClose();
    if (res.created && res.created[0] && onCreated) {
      onCreated(res.created[0], useDynamicQrisNow ? computedPaidAmount : undefined);
    }
  };

  const willShowQris = paymentMethod === 'QRIS' && computedPaidAmount > 0 && paidMode !== 'pay_later';

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={isPelanggan ? `Pesan Lapangan • ${venue.name}` : 'Booking Lapangan Baru'}
      subtitle="Hitung tarif otomatis, blokir jam lewat & dukungan QRIS dinamis"
      footer={
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {paidMode === 'pay_later'
                ? 'Bayar di Lokasi'
                : `Bayar Sesi #1: ${formatRupiah(computedPaidAmount)}`}
            </p>
            <p className="font-mono-num text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
              Total {formatRupiah(grandTotal)}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting || hasAnyError}
            onClick={handleSubmit}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white shadow-md active:scale-95 disabled:opacity-50"
          >
            {willShowQris && <QrCode className="h-4 w-4" />}
            {submitting
              ? 'Menyimpan...'
              : willShowQris
              ? isPelanggan
                ? 'Pesan & Tampilkan QRIS'
                : 'Simpan & Buka QRIS'
              : recurringWeeks > 1
              ? `Simpan ${recurringWeeks} Jadwal`
              : 'Simpan Booking'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Pilih Lapangan */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Pilih Lapangan
          </label>
          <div className="grid grid-cols-2 gap-2">
            {activeCourts.map((c) => {
              const selected = c.id === selectedCourt?.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCourtId(c.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    selected
                      ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600 dark:bg-emerald-500/15'
                      : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'
                  }`}
                >
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{c.name}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.surface}</p>
                  <p className="font-mono-num mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {formatRupiah(c.regularPrice)} / {formatRupiah(c.primePrice)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tanggal & Jam */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Tanggal Main
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="date"
                min={getTodayDateStr()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm font-medium text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Jam Mulai
            </label>
            <select
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {timeOptions.map((t) => {
                const disabled = isSlotInPast(date, t);
                return (
                  <option key={t} value={t} disabled={disabled}>
                    {t} WIB {disabled ? '(Sudah Lewat)' : ''}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Durasi */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Durasi Bermain
            </label>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {startTime} – {endTime} ({priceInfo.label})
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {DURATIONS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDurationHours(d)}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  durationHours === d
                    ? 'bg-emerald-600 text-white shadow'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {d} jam
              </button>
            ))}
          </div>
        </div>

        {/* Validasi Jam Lewat, Jam Tutup, & Bentrok */}
        {slotIsPast ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">Jam Sudah Lewat</p>
              <p>Pilih jam yang belum lewat dari waktu sekarang atau pilih tanggal besok.</p>
            </div>
          </div>
        ) : !hoursCheck.valid ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">Melewati Jam Operasional</p>
              <p>{hoursCheck.error}</p>
            </div>
          </div>
        ) : singleConflict ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">Jadwal Bentrok!</p>
              <p>
                Slot {singleConflict.startTime}–{singleConflict.endTime} sudah terisi
                {!isPelanggan ? ` oleh ${singleConflict.customerName}` : ''}.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            <span className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Slot tersedia • Sewa: <b>{formatRupiah(priceInfo.total)}</b>
            </span>
          </div>
        )}

        {/* Pelanggan */}
        <div className="space-y-2.5 rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Data Penyewa / Tim
            </span>
            {!isPelanggan && customers.length > 0 && (
              <select
                value={customerId || ''}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="max-w-[175px] rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">Pilih Pelanggan Lama...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.isMember ? '★' : ''}
                  </option>
                ))}
              </select>
            )}
          </div>
          <input
            type="text"
            placeholder="Nama penyewa atau nama tim (wajib)"
            value={customerName}
            onChange={(e) => {
              setCustomerName(e.target.value);
              if (!isPelanggan) setCustomerId(undefined);
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <div className={`grid gap-2.5 ${isPelanggan ? 'grid-cols-1' : 'grid-cols-2'}`}>
            <input
              type="tel"
              placeholder="No. WhatsApp"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {!isPelanggan && (
              <button
                type="button"
                onClick={() => setIsMemberBooking((v) => !v)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  isMemberBooking
                    ? 'border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                ★ {isMemberBooking ? 'Booking Member' : 'Penyewa Reguler'}
              </button>
            )}
          </div>
        </div>

        {/* Jadwal Rutin Mingguan (Member) */}
        <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
              <Repeat className="h-4 w-4 text-emerald-600" />
              Jadwal Rutin Mingguan (Member)
            </span>
            <select
              value={recurringWeeks}
              onChange={(e) => {
                const w = Number(e.target.value);
                setRecurringWeeks(w);
                if (w > 1) setIsMemberBooking(true);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value={1}>Sekali Main (1x)</option>
              <option value={2}>2 Minggu Berturut</option>
              <option value={4}>4 Minggu (1 Bulan)</option>
              <option value={8}>8 Minggu (2 Bulan)</option>
            </select>
          </div>
          <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            {recurringWeeks > 1
              ? 'Pembayaran awal diterapkan ke Sesi #1; Sesi #2 dst. otomatis dikunci sebagai Booking Member (bisa dilunasi tiap minggu).'
              : 'Otomatis mengunci hari & jam yang sama tiap minggu sekaligus untuk member langganan bulanan.'}
          </p>
          {recurringWeeks > 1 && (
            <div className="mt-2.5 space-y-1">
              {recurringChecks.map((rc) => (
                <div
                  key={rc.date}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] ${
                    rc.conflict
                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                      : 'bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <span>{rc.date}</span>
                  <span className="font-semibold">{rc.conflict ? 'Bentrok' : 'Tersedia'}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tambahan Kantin / Sewa Perlengkapan */}
        <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowAddonsPicker((v) => !v)}
            className="flex w-full items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            <span className="flex items-center gap-1.5">
              <ShoppingBag className="h-4 w-4 text-emerald-600" />
              Tambahan Minuman / Sewa Perlengkapan
              {addons.length > 0 && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                  {formatRupiah(addonsTotal)}
                </span>
              )}
            </span>
            <span className="text-emerald-600">{showAddonsPicker ? 'Tutup' : '+ Pilih Item'}</span>
          </button>

          {showAddonsPicker && (
            <div className="mt-3 space-y-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
              {activeProducts.map((p) => {
                const qty = addons.find((a) => a.productId === p.id)?.qty || 0;
                const outOfStock = p.stock !== null && p.stock <= 0;
                return (
                  <div key={p.id} className="flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-100">{p.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {formatRupiah(p.price)}
                        {p.stock !== null && (
                          <span className={`ml-1.5 ${outOfStock ? 'font-bold text-rose-500' : ''}`}>
                            • {outOfStock ? 'Stok Habis' : `Stok: ${p.stock}`}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateAddonQty(p.id, -1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-5 text-center font-bold text-slate-900 dark:text-white">
                        {qty}
                      </span>
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => updateAddonQty(p.id, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pembayaran */}
        <div className="space-y-3 rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
          {!isPelanggan && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                  Diskon (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  max={priceInfo.total + addonsTotal}
                  step={5000}
                  value={discount || ''}
                  placeholder="0"
                  onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                  Metode Bayar
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {PAYMENT_METHODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`rounded-lg py-2 text-[11px] font-bold ${
                        paymentMethod === m
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-slate-500">
              {isPelanggan ? 'Pilih Opsi Pembayaran' : 'Status Pembayaran'}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPaidMode('lunas');
                  if (isPelanggan) setPaymentMethod('QRIS');
                }}
                className={`rounded-xl py-2 text-xs font-bold ${
                  paidMode === 'lunas'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {isPelanggan ? 'QRIS Lunas' : 'Lunas Penuh'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaidMode('dp50');
                  if (isPelanggan) setPaymentMethod('QRIS');
                }}
                className={`rounded-xl py-2 text-xs font-bold ${
                  paidMode === 'dp50'
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {isPelanggan ? 'QRIS DP 50%' : 'DP 50%'}
              </button>
              {isPelanggan ? (
                <button
                  type="button"
                  onClick={() => {
                    setPaidMode('pay_later');
                    setPaymentMethod('Tunai');
                  }}
                  className={`rounded-xl py-2 text-xs font-bold ${
                    paidMode === 'pay_later'
                      ? 'bg-slate-800 text-white dark:bg-slate-600'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Bayar di Lokasi
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPaidMode('custom')}
                  className={`rounded-xl py-2 text-xs font-bold ${
                    paidMode === 'custom'
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  DP Kustom
                </button>
              )}
            </div>
            {paidMode === 'custom' && !isPelanggan && (
              <input
                type="number"
                min={0}
                max={grandTotal}
                step={10000}
                value={customPaid}
                onChange={(e) => setCustomPaid(Math.max(0, Number(e.target.value) || 0))}
                placeholder="Masukkan nominal DP"
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            )}
          </div>

          <input
            type="text"
            placeholder="Catatan tambahan (opsional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      </div>
    </ModalSheet>
  );
}
