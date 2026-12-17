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
    <div className="club-reveal space-y-5 pb-6 lg:pb-8">
      <div className="club-header sticky top-0 z-20 border-b px-4 pt-safe pb-3 lg:rounded-2xl lg:border">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display flex items-center gap-2 text-lg font-extrabold text-[#181C19] dark:text-[#F4F0E8]">
              <Timer className="h-5 w-5 text-[#14532D] dark:text-[#6EE7B7]" aria-hidden="true" />
              Timer Lapangan &amp; Alarm
            </h1>
            <p className="text-xs text-[#4E5650] dark:text-[#B2BCB5]">
              Hitung waktu bermain per lapangan, alarm otomatis berbunyi saat waktu habis.
            </p>
          </div>
          <button
            type="button"
            onClick={() => playTimeUpAlarm()}
            className="flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-[#F6C8AE] bg-[#FDEADF] px-3.5 text-xs font-bold text-[#9A3109] transition hover:bg-[#FAD6C0] dark:border-[#C2410C]/40 dark:bg-[#C2410C]/20 dark:text-[#FDBA74]"
          >
            <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
            Tes Alarm
          </button>
        </div>
      </div>

      <div className="space-y-4 px-4 lg:px-0">
        {ringingTimers.length > 0 && (
          <div
            role="alert"
            className="rounded-2xl border-2 border-[#9F1239] bg-[#9F1239] p-4 text-white shadow-lg"
          >
            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <BellRing className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-display text-sm font-extrabold uppercase tracking-wide">
                    Waktu bermain habis
                  </p>
                  <p className="text-xs text-[#FFE4E6]">
                    {ringingTimers.map((t) => `${t.courtName} (${t.label})`).join(' · ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={stopAllAlarms}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-white px-5 text-xs font-extrabold text-[#9F1239] sm:w-auto"
              >
                <BellOff className="h-4 w-4" aria-hidden="true" />
                Matikan Semua Alarm
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {activeCourts.map((court) => {
            const timer = courtTimers[court.id];
            if (!timer) return null;

            const totalSec = Math.max(1, timer.durationMinutes * 60);
            const pct = Math.min(100, Math.max(0, (timer.remainingSeconds / totalSec) * 100));
            const isLow = timer.remainingSeconds > 0 && timer.remainingSeconds <= 300;
            const courtTodayBookings = todayBookingsByCourt[court.id] || [];

            return (
              <div
                key={court.id}
                className={`club-card overflow-hidden rounded-2xl ${
                  timer.alarmRinging ? 'ring-2 ring-[#9F1239]' : ''
                }`}
              >
                <div className="relative aspect-[16/6] overflow-hidden bg-[#141A17]">
                  <img
                    src={getCourtImage(court)}
                    alt={`Foto ${court.name}`}
                    width={960}
                    height={360}
                    className="h-full w-full object-cover"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#0B100D]/92 via-[#0B100D]/55 to-[#0B100D]/25"
                    aria-hidden="true"
                  />
                  <div className="absolute inset-x-4 bottom-3 flex items-end justify-between text-white">
                    <div>
                      <h2 className="font-display text-base font-extrabold">{court.name}</h2>
                      <p className="text-xs text-[#D7E2DA]">{timer.label}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleCourtTimerSound(court.id)}
                      className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/20 bg-[#19201C]/85 px-3 text-xs font-bold text-white"
                    >
                      {timer.soundEnabled ? (
                        <>
                          <Volume2 className="h-3.5 w-3.5 text-[#6EE7B7]" aria-hidden="true" />
                          Suara Aktif
                        </>
                      ) : (
                        <>
                          <VolumeX className="h-3.5 w-3.5 text-[#FDA4AF]" aria-hidden="true" />
                          Senyap
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-4 p-4">
                  {/* Matchday Scoreboard Clock */}
                  <div
                    className={`rounded-xl p-4 text-center ${
                      timer.alarmRinging
                        ? 'bg-[#881337] text-white'
                        : 'bg-[#141A17] text-[#F4F0E8]'
                    }`}
                  >
                    <p
                      className={`font-mono-num text-5xl font-bold tracking-wider sm:text-6xl ${
                        timer.alarmRinging
                          ? 'text-white'
                          : isLow
                          ? 'text-[#FDBA74]'
                          : 'text-[#6EE7B7]'
                      }`}
                    >
                      {formatClock(timer.remainingSeconds)}
                    </p>
                    <p className="mt-1.5 text-xs font-semibold text-[#D3DDD6]">
                      {timer.alarmRinging
                        ? 'Waktu habis, alarm sedang berbunyi'
                        : timer.running
                        ? 'Sedang berjalan (layar tetap menyala)'
                        : 'Siap dimulai atau dijeda'}
                    </p>

                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
                      <div
                        className={`h-full rounded-full transition-[width] duration-500 ${
                          timer.alarmRinging
                            ? 'bg-white'
                            : isLow
                            ? 'bg-[#FB923C]'
                            : 'bg-[#4ADE80]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {timer.alarmRinging ? (
                    <button
                      type="button"
                      onClick={() => stopCourtAlarm(court.id)}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#9F1239] text-sm font-extrabold text-white"
                    >
                      <BellOff className="h-5 w-5" aria-hidden="true" />
                      Matikan Alarm {court.name}
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          timer.running ? pauseCourtTimer(court.id) : startCourtTimer(court.id)
                        }
                        className={`flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl text-sm font-extrabold transition ${
                          timer.running
                            ? 'bg-[#B83B0B] text-white hover:bg-[#9A3109]'
                            : 'club-btn-primary'
                        }`}
                      >
                        {timer.running ? (
                          <>
                            <Pause className="h-4 w-4" aria-hidden="true" /> Jeda
                          </>
                        ) : (
                          <>
                            <Play className="h-4 w-4" aria-hidden="true" /> Mulai Timer
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => addCourtTimerMinutes(court.id, 5)}
                        className="flex min-h-[46px] items-center gap-0.5 rounded-xl bg-[#EDE7DC] px-3.5 text-xs font-bold text-[#181C19] hover:bg-[#DED7CA] dark:bg-[#232C27] dark:text-[#F4F0E8]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        5m
                      </button>
                      <button
                        type="button"
                        onClick={() => resetCourtTimer(court.id)}
                        aria-label={`Reset timer ${court.name}`}
                        className="flex h-[46px] w-[46px] items-center justify-center rounded-xl bg-[#EDE7DC] text-[#181C19] hover:bg-[#DED7CA] dark:bg-[#232C27] dark:text-[#F4F0E8]"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <div className="space-y-2 border-t border-[#DED7CA] pt-3 dark:border-[#2D3832]">
                    <p className="text-xs font-bold text-[#4E5650] dark:text-[#B2BCB5]">
                      Atur durasi cepat (menit):
                    </p>
                    <div className="grid grid-cols-6 gap-1.5">
                      {PRESET_MINUTES.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setCourtTimerDuration(court.id, m, 'Sesi Main')}
                          aria-pressed={timer.durationMinutes === m}
                          className={`min-h-[38px] rounded-lg font-mono-num text-xs font-bold transition ${
                            timer.durationMinutes === m
                              ? 'bg-[#14532D] text-white dark:bg-[#1F7A44]'
                              : 'bg-[#EDE7DC] text-[#181C19] dark:bg-[#232C27] dark:text-[#F4F0E8]'
                          }`}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-2 pt-1">
                      <input
                        type="number"
                        min={1}
                        max={240}
                        aria-label={`Durasi kustom dalam menit untuk ${court.name}`}
                        placeholder="Menit kustom (misal: 10)"
                        value={customMins[court.id] || ''}
                        onChange={(e) =>
                          setCustomMins((prev) => ({ ...prev, [court.id]: e.target.value }))
                        }
                        className="club-input min-h-[42px] flex-1 rounded-xl px-3 text-xs font-semibold"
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
                        className="club-btn-primary min-h-[42px] rounded-xl px-4 text-xs font-bold"
                      >
                        Setel
                      </button>
                    </div>
                  </div>

                  {courtTodayBookings.length > 0 && (
                    <div className="border-t border-[#DED7CA] pt-3 dark:border-[#2D3832]">
                      <p className="mb-2 text-xs font-bold text-[#4E5650] dark:text-[#B2BCB5]">
                        Mulai timer dari jadwal hari ini:
                      </p>
                      <div className="space-y-1.5">
                        {courtTodayBookings.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => launchTimerFromBooking(b)}
                            className="flex min-h-[44px] w-full items-center justify-between rounded-xl bg-[#E6F0EA] px-3.5 py-2 text-left text-xs transition hover:bg-[#D5E6DC] dark:bg-[#1F7A44]/20 dark:hover:bg-[#1F7A44]/30"
                          >
                            <span className="font-bold text-[#181C19] dark:text-[#F4F0E8]">
                              {b.startTime}-{b.endTime} · {b.customerName}
                            </span>
                            <span className="font-bold text-[#14532D] dark:text-[#6EE7B7]">
                              Mulai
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
