import { useMemo, useState } from 'react';
import {
  BellOff,
  BellRing,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatClock, getTodayDateStr } from '../utils/formatters';
import { getCourtImage } from '../utils/courtVisuals';
import { playTimeUpAlarm } from '../utils/sound';

const PRESET_MINUTES = [15, 30, 45, 60, 90, 120];

export function TimerScreen() {
  const {
    courts,
    bookings,
    courtTimers,
    startCourtTimer,
    pauseCourtTimer,
    resetCourtTimer,
    setCourtTimerDuration,
    addCourtTimerMinutes,
    toggleCourtTimerSound,
    stopCourtAlarm,
    stopAllAlarms,
    launchTimerFromBooking,
  } = useApp();

  const today = getTodayDateStr();
  const activeCourts = useMemo(() => courts.filter((c) => c.active), [courts]);
  const [customMins, setCustomMins] = useState<Record<string, string>>({});

  const ringingTimers = Object.values(courtTimers).filter((t) => t.alarmRinging);

  const todayBookingsByCourt = useMemo(() => {
    const map: Record<string, typeof bookings> = {};
    bookings
      .filter((b) => b.date === today && b.status !== 'cancelled' && b.status !== 'completed')
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .forEach((b) => {
        if (!map[b.courtId]) map[b.courtId] = [];
        map[b.courtId].push(b);
      });
    return map;
  }, [bookings, today]);

  return (
    <div className="animate-fade-up space-y-4 pb-6 lg:pb-8">
      {/* Header */}
      <div className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 px-4 pt-safe pb-3 backdrop-blur-xl dark:border-white/[0.08] dark:bg-slate-900/85 lg:rounded-3xl lg:border">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
              <Timer className="h-5 w-5 text-emerald-600" />
              Timer Lapangan &amp; Alarm
            </h1>
            <p className="text-xs text-slate-500">
              Hitung waktu bermain tiap lapangan • Alarm otomatis berbunyi saat waktu habis
            </p>
          </div>
          <button
            type="button"
            onClick={() => playTimeUpAlarm()}
            className="flex items-center gap-1.5 rounded-xl bg-amber-100 px-3 py-2 text-xs font-bold text-amber-800 active:scale-95 dark:bg-amber-500/20 dark:text-amber-300"
          >
            <BellRing className="h-3.5 w-3.5" />
            Tes Alarm
          </button>
        </div>
      </div>

      <div className="space-y-4 px-4 lg:px-0">
        {/* Banner Besar Jika Ada Alarm Berbunyi */}
        {ringingTimers.length > 0 && (
          <div className="animate-pulse rounded-3xl border-2 border-rose-500 bg-rose-600 p-4 text-white shadow-xl">
            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20">
                  <BellRing className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-black uppercase tracking-wider">
                    WAKTU BERMAIN HABIS!
                  </p>
                  <p className="text-xs text-rose-100">
                    {ringingTimers.map((t) => `${t.courtName} (${t.label})`).join(' • ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={stopAllAlarms}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-black text-rose-700 shadow sm:w-auto"
              >
                <BellOff className="h-4 w-4" />
                Matikan Semua Alarm
              </button>
            </div>
          </div>
        )}

        {/* Grid Timer Independent Per Lapangan */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {activeCourts.map((court) => {
            const timer = courtTimers[court.id];
            if (!timer) return null;

            const totalSec = Math.max(1, timer.durationMinutes * 60);
            const pct = Math.min(100, Math.max(0, (timer.remainingSeconds / totalSec) * 100));
            const isLow = timer.remainingSeconds > 0 && timer.remainingSeconds <= 300; // <= 5 menit
            const courtTodayBookings = todayBookingsByCourt[court.id] || [];

            return (
              <div
                key={court.id}
                className={`bento-card overflow-hidden rounded-3xl transition ${
                  timer.alarmRinging ? 'ring-2 ring-rose-500' : ''
                }`}
              >
                {/* Photo Header Lapangan */}
                <div className="relative h-24 overflow-hidden">
                  <img
                    src={getCourtImage(court)}
                    alt={court.name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-slate-950/30" />
                  <div className="absolute inset-x-4 bottom-3 flex items-end justify-between text-white">
                    <div>
                      <h2 className="text-base font-extrabold">{court.name}</h2>
                      <p className="text-[11px] text-emerald-200">{timer.label}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleCourtTimerSound(court.id)}
                      className="glass-pill flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[10px] font-bold text-white"
                    >
                      {timer.soundEnabled ? (
                        <>
                          <Volume2 className="h-3.5 w-3.5 text-emerald-300" /> Alarm ON
                        </>
                      ) : (
                        <>
                          <VolumeX className="h-3.5 w-3.5 text-rose-300" /> Mute
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Stadium LED Countdown Body */}
                <div className="space-y-4 p-4">
                  <div
                    className={`rounded-2xl p-4 text-center ${
                      timer.alarmRinging
                        ? 'bg-rose-950 text-rose-200'
                        : 'bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-950 text-white'
                    }`}
                  >
                    <p
                      className={`font-mono-num text-5xl font-black tracking-widest sm:text-6xl ${
                        timer.alarmRinging
                          ? 'animate-pulse text-rose-400'
                          : isLow
                          ? 'animate-pulse text-amber-400'
                          : 'text-emerald-300'
                      }`}
                    >
                      {formatClock(timer.remainingSeconds)}
                    </p>
                    <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-300">
                      {timer.alarmRinging
                        ? '🔔 WAKTU HABIS — ALARM BERBUNYI!'
                        : timer.running
                        ? '● SEDANG BERJALAN (Layar Tetap Menyala)'
                        : 'SIAP / JEDA'}
                    </p>

                    {/* Progress Bar */}
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          timer.alarmRinging
                            ? 'bg-rose-500'
                            : isLow
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Kontrol Utama */}
                  {timer.alarmRinging ? (
                    <button
                      type="button"
                      onClick={() => stopCourtAlarm(court.id)}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 py-3.5 text-sm font-black text-white shadow-lg active:scale-95"
                    >
                      <BellOff className="h-5 w-5" />
                      Matikan Alarm {court.name}
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          timer.running ? pauseCourtTimer(court.id) : startCourtTimer(court.id)
                        }
                        className={`flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold shadow active:scale-95 ${
                          timer.running
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {timer.running ? (
                          <>
                            <Pause className="h-4 w-4" /> Jeda
                          </>
                        ) : (
                          <>
                            <Play className="h-4 w-4" /> Mulai Timer
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => addCourtTimerMinutes(court.id, 5)}
                        className="flex items-center gap-0.5 rounded-2xl bg-slate-100 px-3 py-3 text-xs font-extrabold text-slate-700 active:scale-95 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        5m
                      </button>
                      <button
                        type="button"
                        onClick={() => resetCourtTimer(court.id)}
                        aria-label="Reset timer"
                        className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 active:scale-95 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                    </div>
                  )}

                  {/* Preset Durasi Cepat + Input Menit Kustom */}
                  <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <p className="text-[11px] font-bold text-slate-500">Atur Durasi Cepat (Menit):</p>
                    <div className="grid grid-cols-6 gap-1">
                      {PRESET_MINUTES.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setCourtTimerDuration(court.id, m, 'Sesi Main')}
                          className={`rounded-xl py-1.5 text-[11px] font-bold transition ${
                            timer.durationMinutes === m
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-1.5 pt-1">
                      <input
                        type="number"
                        min={1}
                        max={240}
                        placeholder="Menit kustom (misal: 10)"
                        value={customMins[court.id] || ''}
                        onChange={(e) =>
                          setCustomMins((prev) => ({ ...prev, [court.id]: e.target.value }))
                        }
                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const val = Number(customMins[court.id]);
                          if (val > 0) {
                            setCourtTimerDuration(court.id, val, `Sesi ${val} Menit`);
                            setCustomMins((prev) => ({ ...prev, [court.id]: '' }));
                          }
                        }}
                        className="rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white dark:bg-emerald-600"
                      >
                        Setel
                      </button>
                    </div>
                  </div>

                  {/* Tautkan Cepat ke Booking Hari Ini di Lapangan Ini */}
                  {courtTodayBookings.length > 0 && (
                    <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                      <p className="mb-1.5 text-[11px] font-bold text-slate-500">
                        Mulai Timer dari Jadwal Hari Ini:
                      </p>
                      <div className="space-y-1.5">
                        {courtTodayBookings.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => launchTimerFromBooking(b)}
                            className="flex w-full items-center justify-between rounded-xl bg-emerald-50/70 px-3 py-2 text-left text-xs transition hover:bg-emerald-50 dark:bg-emerald-500/10"
                          >
                            <span className="font-bold text-slate-900 dark:text-white">
                              {b.startTime}–{b.endTime} • {b.customerName}
                            </span>
                            <span className="font-bold text-emerald-700 dark:text-emerald-400">
                              Mulai →
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
