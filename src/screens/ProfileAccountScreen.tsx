import { useMemo } from 'react';
import {
  Building2,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  User,
  WalletCards,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatRupiah, getTodayDateStr } from '../utils/formatters';
import { getHeroImage } from '../utils/courtVisuals';

export function ProfileAccountScreen() {
  const { currentUser, venue, bookings, transactions, customers, toggleTheme, logout } = useApp();
  const today = getTodayDateStr();

  const isKasir = currentUser?.role === 'kasir';
  const isPelanggan = currentUser?.role === 'pelanggan';

  const kasirShiftSummary = useMemo(() => {
    if (!isKasir) return null;
    const todayInc = transactions.filter((t) => t.date === today && t.type === 'income');
    return {
      total: todayInc.reduce((s, t) => s + t.amount, 0),
      tunai: todayInc.filter((t) => t.paymentMethod === 'Tunai').reduce((s, t) => s + t.amount, 0),
      qris: todayInc.filter((t) => t.paymentMethod === 'QRIS').reduce((s, t) => s + t.amount, 0),
      transfer: todayInc.filter((t) => t.paymentMethod === 'Transfer').reduce((s, t) => s + t.amount, 0),
      sessions: bookings.filter((b) => b.date === today && b.status !== 'cancelled').length,
    };
  }, [isKasir, transactions, bookings, today]);

  const customerProfileInfo = useMemo(() => {
    if (!isPelanggan || !currentUser) return null;
    const cust = customers.find((c) => c.id === currentUser.customerId);
    const myB = bookings.filter(
      (b) =>
        b.status !== 'cancelled' &&
        (b.customerId === currentUser.customerId ||
          b.customerName.toLowerCase() === currentUser.name.toLowerCase())
    );
    return {
      isMember: Boolean(cust?.isMember),
      totalVisits: myB.length,
      totalSpend: myB.reduce((s, b) => s + b.grandTotal, 0),
    };
  }, [isPelanggan, currentUser, customers, bookings]);

  return (
    <div className="animate-fade-up space-y-4 px-4 pt-safe pb-6 lg:px-0 lg:pt-0 lg:pb-8">
      <div className="relative overflow-hidden rounded-[28px] bg-slate-950 p-5 text-white shadow-xl">
        <img
          src={getHeroImage(venue)}
          alt={venue.name}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-950/85 via-emerald-950/75 to-slate-950/90" />
        <div className="relative flex items-center gap-3.5">
          <div className="glass-pill flex h-14 w-14 items-center justify-center rounded-2xl text-emerald-300">
            {isKasir ? <WalletCards className="h-7 w-7" /> : <User className="h-7 w-7" />}
          </div>
          <div>
            <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-200">
              <ShieldCheck className="h-3 w-3" />
              {isKasir ? 'Kasir / Staff Lapangan' : 'Akun Pelanggan'}
            </span>
            <h1 className="mt-1 text-xl font-extrabold">{currentUser?.name}</h1>
            <p className="text-xs text-slate-300">
              @{currentUser?.username} • {currentUser?.phone || '-'}
            </p>
          </div>
        </div>
      </div>

      {/* Ringkasan Shift untuk Kasir */}
      {kasirShiftSummary && (
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Rekap Penerimaan Shift Hari Ini
          </h2>
          <p className="text-xs text-slate-500">
            Ringkasan uang masuk harian untuk serah terima kasir ke Owner
          </p>
          <div className="mt-3 rounded-xl bg-emerald-50 p-3.5 dark:bg-emerald-500/15">
            <p className="text-xs text-emerald-700 dark:text-emerald-300">Total Penerimaan Masuk</p>
            <p className="text-2xl font-black text-emerald-800 dark:text-emerald-200">
              {formatRupiah(kasirShiftSummary.total)}
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
              {kasirShiftSummary.sessions} sesi jadwal aktif hari ini
            </p>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800">
              <p className="text-[10px] text-slate-500">Tunai (Laci)</p>
              <p className="mt-0.5 font-extrabold text-slate-900 dark:text-white">
                {formatRupiah(kasirShiftSummary.tunai)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800">
              <p className="text-[10px] text-slate-500">QRIS</p>
              <p className="mt-0.5 font-extrabold text-slate-900 dark:text-white">
                {formatRupiah(kasirShiftSummary.qris)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800">
              <p className="text-[10px] text-slate-500">Transfer</p>
              <p className="mt-0.5 font-extrabold text-slate-900 dark:text-white">
                {formatRupiah(kasirShiftSummary.transfer)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Ringkasan Member untuk Pelanggan */}
      {customerProfileInfo && (
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Status Keanggotaan
            </h2>
            <span
              className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                customerProfileInfo.isMember
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {customerProfileInfo.isMember ? '★ Member Resmi' : 'Pelanggan Reguler'}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <p className="text-[11px] text-slate-500">Total Main</p>
              <p className="text-lg font-black text-emerald-600">{customerProfileInfo.totalVisits} sesi</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <p className="text-[11px] text-slate-500">Total Transaksi</p>
              <p className="text-lg font-black text-slate-900 dark:text-white">
                {formatRupiah(customerProfileInfo.totalSpend)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Info Venue */}
      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-600">
          <Building2 className="h-4 w-4" />
          Informasi Lapangan
        </div>
        <p className="mt-1.5 text-sm font-extrabold text-slate-900 dark:text-white">{venue.name}</p>
        <p className="text-xs text-slate-500">{venue.address}</p>
        <p className="mt-1 text-xs text-slate-500">
          Jam Buka: {String(venue.openHour).padStart(2, '0')}:00 –{' '}
          {String(venue.closeHour).padStart(2, '0')}:00 WIB • WA: {venue.phone}
        </p>
      </div>

      {/* Preferensi & Logout */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex w-full items-center justify-between rounded-2xl bg-white px-4 py-3.5 text-sm font-bold text-slate-800 shadow-sm ring-1 ring-slate-200 active:scale-[0.99] dark:bg-slate-900 dark:text-white dark:ring-slate-800"
        >
          <span className="flex items-center gap-2.5">
            {venue.theme === 'dark' ? (
              <Sun className="h-5 w-5 text-amber-400" />
            ) : (
              <Moon className="h-5 w-5 text-slate-600" />
            )}
            Mode Tampilan ({venue.theme === 'dark' ? 'Gelap' : 'Terang'})
          </span>
          <span className="text-xs text-emerald-600">Ganti</span>
        </button>

        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 py-3.5 text-sm font-extrabold text-white shadow active:scale-95"
        >
          <LogOut className="h-4 w-4" />
          Keluar / Ganti Akun
        </button>
      </div>

      <p className="pt-2 text-center text-xs font-semibold text-slate-400">
        © 2026 by IbraDev • {venue.name}
      </p>
    </div>
  );
}
