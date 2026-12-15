export type SurfaceType = 'Vinyl' | 'Rumput Sintetis' | 'Interlock' | 'Semen';

export type ProductCategory = 'Minuman' | 'Makanan' | 'Sewa Perlengkapan' | 'Lainnya';

export type PaymentMethod = 'Tunai' | 'QRIS' | 'Transfer';

export type BookingStatus = 'dp' | 'lunas' | 'playing' | 'completed' | 'cancelled';

export type TransactionType = 'income' | 'expense';

export type IncomeCategory = 'Sewa Lapangan' | 'Kantin & Perlengkapan' | 'Pemasukan Lainnya';

export type ExpenseCategory =
  | 'Listrik & Air'
  | 'Gaji Karyawan'
  | 'Perawatan Lapangan'
  | 'Stok Kantin'
  | 'Perlengkapan & Bola'
  | 'Kebersihan'
  | 'Refund Pelanggan'
  | 'Operasional Lainnya';

export type TransactionCategory = IncomeCategory | ExpenseCategory;

export type UserRole = 'owner' | 'kasir' | 'pelanggan';

export type TabKey =
  | 'beranda'
  | 'jadwal'
  | 'kasir'
  | 'pesanan'
  | 'timer'
  | 'keuangan'
  | 'aktivitas'
  | 'member'
  | 'kelola'
  | 'profil';

export type ActivityCategory = 'auth' | 'booking' | 'payment' | 'pos' | 'timer' | 'settings';

export interface ActivityLog {
  id: string;
  timestamp: string;
  date: string;
  time: string;
  actorId?: string;
  actorName: string;
  actorRole: UserRole;
  category: ActivityCategory;
  action: string;
  details: string;
}

export interface AppUser {
  id: string;
  username: string;
  password: string;
  name: string;
  phone: string;
  role: UserRole;
  customerId?: string;
  active: boolean;
  createdAt: string;
}

export interface VenueProfile {
  id: string;
  name: string;
  tagline: string;
  address: string;
  phone: string;
  openHour: number;
  closeHour: number;
  receiptFooter: string;
  theme: 'light' | 'dark';
  logoDataUrl?: string;
  heroImageDataUrl?: string;
  qrisStaticPayload: string;
  qrisMerchantName: string;
  qrisMerchantCity: string;
  qrisUploadedAt?: string;
}

export interface Court {
  id: string;
  name: string;
  surface: SurfaceType;
  regularPrice: number;
  primePrice: number;
  primeStartHour: number;
  weekendPrice: number;
  active: boolean;
  color: string;
  imageDataUrl?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  isMember: boolean;
  notes: string;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  stock: number | null;
  active: boolean;
}

export interface BookingAddonItem {
  productId: string;
  name: string;
  category: ProductCategory;
  price: number;
  qty: number;
}

export interface BookingPaymentRecord {
  id: string;
  date: string;
  time: string;
  amount: number;
  method: PaymentMethod;
  note: string;
  recordedBy?: string;
  recordedById?: string;
}

export interface Booking {
  id: string;
  invoiceNo: string;
  courtId: string;
  courtName: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  isMemberBooking: boolean;
  recurringGroupId?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationHours: number;
  courtTotal: number;
  addons: BookingAddonItem[];
  addonsTotal: number;
  discount: number;
  grandTotal: number;
  paidAmount: number;
  paymentMethod: PaymentMethod; // metode terakhir (untuk kompatibilitas)
  payments: BookingPaymentRecord[]; // riwayat semua pembayaran (QRIS + Tunai + Transfer)
  status: BookingStatus;
  notes: string;
  qrisPendingVerification?: boolean;
  qrisPendingAmount?: number;
  qrisSubmittedAt?: string;
  bookedByRole?: UserRole;
  bookedByName?: string;
  refundAmount?: number;
  cancelReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  date: string;
  time: string;
  type: TransactionType;
  category: TransactionCategory;
  description: string;
  amount: number;
  paymentMethod: PaymentMethod;
  bookingId?: string;
  invoiceNo?: string;
  items?: BookingAddonItem[];
  recordedBy?: string;
  recordedById?: string;
  createdAt: string;
}

export interface CourtTimerState {
  courtId: string;
  courtName: string;
  linkedBookingId?: string;
  label: string;
  durationMinutes: number;
  remainingSeconds: number;
  endsAtEpoch: number | null; // Wall-clock end time agar tidak meleset saat background
  running: boolean;
  alarmRinging: boolean;
  soundEnabled: boolean;
}

export interface PendingPublicSlot {
  courtId: string;
  date: string;
  startTime: string;
}

export interface BackupPayload {
  app: 'FutsalKita' | 'LapangKuFutsal';
  version: 1 | 2 | 3;
  exportedAt: string;
  data: {
    venue: VenueProfile;
    users?: AppUser[];
    courts: Court[];
    customers: Customer[];
    products: Product[];
    bookings: Booking[];
    transactions: Transaction[];
    activityLogs?: ActivityLog[];
  };
}
