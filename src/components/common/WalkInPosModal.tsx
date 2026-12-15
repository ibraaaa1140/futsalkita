import { useMemo, useState } from 'react';
import { Minus, Plus, QrCode, ShoppingCart } from 'lucide-react';
import { ModalSheet } from './ModalSheet';
import { QrisPaymentModal } from './QrisPaymentModal';
import { useApp } from '../../context/AppContext';
import type { BookingAddonItem, PaymentMethod } from '../../types';
import { formatRupiah } from '../../utils/formatters';

interface WalkInPosModalProps {
  open: boolean;
  onClose: () => void;
}

const METHODS: PaymentMethod[] = ['Tunai', 'QRIS', 'Transfer'];

export function WalkInPosModal({ open, onClose }: WalkInPosModalProps) {
  const { products, createWalkInSale, showToast } = useApp();
  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const [cart, setCart] = useState<BookingAddonItem[]>([]);
  const [method, setMethod] = useState<PaymentMethod>('Tunai');
  const [note, setNote] = useState('');
  const [showQris, setShowQris] = useState(false);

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

  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);

  const finishSale = async () => {
    if (cart.length === 0) return;
    await createWalkInSale(cart, method, note);
    setCart([]);
    setNote('');
    setShowQris(false);
    onClose();
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (method === 'QRIS') {
      setShowQris(true);
      return;
    }
    await finishSale();
  };

  return (
    <>
      <ModalSheet
        open={open}
        onClose={onClose}
        title="Kasir Kantin & Sewa Perlengkapan"
        subtitle="Penjualan langsung otomatis mengurangi stok & masuk kas"
        footer={
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-1.5">
              {METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`rounded-xl py-2 text-xs font-bold ${
                    method === m
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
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
        }
      >
        <div className="space-y-3">
          {activeProducts.map((p) => {
            const qty = cart.find((c) => c.productId === p.id)?.qty || 0;
            const outOfStock = p.stock !== null && p.stock <= 0;
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-2xl border p-3 transition ${
                  qty > 0
                    ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-800/60'
                }`}
              >
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{p.name}</p>
                  <p className="text-xs text-slate-500">
                    {p.category} •{' '}
                    <span className="font-semibold text-emerald-600">{formatRupiah(p.price)}</span>
                    {p.stock !== null && (
                      <span
                        className={`ml-1.5 font-semibold ${
                          outOfStock ? 'text-rose-500' : p.stock <= 5 ? 'text-amber-600' : 'text-slate-400'
                        }`}
                      >
                        • {outOfStock ? 'Habis' : `Stok ${p.stock}`}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => updateQty(p.id, -1)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-5 text-center text-sm font-extrabold text-slate-900 dark:text-white">
                    {qty}
                  </span>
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
            );
          })}

          <input
            type="text"
            placeholder="Catatan pembeli (misal: Lapangan 1, penonton, dll.)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      </ModalSheet>

      <QrisPaymentModal
        open={showQris}
        onClose={() => setShowQris(false)}
        amount={total}
        title={`Kasir Kantin (${cart.map((c) => `${c.name} x${c.qty}`).join(', ')})`}
        reference={`POS-${Date.now().toString().slice(-6)}`}
        confirmLabel="Dana QRIS Diterima • Selesaikan Transaksi"
        onConfirmPaid={finishSale}
      />
    </>
  );
}
