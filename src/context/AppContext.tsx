import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { db, DEFAULT_USERS, DEFAULT_VENUE, ensureInitialized } from '../db/database';
import type {
  ActivityCategory,
  ActivityLog,
  AppUser,
  BackupPayload,
  Booking,
  BookingAddonItem,
  BookingPaymentRecord,
  BookingStatus,
  Court,
  CourtTimerState,
  Customer,
  PaymentMethod,
  PendingPublicSlot,
  Product,
  TabKey,
  Transaction,
  TransactionCategory,
  TransactionType,
  UserRole,
  VenueProfile,
} from '../types';
import {
  addDays,
  formatRupiah,
  generateId,
  generateInvoiceNo,
  getCurrentTimeStr,
  getTodayDateStr,
  timeToMinutes,
} from '../utils/formatters';
import {
  calculateAddonsTotal,
  calculateCourtPrice,
  calculateGrandTotal,
  clampDiscount,
  computeEndTime,
  findBookingConflict,
  isSlotInPast,
  validateBookingWithinHours,
} from '../utils/pricing';
import { getBookingPaymentSummary } from '../utils/payments';
import { setKeepScreenOn } from '../utils/nativeBridge';
import { playSoftTickBeep, playTimeUpAlarm } from '../utils/sound';

const SESSION_KEY = 'futsalkita_active_user_id';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export interface CreateBookingInput {
  courtId: string;
  date: string;
  startTime: string;
  durationHours: number;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  isMemberBooking: boolean;
  addons: BookingAddonItem[];
  discount: number;
  paidAmount: number;
  paymentMethod: PaymentMethod;
  notes: string;
  recurringWeeks?: number;
  deferQrisVerification?: boolean;
  plannedQrisAmount?: number;
}

export interface RescheduleInput {
  bookingId: string;
  courtId: string;
  date: string;
  startTime: string;
  durationHours: number;
}

interface AppContextValue {
  ready: boolean;
  currentUser: AppUser | null;
  users: AppUser[];
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
  venue: VenueProfile;
  courts: Court[];
  customers: Customer[];
  products: Product[];
  bookings: Booking[];
  transactions: Transaction[];
  activityLogs: ActivityLog[];
  courtTimers: Record<string, CourtTimerState>;
  pendingPublicSlot: PendingPublicSlot | null;
  setPendingPublicSlot: (slot: PendingPublicSlot | null) => void;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;

  // Auth
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  registerCustomer: (input: {
    name: string;
    phone: string;
    username: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  saveUser: (user: AppUser) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;

  // Court Timers
  startCourtTimer: (courtId: string) => void;
  pauseCourtTimer: (courtId: string) => void;
  resetCourtTimer: (courtId: string) => void;
  setCourtTimerDuration: (courtId: string, minutes: number, label?: string) => void;
  addCourtTimerMinutes: (courtId: string, extraMinutes: number) => void;
  toggleCourtTimerSound: (courtId: string) => void;
  stopCourtAlarm: (courtId: string) => void;
  stopAllAlarms: () => void;
  launchTimerFromBooking: (booking: Booking) => void;

  // Operational CRUD (Kasir & Pelanggan; Owner is Read-Only Monitoring)
  refreshAll: () => Promise<void>;
  saveVenueProfile: (profile: VenueProfile) => Promise<void>;
  toggleTheme: () => Promise<void>;
  saveCourt: (court: Court) => Promise<void>;
  deleteCourt: (id: string) => Promise<void>;
  saveProduct: (product: Product) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  saveCustomer: (customer: Customer) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  createBooking: (input: CreateBookingInput) => Promise<{ ok: boolean; error?: string; created?: Booking[] }>;
  rescheduleBooking: (input: RescheduleInput) => Promise<{ ok: boolean; error?: string }>;
  recordBookingPayment: (bookingId: string, amount: number, method: PaymentMethod, note?: string) => Promise<void>;
  refundOverpayment: (bookingId: string, method: PaymentMethod) => Promise<void>;
  submitCustomerQrisPayment: (bookingId: string, amount: number) => Promise<void>;
  verifyBookingQrisPayment: (bookingId: string, approve: boolean) => Promise<void>;
  addAddonsToBooking: (
    bookingId: string,
    newItems: BookingAddonItem[],
    payNow: boolean,
    method: PaymentMethod
  ) => Promise<void>;
  updateBookingStatus: (bookingId: string, status: BookingStatus) => Promise<void>;
  cancelBookingWithOption: (
    bookingId: string,
    mode: 'forfeit' | 'refund',
    refundMethod?: PaymentMethod,
    reason?: string
  ) => Promise<void>;
  createWalkInSale: (items: BookingAddonItem[], method: PaymentMethod, note?: string) => Promise<Transaction>;
  addManualTransaction: (input: {
    date: string;
    type: TransactionType;
    category: TransactionCategory;
    description: string;
    amount: number;
    paymentMethod: PaymentMethod;
  }) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  buildBackupPayload: () => Promise<BackupPayload>;
  restoreFromBackup: (payload: BackupPayload) => Promise<void>;
  clearOperationalData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [activeTab, setActiveTab] = useState<TabKey>('beranda');
  const [venue, setVenue] = useState<VenueProfile>(DEFAULT_VENUE);
  const [courts, setCourts] = useState<Court[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [courtTimers, setCourtTimers] = useState<Record<string, CourtTimerState>>({});
  const [pendingPublicSlot, setPendingPublicSlot] = useState<PendingPublicSlot | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const tickRef = useRef<number | null>(null);
  const alarmIntervalRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = generateId('toast');
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  const writeActivity = useCallback(
    async (
      category: ActivityCategory,
      action: string,
      details: string,
      actorOverride?: { id?: string; name: string; role: UserRole }
    ) => {
      const actor = actorOverride || (currentUser
        ? { id: currentUser.id, name: currentUser.name, role: currentUser.role }
        : { name: 'Sistem', role: 'kasir' as UserRole });
      const log: ActivityLog = {
        id: generateId('log'),
        timestamp: new Date().toISOString(),
        date: getTodayDateStr(),
        time: getCurrentTimeStr(),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        category,
        action,
        details,
      };
      await db.activityLogs.put(log);
    },
    [currentUser]
  );

  const refreshAll = useCallback(async () => {
    const [v, us, co, cu, pr, bo, tx, logs] = await Promise.all([
      db.venue.get('default'),
      db.users.toArray(),
      db.courts.toArray(),
      db.customers.toArray(),
      db.products.toArray(),
      db.bookings.toArray(),
      db.transactions.toArray(),
      db.activityLogs.toArray(),
    ]);

    const resolvedVenue = v || DEFAULT_VENUE;
    const sortedCourts = co.sort((a, b) => a.name.localeCompare(b.name));
    setVenue(resolvedVenue);
    setUsers(us.sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name)));
    setCourts(sortedCourts);
    setCustomers(cu.sort((a, b) => a.name.localeCompare(b.name)));
    setProducts(pr.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)));
    setBookings(bo.sort((a, b) => (b.date + b.startTime).localeCompare(a.date + a.startTime)));
    setTransactions(
      tx.sort((a, b) => (b.date + b.time + b.createdAt).localeCompare(a.date + a.time + a.createdAt))
    );
    setActivityLogs(logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 200));

