import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, QrCode, Share2, Copy, Check } from 'lucide-react';
import { ModalSheet } from './ModalSheet';
import { useApp } from '../../context/AppContext';
import { formatRupiah } from '../../utils/formatters';
import {
  generateDynamicQris,
  renderQrisCodeDataUrl,
  renderQrisPaymentCardPng,
} from '../../utils/qris';
import { shareImageDataUrl } from '../../utils/nativeBridge';

interface QrisPaymentModalProps {
  open: boolean;
  onClose: () => void;
  amount: number;
  title: string;
  reference: string;
  confirmLabel?: string;
  onConfirmPaid?: () => Promise<void> | void;
}

export function QrisPaymentModal({
  open,
  onClose,
  amount,
  title,
  reference,
  confirmLabel,
  onConfirmPaid,
}: QrisPaymentModalProps) {
  const { venue, currentUser, showToast } = useApp();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [dynamicString, setDynamicString] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setQrDataUrl('');
    setDynamicString('');

    if (!venue.qrisStaticPayload) {
      setError('Pembayaran QRIS belum diaktifkan. Owner dapat mengupload QRIS resmi toko di menu Kelola → QRIS Toko.');
      return;
    }

    (async () => {
      try {
        const dyn = generateDynamicQris(venue.qrisStaticPayload, amount);
        const url = await renderQrisCodeDataUrl(dyn);
        setDynamicString(dyn);
        setQrDataUrl(url);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal membuat QRIS dinamis.');
      }
    })();
  }, [open, amount, venue.qrisStaticPayload]);

  const handleShareCard = async () => {
    if (!dynamicString) return;
    setSharing(true);
    try {
      const cardPng = await renderQrisPaymentCardPng({
        venueName: venue.name,
        merchantName: venue.qrisMerchantName || venue.name,
        merchantCity: venue.qrisMerchantCity || 'INDONESIA',
        amount,
        title,
        reference,
        dynamicQrisString: dynamicString,
      });
      const res = await shareImageDataUrl(
        cardPng,
        `QRIS_${reference.replace(/[^a-zA-Z0-9_-]/g, '')}_${Math.round(amount)}.png`,
        `QRIS Pembayaran ${venue.name} - ${formatRupiah(amount)}`,
        true
      );
      showToast(res === 'download' ? 'Kartu QRIS berhasil diunduh!' : 'Membagikan kartu QRIS...');
    } catch {
      showToast('Gagal membuat gambar kartu QRIS.', 'error');
    } finally {
      setSharing(false);
    }
  };

  const handleCopyPayload = async () => {
    if (!dynamicString) return;
    try {
      await navigator.clipboard.writeText(dynamicString);
      setCopied(true);
      showToast('String QRIS dinamis disalin!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Gagal menyalin string QRIS.', 'error');
    }
  };

  const defaultBtnLabel =
    confirmLabel ||
    (currentUser?.role === 'pelanggan'
      ? 'Saya Sudah Bayar via QRIS'
      : 'Konfirmasi Dana QRIS Diterima');

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="Pembayaran QRIS Dinamis"
      subtitle={`${venue.name} • Nominal otomatis terisi saat discan`}
      footer={
        onConfirmPaid && !error ? (
          <button
            type="button"
            onClick={async () => {
              await onConfirmPaid();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-md active:scale-95"
          >
            <CheckCircle2 className="h-4 w-4" />
            {defaultBtnLabel}
          </button>
        ) : undefined
      }
    >
      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">QRIS Belum Tersedia</p>
              <p className="mt-1">{error}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Kartu Nominal */}
          <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-800 p-4 text-center text-white shadow">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">
              {venue.qrisMerchantName || venue.name} • {venue.qrisMerchantCity || 'INDONESIA'}
            </p>
            <p className="mt-1 text-3xl font-black tracking-tight">{formatRupiah(amount)}</p>
            <p className="mt-1 text-xs text-emerald-100">
              {title} • <span className="font-mono">{reference}</span>
            </p>
          </div>

          {/* Gambar QR Code Dinamis */}
          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 shadow-inner dark:border-slate-700 dark:bg-slate-950">
            <div className="mb-2 flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <QrCode className="h-3.5 w-3.5" />
              QRIS Dinamis • Nominal Terkunci
            </div>
            {qrDataUrl ? (
              <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
                <img
                  src={qrDataUrl}
                  alt={`QRIS ${formatRupiah(amount)}`}
                  className="h-60 w-60 object-contain"
                />
              </div>
            ) : (
              <div className="flex h-60 w-60 items-center justify-center text-xs text-slate-400">
                Menghasilkan QRIS...
              </div>
            )}
            <p className="mt-2.5 text-center text-[11px] text-slate-500 dark:text-slate-400">
              Scan menggunakan GoPay, OVO, DANA, ShopeePay, BCA Mobile, Livin&apos;, BRImo, atau aplikasi bank lainnya.
            </p>
          </div>

          {/* Aksi Bagikan Kartu QRIS / Salin Payload */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={sharing || !qrDataUrl}
              onClick={handleShareCard}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white active:scale-95 disabled:opacity-50 dark:bg-emerald-700"
            >
              <Share2 className="h-4 w-4" />
              {sharing ? 'Menyiapkan...' : 'Bagikan / Unduh QRIS'}
            </button>
            <button
              type="button"
              onClick={handleCopyPayload}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Tersalin!' : 'Salin String QRIS'}
            </button>
          </div>
        </div>
      )}
    </ModalSheet>
  );
}
