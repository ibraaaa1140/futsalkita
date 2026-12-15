import type { Booking, Court, Transaction, VenueProfile } from '../types';
import { formatRupiah, formatTanggalLengkap } from './formatters';
import { getAvailableHourlySlots } from './pricing';
import { getBookingPaymentSummary } from './payments';

export function buildBookingReceiptText(venue: VenueProfile, booking: Booking): string {
  const pay = getBookingPaymentSummary(booking);
  const statusLabel =
    booking.status === 'cancelled'
      ? 'DIBATALKAN'
      : pay.remaining === 0
      ? 'LUNAS'
      : `DP (Sisa ${formatRupiah(pay.remaining)})`;

  const lines: string[] = [
    `*${venue.name.toUpperCase()}*`,
    venue.address ? `_${venue.address}_` : '',
    '────────────────────',
    `*STRUK BOOKING LAPANGAN*`,
    `No. Nota : ${booking.invoiceNo}`,
    `Tanggal  : ${formatTanggalLengkap(booking.date)}`,
    `Lapangan : ${booking.courtName}`,
    `Jam Main : ${booking.startTime} - ${booking.endTime} (${booking.durationHours} jam)`,
    `Penyewa  : ${booking.customerName}${booking.isMemberBooking ? ' (Member)' : ''}`,
    '────────────────────',
    `Sewa Lapangan : ${formatRupiah(booking.courtTotal)}`,
  ];

  if (booking.addons.length > 0) {
    lines.push('*Tambahan Kantin/Sewa:*');
    booking.addons.forEach((item) => {
      lines.push(`• ${item.name} x${item.qty} = ${formatRupiah(item.price * item.qty)}`);
    });
  }

  if (booking.discount > 0) {
    lines.push(`Diskon        : -${formatRupiah(booking.discount)}`);
  }

  lines.push(
    '────────────────────',
    `*TOTAL TAGIHAN : ${formatRupiah(booking.grandTotal)}*`
  );

  // Rincian multi-pembayaran (misal QRIS + Tunai)
  if (pay.isMixed) {
    lines.push('*Rincian Pembayaran:*');
    pay.usedMethods.forEach((m) => {
      lines.push(`• ${m} : ${formatRupiah(pay.totalsByMethod[m])}`);
    });
    lines.push(`Total Dibayar (${pay.methodSummaryLabel}) : ${formatRupiah(pay.totalPaid)}`);
  } else {
    lines.push(`Dibayar (${pay.methodSummaryLabel}) : ${formatRupiah(pay.totalPaid)}`);
  }

  lines.push(
    `Sisa Bayar    : ${formatRupiah(pay.remaining)}`,
    ...(pay.overpaid > 0 ? [`Kelebihan Bayar : ${formatRupiah(pay.overpaid)}`] : []),
    `Status        : *${statusLabel}*`,
    '────────────────────'
  );

  if (booking.notes) {
    lines.push(`Catatan: ${booking.notes}`);
  }
  if (venue.receiptFooter) {
    lines.push(venue.receiptFooter);
  }
  if (venue.phone) {
    lines.push(`Info/WA Admin: ${venue.phone}`);
  }
  lines.push('© 2026 by IbraDev');

  return lines.filter(Boolean).join('\n');
}

export function buildAvailableSlotsText(
  venue: VenueProfile,
  courts: Court[],
  bookings: Booking[],
  dateStr: string
): string {
  const activeCourts = courts.filter((c) => c.active);
  const lines: string[] = [
    `⚽ *JADWAL KOSONG ${venue.name.toUpperCase()}*`,
    `📅 ${formatTanggalLengkap(dateStr)}`,
    '────────────────────',
  ];

  activeCourts.forEach((court) => {
    const free = getAvailableHourlySlots(
      bookings,
      court.id,
      dateStr,
      venue.openHour,
      venue.closeHour,
      true
    );
    lines.push(`*${court.name}* (${court.surface})`);
    lines.push(
      `Tarif: ${formatRupiah(court.regularPrice)}/jam | Malam (${String(court.primeStartHour).padStart(
        2,
        '0'
      )}:00+): ${formatRupiah(court.primePrice)}/jam`
    );
    if (free.length === 0) {
      lines.push('🔴 Tidak ada slot tersisa');
    } else {
      lines.push(`🟢 Tersedia (${free.length} slot):`);
      lines.push(free.map((s) => `• ${s}`).join('\n'));
    }
    lines.push('');
  });

  lines.push('────────────────────');
  lines.push(`Booking cepat via WA: ${venue.phone || '-'}`);
  lines.push('© 2026 by IbraDev');
  return lines.join('\n').trim();
}

export function buildFinanceSummaryText(
  venue: VenueProfile,
  periodLabel: string,
  transactions: Transaction[],
  bookings: Booking[]
): string {
  const incomeTx = transactions.filter((t) => t.type === 'income');
  const expenseTx = transactions.filter((t) => t.type === 'expense');

  const totalIncome = incomeTx.reduce((s, t) => s + t.amount, 0);
  const totalExpense = expenseTx.reduce((s, t) => s + t.amount, 0);
  const netProfit = totalIncome - totalExpense;

  const sewaIncome = incomeTx
    .filter((t) => t.category === 'Sewa Lapangan')
    .reduce((s, t) => s + t.amount, 0);
  const kantinIncome = incomeTx
    .filter((t) => t.category === 'Kantin & Perlengkapan')
    .reduce((s, t) => s + t.amount, 0);
  const otherIncome = totalIncome - sewaIncome - kantinIncome;

  const activeBookings = bookings.filter((b) => b.status !== 'cancelled');
  const unpaidDp = activeBookings.reduce((s, b) => s + getBookingPaymentSummary(b).remaining, 0);

  const byMethod = {
    Tunai: incomeTx.filter((t) => t.paymentMethod === 'Tunai').reduce((s, t) => s + t.amount, 0),
    QRIS: incomeTx.filter((t) => t.paymentMethod === 'QRIS').reduce((s, t) => s + t.amount, 0),
    Transfer: incomeTx.filter((t) => t.paymentMethod === 'Transfer').reduce((s, t) => s + t.amount, 0),
  };

  return [
    `📊 *REKAP KEUANGAN ${venue.name.toUpperCase()}*`,
    `Periode: ${periodLabel}`,
    '────────────────────',
    `*PEMASUKAN*`,
    `• Sewa Lapangan : ${formatRupiah(sewaIncome)}`,
    `• Kantin & Sewa : ${formatRupiah(kantinIncome)}`,
    ...(otherIncome > 0 ? [`• Lainnya       : ${formatRupiah(otherIncome)}`] : []),
    `*Total Masuk    : ${formatRupiah(totalIncome)}*`,
    '',
    `*PENGELUARAN*`,
    `*Total Keluar   : ${formatRupiah(totalExpense)}* (${expenseTx.length} catatan)`,
    '────────────────────',
    `💰 *LABA BERSIH : ${formatRupiah(netProfit)}*`,
    '────────────────────',
    `Rincian Pembayaran Masuk:`,
    `• Tunai    : ${formatRupiah(byMethod.Tunai)}`,
    `• QRIS     : ${formatRupiah(byMethod.QRIS)}`,
    `• Transfer : ${formatRupiah(byMethod.Transfer)}`,
    '',
    `Total Jadwal Booking : ${activeBookings.length} sesi`,
    `Sisa DP Belum Lunas  : ${formatRupiah(unpaidDp)}`,
    '────────────────────',
    '© 2026 by IbraDev',
  ].join('\n');
}
