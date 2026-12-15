import { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Plus,
  Share2,
  ShoppingBag,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getBookingPaymentSummary } from '../utils/payments';
import {
  addDays,
  formatRupiah,
  formatRupiahCompact,
  formatTanggalPendek,
  getTodayDateStr,
} from '../utils/formatters';
import {
  exportFinanceCsv,
  exportFinanceExcel,
  exportFinanceReportPdf,
} from '../utils/exports';
import { buildFinanceSummaryText } from '../utils/whatsapp';
import { WalkInPosModal } from '../components/common/WalkInPosModal';
import { AddTransactionModal } from '../components/common/AddTransactionModal';
import { SharePreviewModal } from '../components/common/SharePreviewModal';

type PeriodKey = 'today' | 'week' | 'month' | 'custom';

export function FinanceScreen() {
  const { venue, courts, transactions, bookings, currentUser, deleteTransaction, showToast } = useApp();
  const isOwner = currentUser?.role === 'owner';
  const today = getTodayDateStr();

  const [period, setPeriod] = useState<PeriodKey>('month');
  const [customStart, setCustomStart] = useState(addDays(today, -14));
  const [customEnd, setCustomEnd] = useState(today);
  const [txFilter, setTxFilter] = useState<'all' | 'income' | 'expense'>('all');

  const [showPos, setShowPos] = useState(false);
  const [showAddTx, setShowAddTx] = useState(false);
  const [shareText, setShareText] = useState<string | null>(null);

  const dateRange = useMemo(() => {
    if (period === 'today') return { start: today, end: today, label: `Hari Ini (${formatTanggalPendek(today)})` };
    if (period === 'week') {
      const start = addDays(today, -6);
      return { start, end: today, label: `7 Hari Terakhir (${formatTanggalPendek(start)} - ${formatTanggalPendek(today)})` };
    }
    if (period === 'month') {
      const start = `${today.slice(0, 7)}-01`;
      return { start, end: today, label: `Bulan Ini (${formatTanggalPendek(start)} - ${formatTanggalPendek(today)})` };
    }
    return {
      start: customStart <= customEnd ? customStart : customEnd,
      end: customEnd >= customStart ? customEnd : customStart,
      label: `${formatTanggalPendek(customStart)} - ${formatTanggalPendek(customEnd)}`,
    };
  }, [period, today, customStart, customEnd]);

  const filteredTx = useMemo(
    () =>
      transactions.filter((t) => t.date >= dateRange.start && t.date <= dateRange.end),
    [transactions, dateRange]
  );

  const filteredBookings = useMemo(
    () =>
      bookings.filter((b) => b.date >= dateRange.start && b.date <= dateRange.end),
    [bookings, dateRange]
  );

  const metrics = useMemo(() => {
    const incomeTx = filteredTx.filter((t) => t.type === 'income');
    const expenseTx = filteredTx.filter((t) => t.type === 'expense');

    const totalIncome = incomeTx.reduce((s, t) => s + t.amount, 0);
    const totalExpense = expenseTx.reduce((s, t) => s + t.amount, 0);
    const netProfit = totalIncome - totalExpense;

    const sewaIncome = incomeTx
      .filter((t) => t.category === 'Sewa Lapangan')
      .reduce((s, t) => s + t.amount, 0);
    const kantinIncome = incomeTx
      .filter((t) => t.category === 'Kantin & Perlengkapan')
      .reduce((s, t) => s + t.amount, 0);

    const byMethod = {
      Tunai: incomeTx.filter((t) => t.paymentMethod === 'Tunai').reduce((s, t) => s + t.amount, 0),
      QRIS: incomeTx.filter((t) => t.paymentMethod === 'QRIS').reduce((s, t) => s + t.amount, 0),
      Transfer: incomeTx.filter((t) => t.paymentMethod === 'Transfer').reduce((s, t) => s + t.amount, 0),
    };

    const unpaidDp = filteredBookings
      .filter((b) => b.status !== 'cancelled')
      .reduce((s, b) => s + getBookingPaymentSummary(b).remaining, 0);

    return {
      totalIncome,
      totalExpense,
      netProfit,
      sewaIncome,
      kantinIncome,
      byMethod,
      unpaidDp,
    };
  }, [filteredTx, filteredBookings]);

  // Grafik tren 7 hari terakhir
  const dailyTrend = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(dateRange.end, i - 6));
    const rows = days.map((d) => {
      const dayTx = transactions.filter((t) => t.date === d);
      const inc = dayTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const exp = dayTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      return { date: d, label: d.slice(8), inc, exp };
    });
    const maxVal = Math.max(100000, ...rows.map((r) => Math.max(r.inc, r.exp)));
    return { rows, maxVal };
  }, [transactions, dateRange.end]);

  // Analisis Jam Tersibuk & Okupansi Lapangan
  const analytics = useMemo(() => {
    const active = filteredBookings.filter((b) => b.status !== 'cancelled');
    const hourCounts: Record<string, number> = {};
    const courtStats: Record<string, { name: string; sessions: number; hours: number; revenue: number }> = {};

    courts.forEach((c) => {
      courtStats[c.id] = { name: c.name, sessions: 0, hours: 0, revenue: 0 };
    });

    active.forEach((b) => {
      const startH = Number(b.startTime.split(':')[0] || 0);
      const span = Math.max(1, Math.round(b.durationHours));
      for (let i = 0; i < span; i++) {
        const key = `${String(startH + i).padStart(2, '0')}:00`;
        hourCounts[key] = (hourCounts[key] || 0) + 1;
      }
      if (!courtStats[b.courtId]) {
        courtStats[b.courtId] = { name: b.courtName, sessions: 0, hours: 0, revenue: 0 };
      }
      courtStats[b.courtId].sessions += 1;
      courtStats[b.courtId].hours += b.durationHours;
      courtStats[b.courtId].revenue += b.courtTotal;
    });

    const topHours = Object.entries(hourCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const maxHourCount = Math.max(1, ...topHours.map((h) => h[1]));

    return {
      topHours,
      maxHourCount,
      courtRows: Object.values(courtStats).sort((a, b) => b.revenue - a.revenue),
    };
  }, [filteredBookings, courts]);

  const visibleTx = useMemo(
    () =>
      txFilter === 'all' ? filteredTx : filteredTx.filter((t) => t.type === txFilter),
    [filteredTx, txFilter]
  );

  const handleExportPdf = async () => {
    const res = await exportFinanceReportPdf(venue, dateRange.label, filteredTx, filteredBookings);
    showToast(res.message);
  };

  const handleExportExcel = async () => {
    const res = await exportFinanceExcel(venue, dateRange.label, filteredTx, filteredBookings);
    showToast(res.message);
  };

  const handleExportCsv = async () => {
    const res = await exportFinanceCsv(dateRange.label, filteredTx);
    showToast(res.message);
  };

  const handleShareSummary = () => {
    const text = buildFinanceSummaryText(venue, dateRange.label, filteredTx, filteredBookings);
    setShareText(text);
  };

  return (
    <div className="animate-fade-up space-y-4 pb-6 lg:pb-8">
      {/* Header */}
      <div className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 px-4 pt-safe pb-3 backdrop-blur-xl dark:border-white/[0.08] dark:bg-slate-900/85 lg:rounded-3xl lg:border">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="flex items-center gap-1.5 text-lg font-extrabold text-slate-900 dark:text-white">
              {isOwner && <Eye className="h-5 w-5 text-emerald-600" />}
              {isOwner ? 'Pantau Keuangan & Laporan' : 'Keuangan & Laporan'}
            </h1>
            <p className="text-xs text-slate-500">
              {dateRange.label}
              {isOwner && ' • Mode Pantau (Read-Only)'}
            </p>
          </div>
          {!isOwner && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowPos(true)}
                className="flex items-center gap-1 rounded-xl bg-amber-100 px-2.5 py-2 text-xs font-bold text-amber-800 active:scale-95 dark:bg-amber-500/20 dark:text-amber-300"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Kasir
              </button>
              <button
                type="button"
                onClick={() => setShowAddTx(true)}
                className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-sm active:scale-95"
              >
                <Plus className="h-4 w-4" />
                Catat
              </button>
            </div>
          )}
        </div>

        {/* Period Pills */}
        <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { key: 'today', label: 'Hari Ini' },
              { key: 'week', label: '7 Hari' },
              { key: 'month', label: 'Bulan Ini' },
              { key: 'custom', label: 'Kustom' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setPeriod(item.key)}
              className={`rounded-lg py-1.5 text-xs font-bold transition ${
                period === item.key
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {period === 'custom' && (
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        )}
      </div>

      <div className="space-y-4 px-4 lg:px-0">
        {/* Ringkasan Laba Bersih & KPI */}
        <div className="rounded-3xl bg-gradient-to-br from-slate-900 to-emerald-950 p-4 text-white shadow-lg">
          <p className="text-xs font-medium text-emerald-200">Laba Bersih Periode Ini</p>
          <p className="mt-1 text-2xl font-black tracking-tight">
            {formatRupiah(metrics.netProfit)}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="flex items-center gap-1 text-[11px] text-emerald-300">
                <TrendingUp className="h-3.5 w-3.5" />
                Total Pemasukan
              </p>
              <p className="mt-1 text-base font-extrabold">{formatRupiah(metrics.totalIncome)}</p>
              <p className="mt-0.5 text-[10px] text-slate-300">
                Sewa {formatRupiahCompact(metrics.sewaIncome)} • Kantin{' '}
                {formatRupiahCompact(metrics.kantinIncome)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="flex items-center gap-1 text-[11px] text-rose-300">
                <TrendingDown className="h-3.5 w-3.5" />
                Total Pengeluaran
              </p>
              <p className="mt-1 text-base font-extrabold">{formatRupiah(metrics.totalExpense)}</p>
              <p className="mt-0.5 text-[10px] text-amber-300">
                Sisa DP: {formatRupiahCompact(metrics.unpaidDp)}
              </p>
            </div>
          </div>

          {/* Metode Pembayaran */}
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center">
            <div>
              <p className="text-[10px] text-slate-400">Tunai</p>
              <p className="text-xs font-bold text-white">{formatRupiahCompact(metrics.byMethod.Tunai)}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400">QRIS</p>
              <p className="text-xs font-bold text-white">{formatRupiahCompact(metrics.byMethod.QRIS)}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400">Transfer</p>
              <p className="text-xs font-bold text-white">{formatRupiahCompact(metrics.byMethod.Transfer)}</p>
            </div>
          </div>
        </div>

        {/* Tombol Export PDF, Excel, CSV, Share WA */}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={handleExportPdf}
            className="flex flex-col items-center gap-1 rounded-2xl bg-white p-2.5 text-[11px] font-bold text-slate-700 shadow-sm ring-1 ring-slate-200 active:scale-95 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800"
          >
            <FileText className="h-5 w-5 text-rose-500" />
            PDF
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="flex flex-col items-center gap-1 rounded-2xl bg-white p-2.5 text-[11px] font-bold text-slate-700 shadow-sm ring-1 ring-slate-200 active:scale-95 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800"
          >
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            Excel
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex flex-col items-center gap-1 rounded-2xl bg-white p-2.5 text-[11px] font-bold text-slate-700 shadow-sm ring-1 ring-slate-200 active:scale-95 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800"
          >
            <Download className="h-5 w-5 text-sky-600" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleShareSummary}
            className="flex flex-col items-center gap-1 rounded-2xl bg-emerald-600 p-2.5 text-[11px] font-bold text-white shadow-sm active:scale-95"
          >
            <Share2 className="h-5 w-5" />
            Rekap WA
          </button>
        </div>

        {/* Grafik Tren 7 Hari */}
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-white">
              <BarChart3 className="h-4 w-4 text-emerald-600" />
              Tren Pemasukan vs Pengeluaran (7 Hari)
            </h2>
            <div className="flex items-center gap-2 text-[10px]">
              <span className="flex items-center gap-1 text-emerald-600">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Masuk
              </span>
              <span className="flex items-center gap-1 text-rose-500">
                <span className="h-2 w-2 rounded-full bg-rose-500" /> Keluar
              </span>
            </div>
          </div>

          <div className="flex h-32 items-end justify-between gap-2 pt-2">
            {dailyTrend.rows.map((r) => {
              const incPct = Math.round((r.inc / dailyTrend.maxVal) * 100);
              const expPct = Math.round((r.exp / dailyTrend.maxVal) * 100);
              return (
                <div key={r.date} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-24 w-full items-end justify-center gap-1">
                    <div
                      className="w-3 rounded-t-md bg-emerald-500 transition-all"
                      style={{ height: `${Math.max(4, incPct)}%` }}
                      title={`Masuk: ${formatRupiah(r.inc)}`}
                    />
                    <div
                      className="w-3 rounded-t-md bg-rose-400 transition-all"
                      style={{ height: `${Math.max(r.exp > 0 ? 4 : 0, expPct)}%` }}
                      title={`Keluar: ${formatRupiah(r.exp)}`}
                    />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-500">{r.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Okupansi Lapangan & Jam Tersibuk */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800">
            <h3 className="mb-2.5 text-xs font-extrabold text-slate-800 dark:text-white">
              Performa Lapangan
            </h3>
            <div className="space-y-2.5">
              {analytics.courtRows.map((c) => (
                <div key={c.name} className="text-xs">
                  <div className="flex justify-between font-bold text-slate-800 dark:text-slate-100">
                    <span>{c.name}</span>
                    <span className="text-emerald-600">{formatRupiah(c.revenue)}</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {c.sessions} booking • {c.hours} jam terpakai
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800">
            <h3 className="mb-2.5 text-xs font-extrabold text-slate-800 dark:text-white">
              Jam Tersibuk (Peak Hours)
            </h3>
            {analytics.topHours.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada data booking pada periode ini.</p>
            ) : (
              <div className="space-y-2">
                {analytics.topHours.map(([hour, cnt]) => (
                  <div key={hour} className="space-y-1">
                    <div className="flex justify-between text-[11px] font-bold">
                      <span className="text-slate-700 dark:text-slate-200">{hour} WIB</span>
                      <span className="text-emerald-600">{cnt} sesi</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${(cnt / analytics.maxHourCount) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Buku Kas / Daftar Transaksi */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Buku Kas ({visibleTx.length})
            </h2>
            <div className="flex gap-1">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'income', label: 'Masuk' },
                  { id: 'expense', label: 'Keluar' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTxFilter(f.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    txFilter === f.id
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {visibleTx.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
              Belum ada transaksi pada periode & filter ini.
            </div>
          ) : (
            <div className="space-y-2">
              {visibleTx.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          tx.type === 'income'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
                        }`}
                      >
                        {tx.category}
                      </span>
                      <span className="text-[10px] font-medium text-slate-400">
                        {tx.paymentMethod}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-bold text-slate-900 dark:text-white">
                      {tx.description}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {formatTanggalPendek(tx.date)} • {tx.time}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono-num text-sm font-extrabold ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatRupiah(tx.amount)}
                    </span>
                    {!isOwner && (
                      <button
                        type="button"
                        onClick={() => deleteTransaction(tx.id)}
                        aria-label="Hapus transaksi"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Modals */}
      <WalkInPosModal open={showPos} onClose={() => setShowPos(false)} />
      <AddTransactionModal open={showAddTx} onClose={() => setShowAddTx(false)} defaultType="expense" />
      {shareText && (
        <SharePreviewModal
          open={Boolean(shareText)}
          onClose={() => setShareText(null)}
          title={`Rekap Keuangan • ${dateRange.label}`}
          textContent={shareText}
        />
      )}
    </div>
  );
}
