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
    <div className="club-reveal space-y-4 px-4 pt-safe pb-6 lg:px-0 lg:pt-0 lg:pb-8">
      <div className="relative overflow-hidden rounded-2xl border border-[#DED7CA] bg-[#141A17] p-5 text-white dark:border-[#2D3832]">
        <img
          src={getHeroImage(venue)}
          alt={`Lapangan ${venue.name}`}
          width={1280}
          height={360}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0E1511]/95 via-[#0E1511]/80 to-[#0E1511]/70"
          aria-hidden="true"
        />
        <div className="relative flex items-center gap-3.5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-[#19201C]/85 text-[#FDBA74]">
            {isKasir ? (
              <WalletCards className="h-7 w-7" aria-hidden="true" />
            ) : (
              <User className="h-7 w-7" aria-hidden="true" />
            )}
          </div>
          <div>
            <p className="inline-flex items-center gap-1 text-xs font-bold text-[#FDBA74]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {isKasir ? 'Kasir / Petugas Lapangan' : 'Akun Pelanggan'}
            </p>
            <h1 className="font-display mt-0.5 text-xl font-extrabold">{currentUser?.name}</h1>
            <p className="text-xs text-[#D3DDD6]">
              @{currentUser?.username} · {currentUser?.phone || '-'}
            </p>
          </div>
        </div>
      </div>

      {kasirShiftSummary && (
        <div className="club-card rounded-2xl p-4">
          <h2 className="font-display text-sm font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
            Rekap penerimaan shift hari ini
          </h2>
          <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">
            Ringkasan uang masuk harian untuk serah terima kasir ke Owner.
          </p>
          <div className="mt-3 rounded-xl bg-[#E6F0EA] p-3.5 dark:bg-[#1F7A44]/20">
            <p className="text-xs font-semibold text-[#14532D] dark:text-[#6EE7B7]">
              Total penerimaan masuk
            </p>
            <p className="font-mono-num text-2xl font-bold text-[#14532D] dark:text-[#6EE7B7]">
              {formatRupiah(kasirShiftSummary.total)}
            </p>
            <p className="mt-0.5 text-xs text-[#4E5650] dark:text-[#B2BCB5]">
              {kasirShiftSummary.sessions} sesi jadwal aktif hari ini
            </p>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="club-well rounded-xl p-2.5">
              <p className="text-[11px] text-[#4E5650] dark:text-[#B2BCB5]">Tunai</p>
              <p className="font-mono-num mt-0.5 font-bold text-[#181C19] dark:text-[#F4F0E8]">
                {formatRupiah(kasirShiftSummary.tunai)}
              </p>
            </div>
            <div className="club-well rounded-xl p-2.5">
              <p className="text-[11px] text-[#4E5650] dark:text-[#B2BCB5]">QRIS</p>
              <p className="font-mono-num mt-0.5 font-bold text-[#181C19] dark:text-[#F4F0E8]">
                {formatRupiah(kasirShiftSummary.qris)}
              </p>
            </div>
            <div className="club-well rounded-xl p-2.5">
              <p className="text-[11px] text-[#4E5650] dark:text-[#B2BCB5]">Transfer</p>
              <p className="font-mono-num mt-0.5 font-bold text-[#181C19] dark:text-[#F4F0E8]">
                {formatRupiah(kasirShiftSummary.transfer)}
              </p>
            </div>
          </div>
        </div>
      )}

      {customerProfileInfo && (
        <div className="club-card rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
              Status keanggotaan
            </h2>
            <span
              className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                customerProfileInfo.isMember
                  ? 'bg-[#FDEADF] text-[#9A3109] dark:bg-[#C2410C]/20 dark:text-[#FDBA74]'
                  : 'bg-[#EDE7DC] text-[#4E5650] dark:bg-[#232C27] dark:text-[#B2BCB5]'
              }`}
            >
              {customerProfileInfo.isMember ? 'Member Resmi' : 'Pelanggan Reguler'}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="club-well rounded-xl p-3">
              <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">Total main</p>
              <p className="font-mono-num text-lg font-bold text-[#14532D] dark:text-[#6EE7B7]">
                {customerProfileInfo.totalVisits} sesi
              </p>
            </div>
            <div className="club-well rounded-xl p-3">
              <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">Total transaksi</p>
              <p className="font-mono-num text-lg font-bold text-[#181C19] dark:text-[#F4F0E8]">
                {formatRupiah(customerProfileInfo.totalSpend)}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="club-card rounded-2xl p-4">
        <div className="flex items-center gap-2 text-xs font-bold text-[#14532D] dark:text-[#6EE7B7]">
          <Building2 className="h-4 w-4" aria-hidden="true" />
          Informasi Lapangan
        </div>
        <p className="font-display mt-1.5 text-sm font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
          {venue.name}
        </p>
        <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">{venue.address}</p>
        <p className="mt-1 text-xs text-[#4E5650] dark:text-[#B2BCB5]">
          Jam buka: {String(venue.openHour).padStart(2, '0')}:00 -{' '}
          {String(venue.closeHour).padStart(2, '0')} WIB · WA: {venue.phone || '-'}
        </p>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={toggleTheme}
          className="club-card flex min-h-[50px] w-full items-center justify-between rounded-2xl px-4 py-3 text-sm font-bold text-[#181C19] transition hover:bg-[#EDE7DC] dark:text-[#F4F0E8] dark:hover:bg-[#232C27]"
        >
          <span className="flex items-center gap-2.5">
            {venue.theme === 'dark' ? (
              <Sun className="h-5 w-5 text-[#FDBA74]" aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5 text-[#4E5650]" aria-hidden="true" />
            )}
            Mode Tampilan ({venue.theme === 'dark' ? 'Gelap' : 'Terang'})
          </span>
          <span className="text-xs font-bold text-[#14532D] dark:text-[#6EE7B7]">Ganti</span>
        </button>

        <button
          type="button"
          onClick={logout}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#9F1239] text-sm font-extrabold text-white transition hover:bg-[#881337]"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Keluar / Ganti Akun
        </button>
      </div>

      <p className="pt-2 text-center text-xs font-medium text-[#4E5650] dark:text-[#B2BCB5]">
        © 2026 by IbraDev · {venue.name}
      </p>
    </div>
  );
}
