import { describe, expect, it } from 'vitest';
import type { Booking, Court, Transaction, VenueProfile } from '../../types';
import {
  calculateCourtPrice,
  checkRecurringConflicts,
  clampDiscount,
  computeEndTime,
  findBookingConflict,
  getAvailableHourlySlots,
  isSlotInPast,
  validateBookingWithinHours,
} from '../pricing';
import { getBookingPaymentSummary } from '../payments';
import {
  computeCrc16Ccitt,
  createSampleDemoQris,
  generateDynamicQris,
  parseQrisInfo,
} from '../qris';
import { validateBackupJson } from '../backup';
import { buildTransactionsCsvString } from '../exports';
import { buildBookingReceiptText, buildFinanceSummaryText } from '../whatsapp';

const sampleCourt: Court = {
  id: 'court_1',
  name: 'Lapangan 1',
  surface: 'Vinyl',
  regularPrice: 100000,
  primePrice: 150000,
  primeStartHour: 18,
  weekendPrice: 0,
  active: true,
  color: '#059669',
};

const sampleVenue: VenueProfile = {
  id: 'default',
  name: 'FutsalKita',
  tagline: 'Lapangan Futsal Modern',
  address: 'Jl. Merdeka No. 1',
  phone: '081234567890',
  openHour: 8,
  closeHour: 22,
  receiptFooter: 'Terima kasih!',
  theme: 'light',
  qrisStaticPayload: '',
  qrisMerchantName: 'FUTSALKITA',
  qrisMerchantCity: 'JAKARTA',
};

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'b1',
    invoiceNo: 'INV-20261215-001',
    courtId: 'court_1',
    courtName: 'Lapangan 1',
    customerName: 'Garuda FC',
    customerPhone: '08123456789',
    isMemberBooking: false,
    date: '2026-12-15',
    startTime: '17:00',
    endTime: '19:00',
    durationHours: 2,
    courtTotal: 250000,
    addons: [],
    addonsTotal: 0,
    discount: 0,
    grandTotal: 250000,
    paidAmount: 100000,
    paymentMethod: 'QRIS',
    payments: [
      {
        id: 'p1',
        date: '2026-12-15',
        time: '12:00',
        amount: 100000,
        method: 'QRIS',
        note: 'DP Sewa',
      },
    ],
    status: 'dp',
    notes: '',
    createdAt: '2026-12-15T10:00:00Z',
    updatedAt: '2026-12-15T10:00:00Z',
    ...overrides,
  };
}

describe('Perhitungan Tarif Lapangan (calculateCourtPrice)', () => {
  it('menghitung tarif jam reguler penuh', () => {
    const res = calculateCourtPrice(sampleCourt, '2026-12-15', '14:00', 2);
    expect(res.total).toBe(200000);
    expect(res.regularHours).toBe(2);
    expect(res.primeHours).toBe(0);
  });

  it('menghitung tarif lintas jam reguler ke malam (17:00-19:00)', () => {
    const res = calculateCourtPrice(sampleCourt, '2026-12-15', '17:00', 2);
    expect(res.regularHours).toBe(1);
    expect(res.primeHours).toBe(1);
    expect(res.total).toBe(250000);
  });

  it('mendukung durasi pecahan 1.5 jam lintas tarif (17:30-19:00)', () => {
    const res = calculateCourtPrice(sampleCourt, '2026-12-15', '17:30', 1.5);
    expect(res.regularHours).toBe(0.5);
    expect(res.primeHours).toBe(1);
    expect(res.total).toBe(200000);
    expect(computeEndTime('17:30', 1.5)).toBe('19:00');
  });

  it('menerapkan tarif weekend khusus jika diatur pada hari Sabtu/Minggu', () => {
    const weekendCourt: Court = { ...sampleCourt, weekendPrice: 175000 };
    const res = calculateCourtPrice(weekendCourt, '2026-12-19', '10:00', 2);
    expect(res.isWeekendApplied).toBe(true);
    expect(res.total).toBe(350000);
  });

  it('membatasi diskon agar tidak pernah melebihi subtotal', () => {
    expect(clampDiscount(200000, 38000, 500000)).toBe(238000);
    expect(clampDiscount(200000, 0, -5000)).toBe(0);
  });
});

