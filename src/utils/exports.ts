import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { Booking, Transaction, VenueProfile } from '../types';
import { formatRupiah, formatTanggalLengkap, formatTanggalPendek } from './formatters';
import { getBookingPaymentSummary } from './payments';
import { saveAndShareFile } from './nativeBridge';

export async function exportFinanceReportPdf(
  venue: VenueProfile,
  periodLabel: string,
  transactions: Transaction[],
  bookings: Booking[]
): Promise<{ mode: 'native' | 'download'; message: string }> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const incomeTx = transactions.filter((t) => t.type === 'income');
  const expenseTx = transactions.filter((t) => t.type === 'expense');
  const totalIncome = incomeTx.reduce((s, t) => s + t.amount, 0);
  const totalExpense = expenseTx.reduce((s, t) => s + t.amount, 0);
  const netProfit = totalIncome - totalExpense;
  const activeBookings = bookings.filter((b) => b.status !== 'cancelled');
  const unpaidDp = activeBookings.reduce((s, b) => s + getBookingPaymentSummary(b).remaining, 0);

  doc.setFillColor(5, 150, 105);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text(venue.name.toUpperCase(), 14, 14);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(venue.address || 'Laporan Operasional & Keuangan Lapangan Futsal', 14, 21);
  doc.text(`Periode: ${periodLabel}`, 14, 27);

  doc.setTextColor(15, 23, 42);
  const boxes = [
    { label: 'TOTAL PEMASUKAN', value: formatRupiah(totalIncome), color: [16, 185, 129] as [number, number, number] },
    { label: 'TOTAL PENGELUARAN', value: formatRupiah(totalExpense), color: [239, 68, 68] as [number, number, number] },
    { label: 'LABA BERSIH', value: formatRupiah(netProfit), color: [14, 165, 233] as [number, number, number] },
    { label: 'SISA DP (PIUTANG)', value: formatRupiah(unpaidDp), color: [245, 158, 11] as [number, number, number] },
  ];

  boxes.forEach((b, i) => {
    const x = 14 + i * 46.5;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, 38, 43.5, 20, 2, 2, 'FD');
    doc.setFillColor(...b.color);
    doc.rect(x, 38, 43.5, 2.2, 'F');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(b.label, x + 2.5, 45);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(b.value, x + 2.5, 53);
    doc.setFont('helvetica', 'normal');
  });

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`Rincian Transaksi Keuangan (${transactions.length})`, 14, 68);

  const txRows = transactions.map((t) => [
    `${formatTanggalPendek(t.date)} ${t.time}`,
    t.type === 'income' ? 'Masuk' : 'Keluar',
    t.category,
    t.description,
    t.paymentMethod,
    `${t.type === 'income' ? '+' : '-'}${formatRupiah(t.amount)}`,
  ]);

  autoTable(doc, {
    startY: 72,
    head: [['Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Metode', 'Nominal']],
    body: txRows.length > 0 ? txRows : [['-', '-', '-', 'Belum ada transaksi pada periode ini', '-', 'Rp 0']],
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [5, 150, 105], textColor: 255 },
    columnStyles: { 5: { halign: 'right', fontStyle: 'bold' } },
  });

  const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 110;
  let startY2 = lastY + 10;
  if (startY2 > 240) {
    doc.addPage();
    startY2 = 18;
  }

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`Rekap Jadwal Booking (${activeBookings.length})`, 14, startY2);

  const bookingRows = activeBookings.map((b) => {
    const pay = getBookingPaymentSummary(b);
    return [
      b.invoiceNo,
      formatTanggalPendek(b.date),
      `${b.startTime}-${b.endTime}`,
      b.courtName,
      b.customerName,
      formatRupiah(b.grandTotal),
      `${formatRupiah(pay.totalPaid)} (${pay.methodSummaryLabel})`,
      b.status.toUpperCase(),
    ];
  });

  autoTable(doc, {
    startY: startY2 + 4,
    head: [['Nota', 'Tanggal', 'Jam', 'Lapangan', 'Penyewa', 'Total', 'Bayar', 'Status']],
    body: bookingRows.length > 0 ? bookingRows : [['-', '-', '-', '-', 'Belum ada booking', '-', '-', '-']],
    styles: { fontSize: 7.2, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255 },
    columnStyles: { 5: { halign: 'right' } },
  });

  const safeSlug = periodLabel.replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase();
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`${venue.name} • © 2026 by IbraDev`, 14, 290);
    doc.text(`Halaman ${p}/${pageCount}`, 196, 290, { align: 'right' });
  }
  const fileName = `Laporan_FutsalKita_${safeSlug}.pdf`;
  const blob = doc.output('blob');
  return saveAndShareFile(blob, fileName, 'application/pdf');
}

