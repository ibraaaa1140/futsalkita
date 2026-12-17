import Dexie, { type Table } from 'dexie';
import type {
  ActivityLog,
  AppUser,
  Booking,
  Court,
  Customer,
  Product,
  Transaction,
  VenueProfile,
} from '../types';

const PRODUCTION_CLEANUP_KEY = 'futsalkita_prod_v4_cleaned';

class FutsalKitaDB extends Dexie {
  venue!: Table<VenueProfile, string>;
  users!: Table<AppUser, string>;
  courts!: Table<Court, string>;
  customers!: Table<Customer, string>;
  products!: Table<Product, string>;
  bookings!: Table<Booking, string>;
  transactions!: Table<Transaction, string>;
  activityLogs!: Table<ActivityLog, string>;

  constructor() {
    super('LapangKuFutsalDB');
    this.version(1).stores({
      venue: 'id',
      courts: 'id, name, active',
      customers: 'id, name, phone, isMember',
      products: 'id, name, category, active',
      bookings: 'id, invoiceNo, courtId, date, status, customerId, recurringGroupId',
      transactions: 'id, date, type, category, bookingId',
      matches: 'id, date, bookingId',
    });
    this.version(2).stores({
      venue: 'id',
      users: 'id, username, role, active, customerId',
      courts: 'id, name, active',
      customers: 'id, name, phone, isMember',
      products: 'id, name, category, active',
      bookings: 'id, invoiceNo, courtId, date, status, customerId, recurringGroupId',
      transactions: 'id, date, type, category, bookingId',
      matches: 'id, date, bookingId',
    });
    this.version(3).stores({
      venue: 'id',
      users: 'id, username, role, active, customerId',
      courts: 'id, name, active',
      customers: 'id, name, phone, isMember',
      products: 'id, name, category, active',
      bookings: 'id, invoiceNo, courtId, date, status, customerId, recurringGroupId',
      transactions: 'id, date, type, category, bookingId',
      activityLogs: 'id, date, category, actorRole, actorId',
    });
    this.version(4).stores({
      venue: 'id',
      users: 'id, username, role, active, customerId',
      courts: 'id, name, active',
      customers: 'id, name, phone, isMember',
      products: 'id, name, category, active',
      bookings: 'id, invoiceNo, courtId, date, status, customerId, recurringGroupId',
      transactions: 'id, date, type, category, bookingId',
      activityLogs: 'id, date, category, actorRole, actorId',
    });
  }
}

export const db = new FutsalKitaDB();

export const DEFAULT_VENUE: VenueProfile = {
  id: 'default',
  name: 'FutsalKita',
  tagline: 'Booking jadwal lapangan futsal, kasir kantin, dan pembayaran QRIS langsung dari satu portal.',
  address: 'Alamat Lapangan Futsal Anda',
  phone: '',
  openHour: 7,
  closeHour: 23,
  receiptFooter: 'Terima kasih telah bermain di FutsalKita! Mohon hadir 10 menit sebelum jadwal dimulai.',
  theme: 'light',
  logoDataUrl: '',
  heroImageDataUrl: '',
  qrisStaticPayload: '',
  qrisMerchantName: '',
  qrisMerchantCity: '',
};

/**
 * Hanya 1 akun admin Owner bawaan untuk akses awal pertama kali.
 * Owner dapat langsung mengubah username/password serta menambahkan akun Kasir di menu Kelola.
 */
export const DEFAULT_USERS: AppUser[] = [
  {
    id: 'user_owner',
    username: 'owner',
    password: 'owner123',
    name: 'Owner FutsalKita',
    phone: '',
    role: 'owner',
    active: true,
    createdAt: new Date().toISOString(),
  },
];

/**
 * 2 lapangan standar siap pakai (nama, tarif, dan foto dapat diubah Owner kapan saja di menu Kelola)
 */
export const DEFAULT_COURTS: Court[] = [
  {
    id: 'court_1',
    name: 'Lapangan 1',
    surface: 'Vinyl',
    regularPrice: 100000,
    primePrice: 150000,
    primeStartHour: 18,
    weekendPrice: 0,
    active: true,
    color: '#059669',
    imageDataUrl: '',
  },
  {
    id: 'court_2',
    name: 'Lapangan 2',
    surface: 'Rumput Sintetis',
    regularPrice: 90000,
    primePrice: 135000,
    primeStartHour: 18,
    weekendPrice: 0,
    active: true,
    color: '#0284c7',
    imageDataUrl: '',
  },
];