    // Pastikan setiap lapangan aktif punya state timer sendiri
    setCourtTimers((prev) => {
      const next: Record<string, CourtTimerState> = {};
      sortedCourts
        .filter((c) => c.active)
        .forEach((c) => {
          if (prev[c.id]) {
            next[c.id] = { ...prev[c.id], courtName: c.name };
          } else {
            next[c.id] = {
              courtId: c.id,
              courtName: c.name,
              label: 'Sesi Bebas',
              durationMinutes: 60,
              remainingSeconds: 60 * 60,
              endsAtEpoch: null,
              running: false,
              alarmRinging: false,
              soundEnabled: true,
            };
          }
        });
      return next;
    });

    const savedUid = localStorage.getItem(SESSION_KEY);
    if (savedUid) {
      const found = us.find((u) => u.id === savedUid && u.active);
      setCurrentUser(found || null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      await ensureInitialized();
      await refreshAll();
      setReady(true);
    })();
  }, [refreshAll]);

  useEffect(() => {
    const root = document.documentElement;
    if (venue.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [venue.theme]);

  // === WALL-CLOCK ACCURATE MULTI-COURT TIMER ENGINE ===
  const anyTimerRunning = Object.values(courtTimers).some((t) => t.running);
  const anyAlarmRinging = Object.values(courtTimers).some((t) => t.alarmRinging);

  useEffect(() => {
    setKeepScreenOn(anyTimerRunning || anyAlarmRinging);
  }, [anyTimerRunning, anyAlarmRinging]);

  useEffect(() => {
    if (!anyTimerRunning) {
      if (tickRef.current) {
        clearInterval(tickRef.current);
        tickRef.current = null;
      }
      return;
    }

    tickRef.current = window.setInterval(() => {
      const now = Date.now();
      setCourtTimers((prev) => {
        let changed = false;
        const next: Record<string, CourtTimerState> = { ...prev };
        for (const id of Object.keys(prev)) {
          const t = prev[id];
          if (!t.running || !t.endsAtEpoch) continue;
          const rem = Math.max(0, Math.ceil((t.endsAtEpoch - now) / 1000));
          if (rem !== t.remainingSeconds) {
            changed = true;
            if (rem <= 0) {
              if (t.soundEnabled) playTimeUpAlarm();
              showToast(`⏰ WAKTU HABIS! ${t.courtName} (${t.label})`, 'error');
              next[id] = {
                ...t,
                remainingSeconds: 0,
                endsAtEpoch: null,
                running: false,
                alarmRinging: true,
              };
            } else {
              next[id] = { ...t, remainingSeconds: rem };
            }
          }
        }
        return changed ? next : prev;
      });
    }, 500);

    return () => {
      if (tickRef.current) {
        clearInterval(tickRef.current);
        tickRef.current = null;
      }
    };
  }, [anyTimerRunning, showToast]);

  // Repeat alarm beep setiap 3.5 detik sampai dimatikan kasir
  useEffect(() => {
    if (!anyAlarmRinging) {
      if (alarmIntervalRef.current) {
        clearInterval(alarmIntervalRef.current);
        alarmIntervalRef.current = null;
      }
      return;
    }

    alarmIntervalRef.current = window.setInterval(() => {
      setCourtTimers((curr) => {
        const shouldSound = Object.values(curr).some((t) => t.alarmRinging && t.soundEnabled);
        if (shouldSound) playTimeUpAlarm();
        return curr;
      });
    }, 3500);

    return () => {
      if (alarmIntervalRef.current) {
        clearInterval(alarmIntervalRef.current);
        alarmIntervalRef.current = null;
      }
    };
  }, [anyAlarmRinging]);

  const startCourtTimer = useCallback(
    (courtId: string) => {
      setCourtTimers((prev) => {
        const t = prev[courtId];
        if (!t) return prev;
        const baseSec = t.remainingSeconds > 0 ? t.remainingSeconds : t.durationMinutes * 60;
        if (t.soundEnabled) playSoftTickBeep();
        return {
          ...prev,
          [courtId]: {
            ...t,
            remainingSeconds: baseSec,
            endsAtEpoch: Date.now() + baseSec * 1000,
            running: true,
            alarmRinging: false,
          },
        };
      });
      const c = courts.find((x) => x.id === courtId);
      if (c && currentUser?.role !== 'owner') {
        writeActivity('timer', `Mulai Timer ${c.name}`, `Timer lapangan dijalankan.`).then(refreshAll);
      }
    },
    [courts, currentUser?.role, writeActivity, refreshAll]
  );

  const pauseCourtTimer = useCallback((courtId: string) => {
    setCourtTimers((prev) => {
      const t = prev[courtId];
      if (!t || !t.running) return prev;
      const rem = t.endsAtEpoch
        ? Math.max(0, Math.ceil((t.endsAtEpoch - Date.now()) / 1000))
        : t.remainingSeconds;
      return {
        ...prev,
        [courtId]: { ...t, remainingSeconds: rem, endsAtEpoch: null, running: false },
      };
    });
  }, []);

  const resetCourtTimer = useCallback((courtId: string) => {
    setCourtTimers((prev) => {
      const t = prev[courtId];
      if (!t) return prev;
      return {
        ...prev,
        [courtId]: {
          ...t,
          remainingSeconds: t.durationMinutes * 60,
          endsAtEpoch: null,
          running: false,
          alarmRinging: false,
        },
      };
    });
  }, []);

  const setCourtTimerDuration = useCallback((courtId: string, minutes: number, label?: string) => {
    const safeMin = Math.max(1, Math.min(240, Math.round(minutes)));
    setCourtTimers((prev) => {
      const t = prev[courtId];
      if (!t) return prev;
      return {
        ...prev,
        [courtId]: {
          ...t,
          durationMinutes: safeMin,
          remainingSeconds: safeMin * 60,
          endsAtEpoch: null,
          running: false,
          alarmRinging: false,
          label: label !== undefined ? label : t.label,
        },
      };
    });
  }, []);

  const addCourtTimerMinutes = useCallback((courtId: string, extraMinutes: number) => {
    const deltaSec = Math.round(extraMinutes * 60);
    setCourtTimers((prev) => {
      const t = prev[courtId];
      if (!t) return prev;
      const nextRem = Math.max(0, t.remainingSeconds + deltaSec);
      return {
        ...prev,
        [courtId]: {
          ...t,
          remainingSeconds: nextRem,
          endsAtEpoch: t.running ? Date.now() + nextRem * 1000 : null,
          alarmRinging: false,
        },
      };
    });
  }, []);

  const toggleCourtTimerSound = useCallback((courtId: string) => {
    setCourtTimers((prev) => {
      const t = prev[courtId];
      if (!t) return prev;
      return { ...prev, [courtId]: { ...t, soundEnabled: !t.soundEnabled } };
    });
  }, []);

  const stopCourtAlarm = useCallback((courtId: string) => {
    setCourtTimers((prev) => {
      const t = prev[courtId];
      if (!t) return prev;
      return { ...prev, [courtId]: { ...t, alarmRinging: false } };
    });
  }, []);

  const stopAllAlarms = useCallback(() => {
    setCourtTimers((prev) => {
      const next: Record<string, CourtTimerState> = {};
      Object.entries(prev).forEach(([k, v]) => {
        next[k] = { ...v, alarmRinging: false };
      });
      return next;
    });
  }, []);

  const launchTimerFromBooking = useCallback(
    (booking: Booking) => {
      const today = getTodayDateStr();
      let mins = Math.round(booking.durationHours * 60);
      if (booking.date === today) {
        const nowMin = timeToMinutes(getCurrentTimeStr());
        const endMin = timeToMinutes(booking.endTime);
        if (endMin > nowMin && endMin - nowMin < mins) {
          mins = endMin - nowMin;
        }
      }
      mins = Math.max(1, mins);
      setCourtTimers((prev) => ({
        ...prev,
        [booking.courtId]: {
          courtId: booking.courtId,
          courtName: booking.courtName,
          linkedBookingId: booking.id,
          label: `${booking.customerName} (${booking.startTime}–${booking.endTime})`,
          durationMinutes: mins,
          remainingSeconds: mins * 60,
          endsAtEpoch: Date.now() + mins * 60 * 1000,
          running: true,
          alarmRinging: false,
          soundEnabled: prev[booking.courtId]?.soundEnabled ?? true,
        },
      }));
      if (currentUser?.role !== 'owner') {
        writeActivity(
          'timer',
          `Mulai Timer ${booking.courtName}`,
          `Timer ${mins} menit untuk ${booking.customerName} (${booking.startTime}-${booking.endTime}).`
        ).then(refreshAll);
      }
      setActiveTab('timer');
      showToast(`Timer ${booking.courtName} (${mins} menit) dimulai!`);
    },
    [currentUser?.role, writeActivity, refreshAll, showToast]
  );

  // === HELPER STOK ===
  const adjustProductStock = useCallback(async (items: BookingAddonItem[], direction: -1 | 1) => {
    if (items.length === 0) return;
    for (const item of items) {
      const prod = await db.products.get(item.productId);
      if (prod && prod.stock !== null && prod.stock !== undefined) {
        await db.products.update(prod.id, {
          stock: Math.max(0, prod.stock + direction * item.qty),
        });
      }
    }
  }, []);

  // === AUTH ACTIONS ===
  const login = useCallback(
    async (username: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const allUsers = await db.users.toArray();
      const cleanUser = username.trim().toLowerCase();
      const found = allUsers.find(
        (u) =>
          u.active &&
          (u.username.toLowerCase() === cleanUser ||
            (u.phone && u.phone.replace(/\D/g, '') === cleanUser.replace(/\D/g, ''))) &&
          u.password === password
      );
      if (!found) {
        return { ok: false, error: 'Username / No. HP atau password salah, atau akun nonaktif.' };
      }
      localStorage.setItem(SESSION_KEY, found.id);
      setCurrentUser(found);
      await writeActivity('auth', 'Login ke Sistem', `${found.name} masuk sebagai ${found.role}.`, {
        id: found.id,
        name: found.name,
        role: found.role,
      });
      await refreshAll();
      setActiveTab(pendingPublicSlot && found.role !== 'owner' ? 'jadwal' : 'beranda');
      showToast(`Selamat datang, ${found.name}!`);
      return { ok: true };
    },
    [pendingPublicSlot, writeActivity, refreshAll, showToast]
  );

  const registerCustomer = useCallback(
    async (input: {
      name: string;
      phone: string;
      username: string;
      password: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      const cleanUsername = input.username.trim().toLowerCase();
      if (!input.name.trim() || !cleanUsername || input.password.length < 4) {
        return { ok: false, error: 'Nama, username, dan password (min. 4 karakter) wajib diisi.' };
      }
      const existing = await db.users.toArray();
      if (existing.some((u) => u.username.toLowerCase() === cleanUsername)) {
        return { ok: false, error: 'Username sudah digunakan. Pilih username lain.' };
      }

      const nowIso = new Date().toISOString();
      const custId = generateId('cust');
      const newCust: Customer = {
        id: custId,
        name: input.name.trim(),
        phone: input.phone.trim(),
        isMember: false,
        notes: 'Daftar mandiri lewat portal FutsalKita',
        createdAt: nowIso,
      };
      const newUser: AppUser = {
        id: generateId('user'),
        username: cleanUsername,
        password: input.password,
        name: input.name.trim(),
        phone: input.phone.trim(),
        role: 'pelanggan',
        customerId: custId,
        active: true,
        createdAt: nowIso,
      };

      await db.transaction('rw', [db.customers, db.users], async () => {
        await db.customers.put(newCust);
        await db.users.put(newUser);
      });
      await writeActivity(
        'auth',
        'Pendaftaran Pelanggan Baru',
        `${newUser.name} (${newUser.phone}) mendaftar akun baru.`,
        { id: newUser.id, name: newUser.name, role: 'pelanggan' }
      );
      await refreshAll();
      localStorage.setItem(SESSION_KEY, newUser.id);
      setCurrentUser(newUser);
      setActiveTab(pendingPublicSlot ? 'jadwal' : 'beranda');
      showToast(`Akun berhasil dibuat! Selamat datang, ${newUser.name}.`);
      return { ok: true };
    },
    [pendingPublicSlot, writeActivity, refreshAll, showToast]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setCurrentUser(null);
    setActiveTab('beranda');
    showToast('Anda telah keluar dari akun.', 'info');
  }, [showToast]);

  // Guard hak akses:
  // 1) Hanya Owner yang boleh mengubah pengaturan web (profil, logo, foto, QRIS, lapangan, akun user, backup)
  const requireOwnerAccess = useCallback((): boolean => {
    if (currentUser?.role !== 'owner') {
      showToast('Akses ditolak. Fitur ini hanya dapat diatur oleh Owner.', 'error');
      return false;
    }
    return true;
  }, [currentUser?.role, showToast]);

  // 2) Owner & Kasir boleh mengelola Stok Kantin & Data Pelanggan
  const requireStaffAccess = useCallback((): boolean => {
    if (currentUser?.role !== 'owner' && currentUser?.role !== 'kasir') {
      showToast('Akses ditolak.', 'error');
      return false;
    }
    return true;
  }, [currentUser?.role, showToast]);

  // 3) Transaksi operasional harian (booking, pembayaran, POS) dijalankan Kasir/Pelanggan; Owner memantau saja
  const guardOwnerReadOnly = useCallback((): boolean => {
    if (currentUser?.role === 'owner') {
      showToast('Di menu operasional ini Owner hanya memantau (Read-Only).', 'info');
      return true;
    }
    return false;
  }, [currentUser?.role, showToast]);

  const saveUser = useCallback(
    async (user: AppUser) => {
      if (!requireOwnerAccess()) return;
      await db.users.put(user);
      await writeActivity('settings', 'Simpan Akun User', `Akun "${user.name}" (${user.role}) diperbarui.`);
      await refreshAll();
      showToast(`Akun "${user.name}" disimpan.`);
    },
    [requireOwnerAccess, writeActivity, refreshAll, showToast]
  );

  const deleteUser = useCallback(
    async (id: string) => {
      if (!requireOwnerAccess()) return;
      if (currentUser?.id === id) {
        showToast('Tidak dapat menghapus akun yang sedang login.', 'error');
        return;
      }
      const target = await db.users.get(id);
      await db.users.delete(id);
      await writeActivity('settings', 'Hapus Akun User', `Akun "${target?.name || id}" dihapus.`);
      await refreshAll();
      showToast('Akun pengguna dihapus.', 'info');
    },
    [requireOwnerAccess, currentUser?.id, writeActivity, refreshAll, showToast]
  );

  const saveVenueProfile = useCallback(
    async (profile: VenueProfile) => {
      if (!requireOwnerAccess()) return;
      if (profile.openHour >= profile.closeHour) {
        showToast('Jam tutup harus lebih besar dari jam buka.', 'error');
        return;
      }
      await db.venue.put({ ...profile, id: 'default' });
      await writeActivity('settings', 'Update Profil / Logo / QRIS', `Profil venue "${profile.name}" diperbarui.`);
      await refreshAll();
      showToast('Profil venue & pengaturan disimpan.');
    },
    [requireOwnerAccess, writeActivity, refreshAll, showToast]
  );

  const toggleTheme = useCallback(async () => {
    const nextTheme = venue.theme === 'dark' ? 'light' : 'dark';
    await db.venue.put({ ...venue, id: 'default', theme: nextTheme });
    setVenue((prev) => ({ ...prev, theme: nextTheme }));
  }, [venue]);

  const saveCourt = useCallback(
    async (court: Court) => {
      if (!requireOwnerAccess()) return;
      await db.courts.put(court);
      await writeActivity(
        'settings',
        'Simpan Data Lapangan',
        `${court.name} (${court.surface}) • Siang ${formatRupiah(court.regularPrice)}, Malam ${formatRupiah(court.primePrice)}.`
      );
      await refreshAll();
      showToast(`${court.name} berhasil disimpan.`);
    },
    [requireOwnerAccess, writeActivity, refreshAll, showToast]
  );

  const deleteCourt = useCallback(
    async (id: string) => {
      if (!requireOwnerAccess()) return;
      const target = await db.courts.get(id);
      await db.courts.delete(id);
      await writeActivity('settings', 'Hapus Lapangan', `${target?.name || id} dihapus.`);
      await refreshAll();
      showToast('Lapangan dihapus.', 'info');
    },
    [requireOwnerAccess, writeActivity, refreshAll, showToast]
  );

  const saveProduct = useCallback(
    async (product: Product) => {
      if (!requireStaffAccess()) return;
      await db.products.put(product);
      await writeActivity(
        'settings',
        'Simpan Produk & Stok Kantin',
        `${product.name} (${formatRupiah(product.price)}, stok: ${product.stock ?? 'Jasa'}).`
      );
      await refreshAll();
      showToast(`Produk "${product.name}" disimpan.`);
    },
    [requireStaffAccess, writeActivity, refreshAll, showToast]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      if (!requireStaffAccess()) return;
      const target = await db.products.get(id);
      await db.products.delete(id);
      await writeActivity('settings', 'Hapus Produk Kantin', `"${target?.name || id}" dihapus.`);
      await refreshAll();
      showToast('Produk dihapus.', 'info');
    },
    [requireStaffAccess, writeActivity, refreshAll, showToast]
  );

  const saveCustomer = useCallback(
    async (customer: Customer) => {
      if (!requireStaffAccess()) return;
      await db.customers.put(customer);
      await writeActivity(
        'settings',
        'Simpan Data Member/Pelanggan',
        `${customer.name} (${customer.isMember ? 'Member' : 'Reguler'}).`
      );
      await refreshAll();
      showToast(`Pelanggan "${customer.name}" disimpan.`);
    },
    [requireStaffAccess, writeActivity, refreshAll, showToast]
  );

  const deleteCustomer = useCallback(
    async (id: string) => {
      if (!requireStaffAccess()) return;
      const target = await db.customers.get(id);
      await db.customers.delete(id);
      await writeActivity('settings', 'Hapus Pelanggan', `"${target?.name || id}" dihapus.`);
      await refreshAll();
      showToast('Pelanggan dihapus.', 'info');
    },
    [requireStaffAccess, writeActivity, refreshAll, showToast]
  );

  // === BOOKINGS & MULTI-PAYMENT ENGINE ===
  const createBooking = useCallback(
    async (input: CreateBookingInput): Promise<{ ok: boolean; error?: string; created?: Booking[] }> => {
      if (guardOwnerReadOnly()) return { ok: false, error: 'Owner hanya memiliki akses memantau.' };

      const court = courts.find((c) => c.id === input.courtId);
      if (!court) return { ok: false, error: 'Lapangan tidak ditemukan.' };

      // Validasi jam real-time (jam yang sudah lewat TIDAK BISA dibooking!)
      if (isSlotInPast(input.date, input.startTime)) {
        return {
          ok: false,
          error: 'Jam yang dipilih sudah lewat dari waktu sekarang. Pilih jam yang belum lewat.',
        };
      }

      const hoursCheck = validateBookingWithinHours(
        input.startTime,
        input.durationHours,
        venue.openHour,
        venue.closeHour
      );
      if (!hoursCheck.valid) {
        return { ok: false, error: hoursCheck.error };
      }

      const endTime = computeEndTime(input.startTime, input.durationHours);
      const weeks = Math.max(1, Math.min(12, Math.floor(input.recurringWeeks || 1)));
      const allBookings = await db.bookings.toArray();

      const targetDates: string[] = [];
      for (let i = 0; i < weeks; i++) {
        const date = addDays(input.date, i * 7);
        const conflict = findBookingConflict(allBookings, court.id, date, input.startTime, endTime);
        if (conflict) {
          return {
            ok: false,
            error: `Bentrok pada ${date} (${conflict.startTime}-${conflict.endTime}). Pilih jam atau lapangan lain.`,
          };
        }
        targetDates.push(date);
      }

      const nowIso = new Date().toISOString();
      const nowTime = getCurrentTimeStr();
      const today = getTodayDateStr();
      const recurringGroupId = weeks > 1 ? generateId('rec') : undefined;

      let resolvedCustomerId = input.customerId;
      if (!resolvedCustomerId && input.customerName.trim()) {
        const existing = customers.find(
          (c) => c.name.toLowerCase() === input.customerName.trim().toLowerCase()
        );
        if (existing) {
          resolvedCustomerId = existing.id;
        } else {
          const newCust: Customer = {
            id: generateId('cust'),
            name: input.customerName.trim(),
            phone: input.customerPhone.trim(),
            isMember: input.isMemberBooking,
            notes: '',
            createdAt: nowIso,
          };
          await db.customers.put(newCust);
          resolvedCustomerId = newCust.id;
        }
      }

      const createdBookings: Booking[] = [];
      const createdTransactions: Transaction[] = [];

      for (let i = 0; i < targetDates.length; i++) {
        const date = targetDates[i];
        const priceCalc = calculateCourtPrice(court, date, input.startTime, input.durationHours);
        const addonsForThis = i === 0 ? input.addons : [];
        const addonsTotal = calculateAddonsTotal(addonsForThis);
        const safeDiscount = clampDiscount(priceCalc.total, addonsTotal, input.discount);
        const grandTotal = calculateGrandTotal(priceCalc.total, addonsTotal, safeDiscount);

        const deferQris = Boolean(input.deferQrisVerification) && i === 0;
        const paid = deferQris ? 0 : i === 0 ? Math.min(grandTotal, Math.max(0, input.paidAmount)) : 0;
        const status: BookingStatus = paid >= grandTotal && grandTotal > 0 ? 'lunas' : 'dp';

        const initialPayments: BookingPaymentRecord[] =
          paid > 0
            ? [
                {
                  id: generateId('pay'),
                  date: today,
                  time: nowTime,
                  amount: paid,
                  method: input.paymentMethod,
                  note: status === 'lunas' ? 'Pembayaran Lunas Booking' : 'Pembayaran DP Booking',
                  recordedBy: currentUser?.name,
                  recordedById: currentUser?.id,
                },
              ]
            : [];

        const booking: Booking = {
          id: generateId('book'),
          invoiceNo: generateInvoiceNo(date),
          courtId: court.id,
          courtName: court.name,
          customerId: resolvedCustomerId,
          customerName: input.customerName.trim() || 'Tamu',
          customerPhone: input.customerPhone.trim(),
          isMemberBooking: input.isMemberBooking,
          recurringGroupId,
          date,
          startTime: input.startTime,
          endTime,
          durationHours: input.durationHours,
          courtTotal: priceCalc.total,
          addons: addonsForThis,
          addonsTotal,
          discount: safeDiscount,
          grandTotal,
          paidAmount: paid,
          paymentMethod: input.paymentMethod,
          payments: initialPayments,
          status,
          notes: input.notes.trim(),
          qrisPendingVerification: false,
          qrisPendingAmount: deferQris ? input.plannedQrisAmount || grandTotal : undefined,
          bookedByRole: currentUser?.role || 'kasir',
          bookedByName: currentUser?.name || input.customerName,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        createdBookings.push(booking);

        if (paid > 0) {
          const kantinPortion = Math.min(paid, addonsTotal);
          const courtPortion = paid - kantinPortion;

          if (courtPortion > 0) {
            createdTransactions.push({
              id: generateId('tx'),
              date: today,
              time: nowTime,
              type: 'income',
              category: 'Sewa Lapangan',
              description: `${status === 'lunas' ? 'Lunas' : 'DP'} ${court.name} - ${booking.customerName} (${date} ${input.startTime}-${endTime})`,
              amount: courtPortion,
              paymentMethod: input.paymentMethod,
              bookingId: booking.id,
              invoiceNo: booking.invoiceNo,
              recordedBy: currentUser?.name,
              recordedById: currentUser?.id,
              createdAt: nowIso,
            });
          }

          if (kantinPortion > 0) {
            createdTransactions.push({
              id: generateId('tx'),
              date: today,
              time: nowTime,
              type: 'income',
              category: 'Kantin & Perlengkapan',
              description: `Kantin/Tambahan ${booking.customerName} (${addonsForThis.map((a) => `${a.name} x${a.qty}`).join(', ')})`,
              amount: kantinPortion,
              paymentMethod: input.paymentMethod,
              bookingId: booking.id,
              invoiceNo: booking.invoiceNo,
              items: addonsForThis,
              recordedBy: currentUser?.name,
              recordedById: currentUser?.id,
              createdAt: nowIso,
            });
          }
        }
      }

      await db.transaction('rw', [db.bookings, db.transactions, db.products], async () => {
        await db.bookings.bulkPut(createdBookings);
        if (createdTransactions.length > 0) {
          await db.transactions.bulkPut(createdTransactions);
        }
        await adjustProductStock(input.addons, -1);
      });

      await writeActivity(
        'booking',
        weeks > 1 ? `Booking Rutin ${weeks} Minggu (${court.name})` : `Booking Baru ${court.name}`,
        `${input.customerName} • ${input.date} (${input.startTime}-${endTime}) • Total ${formatRupiah(
          createdBookings[0].grandTotal
        )}${createdBookings[0].paidAmount > 0 ? ` • Bayar ${input.paymentMethod} ${formatRupiah(createdBookings[0].paidAmount)}` : ' • Belum Bayar'}`
      );

      await refreshAll();
      showToast(
        weeks > 1
          ? `${weeks} jadwal rutin mingguan (member) berhasil dikunci!`
          : `Booking ${court.name} (${input.startTime}-${endTime}) tersimpan!`
      );
      return { ok: true, created: createdBookings };
    },
    [
      guardOwnerReadOnly,
      courts,
      customers,
      venue.openHour,
      venue.closeHour,
      currentUser,
      adjustProductStock,
      writeActivity,
      refreshAll,
      showToast,
    ]
  );

  const rescheduleBooking = useCallback(
    async (input: RescheduleInput): Promise<{ ok: boolean; error?: string }> => {
      if (guardOwnerReadOnly()) return { ok: false, error: 'Owner hanya memiliki akses memantau.' };

      const booking = await db.bookings.get(input.bookingId);
      const court = courts.find((c) => c.id === input.courtId);
      if (!booking || !court) return { ok: false, error: 'Booking atau lapangan tidak ditemukan.' };

      if (isSlotInPast(input.date, input.startTime)) {
        return { ok: false, error: 'Tidak bisa memindahkan jadwal ke jam yang sudah lewat.' };
      }

      const hoursCheck = validateBookingWithinHours(
        input.startTime,
        input.durationHours,
        venue.openHour,
        venue.closeHour
      );
      if (!hoursCheck.valid) return { ok: false, error: hoursCheck.error };

      const endTime = computeEndTime(input.startTime, input.durationHours);
      const allBookings = await db.bookings.toArray();
      const conflict = findBookingConflict(
        allBookings,
        court.id,
        input.date,
        input.startTime,
        endTime,
        booking.id
      );
      if (conflict) {
        return {
          ok: false,
          error: `Bentrok dengan ${conflict.customerName} (${conflict.startTime}-${conflict.endTime}).`,
        };
      }

      const newPrice = calculateCourtPrice(court, input.date, input.startTime, input.durationHours);
      const safeDiscount = clampDiscount(newPrice.total, booking.addonsTotal, booking.discount);
      const newGrandTotal = calculateGrandTotal(newPrice.total, booking.addonsTotal, safeDiscount);
      const summary = getBookingPaymentSummary(booking);
      const nextStatus: BookingStatus =
        booking.status === 'playing' || booking.status === 'completed'
          ? booking.status
          : summary.totalPaid >= newGrandTotal
          ? 'lunas'
          : 'dp';

      await db.bookings.update(booking.id, {
        courtId: court.id,
        courtName: court.name,
        date: input.date,
        startTime: input.startTime,
        endTime,
        durationHours: input.durationHours,
        courtTotal: newPrice.total,
        discount: safeDiscount,
        grandTotal: newGrandTotal,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });

      await writeActivity(
        'booking',
        'Reschedule Jadwal Booking',
        `${booking.customerName} (${booking.invoiceNo}) pindah ke ${court.name} ${input.date} ${input.startTime}-${endTime}.`
      );
      await refreshAll();
      showToast(`Jadwal dipindahkan ke ${court.name} (${input.date} ${input.startTime}-${endTime}).`);
      return { ok: true };
    },
    [guardOwnerReadOnly, courts, venue.openHour, venue.closeHour, writeActivity, refreshAll, showToast]
  );

  // MULTI-PAYMENT FIX: Append payment record tanpa menimpa metode sebelumnya!
  const recordBookingPayment = useCallback(
    async (bookingId: string, amount: number, method: PaymentMethod, note?: string) => {
      if (guardOwnerReadOnly()) return;
      const booking = await db.bookings.get(bookingId);
      if (!booking || amount <= 0) return;

      const summary = getBookingPaymentSummary(booking);
      const actualPaid = Math.min(summary.remaining, Math.round(amount));
      if (actualPaid <= 0) return;

      const today = getTodayDateStr();
      const nowTime = getCurrentTimeStr();
      const nowIso = new Date().toISOString();
      const newPaidTotal = summary.totalPaid + actualPaid;
      const isNowPaid = newPaidTotal >= booking.grandTotal;
      const nextStatus: BookingStatus =
        booking.status === 'playing' || booking.status === 'completed'
          ? booking.status
          : isNowPaid
          ? 'lunas'
          : 'dp';

      const newPayRecord: BookingPaymentRecord = {
        id: generateId('pay'),
        date: today,
        time: nowTime,
        amount: actualPaid,
        method,
        note: note || (isNowPaid ? 'Pelunasan Sisa Tagihan' : 'Cicilan Pembayaran'),
        recordedBy: currentUser?.name,
        recordedById: currentUser?.id,
      };

      const nextPayments = [...summary.records, newPayRecord];

      await db.transaction('rw', [db.bookings, db.transactions], async () => {
        await db.bookings.update(bookingId, {
          paidAmount: newPaidTotal,
          paymentMethod: method,
          payments: nextPayments,
          status: nextStatus,
          qrisPendingVerification: false,
          qrisPendingAmount: undefined,
          updatedAt: nowIso,
        });
        await db.transactions.put({
          id: generateId('tx'),
          date: today,
          time: nowTime,
          type: 'income',
          category: 'Sewa Lapangan',
          description: `${isNowPaid ? 'Pelunasan' : 'Cicilan'} ${booking.courtName} - ${booking.customerName} (${booking.startTime}-${booking.endTime})`,
          amount: actualPaid,
          paymentMethod: method,
          bookingId: booking.id,
          invoiceNo: booking.invoiceNo,
          recordedBy: currentUser?.name,
          recordedById: currentUser?.id,
          createdAt: nowIso,
        });
      });

      await writeActivity(
        'payment',
        isNowPaid ? 'Pelunasan Booking' : 'Pembayaran DP/Cicilan',
        `${booking.customerName} (${booking.invoiceNo}) bayar ${formatRupiah(actualPaid)} via ${method}.`
      );
      await refreshAll();
      showToast(isNowPaid ? `Tagihan LUNAS via ${method}!` : `Pembayaran ${method} dicatat.`);
    },
    [guardOwnerReadOnly, currentUser, writeActivity, refreshAll, showToast]
  );

  // AUDIT FIX: Refund kelebihan bayar (jika reschedule menurunkan harga sewa)
  const refundOverpayment = useCallback(
    async (bookingId: string, method: PaymentMethod) => {
      if (guardOwnerReadOnly()) return;
      const booking = await db.bookings.get(bookingId);
      if (!booking) return;

      const summary = getBookingPaymentSummary(booking);
      if (summary.overpaid <= 0) return;

      const refundAmt = summary.overpaid;
      const today = getTodayDateStr();
      const nowTime = getCurrentTimeStr();
      const nowIso = new Date().toISOString();

      const nextPayments: BookingPaymentRecord[] = [
        ...summary.records,
        {
          id: generateId('pay'),
          date: today,
          time: nowTime,
          amount: -refundAmt,
          method,
          note: 'Pengembalian Kelebihan Bayar (Reschedule)',
          recordedBy: currentUser?.name,
          recordedById: currentUser?.id,
        },
      ];

      await db.transaction('rw', [db.bookings, db.transactions], async () => {
        await db.bookings.update(bookingId, {
          paidAmount: booking.grandTotal,
          payments: nextPayments,
          updatedAt: nowIso,
        });
        await db.transactions.put({
          id: generateId('tx'),
          date: today,
          time: nowTime,
          type: 'expense',
          category: 'Refund Pelanggan',
          description: `Kembalian Selisih Reschedule ${booking.invoiceNo} - ${booking.customerName}`,
          amount: refundAmt,
          paymentMethod: method,
          bookingId: booking.id,
          invoiceNo: booking.invoiceNo,
          recordedBy: currentUser?.name,
          recordedById: currentUser?.id,
          createdAt: nowIso,
        });
      });

      await writeActivity(
        'payment',
        'Refund Selisih Harga',
        `Kembalian ${formatRupiah(refundAmt)} (${method}) untuk ${booking.customerName} (${booking.invoiceNo}).`
      );
      await refreshAll();
      showToast(`Pengembalian selisih ${formatRupiah(refundAmt)} dicatat!`);
    },
    [guardOwnerReadOnly, currentUser, writeActivity, refreshAll, showToast]
  );

  const submitCustomerQrisPayment = useCallback(
    async (bookingId: string, amount: number) => {
      const booking = await db.bookings.get(bookingId);
      if (!booking) return;
      const summary = getBookingPaymentSummary(booking);
      const payAmt = Math.min(summary.remaining, Math.max(1, Math.round(amount)));

      await db.bookings.update(bookingId, {
        qrisPendingVerification: true,
        qrisPendingAmount: payAmt,
        qrisSubmittedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      await writeActivity(
        'payment',
        'Konfirmasi Bayar QRIS Pelanggan',
        `${booking.customerName} mengirim konfirmasi QRIS ${formatRupiah(payAmt)} (${booking.invoiceNo}).`
      );
      await refreshAll();
      showToast('Konfirmasi bayar QRIS terkirim! Menunggu verifikasi kasir.');
    },
    [writeActivity, refreshAll, showToast]
  );

  const verifyBookingQrisPayment = useCallback(
    async (bookingId: string, approve: boolean) => {
      if (guardOwnerReadOnly()) return;
      const booking = await db.bookings.get(bookingId);
      if (!booking) return;
      if (!approve) {
        await db.bookings.update(bookingId, {
          qrisPendingVerification: false,
          qrisPendingAmount: undefined,
          updatedAt: new Date().toISOString(),
        });
        await writeActivity(
          'payment',
          'Tolak Verifikasi QRIS',
          `Konfirmasi QRIS ${booking.customerName} (${booking.invoiceNo}) ditolak kasir.`
        );
        await refreshAll();
        showToast('Konfirmasi QRIS ditolak. Minta pelanggan cek bukti transfer.', 'info');
        return;
      }

      const summary = getBookingPaymentSummary(booking);
      const amount = booking.qrisPendingAmount || summary.remaining;
      await recordBookingPayment(bookingId, amount, 'QRIS', 'Verifikasi QRIS Pelanggan');
    },
    [guardOwnerReadOnly, recordBookingPayment, writeActivity, refreshAll, showToast]
  );

  // MULTI-PAYMENT FIX: Tambahan kantin yang dibayar Tunai pada booking yang sebelumnya lunas QRIS
  // akan dicatat sebagai record terpisah di booking.payments[] sehingga KEDUA metode (QRIS & Tunai) tampil akurat!
  const addAddonsToBooking = useCallback(
    async (
      bookingId: string,
      newItems: BookingAddonItem[],
      payNow: boolean,
      method: PaymentMethod
    ) => {
      if (guardOwnerReadOnly()) return;
      const booking = await db.bookings.get(bookingId);
      if (!booking || newItems.length === 0) return;

      const summary = getBookingPaymentSummary(booking);
      const merged = [...booking.addons];
      newItems.forEach((ni) => {
        const existingIdx = merged.findIndex((m) => m.productId === ni.productId);
        if (existingIdx >= 0) {
          merged[existingIdx] = {
            ...merged[existingIdx],
            qty: merged[existingIdx].qty + ni.qty,
          };
        } else {
          merged.push(ni);
        }
      });

      const addedSubtotal = calculateAddonsTotal(newItems);
      const nextAddonsTotal = calculateAddonsTotal(merged);
      const nextGrandTotal = calculateGrandTotal(booking.courtTotal, nextAddonsTotal, booking.discount);

      const today = getTodayDateStr();
      const nowTime = getCurrentTimeStr();
      const nowIso = new Date().toISOString();

      const nextPayments: BookingPaymentRecord[] = payNow && addedSubtotal > 0
        ? [
            ...summary.records,
            {
              id: generateId('pay'),
              date: today,
              time: nowTime,
              amount: addedSubtotal,
              method,
              note: `Tambahan Kantin: ${newItems.map((i) => `${i.name} x${i.qty}`).join(', ')}`,
              recordedBy: currentUser?.name,
              recordedById: currentUser?.id,
            },
          ]
        : summary.records;

      const nextPaid = payNow ? summary.totalPaid + addedSubtotal : summary.totalPaid;
      const nextStatus: BookingStatus =
        booking.status === 'playing' || booking.status === 'completed'
          ? booking.status
          : nextPaid >= nextGrandTotal
          ? 'lunas'
          : 'dp';

      await db.transaction('rw', [db.bookings, db.transactions, db.products], async () => {
        await db.bookings.update(bookingId, {
          addons: merged,
          addonsTotal: nextAddonsTotal,
          grandTotal: nextGrandTotal,
          paidAmount: nextPaid,
          payments: nextPayments,
          status: nextStatus,
          updatedAt: nowIso,
        });
        await adjustProductStock(newItems, -1);
        if (payNow && addedSubtotal > 0) {
          await db.transactions.put({
            id: generateId('tx'),
            date: today,
            time: nowTime,
            type: 'income',
            category: 'Kantin & Perlengkapan',
            description: `Tambahan ${booking.customerName}: ${newItems.map((i) => `${i.name} x${i.qty}`).join(', ')}`,
            amount: addedSubtotal,
            paymentMethod: method,
            bookingId: booking.id,
            invoiceNo: booking.invoiceNo,
            items: newItems,
            recordedBy: currentUser?.name,
            recordedById: currentUser?.id,
            createdAt: nowIso,
          });
        }
      });

      await writeActivity(
        'pos',
        'Tambah Kantin ke Booking',
        `${booking.customerName} (${booking.invoiceNo}) + ${newItems.map((i) => `${i.name} x${i.qty}`).join(', ')} (${
          payNow ? `Lunas ${method} ${formatRupiah(addedSubtotal)}` : 'Masuk Sisa Tagihan'
        }).`
      );
      await refreshAll();
      showToast(
        payNow
          ? `Item kantin dibayar ${method}! Riwayat multi-pembayaran diperbarui.`
          : 'Item kantin ditambahkan ke sisa tagihan booking.'
      );
    },
    [guardOwnerReadOnly, currentUser, adjustProductStock, writeActivity, refreshAll, showToast]
  );

  const updateBookingStatus = useCallback(
    async (bookingId: string, status: BookingStatus) => {
      if (guardOwnerReadOnly()) return;
      const booking = await db.bookings.get(bookingId);
      await db.bookings.update(bookingId, { status, updatedAt: new Date().toISOString() });
      await writeActivity(
        'booking',
        `Ubah Status Booking → ${status.toUpperCase()}`,
        `${booking?.customerName || bookingId} (${booking?.invoiceNo || '-'})`
      );
      await refreshAll();
      const labelMap: Record<BookingStatus, string> = {
        dp: 'Status diubah ke Booking (DP)',
        lunas: 'Status diubah ke Lunas',
        playing: 'Sesi dimulai! Status: Sedang Main',
        completed: 'Sesi main selesai!',
        cancelled: 'Booking dibatalkan & slot kembali tersedia.',
      };
      showToast(labelMap[status], status === 'cancelled' ? 'info' : 'success');
    },
    [guardOwnerReadOnly, writeActivity, refreshAll, showToast]
  );

  // AUDIT FIX: Pembatalan dengan pilihan Refund + metode refund + otomatis kembalikan stok kantin yg belum dipakai!
  const cancelBookingWithOption = useCallback(
    async (
      bookingId: string,
      mode: 'forfeit' | 'refund',
      refundMethod: PaymentMethod = 'Tunai',
      reason = ''
    ) => {
      if (guardOwnerReadOnly()) return;
      const booking = await db.bookings.get(bookingId);
      if (!booking) return;

      const summary = getBookingPaymentSummary(booking);
      const nowIso = new Date().toISOString();
      const refundAmt = mode === 'refund' ? summary.totalPaid : 0;
      const shouldRestoreStock =
        booking.addons.length > 0 && (booking.status === 'dp' || booking.status === 'lunas');

      await db.transaction('rw', [db.bookings, db.transactions, db.products], async () => {
        await db.bookings.update(bookingId, {
          status: 'cancelled',
          qrisPendingVerification: false,
          refundAmount: refundAmt,
          cancelReason:
            reason.trim() || (mode === 'refund' ? `Batal + Refund (${refundMethod})` : 'Batal (DP Hangus)'),
          updatedAt: nowIso,
        });

        if (shouldRestoreStock) {
          await adjustProductStock(booking.addons, 1);
        }

        if (refundAmt > 0) {
          await db.transactions.put({
            id: generateId('tx'),
            date: getTodayDateStr(),
            time: getCurrentTimeStr(),
            type: 'expense',
            category: 'Refund Pelanggan',
            description: `Refund Batal ${booking.invoiceNo} - ${booking.customerName}${reason ? ` (${reason})` : ''}`,
            amount: refundAmt,
            paymentMethod: refundMethod,
            bookingId: booking.id,
            invoiceNo: booking.invoiceNo,
            recordedBy: currentUser?.name,
            recordedById: currentUser?.id,
            createdAt: nowIso,
          });
        }
      });

      await writeActivity(
        'booking',
        'Pembatalan Booking',
        `${booking.customerName} (${booking.invoiceNo}) dibatalkan • ${
          refundAmt > 0 ? `Refund ${formatRupiah(refundAmt)} (${refundMethod})` : 'DP Hangus'
        }${shouldRestoreStock ? ' • Stok kantin dikembalikan' : ''}.`
      );
      await refreshAll();
      showToast(
        refundAmt > 0
          ? `Booking dibatalkan & refund ${formatRupiah(refundAmt)} (${refundMethod}) dicatat.`
          : 'Booking dibatalkan (DP hangus tetap di kas) & slot dibuka kembali.',
        'info'
      );
    },
    [guardOwnerReadOnly, currentUser, adjustProductStock, writeActivity, refreshAll, showToast]
  );

  const createWalkInSale = useCallback(
    async (items: BookingAddonItem[], method: PaymentMethod, note = ''): Promise<Transaction> => {
      const total = calculateAddonsTotal(items);
      const today = getTodayDateStr();
      const tx: Transaction = {
        id: generateId('tx'),
        date: today,
        time: getCurrentTimeStr(),
        type: 'income',
        category: 'Kantin & Perlengkapan',
        description: `Kasir Langsung: ${items.map((i) => `${i.name} x${i.qty}`).join(', ')}${note ? ` (${note})` : ''}`,
        amount: total,
        paymentMethod: method,
        invoiceNo: generateInvoiceNo(today, 'POS'),
        items,
        recordedBy: currentUser?.name,
        recordedById: currentUser?.id,
        createdAt: new Date().toISOString(),
      };
      await db.transaction('rw', [db.transactions, db.products], async () => {
        await db.transactions.put(tx);
        await adjustProductStock(items, -1);
      });
      await writeActivity(
        'pos',
        'Penjualan Kasir Kantin',
        `${items.map((i) => `${i.name} x${i.qty}`).join(', ')} • ${formatRupiah(total)} (${method}).`
      );
      await refreshAll();
      showToast('Transaksi kasir kantin berhasil dicatat!');
      return tx;
    },
    [currentUser, adjustProductStock, writeActivity, refreshAll, showToast]
  );

  const addManualTransaction = useCallback(
    async (input: {
      date: string;
      type: TransactionType;
      category: TransactionCategory;
      description: string;
      amount: number;
      paymentMethod: PaymentMethod;
    }) => {
      if (guardOwnerReadOnly()) return;
      const tx: Transaction = {
        id: generateId('tx'),
        date: input.date,
        time: getCurrentTimeStr(),
        type: input.type,
        category: input.category,
        description: input.description.trim() || input.category,
        amount: Math.round(Math.abs(input.amount)),
        paymentMethod: input.paymentMethod,
        recordedBy: currentUser?.name,
        recordedById: currentUser?.id,
        createdAt: new Date().toISOString(),
      };
      await db.transactions.put(tx);
      await writeActivity(
        'payment',
        input.type === 'expense' ? `Catat Pengeluaran (${input.category})` : `Catat Pemasukan (${input.category})`,
        `${tx.description} • ${formatRupiah(tx.amount)} (${tx.paymentMethod}).`
      );
      await refreshAll();
      showToast(
        input.type === 'expense' ? 'Pengeluaran berhasil dicatat.' : 'Pemasukan tambahan berhasil dicatat.'
      );
    },
    [guardOwnerReadOnly, currentUser, writeActivity, refreshAll, showToast]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      if (guardOwnerReadOnly()) return;
      const target = await db.transactions.get(id);
      await db.transactions.delete(id);
      await writeActivity(
        'payment',
        'Hapus Catatan Transaksi',
        `${target?.description || id} (${formatRupiah(target?.amount || 0)}) dihapus.`
      );
      await refreshAll();
      showToast('Catatan transaksi dihapus.', 'info');
    },
    [guardOwnerReadOnly, writeActivity, refreshAll, showToast]
  );

  const buildBackupPayload = useCallback(async (): Promise<BackupPayload> => {
    const [v, us, co, cu, pr, bo, tx, logs] = await Promise.all([
      db.venue.get('default'),
      db.users.toArray(),
      db.courts.toArray(),
      db.customers.toArray(),
      db.products.toArray(),
      db.bookings.toArray(),
      db.transactions.toArray(),
      db.activityLogs.toArray(),
    ]);
    return {
      app: 'FutsalKita',
      version: 3,
      exportedAt: new Date().toISOString(),
      data: {
        venue: v || DEFAULT_VENUE,
        users: us,
        courts: co,
        customers: cu,
        products: pr,
        bookings: bo,
        transactions: tx,
        activityLogs: logs,
      },
    };
  }, []);

  const restoreFromBackup = useCallback(
    async (payload: BackupPayload) => {
      if (!requireOwnerAccess()) return;
      await db.transaction(
        'rw',
        [db.venue, db.users, db.courts, db.customers, db.products, db.bookings, db.transactions, db.activityLogs],
        async () => {
          await Promise.all([
            db.venue.clear(),
            db.courts.clear(),
            db.customers.clear(),
            db.products.clear(),
            db.bookings.clear(),
            db.transactions.clear(),
            db.activityLogs.clear(),
          ]);
          await db.venue.put({ ...DEFAULT_VENUE, ...payload.data.venue, id: 'default' });
          if (Array.isArray(payload.data.users) && payload.data.users.length > 0) {
            await db.users.clear();
            await db.users.bulkPut(payload.data.users);
          } else if ((await db.users.count()) === 0) {
            await db.users.bulkPut(DEFAULT_USERS);
          }
          await db.courts.bulkPut(payload.data.courts);
          await db.customers.bulkPut(payload.data.customers);
          await db.products.bulkPut(payload.data.products);
          await db.bookings.bulkPut(payload.data.bookings);
          await db.transactions.bulkPut(payload.data.transactions);
          if (Array.isArray(payload.data.activityLogs)) {
            await db.activityLogs.bulkPut(payload.data.activityLogs);
          }
        }
      );
      await writeActivity('settings', 'Restore Data Backup', 'Seluruh data dipulihkan dari file backup JSON.');
      await refreshAll();
      showToast('Data berhasil dipulihkan dari file backup!');
    },
    [requireOwnerAccess, writeActivity, refreshAll, showToast]
  );

  const clearOperationalData = useCallback(async () => {
    if (!requireOwnerAccess()) return;
    await db.transaction('rw', [db.bookings, db.transactions, db.activityLogs], async () => {
      await db.bookings.clear();
      await db.transactions.clear();
      await db.activityLogs.clear();
    });
    await writeActivity('settings', 'Reset Data Operasional', 'Semua data booking & buku kas dibersihkan oleh Owner.');
    await refreshAll();
    showToast('Semua data booking & buku kas dikosongkan.', 'info');
  }, [requireOwnerAccess, writeActivity, refreshAll, showToast]);

  return (
    <AppContext.Provider
      value={{
        ready,
        currentUser,
        users,
        activeTab,
        setActiveTab,
        venue,
        courts,
        customers,
        products,
        bookings,
        transactions,
        activityLogs,
        courtTimers,
        pendingPublicSlot,
        setPendingPublicSlot,
        toast,
        showToast,
        login,
        registerCustomer,
        logout,
        saveUser,
        deleteUser,
        startCourtTimer,
        pauseCourtTimer,
        resetCourtTimer,
        setCourtTimerDuration,
        addCourtTimerMinutes,
        toggleCourtTimerSound,
        stopCourtAlarm,
        stopAllAlarms,
        launchTimerFromBooking,
        refreshAll,
        saveVenueProfile,
        toggleTheme,
        saveCourt,
        deleteCourt,
        saveProduct,
        deleteProduct,
        saveCustomer,
        deleteCustomer,
        createBooking,
        rescheduleBooking,
        recordBookingPayment,
        refundOverpayment,
        submitCustomerQrisPayment,
        verifyBookingQrisPayment,
        addAddonsToBooking,
        updateBookingStatus,
        cancelBookingWithOption,
        createWalkInSale,
        addManualTransaction,
        deleteTransaction,
        buildBackupPayload,
        restoreFromBackup,
        clearOperationalData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
