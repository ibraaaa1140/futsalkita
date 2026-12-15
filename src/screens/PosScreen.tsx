import { useMemo, useState } from 'react';
import { Minus, Plus, QrCode, Receipt, ShoppingBag, ShoppingCart, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { BookingAddonItem, PaymentMethod, ProductCategory } from '../types';
import { formatRupiah, getTodayDateStr } from '../utils/formatters';
import { QrisPaymentModal } from '../components/common/QrisPaymentModal';
import { AddTransactionModal } from '../components/common/AddTransactionModal';

const METHODS: PaymentMethod[] = ['Tunai', 'QRIS', 'Transfer'];
const CAT_FILTERS: Array<'Semua' | ProductCategory> = [
  'Semua',
  'Minuman',
  'Makanan',
  'Sewa Perlengkapan',
  'Lainnya',
];

export function PosScreen() {
  const { products, transactions, venue, createWalkInSale, showToast } = useApp();
  const today = getTodayDateStr();
  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const [catFilter, setCatFilter] = useState<'Semua' | ProductCategory>('Semua');
  const [cart, setCart] = useState<BookingAddonItem[]>([]);
  const [method, setMethod] = useState<PaymentMethod>('Tunai');
  const [note, setNote] = useState('');
  const [showQris, setShowQris] = useState(false);
  const [showExpense, setShowExpense] = useState(false);

  const visibleProducts = useMemo(
    () =>
      catFilter === 'Semua'
        ? activeProducts
        : activeProducts.filter((p) => p.category === catFilter),
    [activeProducts, catFilter]
  );

  const todayKantinTx = useMemo(
    () =>
      transactions.filter(
        (t) => t.date === today && t.type === 'income' && t.category === 'Kantin & Perlengkapan'
      ),
    [transactions, today]
  );

  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);

  const updateQty = (prodId: string, delta: number) => {
    const prod = activeProducts.find((p) => p.id === prodId);
    if (!prod) return;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === prodId);
      const cur = idx >= 0 ? prev[idx].qty : 0;
      if (delta > 0 && prod.stock !== null && cur >= prod.stock) {
        showToast(`Stok ${prod.name} tersisa ${prod.stock}.`, 'error');
        return prev;
      }
      if (idx === -1 && delta > 0) {
        return [...prev, { productId: prod.id, name: prod.name, category: prod.category, price: prod.price, qty: 1 }];
      }
      if (idx >= 0) {
        const nextQty = prev[idx].qty + delta;
        if (nextQty <= 0) return prev.filter((i) => i.productId !== prodId);
        return prev.map((i, k) => (k === idx ? { ...i, qty: nextQty } : i));
      }
      return prev;
    });
  };

  const completeSale = async () => {
    if (cart.length === 0) return;
    await createWalkInSale(cart, method, note);
    setCart([]);
    setNote('');
    setShowQris(false);
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (method === 'QRIS') {
      setShowQris(true);
      return;
    }
    await completeSale();
  };

  return (
    <div className="animate-fade-up space-y-4 pb-6 lg:pb-8">
      <div className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 px-4 pt-safe pb-3 backdrop-blur-xl dark:border-white/[0.08] dark:bg-slate-900/85 lg:rounded-3xl lg:border">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Kasir Kantin &amp; Perlengkapan
            </h1>
            <p className="text-xs text-slate-500">
              {venue.name} • Penjualan cepat dengan QRIS Dinamis &amp; potong stok otomatis
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowExpense(true)}
              className="flex items-center gap-1 rounded-xl bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-600 active:scale-95 dark:bg-rose-500/15 dark:text-rose-300"
            >
              <Receipt className="h-3.5 w-3.5" />
              + Keluar
            </button>
            <span className="rounded-xl bg-amber-100 px-3 py-2 text-xs font-extrabold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
              {formatRupiah(todayKantinTx.reduce((s, t) => s + t.amount, 0))}
            </span>
          </div>
        </div>

        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
          {CAT_FILTERS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                catFilter === cat
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 px-4 lg:grid-cols-12 lg:px-0">
        {/* Grid Produk */}
        <div className="space-y-3 lg:col-span-7">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {visibleProducts.map((p) => {
              const qty = cart.find((c) => c.productId === p.id)?.qty || 0;
              const outOfStock = p.stock !== null && p.stock <= 0;
              return (
                <div
                  key={p.id}
                  className={`flex flex-col justify-between rounded-2xl border p-3.5 transition ${
                    qty > 0
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{p.name}</p>
                      {p.stock !== null && (
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            outOfStock
                              ? 'bg-rose-100 text-rose-700'
                              : p.stock <= 5
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {outOfStock ? 'Habis' : `Stok ${p.stock}`}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">{p.category}</p>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                      {formatRupiah(p.price)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateQty(p.id, -1)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-5 text-center text-sm font-extrabold">{qty}</span>
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => updateQty(p.id, 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white active:scale-95 disabled:opacity-40"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Keranjang & Checkout */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-white">
                <ShoppingBag className="h-4 w-4 text-emerald-600" />
                Keranjang Belanja ({cart.reduce((s, i) => s + i.qty, 0)})
              </h2>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="flex items-center gap-1 text-[11px] font-bold text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Kosongkan
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-400 dark:bg-slate-800/60">
                Ketuk tombol + pada produk untuk menambahkan ke keranjang.
              </p>
            ) : (
              <div className="space-y-2">
                {cart.map((item) => (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{item.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {formatRupiah(item.price)} × {item.qty}
                      </p>
                    </div>
                    <span className="font-extrabold text-slate-900 dark:text-white">
                      {formatRupiah(item.price * item.qty)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Total Bayar</span>
                <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                  {formatRupiah(total)}
                </span>
              </div>

              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Catatan (misal: Meja 2 / Lapangan 1)"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />

              <div className="grid grid-cols-3 gap-1.5">
                {METHODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`rounded-xl py-2 text-xs font-bold ${
                      method === m
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={cart.length === 0}
                onClick={handleCheckout}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow active:scale-95 disabled:opacity-50"
              >
                {method === 'QRIS' ? (
                  <QrCode className="h-4 w-4" />
                ) : (
                  <ShoppingCart className="h-4 w-4" />
                )}
                {method === 'QRIS'
                  ? `Tampilkan QRIS ${formatRupiah(total)}`
                  : `Bayar ${formatRupiah(total)} (${method})`}
              </button>
            </div>
          </div>

          {/* Penjualan Kantin Hari Ini */}
          {todayKantinTx.length > 0 && (
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
              <p className="mb-2 text-xs font-extrabold text-slate-700 dark:text-slate-200">
                Transaksi Kantin Hari Ini ({todayKantinTx.length})
              </p>
              <div className="space-y-1.5">
                {todayKantinTx.slice(0, 6).map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60"
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                        {t.description}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {t.time} • {t.paymentMethod}
                      </p>
                    </div>
                    <span className="font-extrabold text-emerald-600">
                      +{formatRupiah(t.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <QrisPaymentModal
        open={showQris}
        onClose={() => setShowQris(false)}
        amount={total}
        title={`Kasir Kantin (${cart.map((c) => `${c.name} x${c.qty}`).join(', ')})`}
        reference={`POS-${Date.now().toString().slice(-6)}`}
        confirmLabel="Dana QRIS Diterima • Selesaikan Transaksi"
        onConfirmPaid={completeSale}
      />

      <AddTransactionModal
        open={showExpense}
        onClose={() => setShowExpense(false)}
        defaultType="expense"
      />
    </div>
  );
}