export async function exportBookingReceiptPdf(
  venue: VenueProfile,
  booking: Booking
): Promise<{ mode: 'native' | 'download'; message: string }> {
  const pay = getBookingPaymentSummary(booking);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 180] });

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(venue.name.toUpperCase(), 40, 12, { align: 'center' });
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  if (venue.address) doc.text(venue.address, 40, 17, { align: 'center' });
  if (venue.phone) doc.text(`WA: ${venue.phone}`, 40, 21, { align: 'center' });

  doc.line(6, 24, 74, 24);

  let y = 30;
  const row = (l: string, r: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.text(l, 6, y);
    doc.text(r, 74, y, { align: 'right' });
    y += 5.2;
  };

  doc.setFontSize(8);
  row('No. Nota', booking.invoiceNo, true);
  row('Tanggal', formatTanggalLengkap(booking.date));
  row('Lapangan', booking.courtName, true);
  row('Jam Main', `${booking.startTime} - ${booking.endTime}`);
  row('Penyewa', booking.customerName);

  doc.line(6, y, 74, y);
  y += 5;

  row(`Sewa (${booking.durationHours} jam)`, formatRupiah(booking.courtTotal));
  booking.addons.forEach((a) => {
    row(`${a.name} x${a.qty}`, formatRupiah(a.price * a.qty));
  });
  if (booking.discount > 0) {
    row('Diskon', `-${formatRupiah(booking.discount)}`);
  }

  doc.line(6, y, 74, y);
  y += 5.5;
  doc.setFontSize(9.5);
  row('TOTAL', formatRupiah(booking.grandTotal), true);
  doc.setFontSize(8);

  if (pay.isMixed) {
    row('Total Bayar', formatRupiah(pay.totalPaid), true);
    pay.usedMethods.forEach((m) => {
      row(`  • ${m}`, formatRupiah(pay.totalsByMethod[m]));
    });
  } else {
    row(`Bayar (${pay.methodSummaryLabel})`, formatRupiah(pay.totalPaid));
  }

  row('Sisa Bayar', formatRupiah(pay.remaining), true);
  row('Status', pay.remaining === 0 ? 'LUNAS' : 'DP / BELUM LUNAS', true);

  y += 4;
  doc.line(6, y, 74, y);
  y += 6;
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.text(venue.receiptFooter || 'Terima kasih telah bermain!', 40, y, { align: 'center', maxWidth: 66 });
  doc.text('© 2026 by IbraDev', 40, y + 12, { align: 'center' });

  const blob = doc.output('blob');
  return saveAndShareFile(blob, `Struk_${booking.invoiceNo}.pdf`, 'application/pdf');
}

