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
    <div className="club-reveal space-y-4 pb-6 lg:pb-8">
      <div className="club-header sticky top-0 z-20 border-b px-4 pt-safe pb-3 lg:rounded-2xl lg:border">
        <h1 className="font-display text-lg font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
          Pesanan Saya
        </h1>
        <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">
          Riwayat booking dan pembayaran QRIS di {venue.name}
        </p>

        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-[#EDE7DC] p-1 dark:bg-[#232C27]">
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
              aria-pressed={filter === tab.id}
              className={`min-h-[40px] rounded-lg text-xs font-bold transition ${
                filter === tab.id
                  ? 'bg-[#14532D] text-white dark:bg-[#1F7A44]'
                  : 'text-[#4E5650] dark:text-[#B2BCB5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3 px-4 lg:px-0">
        {filtered.length === 0 ? (
          <div className="club-card rounded-2xl border-dashed p-8 text-center">
            <CalendarCheck2 className="mx-auto h-8 w-8 text-[#4E5650] opacity-60" aria-hidden="true" />
            <p className="mt-2 text-sm font-bold text-[#181C19] dark:text-[#F4F0E8]">
              Belum ada pesanan di daftar ini
            </p>
            <p className="mt-1 text-xs text-[#4E5650] dark:text-[#B2BCB5]">
              Pilih tanggal dan jam bermain yang tersedia di kalender lapangan.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('jadwal')}
              className="club-btn-accent mt-3.5 min-h-[44px] rounded-xl px-5 text-xs font-bold"
            >
              Cari Jadwal Kosong
            </button>
          </div>
        ) : (
          filtered.map((b) => {
            const rem = getBookingPaymentSummary(b).remaining;
            return (
              <article key={b.id} className="club-card rounded-2xl p-4">
                <button
                  type="button"
                  onClick={() => setDetailBooking(b)}
                  className="flex w-full items-start justify-between gap-2 text-left"
                >
                  <div>
                    <p className="text-xs font-bold text-[#14532D] dark:text-[#6EE7B7]">
                      {formatTanggalLengkap(b.date)}
                    </p>
                    <h2 className="font-display mt-0.5 text-sm font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                      {b.courtName} · {b.startTime}-{b.endTime} ({b.durationHours} jam)
                    </h2>
                    <p className="font-mono-num text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                      {b.invoiceNo}
                    </p>
                  </div>
                  <StatusBadge status={b.status} />
                </button>

                {b.qrisPendingVerification && (
                  <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#FDEADF] px-3 py-2 text-xs font-bold text-[#9A3109] dark:bg-[#C2410C]/20 dark:text-[#FDBA74]">
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Pembayaran QRIS ({formatRupiah(b.qrisPendingAmount || rem)}) menunggu verifikasi kasir
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#DED7CA] pt-3 dark:border-[#2D3832]">
                  <div className="text-xs">
                    <span className="text-[#4E5650] dark:text-[#B2BCB5]">Total: </span>
                    <span className="font-mono-num font-bold text-[#181C19] dark:text-[#F4F0E8]">
                      {formatRupiah(b.grandTotal)}
                    </span>
                    {rem > 0 && b.status !== 'cancelled' && (
                      <span className="ml-1.5 font-bold text-[#B83B0B] dark:text-[#FDBA74]">
                        (Sisa {formatRupiah(rem)})
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {rem > 0 && b.status !== 'cancelled' && !b.qrisPendingVerification && (
                      <button
                        type="button"
                        onClick={() => setPayQris({ booking: b, amount: rem })}
                        className="club-btn-accent flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold"
                      >
                        <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                        Bayar QRIS
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDetailBooking(b)}
                      className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#EDE7DC] px-3.5 text-xs font-bold text-[#181C19] hover:bg-[#DED7CA] dark:bg-[#232C27] dark:text-[#F4F0E8]"
                    >
                      <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                      Detail
                    </button>
                  </div>
                </div>
              </article>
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
