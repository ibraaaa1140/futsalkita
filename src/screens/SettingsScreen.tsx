import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Camera,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  LogOut,
  MessageCircle,
  Moon,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type {
  AppUser,
  Court,
  Customer,
  Product,
  ProductCategory,
  SurfaceType,
  UserRole,
} from '../types';
import {
  formatRupiah,
  generateId,
  getTodayDateStr,
  normalizeWhatsAppPhone,
} from '../utils/formatters';
import { validateBackupJson, type BackupValidationResult } from '../utils/backup';
import { decodeQrisFromImageFile, parseQrisInfo } from '../utils/qris';
import { getCourtImage, getHeroImage, getVenueLogo } from '../utils/courtVisuals';
import { saveAndShareFile, shareTextToWhatsApp } from '../utils/nativeBridge';
import { ModalSheet } from '../components/common/ModalSheet';
import { QrisPaymentModal } from '../components/common/QrisPaymentModal';

type ManageSubTab = 'venue' | 'qris' | 'courts' | 'products' | 'customers' | 'users' | 'backup';

const SURFACES: SurfaceType[] = ['Vinyl', 'Rumput Sintetis', 'Interlock', 'Semen'];
const COURT_COLORS = ['#059669', '#0284c7', '#d97706', '#7c3aed', '#db2777'];
const PRODUCT_CATS: ProductCategory[] = ['Minuman', 'Makanan', 'Sewa Perlengkapan', 'Lainnya'];

function resizeImageFile(
  file: File,
  targetW: number,
  targetH: number,
  mime: 'image/png' | 'image/jpeg' = 'image/jpeg',
  quality = 0.84
): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas tidak tersedia.'));
        return;
      }

      // Cover crop agar proporsi 16:9 atau 1:1 rapi tanpa gepeng
      const imgRatio = img.width / img.height;
      const targetRatio = targetW / targetH;
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh = img.height;

      if (imgRatio > targetRatio) {
        sw = img.height * targetRatio;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / targetRatio;
        sy = (img.height - sh) / 2;
      }

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL(mime, quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal memuat file gambar.'));
    };
    img.src = url;
  });
}

