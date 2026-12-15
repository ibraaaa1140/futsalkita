import { useMemo, useState } from 'react';
import { CalendarCheck2, Clock, QrCode, Receipt } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Booking } from '../types';
import { formatRupiah, formatTanggalLengkap } from '../utils/formatters';
import { getBookingPaymentSummary } from '../utils/payments';
import { StatusBadge } from '../components/common/StatusBadge';
import { BookingDetailModal } from '../components/common/BookingDetailModal';
import { QrisPaymentModal } from '../components/common/QrisPaymentModal';

export function CustomerOrdersScreen() {
  const { bookings, currentUser, venue, setActiveTab, submitCustomerQrisPayment } = useApp();
  const [filter, setFilter] = useState<'active' | 'done' | 'all'>('active');
  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);
  const [payQris, setPayQris] = useState<{ booking: Booking; amount: number } | null>(null);

  const myBookings = useMemo(() => {
    if (!currentUser) return [];
    return bookings
      .filter(
        (b) =>
          b.customerId === currentUser.customerId ||
          b.customerName.toLowerCase() === currentUser.name.toLowerCase()
      )
      .sort((a, b) => (b.date + b.startTime).localeCompare(a.date + a.startTime));
  }, [bookings, currentUser]);

  const filtered = useMemo(() => {
    if (filter === 'active') {
      return myBookings.filter((b) => b.status === 'dp' || b.status === 'lunas' || b.status === 'playing');
    }
    if (filter === 'done') {
      return myBookings.filter((b) => b.status === 'completed' || b.status === 'cancelled');
    }
    return myBookings;
  }, [myBookings, filter]);

  return (
    <div className="animate-fade-up space-y-4 pb-6 lg:pb-8">
      <div className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 px-4 pt-safe pb-3 backdrop-blur-xl dark:border-white/[0.08] dark:bg-slate-900/85 lg:rounded-3xl lg:border">
        <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">Pesanan Saya</h1>
        <p className="text-xs text-slate-500">
          Riwayat booking &amp; pembayaran QRIS di {venue.name}
        </p>

        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'active', label: 'Aktif' },
              { id: 'done', label: 'Selesai / Batal' },
              { id: 'all', label: `Semua (${myBookings.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg py-1.5 text-xs font-bold ${
                filter === tab.id
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3 px-4 lg:px-0">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
            <CalendarCheck2 className="mx-auto h-9 w-9 text-slate-300" />
            <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">
              Belum ada pesanan di daftar ini
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('jadwal')}
              className="mt-3 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white"
            >
              Cari Jadwal Kosong
            </button>
          </div>
        ) : (
          filtered.map((b) => {
            const rem = getBookingPaymentSummary(b).remaining;
            return (
              <div
                key={b.id}
                onClick={() => setDetailBooking(b)}
                className="cursor-pointer rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:ring-emerald-400 dark:bg-slate-900 dark:ring-slate-800"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      {formatTanggalLengkap(b.date)}
                    </p>
                    <h3 className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">
                      {b.courtName} • {b.startTime}–{b.endTime} ({b.durationHours} jam)
                    </h3>
                    <p className="text-[11px] text-slate-500">{b.invoiceNo}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>

                {b.qrisPendingVerification && (
                  <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-1.5 text-[11px] font-bold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                    <Clock className="h-3.5 w-3.5" />
                    Pembayaran QRIS ({formatRupiah(b.qrisPendingAmount || rem)}) menunggu verifikasi kasir
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <div className="text-xs">
                    <span className="text-slate-500">Total: </span>
                    <span className="font-extrabold text-slate-900 dark:text-white">
                      {formatRupiah(b.grandTotal)}
                    </span>
                    {rem > 0 && b.status !== 'cancelled' && (
                      <span className="ml-1.5 font-bold text-amber-600">
                        (Sisa {formatRupiah(rem)})
                      </span>
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    {rem > 0 && b.status !== 'cancelled' && !b.qrisPendingVerification && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPayQris({ booking: b, amount: rem });
                        }}
                        className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow active:scale-95"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        Bayar QRIS
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailBooking(b);
                      }}
                      className="flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      Detail
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <BookingDetailModal booking={detailBooking} onClose={() => setDetailBooking(null)} />

      {payQris && (
        <QrisPaymentModal
          open={true}
          onClose={() => setPayQris(null)}
          amount={payQris.amount}
          title={`${payQris.booking.courtName} (${payQris.booking.startTime}-${payQris.booking.endTime})`}
          reference={payQris.booking.invoiceNo}
          onConfirmPaid={() => submitCustomerQrisPayment(payQris.booking.id, payQris.amount)}
        />
      )}
    </div>
  );
}
