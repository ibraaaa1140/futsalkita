import { useEffect, useState } from 'react';
import { ModalSheet } from './ModalSheet';
import { useApp } from '../../context/AppContext';
import type {
  ExpenseCategory,
  IncomeCategory,
  PaymentMethod,
  TransactionCategory,
  TransactionType,
} from '../../types';
import { getTodayDateStr } from '../../utils/formatters';

interface AddTransactionModalProps {
  open: boolean;
  onClose: () => void;
  defaultType?: TransactionType;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Listrik & Air',
  'Gaji Karyawan',
  'Perawatan Lapangan',
  'Stok Kantin',
  'Perlengkapan & Bola',
  'Kebersihan',
  'Operasional Lainnya',
];

const INCOME_CATEGORIES: IncomeCategory[] = [
  'Sewa Lapangan',
  'Kantin & Perlengkapan',
  'Pemasukan Lainnya',
];

const METHODS: PaymentMethod[] = ['Tunai', 'QRIS', 'Transfer'];
const QUICK_AMOUNTS = [25000, 50000, 100000, 200000, 500000];

export function AddTransactionModal({
  open,
  onClose,
  defaultType = 'expense',
}: AddTransactionModalProps) {
  const { addManualTransaction, showToast } = useApp();
  const [type, setType] = useState<TransactionType>(defaultType);
  const [date, setDate] = useState(getTodayDateStr());
  const [category, setCategory] = useState<TransactionCategory>(
    defaultType === 'expense' ? 'Listrik & Air' : 'Pemasukan Lainnya'
  );
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');

  useEffect(() => {
    if (!open) return;
    setType(defaultType);
    setDate(getTodayDateStr());
    setCategory(defaultType === 'expense' ? 'Listrik & Air' : 'Pemasukan Lainnya');
    setAmount('');
    setDescription('');
    setPaymentMethod('Tunai');
  }, [open, defaultType]);

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleSwitchType = (nextType: TransactionType) => {
    setType(nextType);
    setCategory(nextType === 'expense' ? 'Listrik & Air' : 'Pemasukan Lainnya');
  };

  const handleSubmit = async () => {
    const num = Number(amount);
    if (!num || num <= 0) {
      showToast('Masukkan nominal lebih dari Rp 0.', 'error');
      return;
    }
    await addManualTransaction({
      date,
      type,
      category,
      description,
      amount: num,
      paymentMethod,
    });
    onClose();
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={type === 'expense' ? 'Catat Pengeluaran Usaha' : 'Catat Pemasukan Lain'}
      subtitle="Otomatis terhitung di laporan laba-rugi"
      footer={
        <button
          type="button"
          onClick={handleSubmit}
          className={`w-full rounded-xl py-3.5 text-sm font-bold text-white shadow active:scale-95 ${
            type === 'expense' ? 'bg-rose-600' : 'bg-emerald-600'
          }`}
        >
          Simpan {type === 'expense' ? 'Pengeluaran' : 'Pemasukan'}
        </button>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => handleSwitchType('expense')}
            className={`rounded-lg py-2 text-xs font-bold ${
              type === 'expense' ? 'bg-rose-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Pengeluaran (-)
          </button>
          <button
            type="button"
            onClick={() => handleSwitchType('income')}
            className={`rounded-lg py-2 text-xs font-bold ${
              type === 'income' ? 'bg-emerald-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Pemasukan (+)
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Nominal (Rp)
          </label>
          <input
            type="number"
            inputMode="numeric"
            placeholder="Contoh: 150000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-lg font-extrabold text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {QUICK_AMOUNTS.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setAmount(String(val))}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 active:scale-95 dark:bg-slate-800 dark:text-slate-300"
              >
                {(val / 1000).toLocaleString('id-ID')}rb
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Kategori
          </label>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  category === cat
                    ? type === 'expense'
                      ? 'bg-rose-600 text-white'
                      : 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Tanggal
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Metode
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Keterangan
          </label>
          <input
            type="text"
            placeholder={
              type === 'expense'
                ? 'Contoh: Beli token listrik lampu lapangan 1'
                : 'Contoh: Sewa parkir turnamen / sponsor'
            }
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      </div>
    </ModalSheet>
  );
}
