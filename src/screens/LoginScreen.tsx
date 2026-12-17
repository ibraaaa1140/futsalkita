import React, { useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Clock,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  MapPin,
  Moon,
  Sun,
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
  getTimeGreeting,
  getTodayDateStr,
  getVenueLiveStatus,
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

  const today = getTodayDateStr();
  const [boardDate, setBoardDate] = useState(today);
  const [previewCourt, setPreviewCourt] = useState<Court | null>(null);
  const [previewDate, setPreviewDate] = useState(today);
  const loginCardRef = useRef<HTMLDivElement | null>(null);
  const usernameInputRef = useRef<HTMLInputElement | null>(null);

  const activeCourts = useMemo(() => courts.filter((c) => c.active), [courts]);
  const liveStatus = useMemo(
    () => getVenueLiveStatus(venue.openHour, venue.closeHour),
    [venue.openHour, venue.closeHour]
  );
  const greeting = useMemo(() => getTimeGreeting(), []);

  const quickBoardDates = useMemo(
    () => [
      { date: today, label: 'Hari ini' },
      { date: addDays(today, 1), label: 'Besok' },
      { date: addDays(today, 2), label: getDayShort(addDays(today, 2)) },
    ],
    [today]
  );

  const previewDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(today, i)),
    [today]
  );

  const previewHours = useMemo(() => {
    const arr: number[] = [];
    for (let h = venue.openHour; h < venue.closeHour; h++) arr.push(h);
    return arr;
  }, [venue.openHour, venue.closeHour]);

  const courtBoardItems = useMemo(
    () =>
      activeCourts.map((c) => {
        const freeSlotsToday = getAvailableHourlySlots(
          bookings,
          c.id,
          today,
          venue.openHour,
          venue.closeHour,
          true
        );

        const upcomingBoardSlots = previewHours
          .map((h) => {
            const start = `${String(h).padStart(2, '0')}:00`;
            const end = `${String(h + 1).padStart(2, '0')}:00`;
            const past = isSlotInPast(boardDate, start);
            const conflict = findBookingConflict(bookings, c.id, boardDate, start, end);
            const price = calculateCourtPrice(c, boardDate, start, 1).total;
            return { start, end, past, booked: Boolean(conflict), price };
          })
          .filter((s) => !s.past)
          .slice(0, 6);

        const freeCountOnBoardDate = getAvailableHourlySlots(
          bookings,
          c.id,
          boardDate,
          venue.openHour,
          venue.closeHour,
          true
        ).length;

        return {
          court: c,
          freeToday: freeSlotsToday.length,
          freeOnBoardDate: freeCountOnBoardDate,
          upcomingBoardSlots,
        };
      }),
    [activeCourts, bookings, today, boardDate, previewHours, venue.openHour, venue.closeHour]
  );

  const totalFreeSlotsToday = useMemo(
    () => courtBoardItems.reduce((sum, item) => sum + item.freeToday, 0),
    [courtBoardItems]
  );

  const handleRequestBookFromPublic = (court: Court, date: string, startTime: string) => {
    setPendingPublicSlot({ courtId: court.id, date, startTime });
    setPreviewCourt(null);
    showToast(
      `Silakan masuk atau daftar pelanggan untuk memesan ${court.name} pukul ${startTime}.`,
      'info'
    );
    setTimeout(() => {
      loginCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      usernameInputRef.current?.focus();
    }, 120);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await login(username, password);
    setLoading(false);
    if (!res.ok) setError(res.error || 'Username atau kata sandi tidak cocok.');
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
    if (!res.ok) setError(res.error || 'Pendaftaran gagal. Periksa kembali data Anda.');
  };

  const venueLogoSrc = getVenueLogo(venue.logoDataUrl);
  const heroSrc = getHeroImage(venue);

  return (
    <div className="min-h-dvh w-full overflow-x-clip bg-[#F6F3EC] text-[#181C19] transition-colors duration-200 dark:bg-[#111613] dark:text-[#F4F0E8]">
      <a href="#main-content" className="skip-link">
        Langsung ke konten utama
      </a>

      {/* Top Warm Editorial Header */}
      <header className="sticky top-0 z-30 border-b border-[#DED7CA] bg-[#FFFDF8] dark:border-[#2D3832] dark:bg-[#19201C]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={venueLogoSrc}
              alt={`Logo ${venue.name}`}
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-xl border border-[#DED7CA] object-cover dark:border-[#2D3832]"
            />
            <div className="min-w-0">
              <p className="font-display truncate text-base font-extrabold leading-tight text-[#181C19] dark:text-[#F4F0E8]">
                {venue.name}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-[#4E5650] dark:text-[#B2BCB5]">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    liveStatus.isOpen ? 'bg-[#14532D] dark:bg-[#4ADE80]' : 'bg-[#B83B0B] dark:bg-[#FB923C]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">
                  {liveStatus.label} · {liveStatus.detail}
                </span>
              </p>
            </div>
          </div>

          <nav aria-label="Navigasi cepat portal" className="flex items-center gap-2">
            <a
              href="#jadwal-lapangan"
              className="hidden min-h-[44px] items-center gap-2 rounded-xl border border-[#DED7CA] bg-[#F6F3EC] px-3.5 text-xs font-bold text-[#14532D] transition hover:border-[#14532D] hover:bg-[#E6F0EA] dark:border-[#2D3832] dark:bg-[#232C27] dark:text-[#6EE7B7] dark:hover:border-[#6EE7B7] sm:inline-flex"
            >
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              <span>{totalFreeSlotsToday} slot kosong hari ini</span>
            </a>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Ganti ke tampilan terang' : 'Ganti ke tampilan gelap'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border border-[#DED7CA] bg-[#FFFDF8] px-3 text-xs font-bold text-[#181C19] transition hover:bg-[#EDE7DC] active:scale-[0.98] dark:border-[#2D3832] dark:bg-[#232C27] dark:text-[#F4F0E8] dark:hover:bg-[#2D3832]"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-[#FDBA74]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-[#4E5650]" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isDark ? 'Terang' : 'Gelap'}</span>
            </button>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        {/* SECTION 1: Editorial Hero Split (Asymmetric 7/5) */}
        <section className="py-6 sm:py-10 lg:py-12">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Left Showcase: Framed Arena Photo + Real Human Greeting */}
            <div className="club-reveal space-y-4 lg:col-span-7">
              <div className="relative overflow-hidden rounded-2xl border border-[#DED7CA] bg-[#141A17] dark:border-[#2D3832]">
                <div className="relative aspect-[16/10] w-full sm:aspect-[16/9]">
                  <img
                    src={heroSrc}
                    alt={`Suasana lapangan ${venue.name}`}
                    width={1280}
                    height={720}
                    fetchPriority="high"
                    className="h-full w-full object-cover object-center"
                  />
                  {/* Scrim gradient specifically for WCAG AA legibility of white copy over photography */}
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#0B100D]/95 via-[#0B100D]/55 to-[#0B100D]/20"
                    aria-hidden="true"
                  />

                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
                    <p className="text-xs font-bold text-[#FDBA74] sm:text-sm">
                      {greeting}, selamat datang di {venue.name}
                    </p>
                    <h1 className="font-display mt-1.5 max-w-xl text-2xl font-extrabold leading-[1.12] text-white sm:text-4xl">
                      Cek jadwal lapangan real-time, pesan langsung tanpa antre.
                    </h1>
                    <p className="mt-2.5 max-w-lg text-xs leading-relaxed text-[#E7ECE8] sm:text-sm">
                      {venue.tagline}
                    </p>
                  </div>
                </div>
              </div>

              {/* Grounded Venue Info Strip (flat, readable, zero nested boxes) */}
              <div className="flex flex-col gap-2.5 border-y border-[#DED7CA] py-3.5 text-xs text-[#4E5650] dark:border-[#2D3832] dark:text-[#B2BCB5] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#181C19] dark:text-[#F4F0E8]">
                    <MapPin className="h-4 w-4 shrink-0 text-[#B83B0B] dark:text-[#FB923C]" aria-hidden="true" />
                    {venue.address}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 shrink-0 text-[#14532D] dark:text-[#6EE7B7]" aria-hidden="true" />
                    <span className="font-mono-num font-semibold text-[#181C19] dark:text-[#F4F0E8]">
                      {String(venue.openHour).padStart(2, '0')}:00 - {String(venue.closeHour).padStart(2, '0')}:00 WIB
                    </span>
                  </span>
                </div>
                <a
                  href="#jadwal-lapangan"
                  className="inline-flex min-h-[36px] items-center font-bold text-[#14532D] underline decoration-[#14532D]/40 underline-offset-4 transition hover:text-[#B83B0B] dark:text-[#6EE7B7] dark:decoration-[#6EE7B7]/40 dark:hover:text-[#FDBA74]"
                >
                  Lihat {activeCourts.length} lapangan &amp; jam kosong
                </a>
              </div>
            </div>

            {/* Right Column: Tactile Clubhouse Login / Register Card */}
            <div ref={loginCardRef} className="club-reveal-delay-1 lg:col-span-5">
              <div className="club-card-elevated rounded-2xl p-5 sm:p-6">
                <div className="mb-4">
                  <h2 className="font-display text-lg font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                    {mode === 'login' ? 'Masuk ke portal arena' : 'Buat akun pelanggan baru'}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#4E5650] dark:text-[#B2BCB5]">
                    {mode === 'login'
                      ? 'Untuk pelanggan, kasir shift, dan owner lapangan.'
                      : 'Daftar sekali agar lebih cepat pesan jadwal dan cek riwayat main.'}
                  </p>
                </div>

                {pendingPublicSlot && (
                  <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-[#C1DBC9] bg-[#E6F0EA] px-3.5 py-2.5 text-xs font-semibold text-[#14532D] dark:border-[#1F7A44]/40 dark:bg-[#1F7A44]/20 dark:text-[#6EE7B7]">
                    <span>
                      Siap memesan jam <b className="font-mono-num">{pendingPublicSlot.startTime}</b> ({pendingPublicSlot.date}) setelah masuk.
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingPublicSlot(null)}
                      className="min-h-[36px] shrink-0 px-2 font-bold underline"
                    >
                      Batal
                    </button>
                  </div>
                )}

                {/* Accessible ARIA Tablist */}
                <div
                  role="tablist"
                  aria-label="Pilih masuk atau daftar akun"
                  className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-[#EDE7DC] p-1 dark:bg-[#232C27]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
                      mode === 'login'
                        ? 'bg-[#FFFDF8] text-[#181C19] shadow-sm dark:bg-[#19201C] dark:text-[#F4F0E8]'
                        : 'text-[#4E5650] hover:text-[#181C19] dark:text-[#B2BCB5] dark:hover:text-[#F4F0E8]'
                    }`}
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    Masuk Akun
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'register'}
                    onClick={() => {
                      setMode('register');
                      setError('');
                    }}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
                      mode === 'register'
                        ? 'bg-[#FFFDF8] text-[#181C19] shadow-sm dark:bg-[#19201C] dark:text-[#F4F0E8]'
                        : 'text-[#4E5650] hover:text-[#181C19] dark:text-[#B2BCB5] dark:hover:text-[#F4F0E8]'
                    }`}
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    Daftar Baru
                  </button>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mb-4 rounded-xl border border-[#F4C2BE] bg-[#FCE8E6] px-3.5 py-2.5 text-xs font-semibold text-[#9F1239] dark:border-[#9F1239]/40 dark:bg-[#9F1239]/20 dark:text-[#FDA4AF]"
                  >
                    {error}
                  </div>
                )}

                {mode === 'login' ? (
                  <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <div>
                      <label
                        htmlFor="login-username"
                        className="mb-1.5 block text-xs font-bold text-[#181C19] dark:text-[#F4F0E8]"
                      >
                        Username atau Nomor WhatsApp
                      </label>
                      <input
                        ref={usernameInputRef}
                        id="login-username"
                        type="text"
                        autoComplete="username"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Masukkan username atau nomor WA"
                        className="club-input min-h-[46px] w-full rounded-xl px-3.5 py-2.5 text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="login-password"
                        className="mb-1.5 block text-xs font-bold text-[#181C19] dark:text-[#F4F0E8]"
                      >
                        Kata Sandi
                      </label>
                      <div className="relative">
                        <input
                          id="login-password"
                          type={showPass ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Masukkan kata sandi"
                          className="club-input min-h-[46px] w-full rounded-xl py-2.5 pl-3.5 pr-12 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass((v) => !v)}
                          aria-label={showPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                          className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-lg text-[#4E5650] hover:bg-[#EDE7DC] hover:text-[#181C19] dark:text-[#B2BCB5] dark:hover:bg-[#232C27] dark:hover:text-[#F4F0E8]"
                        >
                          {showPass ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="club-btn-accent flex min-h-[48px] w-full items-center justify-center rounded-xl px-4 text-sm font-bold disabled:opacity-50"
                    >
                      {loading ? 'Memeriksa akun...' : `Masuk ke ${venue.name}`}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                    <div>
                      <label
                        htmlFor="reg-name"
                        className="mb-1.5 block text-xs font-bold text-[#181C19] dark:text-[#F4F0E8]"
                      >
                        Nama Lengkap atau Nama Tim
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="Nama Anda atau nama tim futsal"
                        className="club-input min-h-[44px] w-full rounded-xl px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-phone"
                        className="mb-1.5 block text-xs font-bold text-[#181C19] dark:text-[#F4F0E8]"
                      >
                        Nomor WhatsApp
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="08xxxxxxxxxx"
                        className="club-input min-h-[44px] w-full rounded-xl px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="reg-username"
                          className="mb-1.5 block text-xs font-bold text-[#181C19] dark:text-[#F4F0E8]"
                        >
                          Username
                        </label>
                        <input
                          id="reg-username"
                          type="text"
                          required
                          value={regUsername}
                          onChange={(e) => setRegUsername(e.target.value)}
                          placeholder="username_anda"
                          className="club-input min-h-[44px] w-full rounded-xl px-3.5 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="reg-password"
                          className="mb-1.5 block text-xs font-bold text-[#181C19] dark:text-[#F4F0E8]"
                        >
                          Kata Sandi
                        </label>
                        <input
                          id="reg-password"
                          type="password"
                          required
                          minLength={4}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Minimal 4 karakter"
                          className="club-input min-h-[44px] w-full rounded-xl px-3.5 py-2.5 text-sm"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="club-btn-accent flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold disabled:opacity-50"
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      {loading ? 'Mendaftarkan...' : 'Daftar & Mulai Booking'}
                    </button>
                  </form>
                )}

                <div className="mt-5 border-t border-[#DED7CA] pt-3.5 text-center text-xs text-[#4E5650] dark:border-[#2D3832] dark:text-[#B2BCB5]">
                  {mode === 'login' ? (
                    <p>
                      Belum punya akun pelanggan?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('register');
                          setError('');
                        }}
                        className="font-bold text-[#14532D] underline underline-offset-4 hover:text-[#B83B0B] dark:text-[#6EE7B7] dark:hover:text-[#FDBA74]"
                      >
                        Daftar sekarang
                      </button>
                    </p>
                  ) : (
                    <p>
                      Sudah punya akun?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setError('');
                        }}
                        className="font-bold text-[#14532D] underline underline-offset-4 hover:text-[#B83B0B] dark:text-[#6EE7B7] dark:hover:text-[#FDBA74]"
                      >
                        Masuk di sini
                      </button>
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: Interactive Matchday Court Board (Asymmetric Rhythm Shift) */}
        <section
          id="jadwal-lapangan"
          className="club-reveal-delay-2 border-t border-[#DED7CA] py-8 dark:border-[#2D3832] sm:py-12"
        >
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#181C19] dark:text-[#F4F0E8] sm:text-3xl">
                Papan jadwal lapangan
              </h2>
              <p className="mt-1 text-sm text-[#4E5650] dark:text-[#B2BCB5]">
                {formatTanggalLengkap(boardDate)} · Ketuk jam yang tersedia atau foto lapangan untuk melihat jadwal lengkap.
              </p>
            </div>

            {/* Interactive Day Switcher */}
            <div
              role="group"
              aria-label="Pilih tanggal papan jadwal"
              className="inline-flex self-start rounded-xl border border-[#DED7CA] bg-[#FFFDF8] p-1 dark:border-[#2D3832] dark:bg-[#19201C]"
            >
              {quickBoardDates.map((d) => {
                const active = d.date === boardDate;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setBoardDate(d.date)}
                    aria-pressed={active}
                    className={`min-h-[40px] rounded-lg px-3.5 text-xs font-bold transition ${
                      active
                        ? 'bg-[#14532D] text-white dark:bg-[#1F7A44]'
                        : 'text-[#4E5650] hover:text-[#181C19] dark:text-[#B2BCB5] dark:hover:text-[#F4F0E8]'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          {courtBoardItems.length === 0 ? (
            <div className="club-card rounded-2xl p-8 text-center text-sm text-[#4E5650] dark:text-[#B2BCB5]">
              Belum ada lapangan aktif yang ditampilkan. Owner dapat menambah atau mengaktifkan lapangan di menu Kelola.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {courtBoardItems.map(({ court, freeOnBoardDate, upcomingBoardSlots }) => (
                <article
                  key={court.id}
                  className="club-card club-lift flex flex-col overflow-hidden rounded-2xl"
                >
                  {/* Clickable Court Photo opens full 7-day schedule */}
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewDate(boardDate);
                      setPreviewCourt(court);
                    }}
                    className="group relative block aspect-[16/9] w-full overflow-hidden bg-[#141A17] text-left"
                  >
                    <img
                      src={getCourtImage(court)}
                      alt={`Foto ${court.name} lantai ${court.surface}`}
                      width={960}
                      height={540}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-[#0B100D]/90 via-[#0B100D]/25 to-transparent"
                      aria-hidden="true"
                    />
                    <span className="absolute right-3 top-3 rounded-md bg-[#FFFDF8] px-2.5 py-1 text-xs font-bold text-[#14532D] shadow-sm dark:bg-[#19201C] dark:text-[#6EE7B7]">
                      {freeOnBoardDate} jam kosong
                    </span>
                    <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-2 text-white">
                      <div>
                        <h3 className="font-display text-xl font-extrabold leading-tight">
                          {court.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#D7E2DA]">Lantai {court.surface}</p>
                      </div>
                      <span className="rounded-md bg-[#181C19]/80 px-2.5 py-1 font-mono-num text-xs font-bold text-white">
                        Mulai {formatRupiahCompact(court.regularPrice)}/jam
                      </span>
                    </div>
                  </button>

                  {/* Court Details + Live Quick-Pick Time Slots */}
                  <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DED7CA] pb-3 text-xs dark:border-[#2D3832]">
                        <span className="text-[#4E5650] dark:text-[#B2BCB5]">
                          Siang:{' '}
                          <b className="font-mono-num text-[#181C19] dark:text-[#F4F0E8]">
                            {formatRupiah(court.regularPrice)}/jam
                          </b>
                        </span>
                        <span className="text-[#4E5650] dark:text-[#B2BCB5]">
                          Malam ({String(court.primeStartHour).padStart(2, '0')}:00+):{' '}
                          <b className="font-mono-num text-[#14532D] dark:text-[#6EE7B7]">
                            {formatRupiah(court.primePrice)}/jam
                          </b>
                        </span>
                      </div>

                      <div className="mt-3.5">
                        <p className="mb-2 text-xs font-bold text-[#4E5650] dark:text-[#B2BCB5]">
                          Slot terdekat ({boardDate === today ? 'hari ini' : formatTanggalLengkap(boardDate)}):
                        </p>
                        {upcomingBoardSlots.length === 0 ? (
                          <p className="rounded-xl bg-[#EDE7DC] px-3 py-2.5 text-xs text-[#4E5650] dark:bg-[#232C27] dark:text-[#B2BCB5]">
                            Seluruh jam operasional hari ini sudah lewat. Pilih tab Besok untuk melihat slot berikutnya.
                          </p>
                        ) : (
                          <div className="grid grid-cols-3 gap-2">
                            {upcomingBoardSlots.map((slot) =>
                              slot.booked ? (
                                <span
                                  key={slot.start}
                                  className="flex min-h-[44px] flex-col items-center justify-center rounded-xl border border-[#DED7CA] bg-[#EDE7DC] px-2 py-1.5 text-center text-[#4E5650] opacity-75 dark:border-[#2D3832] dark:bg-[#232C27] dark:text-[#B2BCB5]"
                                >
                                  <span className="font-mono-num text-xs font-bold line-through">
                                    {slot.start}
                                  </span>
                                  <span className="text-[10px] font-semibold">Terisi</span>
                                </span>
                              ) : (
                                <button
                                  key={slot.start}
                                  type="button"
                                  onClick={() =>
                                    handleRequestBookFromPublic(court, boardDate, slot.start)
                                  }
                                  className="flex min-h-[44px] flex-col items-center justify-center rounded-xl border border-[#C1DBC9] bg-[#E6F0EA] px-2 py-1.5 text-center text-[#14532D] transition hover:border-[#14532D] hover:bg-[#14532D] hover:text-white active:scale-[0.98] dark:border-[#1F7A44]/40 dark:bg-[#1F7A44]/15 dark:text-[#6EE7B7] dark:hover:bg-[#1F7A44] dark:hover:text-white"
                                >
                                  <span className="font-mono-num text-xs font-bold">{slot.start}</span>
                                  <span className="text-[10px] font-semibold">
                                    {formatRupiahCompact(slot.price)}
                                  </span>
                                </button>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewDate(boardDate);
                          setPreviewCourt(court);
                        }}
                        className="club-btn-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold"
                      >
                        <CalendarDays className="h-4 w-4" aria-hidden="true" />
                        Buka jadwal 7 hari {court.name}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 3: Editorial Numbered Club Notes (No Copy-Paste Icon Boxes!) */}
        <section className="border-t border-[#DED7CA] py-8 dark:border-[#2D3832] sm:py-12">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
            <div className="border-t-2 border-[#14532D] pt-3.5 dark:border-[#6EE7B7]">
              <p className="font-mono-num text-xs font-bold text-[#B83B0B] dark:text-[#FB923C]">01</p>
              <h3 className="font-display mt-1 text-base font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                Jadwal real-time anti-bentrok
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4E5650] dark:text-[#B2BCB5]">
                Jam bermain yang sudah lewat otomatis terkunci, dan jadwal rutin member mingguan langsung dicatat agar tidak bentrok dengan pesanan baru.
              </p>
            </div>

            <div className="border-t-2 border-[#DED7CA] pt-3.5 dark:border-[#2D3832]">
              <p className="font-mono-num text-xs font-bold text-[#B83B0B] dark:text-[#FB923C]">02</p>
              <h3 className="font-display mt-1 text-base font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                QRIS dinamis pas sesuai tagihan
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4E5650] dark:text-[#B2BCB5]">
                Nominal sewa lapangan dan tambahan kantin otomatis masuk ke kode QRIS toko, sehingga pelanggan cukup scan tanpa mengetik ulang jumlah bayar.
              </p>
            </div>

            <div className="border-t-2 border-[#DED7CA] pt-3.5 dark:border-[#2D3832]">
              <p className="font-mono-num text-xs font-bold text-[#B83B0B] dark:text-[#FB923C]">03</p>
              <h3 className="font-display mt-1 text-base font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
                Timer lapangan &amp; laporan transparan
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4E5650] dark:text-[#B2BCB5]">
                Kasir memantau waktu main tiap lapangan lengkap dengan alarm habis waktu, sementara Owner memantau laba-rugi, kinerja kasir, dan ekspor PDF/Excel.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Grounded Footer with safe clearance for floating Support button */}
      <footer className="border-t border-[#DED7CA] bg-[#FFFDF8] py-6 pb-20 dark:border-[#2D3832] dark:bg-[#19201C] sm:pb-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 text-xs text-[#4E5650] dark:text-[#B2BCB5] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-semibold text-[#181C19] dark:text-[#F4F0E8]">
            {venue.name} · {venue.address}
          </p>
          <p className="font-medium">© 2026 by IbraDev · {venue.name}</p>
        </div>
      </footer>

      {/* Modal Pratinjau Jadwal Lapangan 7 Hari Sebelum Login */}
      {previewCourt && (
        <ModalSheet
          open={Boolean(previewCourt)}
          onClose={() => setPreviewCourt(null)}
          title={`Jadwal ${previewCourt.name}`}
          subtitle={`${previewCourt.surface} · Masuk atau daftar untuk memesan jam tersedia`}
        >
          <div className="space-y-4">
            <div className="relative aspect-[16/8] overflow-hidden rounded-xl bg-[#141A17]">
              <img
                src={getCourtImage(previewCourt)}
                alt={previewCourt.name}
                width={960}
                height={480}
                className="h-full w-full object-cover"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#0B100D]/90 via-[#0B100D]/30 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between text-white">
                <div>
                  <p className="font-display text-base font-extrabold">{previewCourt.name}</p>
                  <p className="text-xs text-[#D7E2DA]">{previewCourt.surface}</p>
                </div>
                <div className="text-right text-xs">
                  <p>Siang: {formatRupiah(previewCourt.regularPrice)}/j</p>
                  <p className="font-bold text-[#FDBA74]">
                    Malam ({previewCourt.primeStartHour}:00+): {formatRupiah(previewCourt.primePrice)}/j
                  </p>
                </div>
              </div>
            </div>

            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {previewDates.map((d) => {
                const dt = parseDateStr(d);
                const active = d === previewDate;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setPreviewDate(d)}
                    aria-pressed={active}
                    className={`flex min-h-[48px] min-w-[54px] shrink-0 flex-col items-center justify-center rounded-xl text-xs transition ${
                      active
                        ? 'bg-[#14532D] font-extrabold text-white dark:bg-[#1F7A44]'
                        : 'bg-[#EDE7DC] font-semibold text-[#181C19] hover:bg-[#DED7CA] dark:bg-[#232C27] dark:text-[#F4F0E8]'
                    }`}
                  >
                    <span className="text-[10px] opacity-85">
                      {d === today ? 'Hr Ini' : getDayShort(d)}
                    </span>
                    <span className="font-mono-num text-sm font-bold">{dt.getDate()}</span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs font-bold text-[#4E5650] dark:text-[#B2BCB5]">
              {formatTanggalLengkap(previewDate)}
            </p>

            <div className="divide-y divide-[#DED7CA] overflow-hidden rounded-xl border border-[#DED7CA] dark:divide-[#2D3832] dark:border-[#2D3832]">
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
                      className="flex items-center justify-between bg-[#EDE7DC]/70 px-3.5 py-2.5 text-xs text-[#4E5650] opacity-70 dark:bg-[#232C27]/60 dark:text-[#B2BCB5]"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono-num w-12 font-bold">{slotStart}</span>
                        <span>Waktu sudah lewat</span>
                      </div>
                      <span className="rounded-md bg-[#DED7CA] px-2 py-0.5 text-[11px] font-bold dark:bg-[#2D3832]">
                        Tutup
                      </span>
                    </div>
                  );
                }

                if (conflict) {
                  return (
                    <div
                      key={h}
                      className="flex items-center justify-between bg-[#FCE8E6]/50 px-3.5 py-2.5 text-xs dark:bg-[#9F1239]/10"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono-num w-12 font-bold text-[#4E5650] dark:text-[#B2BCB5]">
                          {slotStart}
                        </span>
                        <span className="flex items-center gap-1.5 font-semibold text-[#9F1239] dark:text-[#FDA4AF]">
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          Sudah dibooking
                        </span>
                      </div>
                      <span className="rounded-md bg-[#FCE8E6] px-2 py-0.5 text-[11px] font-bold text-[#9F1239] dark:bg-[#9F1239]/25 dark:text-[#FDA4AF]">
                        Terisi
                      </span>
                    </div>
                  );
                }

                return (
                  <div key={h} className="flex items-center justify-between bg-[#FFFDF8] px-3.5 py-2 dark:bg-[#19201C]">
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num w-12 text-xs font-bold text-[#181C19] dark:text-[#F4F0E8]">
                        {slotStart}
                      </span>
                      <span className="text-xs font-semibold text-[#14532D] dark:text-[#6EE7B7]">
                        Tersedia · {formatRupiah(price.total)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRequestBookFromPublic(previewCourt, previewDate, slotStart)}
                      className="club-btn-accent min-h-[38px] rounded-lg px-3 text-xs font-bold"
                    >
                      Masuk &amp; Pesan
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
