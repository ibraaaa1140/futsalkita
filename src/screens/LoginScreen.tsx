import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  Clock,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Lock,
  LogIn,
  MapPin,
  Moon,
  QrCode,
  Sparkles,
  Sun,
  Timer,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Court } from '../types';
import {
  addDays,
  formatRupiah,
  formatRupiahCompact,
  formatTanggalLengkap,
  getDayShort,
  getTodayDateStr,
  parseDateStr,
} from '../utils/formatters';
import {
  calculateCourtPrice,
  findBookingConflict,
  getAvailableHourlySlots,
  isSlotInPast,
} from '../utils/pricing';
import { getCourtImage, getHeroImage, getVenueLogo } from '../utils/courtVisuals';
import { ModalSheet } from '../components/common/ModalSheet';

export function LoginScreen() {
  const {
    venue,
    courts,
    bookings,
    pendingPublicSlot,
    setPendingPublicSlot,
    login,
    registerCustomer,
    toggleTheme,
    showToast,
  } = useApp();

  const isDark = venue.theme === 'dark';
  const [mode, setMode] = useState<'login' | 'register'>('login');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Public court schedule viewer modal (sebelum login)
  const [previewCourt, setPreviewCourt] = useState<Court | null>(null);
  const [previewDate, setPreviewDate] = useState(getTodayDateStr());
  const loginCardRef = useRef<HTMLDivElement | null>(null);

  const today = getTodayDateStr();
  const activeCourts = useMemo(() => courts.filter((c) => c.active), [courts]);

  const previewDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(today, i)),
    [today]
  );

  const previewHours = useMemo(() => {
    const arr: number[] = [];
    for (let h = venue.openHour; h < venue.closeHour; h++) arr.push(h);
    return arr;
  }, [venue.openHour, venue.closeHour]);

  const courtPreviews = useMemo(
    () =>
      activeCourts.map((c) => ({
        court: c,
        freeCount: getAvailableHourlySlots(
          bookings,
          c.id,
          today,
          venue.openHour,
          venue.closeHour,
          true
        ).length,
      })),
    [activeCourts, bookings, today, venue.openHour, venue.closeHour]
  );

  const totalFreeSlotsToday = useMemo(
    () => courtPreviews.reduce((sum, item) => sum + item.freeCount, 0),
    [courtPreviews]
  );

  const handleRequestBookFromPublic = (court: Court, date: string, startTime: string) => {
    setPendingPublicSlot({ courtId: court.id, date, startTime });
    setPreviewCourt(null);
    showToast(`Silakan Login atau Daftar Pelanggan untuk booking ${court.name} (${startTime}).`, 'info');
    setTimeout(() => {
      loginCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await login(username, password);
    setLoading(false);
    if (!res.ok) setError(res.error || 'Login gagal.');
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await registerCustomer({
      name: regName,
      phone: regPhone,
      username: regUsername,
      password: regPassword,
    });
    setLoading(false);
    if (!res.ok) setError(res.error || 'Pendaftaran gagal.');
  };

  const venueLogoSrc = getVenueLogo(venue.logoDataUrl);

  return (
    <div
      className={`relative min-h-dvh w-full overflow-x-hidden transition-colors duration-300 ${
        isDark ? 'bg-slate-950 text-white' : 'bg-emerald-950 text-slate-900'
      }`}
    >
      {/* Full-Bleed Futsal Arena Background Photo + Adaptive Light/Dark Subtle Gradient */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <img
          src={getHeroImage(venue)}
          alt={`Lapangan ${venue.name}`}
          className="h-full w-full scale-[1.02] object-cover object-center"
        />
        {isDark ? (
          <>
            <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/55 to-slate-950/95" />
            <div className="absolute inset-0 bg-gradient-to-tr from-emerald-950/70 via-transparent to-teal-900/35" />
          </>
        ) : (
          <>
            {/* Light Mode: gradasi lebih cerah & segar agar foto lapangan tetap jelas sekaligus responsif terhadap mode Terang */}
            <div className="absolute inset-0 bg-gradient-to-b from-white/75 via-emerald-950/30 to-slate-950/70" />
            <div className="absolute inset-0 bg-gradient-to-tr from-emerald-900/45 via-transparent to-white/40" />
          </>
        )}
      </div>

      {/* Foreground Content */}
      <div className="relative z-10 flex min-h-dvh flex-col">
        {/* Adaptive Glass Header Navbar */}
        <header
          className={`sticky top-0 z-30 border-b backdrop-blur-xl transition-colors ${
            isDark
              ? 'border-white/10 bg-slate-950/55 text-white'
              : 'border-slate-900/10 bg-white/80 text-slate-900 shadow-sm'
          }`}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src={venueLogoSrc}
                alt={`Logo ${venue.name}`}
                className="h-10 w-10 shrink-0 rounded-2xl object-cover shadow-md ring-2 ring-emerald-400/50"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold tracking-tight sm:text-base">
                  {venue.name}
                </p>
                <p
                  className={`flex items-center gap-1.5 text-[10px] font-bold ${
                    isDark ? 'text-emerald-300' : 'text-emerald-700'
                  }`}
                >
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  Buka {String(venue.openHour).padStart(2, '0')}:00 –{' '}
                  {String(venue.closeHour).padStart(2, '0')}:00 WIB
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`hidden items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold sm:inline-flex ${
                  isDark
                    ? 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
                    : 'border border-emerald-600/25 bg-emerald-50 text-emerald-800'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                {totalFreeSlotsToday} Slot Tersedia Hari Ini
              </span>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Ganti tema terang dan gelap"
                className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition active:scale-95 ${
                  isDark
                    ? 'border border-white/15 bg-white/10 text-amber-300 hover:bg-white/20'
                    : 'border border-slate-300 bg-white text-slate-800 shadow-sm hover:bg-slate-50'
                }`}
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4 text-slate-700" />}
                <span className="hidden sm:inline">{isDark ? 'Terang' : 'Gelap'}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Hero Split */}
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-10">
          <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10">
            {/* Left Venue Showcase Column */}
            <div className="animate-fade-up space-y-5 lg:col-span-7">
              <div
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold tracking-wide backdrop-blur-md ${
                  isDark
                    ? 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
                    : 'border border-white/60 bg-white/85 text-emerald-800 shadow-md'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                PORTAL RESMI BOOKING &amp; QRIS DINAMIS
              </div>

              <div
                className={`rounded-3xl p-4 sm:p-5 backdrop-blur-md ${
                  isDark
                    ? 'bg-slate-950/35 border border-white/10'
                    : 'bg-slate-950/45 border border-white/20 shadow-lg'
                }`}
              >
                <h1 className="text-3xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl">
                  Main Lebih Praktis di{' '}
                  <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-emerald-400 bg-clip-text text-transparent">
                    {venue.name}
                  </span>
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-100 sm:text-base">
                  {venue.tagline}
                </p>

                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium text-white">
                    <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                    {venue.address}
                  </span>
                  <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium text-white">
                    <Clock className="h-3.5 w-3.5 text-emerald-300" />
                    {activeCourts.length} Lapangan Aktif
                  </span>
                </div>
              </div>

              {/* Clickable Court Cards — Ketuk Foto untuk Melihat Jadwal Sebelum Login! */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/60 px-3 py-1 text-[11px] font-bold text-emerald-200 backdrop-blur">
                    <CalendarDays className="h-3.5 w-3.5 text-emerald-300" />
                    Ketuk foto lapangan untuk cek jadwal tersedia
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {courtPreviews.map(({ court, freeCount }) => (
                    <button
                      key={court.id}
                      type="button"
                      onClick={() => {
                        setPreviewDate(today);
                        setPreviewCourt(court);
                      }}
                      className={`group relative overflow-hidden rounded-2xl text-left shadow-xl backdrop-blur-md transition duration-300 hover:-translate-y-0.5 active:scale-[0.98] ${
                        isDark
                          ? 'border border-white/15 bg-slate-900/80 hover:border-emerald-400/60'
                          : 'border border-white/70 bg-white/92 hover:border-emerald-500'
                      }`}
                    >
                      <div className="relative h-28 overflow-hidden sm:h-36">
                        <img
                          src={getCourtImage(court)}
                          alt={court.name}
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent" />
                        <span className="absolute right-2 top-2 rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950 shadow">
                          {freeCount} slot
                        </span>
                        <div className="absolute bottom-2 left-2.5 right-2.5">
                          <p className="truncate text-xs font-extrabold text-white sm:text-sm">
                            {court.name}
                          </p>
                          <p className="text-[10px] text-emerald-200">{court.surface}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between px-3 py-2 text-[11px]">
                        <span className={`font-bold ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                          Lihat Jadwal →
                        </span>
                        <span
                          className={`font-mono-num font-extrabold ${
                            isDark ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          {formatRupiahCompact(court.regularPrice)}/j
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Adaptive Light / Dark Glass Login Card */}
            <div
              ref={loginCardRef}
              className="animate-fade-up lg:col-span-5"
              style={{ animationDelay: '70ms' }}
            >
              <div
                className={`rounded-[28px] p-5 shadow-2xl backdrop-blur-2xl transition-colors sm:p-6 ${
                  isDark
                    ? 'border border-white/15 bg-slate-900/80 text-white'
                    : 'border border-white/80 bg-white/92 text-slate-900'
                }`}
              >
                {pendingPublicSlot && (
                  <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-[11px] font-bold text-emerald-700 dark:text-emerald-200">
                    <span>
                      Login / Daftar untuk booking jam <b>{pendingPublicSlot.startTime}</b> ({pendingPublicSlot.date})
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingPublicSlot(null)}
                      className="text-[10px] underline"
                    >
                      Batal
                    </button>
                  </div>
                )}

                {/* Segmented Pill Toggle */}
                <div
                  className={`mb-5 grid grid-cols-2 gap-1.5 rounded-2xl p-1 ${
                    isDark ? 'border border-white/10 bg-white/[0.06]' : 'bg-slate-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition ${
                      mode === 'login'
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md'
                        : isDark
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Masuk Akun
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError('');
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition ${
                      mode === 'register'
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md'
                        : isDark
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Daftar Baru
                  </button>
                </div>

                {error && (
                  <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-200">
                    {error}
                  </div>
                )}

                {mode === 'login' ? (
                  <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                    <div>
                      <label
                        className={`mb-1.5 block text-[11px] font-bold uppercase tracking-wider ${
                          isDark ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        Username / No. WhatsApp
                      </label>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Username atau No. WhatsApp"
                        className={`w-full rounded-xl border px-4 py-3 text-sm transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 ${
                          isDark
                            ? 'border-white/15 bg-white/[0.08] text-white placeholder:text-slate-400'
                            : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400'
                        }`}
                      />
                    </div>

                    <div>
                      <label
                        className={`mb-1.5 block text-[11px] font-bold uppercase tracking-wider ${
                          isDark ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        Password
                      </label>
                      <div className="relative">
                        <input
                          type={showPass ? 'text' : 'password'}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Masukkan kata sandi"
                          className={`w-full rounded-xl border py-3 pl-4 pr-11 text-sm transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 ${
                            isDark
                              ? 'border-white/15 bg-white/[0.08] text-white placeholder:text-slate-400'
                              : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass((v) => !v)}
                          aria-label="Lihat password"
                          className="absolute right-3.5 top-3 text-slate-400 hover:text-emerald-500"
                        >
                          {showPass ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 py-3.5 text-sm font-extrabold text-white shadow-[0_10px_28px_rgba(16,185,129,0.35)] transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
                    >
                      {loading ? 'Memeriksa...' : `Masuk ke ${venue.name}`}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegisterSubmit} className="space-y-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">
                        Nama Lengkap / Nama Tim
                      </label>
                      <input
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="Nama lengkap atau nama tim"
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none ${
                          isDark
                            ? 'border-white/15 bg-white/[0.08] text-white'
                            : 'border-slate-300 bg-white text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">
                        Nomor WhatsApp
                      </label>
                      <input
                        type="tel"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="08xxxxxxxxxx"
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none ${
                          isDark
                            ? 'border-white/15 bg-white/[0.08] text-white'
                            : 'border-slate-300 bg-white text-slate-900'
                        }`}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">
                          Username
                        </label>
                        <input
                          type="text"
                          required
                          value={regUsername}
                          onChange={(e) => setRegUsername(e.target.value)}
                          placeholder="username_anda"
                          className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none ${
                            isDark
                              ? 'border-white/15 bg-white/[0.08] text-white'
                              : 'border-slate-300 bg-white text-slate-900'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">
                          Password
                        </label>
                        <input
                          type="password"
                          required
                          minLength={4}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Min. 4 huruf"
                          className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none ${
                            isDark
                              ? 'border-white/15 bg-white/[0.08] text-white'
                              : 'border-slate-300 bg-white text-slate-900'
                          }`}
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 py-3.5 text-sm font-extrabold text-white shadow-lg active:scale-[0.98]"
                    >
                      <UserPlus className="h-4 w-4" />
                      Daftar &amp; Mulai Booking
                    </button>
                  </form>
                )}

                <div
                  className={`mt-5 border-t pt-3.5 text-center text-[11px] ${
                    isDark ? 'border-white/10 text-slate-400' : 'border-slate-200 text-slate-500'
                  }`}
                >
                  {mode === 'login' ? (
                    <p>
                      Belum memiliki akun pelanggan?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('register');
                          setError('');
                        }}
                        className="font-bold text-emerald-500 hover:underline"
                      >
                        Daftar Baru
                      </button>
                    </p>
                  ) : (
                    <p>
                      Sudah memiliki akun?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setError('');
                        }}
                        className="font-bold text-emerald-500 hover:underline"
                      >
                        Masuk di sini
                      </button>
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Modern Feature Strip */}
          <div className="mt-8 grid grid-cols-2 gap-2.5 sm:mt-12 lg:grid-cols-4">
            {[
              {
                icon: CalendarCheck,
                title: 'Anti-Bentrok',
                desc: 'Jadwal real-time & kunci member rutin',
              },
              {
                icon: QrCode,
                title: 'QRIS Dinamis',
                desc: 'Nominal pas otomatis saat discan',
              },
              {
                icon: Timer,
                title: 'Timer & Alarm',
                desc: 'Hitung waktu bermain + alarm waktu habis',
              },
              {
                icon: FileSpreadsheet,
                title: 'Pantau Owner',
                desc: 'Laporan laba-rugi, audit kasir & PDF/Excel',
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className={`flex items-start gap-2.5 rounded-2xl p-3 backdrop-blur-md ${
                    isDark
                      ? 'border border-white/10 bg-slate-950/60 text-white'
                      : 'border border-white/70 bg-white/85 text-slate-900 shadow-sm'
                  }`}
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold">{f.title}</p>
                    <p
                      className={`mt-0.5 text-[10px] leading-snug ${
                        isDark ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      {f.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </main>

        {/* Footer */}
        <footer
          className={`border-t py-3.5 text-center text-[11px] font-semibold backdrop-blur-md ${
            isDark
              ? 'border-white/10 bg-slate-950/65 text-slate-400'
              : 'border-slate-900/10 bg-white/80 text-slate-600'
          }`}
        >
          © 2026 by IbraDev • {venue.name}
        </footer>
      </div>

      {/* Modal Pratinjau Jadwal Lapangan Sebelum Login */}
      {previewCourt && (
        <ModalSheet
          open={Boolean(previewCourt)}
          onClose={() => setPreviewCourt(null)}
          title={`Jadwal ${previewCourt.name}`}
          subtitle={`${previewCourt.surface} • Login atau daftar untuk memesan slot tersedia`}
        >
          <div className="space-y-4">
            {/* Banner Foto Lapangan */}
            <div className="relative h-32 overflow-hidden rounded-2xl">
              <img
                src={getCourtImage(previewCourt)}
                alt={previewCourt.name}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
              <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between text-white">
                <div>
                  <p className="text-base font-extrabold">{previewCourt.name}</p>
                  <p className="text-[11px] text-emerald-200">{previewCourt.surface}</p>
                </div>
                <div className="text-right text-[11px]">
                  <p>Siang: {formatRupiah(previewCourt.regularPrice)}/j</p>
                  <p className="font-bold text-emerald-300">
                    Malam ({previewCourt.primeStartHour}:00+): {formatRupiah(previewCourt.primePrice)}/j
                  </p>
                </div>
              </div>
            </div>

            {/* Pilih Tanggal */}
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {previewDates.map((d) => {
                const dt = parseDateStr(d);
                const active = d === previewDate;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setPreviewDate(d)}
                    className={`flex min-w-[52px] shrink-0 flex-col items-center rounded-xl py-1.5 text-xs transition ${
                      active
                        ? 'bg-emerald-600 font-extrabold text-white shadow'
                        : 'bg-slate-100 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <span className="text-[10px] opacity-80">
                      {d === today ? 'Hr Ini' : getDayShort(d)}
                    </span>
                    <span className="text-sm font-extrabold">{dt.getDate()}</span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
              {formatTanggalLengkap(previewDate)}
            </p>

            {/* Daftar Slot Jam */}
            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {previewHours.map((h) => {
                const slotStart = `${String(h).padStart(2, '0')}:00`;
                const slotEnd = `${String(h + 1).padStart(2, '0')}:00`;
                const past = isSlotInPast(previewDate, slotStart);
                const conflict = findBookingConflict(
                  bookings,
                  previewCourt.id,
                  previewDate,
                  slotStart,
                  slotEnd
                );
                const price = calculateCourtPrice(previewCourt, previewDate, slotStart, 1);

                if (past) {
                  return (
                    <div
                      key={h}
                      className="flex items-center justify-between bg-slate-100/80 px-3.5 py-2.5 opacity-55 dark:bg-slate-800/40"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono-num w-12 text-xs font-bold text-slate-400">
                          {slotStart}
                        </span>
                        <span className="text-xs font-medium text-slate-400">Waktu Lewat</span>
                      </div>
                      <span className="rounded-lg bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                        Tutup
                      </span>
                    </div>
                  );
                }

                if (conflict) {
                  return (
                    <div
                      key={h}
                      className="flex items-center justify-between bg-rose-50/50 px-3.5 py-2.5 dark:bg-rose-500/5"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono-num w-12 text-xs font-bold text-slate-500">
                          {slotStart}
                        </span>
                        <span className="flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                          <Lock className="h-3.5 w-3.5" />
                          Sudah Dibooking
                        </span>
                      </div>
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                        Terisi
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={h}
                    className="flex items-center justify-between px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num w-12 text-xs font-bold text-slate-700 dark:text-slate-200">
                        {slotStart}
                      </span>
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        Tersedia • {formatRupiah(price.total)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRequestBookFromPublic(previewCourt, previewDate, slotStart)}
                      className="rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm active:scale-95"
                    >
                      Login &amp; Pesan
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </ModalSheet>
      )}
    </div>
  );
}
