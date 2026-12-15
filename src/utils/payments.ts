import type { Booking, BookingPaymentRecord, PaymentMethod } from '../types';

export interface PaymentSummary {
  records: BookingPaymentRecord[];
  totalsByMethod: Record<PaymentMethod, number>;
  usedMethods: PaymentMethod[];
  isMixed: boolean;
  methodSummaryLabel: string;
  totalPaid: number;
  remaining: number;
  overpaid: number;
}

/**
 * Menghitung ringkasan multi-pembayaran secara akurat (misal QRIS Rp 200.000 + Tunai Rp 38.000)
 * tanpa pernah menimpa metode pembayaran sebelumnya.
 */
export function getBookingPaymentSummary(booking: Booking): PaymentSummary {
  const records: BookingPaymentRecord[] =
    Array.isArray(booking.payments) && booking.payments.length > 0
      ? booking.payments
      : booking.paidAmount > 0
      ? [
          {
            id: `legacy_${booking.id}`,
            date: booking.date,
            time: booking.startTime,
            amount: booking.paidAmount,
            method: booking.paymentMethod,
            note: 'Pembayaran booking',
          },
        ]
      : [];

  const totalsByMethod: Record<PaymentMethod, number> = {
    Tunai: 0,
    QRIS: 0,
    Transfer: 0,
  };

  for (const r of records) {
    if (r.amount > 0) {
      totalsByMethod[r.method] = (totalsByMethod[r.method] || 0) + r.amount;
    }
  }

  const usedMethods = (['QRIS', 'Tunai', 'Transfer'] as PaymentMethod[]).filter(
    (m) => totalsByMethod[m] > 0
  );
  const isMixed = usedMethods.length > 1;
  const totalPaid =
    records.length > 0
      ? records.reduce((s, r) => s + r.amount, 0)
      : Math.max(0, booking.paidAmount);

  const methodSummaryLabel =
    usedMethods.length === 0
      ? 'Belum Bayar'
      : isMixed
      ? `Campuran (${usedMethods.join(' + ')})`
      : usedMethods[0];

  const remaining = Math.max(0, booking.grandTotal - totalPaid);
  const overpaid = Math.max(0, totalPaid - booking.grandTotal);

  return {
    records,
    totalsByMethod,
    usedMethods,
    isMixed,
    methodSummaryLabel,
    totalPaid,
    remaining,
    overpaid,
  };
}
