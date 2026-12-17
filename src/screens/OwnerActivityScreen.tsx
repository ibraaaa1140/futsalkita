import { useMemo, useState } from 'react';
import { Activity, Eye, Search, Star, Users, WalletCards } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ActivityCategory } from '../types';
import { formatRupiah, formatTanggalPendek, getTodayDateStr } from '../utils/formatters';

const CAT_LABELS: Record<'all' | ActivityCategory, string> = {
  all: 'Semua',
  booking: 'Booking',
  payment: 'Pembayaran',
  pos: 'Kasir Kantin',
  timer: 'Timer',
  settings: 'Pengaturan',
  auth: 'Login',
};

export function OwnerActivityScreen() {
  const { activityLogs, users, transactions, bookings, customers, setActiveTab } = useApp();
  const today = getTodayDateStr();

  const [subTab, setSubTab] = useState<'logs' | 'kasir' | 'member'>('logs');
  const [catFilter, setCatFilter] = useState<'all' | ActivityCategory>('all');
  const [query, setQuery] = useState('');
  const [memberFilter, setMemberFilter] = useState<'all' | 'member'>('all');
  const [memberQuery, setMemberQuery] = useState('');

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activityLogs.filter((l) => {
      if (catFilter !== 'all' && l.category !== catFilter) return false;
      if (!q) return true;
      return (
        l.action.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q)
      );
    });
  }, [activityLogs, catFilter, query]);

  const kasirStats = useMemo(() => {
    const kasirUsers = users.filter((u) => u.role === 'kasir');
    return kasirUsers.map((k) => {
      const allTx = transactions.filter(
        (t) => t.recordedById === k.id || t.recordedBy === k.name
      );
      const todayTx = allTx.filter((t) => t.date === today);
      const incomeAll = allTx.filter((t) => t.type === 'income');
      const incomeToday = todayTx.filter((t) => t.type === 'income');
      const handledBookings = bookings.filter((b) => b.bookedByName === k.name).length;

      return {
        user: k,
        handledBookings,
        todayCount: incomeToday.length,
        todayTotal: incomeToday.reduce((s, t) => s + t.amount, 0),
        todayTunai: incomeToday.filter((t) => t.paymentMethod === 'Tunai').reduce((s, t) => s + t.amount, 0),
        todayQris: incomeToday.filter((t) => t.paymentMethod === 'QRIS').reduce((s, t) => s + t.amount, 0),
        todayTransfer: incomeToday.filter((t) => t.paymentMethod === 'Transfer').reduce((s, t) => s + t.amount, 0),
        allTimeTotal: incomeAll.reduce((s, t) => s + t.amount, 0),
        allTimeCount: incomeAll.length,
      };
    });
  }, [users, transactions, bookings, today]);

  const memberStatsMap = useMemo(() => {
    const map: Record<string, { visits: number; spend: number; lastDate: string }> = {};
    bookings
      .filter((b) => b.status !== 'cancelled')
      .forEach((b) => {
        const key = b.customerId || b.customerName.toLowerCase();
        if (!map[key]) map[key] = { visits: 0, spend: 0, lastDate: '' };
        map[key].visits += 1;
        map[key].spend += b.grandTotal;
        if (b.date > map[key].lastDate) map[key].lastDate = b.date;
      });
    return map;
  }, [bookings]);

  const filteredCustomers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    return customers
      .filter((c) => (memberFilter === 'member' ? c.isMember : true))
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.includes(q));
  }, [customers, memberFilter, memberQuery]);

  const totalMembers = customers.filter((c) => c.isMember).length;

  return (
    <div className="club-reveal space-y-4 pb-6 lg:pb-8">
      <div className="club-header sticky top-0 z-20 border-b px-4 pt-safe pb-3 lg:rounded-2xl lg:border">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display flex items-center gap-1.5 text-lg font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
              <Eye className="h-5 w-5 text-[#14532D] dark:text-[#6EE7B7]" aria-hidden="true" />
              Pantau Aktivitas, Kasir &amp; Member
            </h1>
            <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">
              Rekam jejak operasional, kinerja kasir, dan statistik pelanggan.
            </p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-[#EDE7DC] p-1 dark:bg-[#232C27]">
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            aria-pressed={subTab === 'logs'}
            className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg text-xs font-bold transition ${
              subTab === 'logs'
                ? 'bg-[#14532D] text-white dark:bg-[#1F7A44]'
                : 'text-[#4E5650] dark:text-[#B2BCB5]'
            }`}
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            Log ({activityLogs.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('kasir')}
            aria-pressed={subTab === 'kasir'}
            className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg text-xs font-bold transition ${
              subTab === 'kasir'
                ? 'bg-[#14532D] text-white dark:bg-[#1F7A44]'
                : 'text-[#4E5650] dark:text-[#B2BCB5]'
            }`}
          >
            <WalletCards className="h-3.5 w-3.5" aria-hidden="true" />
            Kasir ({kasirStats.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('member')}
            aria-pressed={subTab === 'member'}
            className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg text-xs font-bold transition ${
              subTab === 'member'
                ? 'bg-[#14532D] text-white dark:bg-[#1F7A44]'
                : 'text-[#4E5650] dark:text-[#B2BCB5]'
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            Member ({totalMembers})
          </button>
        </div>
      </div>

      <div className="space-y-4 px-4 lg:px-0">
        {subTab === 'logs' && (
          <>
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari aktivitas, nama tim, atau nama kasir..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {(Object.keys(CAT_LABELS) as Array<'all' | ActivityCategory>).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCatFilter(c)}
                    className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                      catFilter === c
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800'
                    }`}
                  >
                    {CAT_LABELS[c]}
                  </button>
                ))}
              </div>
            </div>

            {filteredLogs.length === 0 ? (
              <div className="club-card rounded-3xl p-8 text-center text-xs text-slate-500">
                Belum ada log aktivitas yang tercatat.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredLogs.map((log) => (
                  <div key={log.id} className="club-card rounded-2xl p-3.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                          {CAT_LABELS[log.category]}
                        </span>
                        <span className="ml-2 font-extrabold text-slate-900 dark:text-white">
                          {log.action}
                        </span>
                      </div>
                      <span className="font-mono-num shrink-0 text-[10px] font-semibold text-slate-400">
                        {formatTanggalPendek(log.date)} • {log.time}
                      </span>
                    </div>
                    <p className="mt-1.5 text-slate-600 dark:text-slate-300">{log.details}</p>
                    <p className="mt-1 text-[10px] font-bold text-slate-400">
                      Pelaku: {log.actorName} ({log.actorRole})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {subTab === 'kasir' && (
          <div className="space-y-3">
            {kasirStats.length === 0 ? (
              <div className="club-card rounded-3xl p-8 text-center text-xs text-slate-500">
                <WalletCards className="mx-auto mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
                <p className="font-bold text-slate-700 dark:text-slate-200">
                  Belum ada akun Kasir terdaftar
                </p>
                <p className="mt-1">
                  Tambahkan akun Kasir di menu <b>Kelola → Akun User</b> agar petugas dapat mulai beroperasi.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('kelola')}
                  className="mt-3 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm active:scale-95"
                >
                  Buka Menu Kelola
                </button>
              </div>
            ) : (
              kasirStats.map((item) => (
                <div key={item.user.id} className="club-card rounded-3xl p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {item.user.name}
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            item.user.active
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {item.user.active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        @{item.user.username} • WA: {item.user.phone || '-'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold text-slate-400">Omzet Total Ditangani</p>
                      <p className="font-mono-num text-sm font-black text-emerald-600 dark:text-emerald-400">
                        {formatRupiah(item.allTimeTotal)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 rounded-2xl bg-slate-50 p-3 dark:bg-white/[0.04]">
                    <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Penerimaan Hari Ini ({item.todayCount} transaksi):{' '}
                      <span className="font-mono-num text-emerald-600 dark:text-emerald-400">
                        {formatRupiah(item.todayTotal)}
                      </span>
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-xl bg-white p-2 dark:bg-slate-900">
                        <p className="text-[10px] text-slate-500">Tunai</p>
                        <p className="font-mono-num font-extrabold text-amber-600">
                          {formatRupiah(item.todayTunai)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white p-2 dark:bg-slate-900">
                        <p className="text-[10px] text-slate-500">QRIS</p>
                        <p className="font-mono-num font-extrabold text-emerald-600">
                          {formatRupiah(item.todayQris)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white p-2 dark:bg-slate-900">
                        <p className="text-[10px] text-slate-500">Transfer</p>
                        <p className="font-mono-num font-extrabold text-sky-600">
                          {formatRupiah(item.todayTransfer)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="mt-2 text-[11px] text-slate-500">
                    Total sepanjang waktu: <b>{item.handledBookings} booking</b> •{' '}
                    <b>{item.allTimeCount} transaksi masuk</b>
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {subTab === 'member' && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                  placeholder="Cari nama tim / nomor WA..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setMemberFilter('all')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    memberFilter === 'all' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Semua ({customers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMemberFilter('member')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    memberFilter === 'member' ? 'bg-amber-500 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  ★ Member ({totalMembers})
                </button>
              </div>
            </div>

            {filteredCustomers.length === 0 ? (
              <div className="club-card rounded-3xl p-8 text-center text-xs text-slate-500">
                <Users className="mx-auto mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
                Belum ada data pelanggan atau member.
              </div>
            ) : (
              filteredCustomers.map((c) => {
                const st = memberStatsMap[c.id] || memberStatsMap[c.name.toLowerCase()] || {
                  visits: 0,
                  spend: 0,
                  lastDate: '-',
                };
                return (
                  <div key={c.id} className="club-card rounded-2xl p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-extrabold text-slate-900 dark:text-white">{c.name}</p>
                          {c.isMember && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                              <Star className="h-2.5 w-2.5 fill-current" />
                              Member
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">WA: {c.phone || '-'}</p>
                        {c.notes && <p className="mt-1 text-[11px] italic text-slate-400">{c.notes}</p>}
                      </div>
                      <div className="text-right">
                        <p className="font-mono-num text-sm font-black text-emerald-600 dark:text-emerald-400">
                          {formatRupiah(st.spend)}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500">{st.visits}x main</p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