describe('Validasi Jam Lewat Real-Time & Anti-Bentrok', () => {
  const fixedNow = new Date(2026, 11, 15, 19, 30); // 2026-12-15 19:30

  it('memblokir tanggal lampau dan jam hari ini yang sudah lewat real-time', () => {
    expect(isSlotInPast('2026-12-14', '21:00', fixedNow)).toBe(true);
    expect(isSlotInPast('2026-12-15', '19:00', fixedNow)).toBe(true);
    expect(isSlotInPast('2026-12-15', '19:30', fixedNow)).toBe(true);
    expect(isSlotInPast('2026-12-15', '20:00', fixedNow)).toBe(false);
    expect(isSlotInPast('2026-12-16', '08:00', fixedNow)).toBe(false);
  });

  it('mengecualikan jam yang sudah lewat pada daftar slot kosong hari ini', () => {
    const existing = [
      makeBooking({ id: 'b1', date: '2026-12-15', startTime: '20:00', endTime: '21:00', status: 'lunas' }),
    ];
    const free = getAvailableHourlySlots(existing, 'court_1', '2026-12-15', 17, 23, true, fixedNow);
    expect(free).toEqual(['21:00-22:00', '22:00-23:00']);
  });

  const existing = [
    makeBooking({ id: 'b1', date: '2026-12-15', startTime: '16:00', endTime: '18:00', status: 'lunas' }),
    makeBooking({ id: 'b2', date: '2026-12-15', startTime: '19:00', endTime: '20:00', status: 'cancelled' }),
    makeBooking({ id: 'b3', date: '2026-12-22', startTime: '18:00', endTime: '20:00', status: 'dp' }),
  ];

  it('mendeteksi overlap & mengizinkan jadwal bersebelahan persis', () => {
    expect(findBookingConflict(existing, 'court_1', '2026-12-15', '17:00', '19:00')?.id).toBe('b1');
    expect(findBookingConflict(existing, 'court_1', '2026-12-15', '18:00', '20:00')).toBeNull();
  });

  it('mendeteksi bentrok pada minggu ke-2 booking rutin member', () => {
    const checks = checkRecurringConflicts(existing, 'court_1', '2026-12-15', '18:00', '20:00', 3);
    expect(checks[0].conflict).toBeNull();
    expect(checks[1].conflict?.id).toBe('b3');
    expect(checks[2].conflict).toBeNull();
  });

  it('memblokir durasi booking yang melewati jam tutup venue', () => {
    expect(validateBookingWithinHours('22:00', 2, 7, 23).valid).toBe(false);
    expect(validateBookingWithinHours('21:00', 2, 7, 23).valid).toBe(true);
  });
});