export async function exportFinanceExcel(
  venue: VenueProfile,
  periodLabel: string,
  transactions: Transaction[],
  bookings: Booking[]
): Promise<{ mode: 'native' | 'download'; message: string }> {
  const wb = XLSX.utils.book_new();

  const income = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const summaryRows = [
    { Keterangan: 'Nama Venue', Nilai: venue.name },
    { Keterangan: 'Periode Laporan', Nilai: periodLabel },
    { Keterangan: 'Total Pemasukan', Nilai: income },
    { Keterangan: 'Total Pengeluaran', Nilai: expense },
    { Keterangan: 'Laba Bersih', Nilai: income - expense },
    { Keterangan: 'Jumlah Transaksi', Nilai: transactions.length },
    { Keterangan: 'Jumlah Booking Aktif', Nilai: bookings.filter((b) => b.status !== 'cancelled').length },
    { Keterangan: 'Sistem', Nilai: 'FutsalKita • © 2026 by IbraDev' },
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

  const txRows = transactions.map((t) => ({
    Tanggal: t.date,
    Jam: t.time,
    Jenis: t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
    Kategori: t.category,
    Keterangan: t.description,
    Metode: t.paymentMethod,
    Petugas: t.recordedBy || '-',
    NoNota: t.invoiceNo || '-',
    Nominal: t.type === 'income' ? t.amount : -t.amount,
  }));
  const wsTx = XLSX.utils.json_to_sheet(
    txRows.length > 0
      ? txRows
      : [{ Tanggal: '-', Jam: '-', Jenis: '-', Kategori: '-', Keterangan: 'Tidak ada data', Metode: '-', Petugas: '-', NoNota: '-', Nominal: 0 }]
  );
  XLSX.utils.book_append_sheet(wb, wsTx, 'Transaksi');

  const bookingRows = bookings.map((b) => {
    const pay = getBookingPaymentSummary(b);
    return {
      NoNota: b.invoiceNo,
      Tanggal: b.date,
      JamMulai: b.startTime,
      JamSelesai: b.endTime,
      DurasiJam: b.durationHours,
      Lapangan: b.courtName,
      Penyewa: b.customerName,
      WhatsApp: b.customerPhone,
      Member: b.isMemberBooking ? 'Ya' : 'Tidak',
      SewaLapangan: b.courtTotal,
      KantinTambahan: b.addonsTotal,
      Diskon: b.discount,
      TotalTagihan: b.grandTotal,
      BayarQRIS: pay.totalsByMethod.QRIS,
      BayarTunai: pay.totalsByMethod.Tunai,
      BayarTransfer: pay.totalsByMethod.Transfer,
      TotalDibayar: pay.totalPaid,
      SisaBayar: pay.remaining,
      MetodeBayar: pay.methodSummaryLabel,
      Status: b.status,
    };
  });
  const wsBookings = XLSX.utils.json_to_sheet(
    bookingRows.length > 0 ? bookingRows : [{ NoNota: '-', Tanggal: '-', Keterangan: 'Tidak ada data booking' }]
  );
  XLSX.utils.book_append_sheet(wb, wsBookings, 'Booking');

  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const safeSlug = periodLabel.replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase();
  return saveAndShareFile(
    blob,
    `Laporan_FutsalKita_${safeSlug}.xlsx`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
}

export function buildTransactionsCsvString(transactions: Transaction[]): string {
  const headers = ['Tanggal', 'Jam', 'Jenis', 'Kategori', 'Keterangan', 'Metode', 'Petugas', 'NoNota', 'Nominal'];
  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [
    headers.join(','),
    ...transactions.map((t) =>
      [
        t.date,
        t.time,
        t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        t.category,
        t.description,
        t.paymentMethod,
        t.recordedBy || '',
        t.invoiceNo || '',
        t.type === 'income' ? t.amount : -t.amount,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];
  return '\uFEFF' + lines.join('\r\n');
}

export async function exportFinanceCsv(
  periodLabel: string,
  transactions: Transaction[]
): Promise<{ mode: 'native' | 'download'; message: string }> {
  const csv = buildTransactionsCsvString(transactions);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const safeSlug = periodLabel.replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase();
  return saveAndShareFile(blob, `Transaksi_FutsalKita_${safeSlug}.csv`, 'text/csv');
}
