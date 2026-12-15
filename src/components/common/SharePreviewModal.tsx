import { useState } from 'react';
import { Copy, Image as ImageIcon, MessageCircle, Share2, Check } from 'lucide-react';
import { ModalSheet } from './ModalSheet';
import { shareImageDataUrl, shareTextToWhatsApp } from '../../utils/nativeBridge';
import { normalizeWhatsAppPhone } from '../../utils/formatters';
import { useApp } from '../../context/AppContext';

interface SharePreviewModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  textContent: string;
  imageDataUrl?: string;
  imageFileName?: string;
  defaultPhone?: string;
}

export function SharePreviewModal({
  open,
  onClose,
  title,
  textContent,
  imageDataUrl,
  imageFileName = 'futsalkita-share.png',
  defaultPhone = '',
}: SharePreviewModalProps) {
  const { showToast } = useApp();
  const [mode, setMode] = useState<'image' | 'text'>(imageDataUrl ? 'image' : 'text');
  const [copied, setCopied] = useState(false);

  const handleShareTextWa = async () => {
    const res = await shareTextToWhatsApp(textContent, normalizeWhatsAppPhone(defaultPhone), true);
    if (res === 'clipboard') {
      showToast('Teks disalin ke clipboard! Siap ditempel di WhatsApp.');
    } else {
      showToast('Membuka WhatsApp...');
    }
  };

  const handleShareImageWa = async () => {
    if (!imageDataUrl) return;
    const res = await shareImageDataUrl(imageDataUrl, imageFileName, title, true);
    if (res === 'download') {
      showToast('Gambar berhasil diunduh!');
    } else {
      showToast('Membagikan gambar ke WhatsApp...');
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(textContent);
      setCopied(true);
      showToast('Teks rekap disalin ke clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Gagal menyalin teks.', 'error');
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={title}
      subtitle="Bagikan otomatis ke WhatsApp dalam bentuk gambar atau teks rapi"
    >
      {imageDataUrl && (
        <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode('image')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'image'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <ImageIcon className="h-4 w-4" />
            Kartu Gambar
          </button>
          <button
            type="button"
            onClick={() => setMode('text')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'text'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <MessageCircle className="h-4 w-4" />
            Format Teks WA
          </button>
        </div>
      )}

      {mode === 'image' && imageDataUrl ? (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 dark:border-slate-700">
            <img
              src={imageDataUrl}
              alt={title}
              className="mx-auto max-h-[52vh] w-full object-contain"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleShareImageWa}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm active:scale-95"
            >
              <Share2 className="h-4 w-4" />
              Bagikan Gambar WA
            </button>
            <button
              type="button"
              onClick={handleShareTextWa}
              className="flex items-center justify-center gap-2 rounded-xl border border-emerald-600 px-4 py-3 text-sm font-bold text-emerald-700 active:scale-95 dark:text-emerald-400"
            >
              <MessageCircle className="h-4 w-4" />
              Kirim Teks WA
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <pre className="max-h-[46vh] overflow-y-auto whitespace-pre-wrap rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100">
            {textContent}
          </pre>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleShareTextWa}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm active:scale-95"
            >
              <MessageCircle className="h-4 w-4" />
              Kirim ke WhatsApp
            </button>
            <button
              type="button"
              onClick={handleCopyText}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Tersalin!' : 'Salin Teks'}
            </button>
          </div>
        </div>
      )}
    </ModalSheet>
  );
}