describe('Multi-Pembayaran (Campuran QRIS + Tunai) & Struk', () => {
  it('menyimpan & menampilkan kedua metode QRIS dan Tunai tanpa saling menimpa', () => {
    const mixedBooking = makeBooking({
      courtTotal: 300000,
      addons: [
        {
          productId: 'prod_2',
          name: 'Air Mineral 1 Dus',
          category: 'Minuman',
          price: 38000,
          qty: 1,
        },
      ],
      addonsTotal: 38000,
      grandTotal: 338000,
      paidAmount: 338000,
      paymentMethod: 'Tunai',
      status: 'lunas',
      payments: [
        {
          id: 'p_qris',
          date: '2026-12-15',
          time: '14:00',
          amount: 300000,
          method: 'QRIS',
          note: 'Lunas Sewa Lapangan',
        },
        {
          id: 'p_cash',
          date: '2026-12-15',
          time: '15:10',
          amount: 38000,
          method: 'Tunai',
          note: 'Tambahan Kantin: Air Mineral 1 Dus x1',
        },
      ],
    });

    const pay = getBookingPaymentSummary(mixedBooking);
    expect(pay.isMixed).toBe(true);
    expect(pay.totalsByMethod.QRIS).toBe(300000);
    expect(pay.totalsByMethod.Tunai).toBe(38000);
    expect(pay.totalPaid).toBe(338000);
    expect(pay.remaining).toBe(0);
    expect(pay.methodSummaryLabel).toBe('Campuran (QRIS + Tunai)');

    const receiptText = buildBookingReceiptText(sampleVenue, mixedBooking);
    expect(receiptText).toContain('FUTSALKITA');
    expect(receiptText).toContain('QRIS : Rp 300.000');
    expect(receiptText).toContain('Tunai : Rp 38.000');
    expect(receiptText).toContain('Campuran (QRIS + Tunai)');
  });

  it('mendeteksi kelebihan bayar (overpaid) jika harga turun setelah reschedule', () => {
    const overpaidBooking = makeBooking({
      courtTotal: 200000,
      grandTotal: 200000,
      paidAmount: 300000,
      payments: [
        { id: 'p1', date: '2026-12-15', time: '10:00', amount: 300000, method: 'QRIS', note: 'Lunas Malam' },
      ],
    });
    const pay = getBookingPaymentSummary(overpaidBooking);
    expect(pay.overpaid).toBe(100000);
    expect(pay.remaining).toBe(0);
  });
});

describe('Backup Validation, CSV & Generator QRIS Dinamis', () => {
  it('memvalidasi JSON backup FutsalKita & format lama LapangKuFutsal', () => {
    expect(validateBackupJson('{"foo":"bar"}').valid).toBe(false);
    const goodJson = JSON.stringify({
      app: 'FutsalKita',
      version: 3,
      exportedAt: '2026-12-15T12:00:00Z',
      data: {
        venue: sampleVenue,
        courts: [sampleCourt],
        customers: [],
        products: [],
        bookings: [makeBooking()],
        transactions: [],
        activityLogs: [],
      },
    });
    const good = validateBackupJson(goodJson);
    expect(good.valid).toBe(true);
    expect(good.summary?.venueName).toBe('FutsalKita');
  });

  it('menghasilkan CSV ber-BOM UTF-8 yang bersih untuk Excel', () => {
    const txs: Transaction[] = [
      {
        id: 't1',
        date: '2026-12-15',
        time: '19:00',
        type: 'income',
        category: 'Sewa Lapangan',
        description: 'Sewa Lapangan 1, Tim "Garuda"',
        amount: 150000,
        paymentMethod: 'QRIS',
        recordedBy: 'Budi',
        createdAt: '2026-12-15T19:00:00Z',
      },
    ];
    const csv = buildTransactionsCsvString(txs);
    expect(csv.startsWith('\uFEFFTanggal,Jam,Jenis')).toBe(true);
    expect(csv).toContain('"Sewa Lapangan 1, Tim ""Garuda"""');

    const finText = buildFinanceSummaryText(sampleVenue, 'Hari Ini', txs, [makeBooking()]);
    expect(finText).toContain('LABA BERSIH');
  });

  it('menghitung CRC16-CCITT & mengonversi QRIS statis ke dinamis sesuai nominal', () => {
    expect(computeCrc16Ccitt('123456789')).toBe('29B1');
    const staticQris = createSampleDemoQris('FUTSALKITA', 'BANDUNG');
    const dyn = generateDynamicQris(staticQris, 175000);
    const parsed = parseQrisInfo(dyn);
    expect(parsed.valid).toBe(true);
    expect(parsed.crcValid).toBe(true);
    expect(parsed.isDynamic).toBe(true);
    expect(parsed.existingAmount).toBe(175000);
  });
});