export async function ensureInitialized(): Promise<void> {
  const existingVenue = await db.venue.get('default');

  // Instalasi baru / produksi bersih: 0 data contoh, 0 user contoh, hanya 1 akun Owner + 2 lapangan standar
  if (!existingVenue) {
    await db.transaction(
      'rw',
      [db.venue, db.users, db.courts],
      async () => {
        await db.venue.put(DEFAULT_VENUE);
        await db.users.bulkPut(DEFAULT_USERS);
        await db.courts.bulkPut(DEFAULT_COURTS);
      }
    );
    localStorage.setItem(PRODUCTION_CLEANUP_KEY, '1');
    return;
  }

  // Migrasi satu kali untuk membersihkan sisa data contoh lama di browser saat upgrade ke versi launching
  if (!localStorage.getItem(PRODUCTION_CLEANUP_KEY)) {
    const demoBookingIds = ['book_demo_1', 'book_demo_2', 'book_demo_3'];
    const demoTxIds = ['tx_demo_1', 'tx_demo_2', 'tx_demo_3', 'tx_demo_4', 'tx_demo_5', 'tx_demo_6'];
    const demoCustIds = ['cust_1', 'cust_2', 'cust_3'];
    const demoUserIds = ['user_kasir', 'user_pelanggan'];
    const demoLogIds = ['log_1', 'log_2', 'log_3', 'log_4', 'log_init_1'];
    const demoProdIds = ['prod_1', 'prod_2', 'prod_3', 'prod_4', 'prod_5', 'prod_6', 'prod_7'];

    await db.transaction(
      'rw',
      [db.venue, db.users, db.customers, db.products, db.bookings, db.transactions, db.activityLogs],
      async () => {
        await db.bookings.bulkDelete(demoBookingIds);
        await db.transactions.bulkDelete(demoTxIds);
        await db.customers.bulkDelete(demoCustIds);
        await db.users.bulkDelete(demoUserIds);
        await db.activityLogs.bulkDelete(demoLogIds);
        await db.products.bulkDelete(demoProdIds);

        // Hapus QRIS demo jika sebelumnya masih memakai QRIS contoh
        const vAny = existingVenue as VenueProfile & { qrisIsDemo?: boolean };
        const clearQris =
          Boolean(vAny.qrisIsDemo) ||
          (existingVenue.qrisStaticPayload || '').includes('ID1026000000001');

        const isOldDefaultName =
          existingVenue.name === 'LapangKu Futsal' || existingVenue.name === 'Arena Futsal Jaya';

        await db.venue.put({
          ...DEFAULT_VENUE,
          ...existingVenue,
          name: isOldDefaultName ? 'FutsalKita' : existingVenue.name,
          qrisStaticPayload: clearQris ? '' : existingVenue.qrisStaticPayload || '',
          qrisMerchantName: clearQris ? '' : existingVenue.qrisMerchantName || '',
          qrisMerchantCity: clearQris ? '' : existingVenue.qrisMerchantCity || '',
        });

        // Pastikan tetap ada minimal 1 akun owner aktif
        const owners = (await db.users.toArray()).filter((u) => u.role === 'owner' && u.active);
        if (owners.length === 0) {
          await db.users.put(DEFAULT_USERS[0]);
        }
      }
    );

    // Pastikan sesi tidak terjebak di user contoh yang sudah dihapus
    const activeUid = localStorage.getItem('futsalkita_active_user_id');
    if (activeUid === 'user_kasir' || activeUid === 'user_pelanggan') {
      localStorage.removeItem('futsalkita_active_user_id');
    }

    localStorage.setItem(PRODUCTION_CLEANUP_KEY, '1');
  }

  // Perbarui tagline default lama agar bebas tanda baca em dash pada browser lama
  const latestVenue = await db.venue.get('default');
  if (
    latestVenue &&
    latestVenue.tagline === 'Arena Futsal Modern \u2014 Booking Lapangan & Pembayaran QRIS Otomatis'
  ) {
    await db.venue.put({ ...latestVenue, tagline: DEFAULT_VENUE.tagline });
  }
}