export function SettingsScreen() {
  const {
    venue,
    users,
    courts,
    products,
    customers,
    bookings,
    transactions,
    activityLogs,
    currentUser,
    saveVenueProfile,
    toggleTheme,
    saveCourt,
    deleteCourt,
    saveProduct,
    deleteProduct,
    saveCustomer,
    deleteCustomer,
    saveUser,
    deleteUser,
    buildBackupPayload,
    restoreFromBackup,
    clearOperationalData,
    logout,
    showToast,
  } = useApp();

  const isOwner = currentUser?.role === 'owner';

  // Owner: akses penuh ke seluruh tab Kelola; Kasir: HANYA Stok Kantin & Pelanggan
  const [subTab, setSubTab] = useState<ManageSubTab>(isOwner ? 'venue' : 'products');

  useEffect(() => {
    if (!isOwner && subTab !== 'products' && subTab !== 'customers') {
      setSubTab('products');
    }
  }, [isOwner, subTab]);

  // Venue form (Owner)
  const [venueDraft, setVenueDraft] = useState(venue);
  useEffect(() => setVenueDraft(venue), [venue]);

  // QRIS Upload & Test states (Owner)
  const [qrisManualInput, setQrisManualInput] = useState('');
  const [qrisDecoding, setQrisDecoding] = useState(false);
  const [qrisTestAmount, setQrisTestAmount] = useState(100000);
  const [showQrisTestModal, setShowQrisTestModal] = useState(false);

  // Modals
  const [courtModal, setCourtModal] = useState<Court | null>(null);
  const [productModal, setProductModal] = useState<Product | null>(null);
  const [customerModal, setCustomerModal] = useState<Customer | null>(null);
  const [userModal, setUserModal] = useState<AppUser | null>(null);
  const [custQuery, setCustQuery] = useState('');

  // Backup restore preview (Owner)
  const [restorePreview, setRestorePreview] = useState<BackupValidationResult | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [revealedPassIds, setRevealedPassIds] = useState<Record<string, boolean>>({});

  const customerStats = useMemo(() => {
    const map: Record<string, { visits: number; spend: number }> = {};
    bookings
      .filter((b) => b.status !== 'cancelled')
      .forEach((b) => {
        const key = b.customerId || b.customerName.toLowerCase();
        if (!map[key]) map[key] = { visits: 0, spend: 0 };
        map[key].visits += 1;
        map[key].spend += b.grandTotal;
      });
    return map;
  }, [bookings]);

  const filteredCustomers = useMemo(() => {
    const q = custQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q));
  }, [customers, custQuery]);

  // === IMAGE UPLOAD HANDLERS (Owner) ===
  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeImageFile(file, 256, 256, 'image/png', 0.92);
      setVenueDraft((prev) => ({ ...prev, logoDataUrl: dataUrl }));
      showToast('Logo siap! Klik "Simpan Profil Venue" untuk menerapkan.');
    } catch {
      showToast('Gagal memuat gambar logo.', 'error');
    }
  };

  const handleUploadHeroPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeImageFile(file, 1280, 720, 'image/jpeg', 0.82);
      setVenueDraft((prev) => ({ ...prev, heroImageDataUrl: dataUrl }));
      showToast('Foto latar utama siap! Klik "Simpan Profil Venue" untuk menerapkan.');
    } catch {
      showToast('Gagal memuat foto latar.', 'error');
    }
  };

  const handleUploadCourtPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !courtModal) return;
    try {
      const dataUrl = await resizeImageFile(file, 960, 540, 'image/jpeg', 0.82);
      setCourtModal({ ...courtModal, imageDataUrl: dataUrl });
      showToast('Foto lapangan siap! Klik "Simpan Lapangan" untuk menerapkan.');
    } catch {
      showToast('Gagal memuat foto lapangan.', 'error');
    }
  };

  // === QRIS UPLOAD HANDLERS (Owner) ===
  const handleUploadQrisImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setQrisDecoding(true);
    try {
      const decodedPayload = await decodeQrisFromImageFile(file);
      const parsed = parseQrisInfo(decodedPayload);
      if (!parsed.valid) {
        showToast(parsed.error || 'Gambar QR bukan QRIS pembayaran yang valid.', 'error');
        return;
      }
      await saveVenueProfile({
        ...venue,
        qrisStaticPayload: parsed.raw,
        qrisMerchantName: parsed.merchantName,
        qrisMerchantCity: parsed.merchantCity,
        qrisUploadedAt: new Date().toISOString(),
      });
      showToast(`QRIS "${parsed.merchantName}" berhasil diaktifkan!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membaca gambar QRIS.', 'error');
    } finally {
      setQrisDecoding(false);
    }
  };

  const handleSaveManualQrisString = async () => {
    const parsed = parseQrisInfo(qrisManualInput);
    if (!parsed.valid) {
      showToast(parsed.error || 'String QRIS tidak valid.', 'error');
      return;
    }
    await saveVenueProfile({
      ...venue,
      qrisStaticPayload: parsed.raw,
      qrisMerchantName: parsed.merchantName,
      qrisMerchantCity: parsed.merchantCity,
      qrisUploadedAt: new Date().toISOString(),
    });
    setQrisManualInput('');
    showToast(`QRIS "${parsed.merchantName}" berhasil disimpan!`);
  };

  const handleClearQris = async () => {
    await saveVenueProfile({
      ...venue,
      qrisStaticPayload: '',
      qrisMerchantName: '',
      qrisMerchantCity: '',
      qrisUploadedAt: undefined,
    });
    showToast('QRIS toko dinonaktifkan.', 'info');
  };

  const handleExportBackup = async () => {
    const payload = await buildBackupPayload();
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const fileName = `Backup_FutsalKita_${getTodayDateStr()}.json`;
    const res = await saveAndShareFile(blob, fileName, 'application/json');
    showToast(res.message);
  };

  const handleSelectRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = validateBackupJson(String(reader.result || ''));
      if (!result.valid) {
        showToast(result.error || 'File backup tidak valid.', 'error');
        return;
      }
      setRestorePreview(result);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const navTabs = isOwner
    ? ([
        { id: 'venue', label: 'Profil & Foto', icon: Building2 },
        { id: 'qris', label: 'QRIS Toko', icon: QrCode },
        { id: 'courts', label: `Lapangan (${courts.length})`, icon: Layers },
        { id: 'products', label: `Stok Kantin (${products.length})`, icon: ShoppingBag },
        { id: 'customers', label: `Pelanggan (${customers.length})`, icon: Users },
        { id: 'users', label: `Akun User (${users.length})`, icon: ShieldCheck },
        { id: 'backup', label: 'Backup Data', icon: Database },
      ] as const)
    : ([
        { id: 'products', label: `Stok Kantin (${products.length})`, icon: ShoppingBag },
        { id: 'customers', label: `Pelanggan (${customers.length})`, icon: Users },
      ] as const);

  return (
    <div className="club-reveal space-y-4 pb-6 lg:pb-8">
      {/* Header */}
      <div className="club-header sticky top-0 z-20 border-b px-4 pt-safe pb-3 lg:rounded-2xl lg:border">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-lg font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
              {isOwner ? 'Kelola Web & Pengaturan Owner' : 'Kelola Stok Kantin & Pelanggan'}
            </h1>
            <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">
              {isOwner
                ? `${venue.name} · Logo, Foto Lapangan, QRIS, Tarif, Stok, User & Backup`
                : `Akses Kasir · ${venue.name}`}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={venue.theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDE7DC] text-[#181C19] transition hover:bg-[#DED7CA] dark:bg-[#232C27] dark:text-[#F4F0E8]"
            >
              {venue.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#FDBA74]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={logout}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#F4C2BE] bg-[#FCE8E6] px-3 text-xs font-bold text-[#9F1239] dark:border-[#9F1239]/40 dark:bg-[#9F1239]/20 dark:text-[#FDA4AF]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Keluar
            </button>
          </div>
        </div>

        {/* Sub-navigation pills */}
        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
          {navTabs.map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                aria-pressed={active}
                className={`flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition ${
                  active
                    ? 'bg-[#14532D] text-white dark:bg-[#1F7A44]'
                    : 'bg-[#EDE7DC] text-[#4E5650] hover:text-[#181C19] dark:bg-[#232C27] dark:text-[#B2BCB5]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-4 lg:px-0">
        {/* 1. PROFIL VENUE, LOGO & FOTO LATAR UTAMA (OWNER ONLY) */}
        {isOwner && subTab === 'venue' && (
          <div className="club-card space-y-4 rounded-3xl p-4 sm:p-5">
            {/* Logo Lapangan Uploader */}
            <div className="flex items-center gap-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 dark:border-emerald-500/25 dark:bg-emerald-500/10">
              <img
                src={getVenueLogo(venueDraft.logoDataUrl)}
                alt="Logo Lapangan"
                className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-md ring-2 ring-emerald-400/50"
              />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
                  <ImageIcon className="h-3.5 w-3.5 text-emerald-600" />
                  Logo Identitas Lapangan
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Tampil di navbar web, sidebar, gambar Slot Kosong, dan Struk Digital.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm active:scale-95">
                    <Upload className="h-3.5 w-3.5" />
                    Ganti Logo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadLogo}
                      className="hidden"
                    />
                  </label>
                  {venueDraft.logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setVenueDraft({ ...venueDraft, logoDataUrl: '' })}
                      className="rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700"
                    >
                      Logo Default
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Foto Latar Utama (Halaman Depan & Banner Dashboard) */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
              <div className="relative h-36 overflow-hidden">
                <img
                  src={getHeroImage(venueDraft)}
                  alt="Foto Latar Utama"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
                <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-2 text-white">
                  <div>
                    <p className="text-xs font-extrabold">Foto Latar Halaman Utama</p>
                    <p className="text-[10px] text-slate-200">
                      Tampil di halaman depan dan header dashboard
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 shadow active:scale-95">
                      <Camera className="h-3.5 w-3.5" />
                      Ganti Foto
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadHeroPhoto}
                        className="hidden"
                      />
                    </label>
                    {venueDraft.heroImageDataUrl && (
                      <button
                        type="button"
                        onClick={() => setVenueDraft({ ...venueDraft, heroImageDataUrl: '' })}
                        className="rounded-xl bg-[#181C19]/85 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#181C19]"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Nama Lapangan / Tempat Futsal
                </label>
                <input
                  type="text"
                  value={venueDraft.name}
                  onChange={(e) => setVenueDraft({ ...venueDraft, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Tagline / Deskripsi Singkat
                </label>
                <input
                  type="text"
                  value={venueDraft.tagline || ''}
                  onChange={(e) => setVenueDraft({ ...venueDraft, tagline: e.target.value })}
                  placeholder="Arena Futsal Standar Turnamen"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Alamat Lengkap
                </label>
                <input
                  type="text"
                  value={venueDraft.address}
                  onChange={(e) => setVenueDraft({ ...venueDraft, address: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Nomor WhatsApp Admin
                </label>
                <input
                  type="tel"
                  value={venueDraft.phone}
                  onChange={(e) => setVenueDraft({ ...venueDraft, phone: e.target.value })}
                  placeholder="08xxxxxxxxxx"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    Jam Buka
                  </label>
                  <select
                    value={venueDraft.openHour}
                    onChange={(e) => setVenueDraft({ ...venueDraft, openHour: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {Array.from({ length: 14 }, (_, i) => i + 5).map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    Jam Tutup
                  </label>
                  <select
                    value={venueDraft.closeHour}
                    onChange={(e) => setVenueDraft({ ...venueDraft, closeHour: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 13).map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Catatan Kaki Struk (Footer)
                </label>
                <textarea
                  rows={2}
                  value={venueDraft.receiptFooter}
                  onChange={(e) => setVenueDraft({ ...venueDraft, receiptFooter: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <button
                type="button"
                onClick={() => saveVenueProfile(venueDraft)}
                className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow active:scale-95"
              >
                Simpan Profil Venue
              </button>
            </div>
          </div>
        )}

        {/* 2. PENGATURAN QRIS TOKO RESMI (OWNER ONLY) */}
        {isOwner && subTab === 'qris' && (
          <div className="space-y-4">
            <div className="club-card rounded-3xl p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                <QrCode className="h-5 w-5 text-emerald-600" />
                QRIS Dinamis Toko (Otomatis Sesuai Nominal)
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Upload gambar <b>QRIS Statis</b> resmi toko Anda (GoPay Merchant, OVO, DANA Bisnis,
                BCA, BRI, Mandiri, dll.). Sistem otomatis mengonversinya menjadi <b>QRIS Dinamis</b>{' '}
                dengan nominal otomatis terisi pada setiap transaksi.
              </p>

              {/* Status QRIS */}
              <div
                className={`mt-4 rounded-2xl border p-3.5 ${
                  venue.qrisStaticPayload
                    ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10'
                    : 'border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                  <span className="flex items-center gap-2 text-slate-900 dark:text-white">
                    <CheckCircle2
                      className={`h-4 w-4 ${
                        venue.qrisStaticPayload ? 'text-emerald-600' : 'text-amber-600'
                      }`}
                    />
                    {venue.qrisStaticPayload
                      ? 'QRIS Resmi Toko Aktif'
                      : 'QRIS Toko Belum Diupload'}
                  </span>
                  {venue.qrisStaticPayload && (
                    <button
                      type="button"
                      onClick={handleClearQris}
                      className="text-[11px] font-bold text-rose-600 underline"
                    >
                      Hapus QRIS
                    </button>
                  )}
                </div>
                {venue.qrisStaticPayload && (
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-[10px] text-slate-500">Nama Merchant</p>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {venue.qrisMerchantName || '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Kota Merchant</p>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {venue.qrisMerchantCity || '-'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-2.5">
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-400 bg-emerald-50/50 p-5 text-center transition hover:bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10">
                  <Upload className="h-7 w-7 text-emerald-600" />
                  <p className="mt-2 text-sm font-extrabold text-emerald-800 dark:text-emerald-300">
                    {qrisDecoding ? 'Membaca QRIS...' : 'Upload Gambar QRIS Statis Toko (PNG / JPG)'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Bisa langsung unggah foto standee QRIS atau gambar QRIS resmi merchant
                  </p>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadQrisImage}
                    disabled={qrisDecoding}
                    className="hidden"
                  />
                </label>

                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <p className="mb-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Atau Tempel String QRIS Mentah (diawali 000201...):
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={qrisManualInput}
                      onChange={(e) => setQrisManualInput(e.target.value)}
                      placeholder="000201010211..."
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={handleSaveManualQrisString}
                      className="rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white dark:bg-emerald-600"
                    >
                      Simpan
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {venue.qrisStaticPayload && (
              <div className="club-card rounded-3xl p-4">
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
                  Cek Tampilan QRIS Dinamis
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Pastikan nominal muncul otomatis saat discan dari aplikasi e-wallet atau mobile banking Anda.
                </p>
                <div className="mt-3 flex gap-2">
                  <input
                    type="number"
                    min={1000}
                    step={5000}
                    value={qrisTestAmount}
                    onChange={(e) => setQrisTestAmount(Math.max(1000, Number(e.target.value) || 0))}
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-extrabold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowQrisTestModal(true)}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow active:scale-95"
                  >
                    <QrCode className="h-4 w-4" />
                    Tampilkan QRIS
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. MANAJEMEN LAPANGAN, TARIF & FOTO PER LAPANGAN (OWNER ONLY) */}
        {isOwner && subTab === 'courts' && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() =>
                setCourtModal({
                  id: generateId('court'),
                  name: `Lapangan ${courts.length + 1}`,
                  surface: 'Vinyl',
                  regularPrice: 100000,
                  primePrice: 150000,
                  primeStartHour: 18,
                  weekendPrice: 0,
                  active: true,
                  color: COURT_COLORS[courts.length % COURT_COLORS.length],
                  imageDataUrl: '',
                })
              }
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 py-3 text-xs font-bold text-white shadow active:scale-95"
            >
              <Plus className="h-4 w-4" />
              Tambah Lapangan Baru
            </button>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {courts.map((c) => (
                <div key={c.id} className="club-card overflow-hidden rounded-3xl">
                  <div className="relative h-32 overflow-hidden">
                    <img
                      src={getCourtImage(c)}
                      alt={c.name}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
                    <div className="absolute right-3 top-3 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCourtModal(c)}
                        className="flex items-center gap-1 rounded-xl bg-white/90 px-2.5 py-1.5 text-[11px] font-bold text-slate-900 shadow"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit / Ganti Foto
                      </button>
                      {courts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteCourt(c.id)}
                          aria-label="Hapus lapangan"
                          className="rounded-xl bg-rose-600/90 p-1.5 text-white shadow"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="absolute bottom-2.5 left-3.5 text-white">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-extrabold">{c.name}</h3>
                        {!c.active && (
                          <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold">
                            Nonaktif
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-emerald-200">Lantai: {c.surface}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-3.5 text-xs">
                    <div className="rounded-xl bg-slate-50 p-2 dark:bg-white/[0.04]">
                      <p className="text-[10px] text-slate-500">Siang</p>
                      <p className="font-mono-num font-bold text-slate-900 dark:text-white">
                        {formatRupiah(c.regularPrice)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2 dark:bg-white/[0.04]">
                      <p className="text-[10px] text-slate-500">Malam ({c.primeStartHour}:00+)</p>
                      <p className="font-mono-num font-bold text-emerald-600">
                        {formatRupiah(c.primePrice)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2 dark:bg-white/[0.04]">
                      <p className="text-[10px] text-slate-500">Weekend</p>
                      <p className="font-mono-num font-bold text-slate-700 dark:text-slate-300">
                        {c.weekendPrice > 0 ? formatRupiah(c.weekendPrice) : 'Normal'}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. KATALOG KANTIN & STOK (OWNER & KASIR) */}
        {subTab === 'products' && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() =>
                setProductModal({
                  id: generateId('prod'),
                  name: '',
                  category: 'Minuman',
                  price: 5000,
                  stock: 20,
                  active: true,
                })
              }
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 py-3 text-xs font-bold text-white shadow active:scale-95"
            >
              <Plus className="h-4 w-4" />
              Tambah Produk / Item Sewa Kantin
            </button>

            {products.length === 0 ? (
              <div className="club-card rounded-3xl border-dashed p-8 text-center text-xs text-slate-500">
                Belum ada item kantin atau sewa perlengkapan. Tekan tombol di atas untuk menambah produk.
              </div>
            ) : (
              <div className="space-y-2">
                {products.map((p) => (
                  <div
                    key={p.id}
                    className="club-card flex items-center justify-between rounded-2xl p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{p.name}</p>
                        {p.stock !== null && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              p.stock <= 0
                                ? 'bg-rose-100 text-rose-700'
                                : p.stock <= 5
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            Stok: {p.stock}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {p.category} •{' '}
                        <span className="font-mono-num font-bold text-emerald-600">
                          {formatRupiah(p.price)}
                        </span>
                        {p.stock === null && ' • Jasa / Tanpa Batas Stok'}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setProductModal(p)}
                        className="rounded-xl bg-slate-100 p-2 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProduct(p.id)}
                        className="rounded-xl bg-rose-50 p-2 text-rose-600 dark:bg-rose-500/15"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. DATABASE PELANGGAN & MEMBER (OWNER & KASIR) */}
        {subTab === 'customers' && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={custQuery}
                  onChange={(e) => setCustQuery(e.target.value)}
                  placeholder="Cari nama tim / nomor WA..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  setCustomerModal({
                    id: generateId('cust'),
                    name: '',
                    phone: '',
                    isMember: false,
                    notes: '',
                    createdAt: new Date().toISOString(),
                  })
                }
                className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white shadow"
              >
                <Plus className="h-4 w-4" />
                Baru
              </button>
            </div>

            {filteredCustomers.length === 0 ? (
              <div className="club-card rounded-3xl border-dashed p-8 text-center text-xs text-slate-500">
                Belum ada data pelanggan. Pelanggan otomatis tercatat saat mendaftar atau melakukan booking.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredCustomers.map((c) => {
                  const st = customerStats[c.id] ||
                    customerStats[c.name.toLowerCase()] || { visits: 0, spend: 0 };
                  return (
                    <div
                      key={c.id}
                      className="club-card flex items-center justify-between rounded-2xl p-3.5"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-bold text-slate-900 dark:text-white">{c.name}</p>
                          {c.isMember && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                              ★ Member
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {c.phone || 'Belum ada nomor WA'} • {st.visits}x main (
                          {formatRupiah(st.spend)})
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {c.phone && (
                          <button
                            type="button"
                            onClick={() =>
                              shareTextToWhatsApp(
                                `Halo ${c.name}, terima kasih sudah bermain di ${venue.name}!`,
                                normalizeWhatsAppPhone(c.phone),
                                true
                              )
                            }
                            aria-label="Chat WA"
                            className="rounded-xl bg-emerald-50 p-2 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setCustomerModal(c)}
                          className="rounded-xl bg-slate-100 p-2 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCustomer(c.id)}
                          className="rounded-xl bg-rose-50 p-2 text-rose-600 dark:bg-rose-500/15"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 6. MANAJEMEN AKUN USER (OWNER ONLY) */}
        {isOwner && subTab === 'users' && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() =>
                setUserModal({
                  id: generateId('user'),
                  username: '',
                  password: '',
                  name: '',
                  phone: '',
                  role: 'kasir',
                  active: true,
                  createdAt: new Date().toISOString(),
                })
              }
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 py-3 text-xs font-bold text-white shadow active:scale-95"
            >
              <Plus className="h-4 w-4" />
              Tambah Akun Kasir / Owner
            </button>

            <div className="space-y-2">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="club-card flex items-center justify-between rounded-2xl p-3.5"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{u.name}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          u.role === 'owner'
                            ? 'bg-amber-100 text-amber-800'
                            : u.role === 'kasir'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {u.role}
                      </span>
                      {!u.active && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          Nonaktif
                        </span>
                      )}
                    </div>
                    <p className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
                      <span>
                        user: {u.username} • pass: {revealedPassIds[u.id] ? u.password : '••••••'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedPassIds((prev) => ({ ...prev, [u.id]: !prev[u.id] }))
                        }
                        aria-label="Lihat password"
                        className="text-slate-400 hover:text-emerald-600"
                      >
                        {revealedPassIds[u.id] ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setUserModal(u)}
                      className="rounded-xl bg-slate-100 p-2 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {u.id !== currentUser?.id && (
                      <button
                        type="button"
                        onClick={() => deleteUser(u.id)}
                        className="rounded-xl bg-rose-50 p-2 text-rose-600 dark:bg-rose-500/15"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 7. BACKUP & RESTORE OFFLINE (OWNER ONLY) */}
        {isOwner && subTab === 'backup' && (
          <div className="space-y-4">
            <div className="club-card rounded-3xl p-4 sm:p-5">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Backup &amp; Restore Database (.JSON)
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Cadangkan seluruh profil venue, logo, foto lapangan, QRIS toko, akun user, jadwal,
                dan laporan keuangan ke dalam 1 file JSON.
              </p>

              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs dark:bg-slate-800/70">
                <div>
                  <p className="font-mono-num text-lg font-black text-emerald-600">
                    {bookings.length}
                  </p>
                  <p className="text-[10px] text-slate-500">Booking</p>
                </div>
                <div>
                  <p className="font-mono-num text-lg font-black text-sky-600">
                    {transactions.length}
                  </p>
                  <p className="text-[10px] text-slate-500">Transaksi</p>
                </div>
                <div>
                  <p className="font-mono-num text-lg font-black text-amber-600">
                    {activityLogs.length}
                  </p>
                  <p className="text-[10px] text-slate-500">Log Aktivitas</p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white shadow active:scale-95"
                >
                  <Download className="h-4 w-4" />
                  Backup Data (.JSON)
                </button>

                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-emerald-50 py-3 text-xs font-bold text-emerald-700 active:scale-95 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <Upload className="h-4 w-4" />
                  Restore dari File (.JSON)
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={handleSelectRestoreFile}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-500/30 dark:bg-rose-500/10">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div>
                  <h3 className="text-xs font-extrabold text-rose-800 dark:text-rose-300">
                    Reset Data Operasional
                  </h3>
                  <p className="mt-0.5 text-[11px] text-rose-700/80 dark:text-rose-200/80">
                    Menghapus riwayat booking, buku kas, dan log aktivitas (profil venue, logo, foto
                    lapangan, QRIS toko, akun user, &amp; produk kantin tetap tersimpan).
                  </p>
                  {!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="mt-2.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white"
                    >
                      Reset Data Operasional
                    </button>
                  ) : (
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await clearOperationalData();
                          setConfirmClear(false);
                        }}
                        className="rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-bold text-white"
                      >
                        Ya, Hapus Semua
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-slate-700"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-xs font-semibold text-slate-400">
          © 2026 by IbraDev • {venue.name}
        </p>
      </div>

      {/* Modal Tambah/Edit Lapangan + Ganti Foto Lapangan (Owner) */}
      {isOwner && courtModal && (
        <ModalSheet
          open={Boolean(courtModal)}
          onClose={() => setCourtModal(null)}
          title="Pengaturan & Foto Lapangan"
          footer={
            <button
              type="button"
              onClick={async () => {
                if (!courtModal.name.trim()) return;
                await saveCourt(courtModal);
                setCourtModal(null);
              }}
              className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white"
            >
              Simpan Lapangan
            </button>
          }
        >
          <div className="space-y-3">
            {/* Upload / Preview Foto Lapangan */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
              <div className="relative h-36 overflow-hidden">
                <img
                  src={getCourtImage(courtModal)}
                  alt={courtModal.name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                <div className="absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow active:scale-95">
                    <Camera className="h-3.5 w-3.5" />
                    Ganti Foto Lapangan
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadCourtPhoto}
                      className="hidden"
                    />
                  </label>
                  {courtModal.imageDataUrl && (
                    <button
                      type="button"
                      onClick={() => setCourtModal({ ...courtModal, imageDataUrl: '' })}
                      className="rounded-xl bg-[#181C19]/85 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#181C19]"
                    >
                      Pakai Default
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">Nama Lapangan</label>
              <input
                type="text"
                value={courtModal.name}
                onChange={(e) => setCourtModal({ ...courtModal, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Jenis Permukaan</label>
              <select
                value={courtModal.surface}
                onChange={(e) =>
                  setCourtModal({ ...courtModal, surface: e.target.value as SurfaceType })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {SURFACES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold">Tarif Siang (Rp/jam)</label>
                <input
                  type="number"
                  step={5000}
                  value={courtModal.regularPrice}
                  onChange={(e) =>
                    setCourtModal({ ...courtModal, regularPrice: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Tarif Malam (Rp/jam)</label>
                <input
                  type="number"
                  step={5000}
                  value={courtModal.primePrice}
                  onChange={(e) =>
                    setCourtModal({ ...courtModal, primePrice: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold">Jam Mulai Malam</label>
                <select
                  value={courtModal.primeStartHour}
                  onChange={(e) =>
                    setCourtModal({ ...courtModal, primeStartHour: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {[16, 17, 18, 19, 20].map((h) => (
                    <option key={h} value={h}>
                      {h}:00 WIB
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Tarif Weekend (0=Normal)</label>
                <input
                  type="number"
                  step={5000}
                  value={courtModal.weekendPrice}
                  onChange={(e) =>
                    setCourtModal({ ...courtModal, weekendPrice: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={courtModal.active}
                onChange={(e) => setCourtModal({ ...courtModal, active: e.target.checked })}
                className="h-4 w-4 accent-emerald-600"
              />
              Lapangan aktif &amp; dapat dibooking
            </label>
          </div>
        </ModalSheet>
      )}

      {/* Modal Tambah/Edit Produk + Stok (Owner & Kasir) */}
      {productModal && (
        <ModalSheet
          open={Boolean(productModal)}
          onClose={() => setProductModal(null)}
          title="Item Kantin & Stok"
          footer={
            <button
              type="button"
              onClick={async () => {
                if (!productModal.name.trim()) return;
                await saveProduct(productModal);
                setProductModal(null);
              }}
              className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white"
            >
              Simpan Produk
            </button>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold">Nama Item</label>
              <input
                type="text"
                placeholder="Air Mineral 600ml"
                value={productModal.name}
                onChange={(e) => setProductModal({ ...productModal, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold">Kategori</label>
                <select
                  value={productModal.category}
                  onChange={(e) =>
                    setProductModal({ ...productModal, category: e.target.value as ProductCategory })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {PRODUCT_CATS.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Harga (Rp)</label>
                <input
                  type="number"
                  step={1000}
                  value={productModal.price}
                  onChange={(e) =>
                    setProductModal({ ...productModal, price: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <label className="flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={productModal.stock !== null}
                  onChange={(e) =>
                    setProductModal({ ...productModal, stock: e.target.checked ? 20 : null })
                  }
                  className="h-4 w-4 accent-emerald-600"
                />
                Lacak Stok Otomatis (berkurang saat terjual)
              </label>
              {productModal.stock !== null && (
                <div className="mt-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                    Jumlah Stok Saat Ini
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={productModal.stock}
                    onChange={(e) =>
                      setProductModal({
                        ...productModal,
                        stock: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              )}
            </div>
          </div>
        </ModalSheet>
      )}

      {/* Modal Tambah/Edit Pelanggan (Owner & Kasir) */}
      {customerModal && (
        <ModalSheet
          open={Boolean(customerModal)}
          onClose={() => setCustomerModal(null)}
          title="Data Pelanggan / Tim"
          footer={
            <button
              type="button"
              onClick={async () => {
                if (!customerModal.name.trim()) return;
                await saveCustomer(customerModal);
                setCustomerModal(null);
              }}
              className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white"
            >
              Simpan Pelanggan
            </button>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold">Nama Pelanggan / Tim</label>
              <input
                type="text"
                value={customerModal.name}
                onChange={(e) => setCustomerModal({ ...customerModal, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Nomor WhatsApp</label>
              <input
                type="tel"
                value={customerModal.phone}
                onChange={(e) => setCustomerModal({ ...customerModal, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Catatan</label>
              <input
                type="text"
                value={customerModal.notes}
                onChange={(e) => setCustomerModal({ ...customerModal, notes: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
              <input
                type="checkbox"
                checked={customerModal.isMember}
                onChange={(e) => setCustomerModal({ ...customerModal, isMember: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
              ★ Tandai sebagai Member Langganan
            </label>
          </div>
        </ModalSheet>
      )}

      {/* Modal Tambah/Edit Akun User (Owner) */}
      {isOwner && userModal && (
        <ModalSheet
          open={Boolean(userModal)}
          onClose={() => setUserModal(null)}
          title="Pengaturan Akun Pengguna"
          footer={
            <button
              type="button"
              onClick={async () => {
                if (!userModal.name.trim() || !userModal.username.trim() || !userModal.password.trim()) {
                  showToast('Nama, username, dan password wajib diisi.', 'error');
                  return;
                }
                await saveUser({
                  ...userModal,
                  username: userModal.username.trim().toLowerCase(),
                });
                setUserModal(null);
              }}
              className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white"
            >
              Simpan Akun
            </button>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold">Nama Lengkap</label>
              <input
                type="text"
                value={userModal.name}
                onChange={(e) => setUserModal({ ...userModal, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold">Role Hak Akses</label>
                <select
                  value={userModal.role}
                  onChange={(e) => setUserModal({ ...userModal, role: e.target.value as UserRole })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="kasir">Kasir / Staff</option>
                  <option value="owner">Owner (Pemilik)</option>
                  <option value="pelanggan">Pelanggan</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">No. WhatsApp</label>
                <input
                  type="tel"
                  value={userModal.phone}
                  onChange={(e) => setUserModal({ ...userModal, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold">Username Login</label>
                <input
                  type="text"
                  value={userModal.username}
                  onChange={(e) => setUserModal({ ...userModal, username: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Password</label>
                <input
                  type="text"
                  value={userModal.password}
                  onChange={(e) => setUserModal({ ...userModal, password: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={userModal.active}
                onChange={(e) => setUserModal({ ...userModal, active: e.target.checked })}
                className="h-4 w-4 accent-emerald-600"
              />
              Akun aktif (diizinkan login)
            </label>
          </div>
        </ModalSheet>
      )}

      {/* Modal Preview Restore Backup (Owner) */}
      {isOwner && restorePreview?.valid && restorePreview.summary && restorePreview.payload && (
        <ModalSheet
          open={true}
          onClose={() => setRestorePreview(null)}
          title="Konfirmasi Restore Backup"
          subtitle="Data saat ini akan diganti dengan data dari file backup"
          footer={
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRestorePreview(null)}
                className="rounded-xl border border-slate-300 py-3 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await restoreFromBackup(restorePreview.payload!);
                  setRestorePreview(null);
                }}
                className="rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white"
              >
                Pulihkan Sekarang
              </button>
            </div>
          }
        >
          <div className="space-y-2 rounded-2xl bg-slate-50 p-4 text-xs dark:bg-slate-800">
            <p>
              <b>Venue:</b> {restorePreview.summary.venueName}
            </p>
            <p>
              <b>Tanggal Backup:</b>{' '}
              {restorePreview.summary.exportedAt.slice(0, 19).replace('T', ' ')}
            </p>
            <div className="grid grid-cols-3 gap-2 pt-2 text-center">
              <div className="rounded-xl bg-white p-2 dark:bg-slate-900">
                <p className="text-base font-black text-emerald-600">
                  {restorePreview.summary.bookings}
                </p>
                <p className="text-[10px]">Booking</p>
              </div>
              <div className="rounded-xl bg-white p-2 dark:bg-slate-900">
                <p className="text-base font-black text-sky-600">
                  {restorePreview.summary.transactions}
                </p>
                <p className="text-[10px]">Transaksi</p>
              </div>
              <div className="rounded-xl bg-white p-2 dark:bg-slate-900">
                <p className="text-base font-black text-amber-600">
                  {restorePreview.summary.activityLogs}
                </p>
                <p className="text-[10px]">Aktivitas</p>
              </div>
            </div>
          </div>
        </ModalSheet>
      )}

      {/* Modal Cek QRIS Dinamis */}
      <QrisPaymentModal
        open={showQrisTestModal}
        onClose={() => setShowQrisTestModal(false)}
        amount={qrisTestAmount}
        title={`QRIS ${venue.name}`}
        reference="CEK-QRIS"
      />
    </div>
  );
}
