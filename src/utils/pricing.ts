import type { Booking, BookingAddonItem, Court } from '../types';
import { addDays, isWeekendDate, minutesToTime, timeToMinutes, toDateStr } from './formatters';

export interface PriceBreakdown {
  total: number;
  regularHours: number;
  primeHours: number;
  isWeekendApplied: boolean;
  label: string;
}

/**
 * Mengecek apakah tanggal & jam mulai sudah melewati waktu real-time sekarang.
 * Jika true, slot TIDAK bisa diklik ataupun dibooking.
 */
export function isSlotInPast(dateStr: string, startTime: string, now: Date = new Date()): boolean {
  const todayStr = toDateStr(now);
  if (dateStr < todayStr) return true;
  if (dateStr > todayStr) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const slotStartMinutes = timeToMinutes(startTime);
  return slotStartMinutes <= nowMinutes;
}

export function calculateCourtPrice(
  court: Court,
  dateStr: string,
  startTime: string,
  durationHours: number
): PriceBreakdown {
  const safeDuration = Math.max(0.5, durationHours);
  const weekend = isWeekendDate(dateStr);

  if (weekend && court.weekendPrice > 0) {
    const total = Math.round(court.weekendPrice * safeDuration);
    return {
      total,
      regularHours: 0,
      primeHours: safeDuration,
      isWeekendApplied: true,
      label: `Tarif Weekend (${safeDuration} jam)`,
    };
  }

  const startMin = timeToMinutes(startTime);
  const primeStartMin = court.primeStartHour * 60;
  const steps = Math.round(safeDuration * 2);
  let regularSteps = 0;
  let primeSteps = 0;

  for (let i = 0; i < steps; i++) {
    const slotMid = startMin + i * 30 + 15;
    if (slotMid >= primeStartMin) {
      primeSteps += 1;
    } else {
      regularSteps += 1;
    }
  }

  const regularHours = regularSteps / 2;
  const primeHours = primeSteps / 2;
  const total = Math.round(regularHours * court.regularPrice + primeHours * court.primePrice);

  let label = '';
  if (regularHours > 0 && primeHours > 0) {
    label = `${regularHours}j Reguler + ${primeHours}j Malam`;
  } else if (primeHours > 0) {
    label = `${primeHours}j Prime Time`;
  } else {
    label = `${regularHours}j Reguler`;
  }

  return {
    total,
    regularHours,
    primeHours,
    isWeekendApplied: false,
    label,
  };
}

export function computeEndTime(startTime: string, durationHours: number): string {
  const startMin = timeToMinutes(startTime);
  const endMin = startMin + Math.round(durationHours * 60);
  return minutesToTime(endMin);
}

export function validateBookingWithinHours(
  startTime: string,
  durationHours: number,
  openHour: number,
  closeHour: number
): { valid: boolean; error?: string } {
  const startMin = timeToMinutes(startTime);
  const endMin = startMin + Math.round(durationHours * 60);
  const openMin = openHour * 60;
  const closeMin = closeHour * 60;

  if (startMin < openMin) {
    return {
      valid: false,
      error: `Jam mulai tidak boleh sebelum jam buka (${String(openHour).padStart(2, '0')}:00).`,
    };
  }
  if (endMin > closeMin) {
    return {
      valid: false,
      error: `Durasi melewati jam tutup lapangan (${String(closeHour).padStart(2, '0')}:00). Kurangi durasi atau pilih jam lebih awal.`,
    };
  }
  return { valid: true };
}

export function calculateAddonsTotal(addons: BookingAddonItem[]): number {
  return addons.reduce((sum, item) => sum + item.price * item.qty, 0);
}

export function clampDiscount(courtTotal: number, addonsTotal: number, discount: number): number {
  const maxDiscount = Math.max(0, Math.round(courtTotal + addonsTotal));
  return Math.min(maxDiscount, Math.max(0, Math.round(discount || 0)));
}

export function calculateGrandTotal(courtTotal: number, addonsTotal: number, discount: number): number {
  const safeDiscount = clampDiscount(courtTotal, addonsTotal, discount);
  return Math.max(0, Math.round(courtTotal + addonsTotal - safeDiscount));
}

export function findBookingConflict(
  existingBookings: Booking[],
  courtId: string,
  date: string,
  startTime: string,
  endTime: string,
  excludeBookingId?: string
): Booking | null {
  const newStart = timeToMinutes(startTime);
  const newEnd = timeToMinutes(endTime);

  for (const b of existingBookings) {
    if (b.id === excludeBookingId) continue;
    if (b.status === 'cancelled') continue;
    if (b.courtId !== courtId || b.date !== date) continue;

    const bStart = timeToMinutes(b.startTime);
    const bEnd = timeToMinutes(b.endTime);

    if (newStart < bEnd && newEnd > bStart) {
      return b;
    }
  }
  return null;
}

export interface RecurringSlotCheck {
  date: string;
  conflict: Booking | null;
}

export function checkRecurringConflicts(
  existingBookings: Booking[],
  courtId: string,
  startDate: string,
  startTime: string,
  endTime: string,
  weeks: number
): RecurringSlotCheck[] {
  const count = Math.max(1, Math.min(12, Math.floor(weeks)));
  const results: RecurringSlotCheck[] = [];
  for (let i = 0; i < count; i++) {
    const date = addDays(startDate, i * 7);
    const conflict = findBookingConflict(existingBookings, courtId, date, startTime, endTime);
    results.push({ date, conflict });
  }
  return results;
}

/**
 * Menghasilkan slot jam kosong per lapangan.
 * Secara default mengecualikan jam yang sudah lewat dari jam real-time.
 */
export function getAvailableHourlySlots(
  existingBookings: Booking[],
  courtId: string,
  date: string,
  openHour: number,
  closeHour: number,
  excludePast = true,
  now: Date = new Date()
): string[] {
  const freeSlots: string[] = [];
  for (let h = openHour; h < closeHour; h++) {
    const start = `${String(h).padStart(2, '0')}:00`;
    const end = `${String(h + 1).padStart(2, '0')}:00`;
    if (excludePast && isSlotInPast(date, start, now)) continue;
    const conflict = findBookingConflict(existingBookings, courtId, date, start, end);
    if (!conflict) {
      freeSlots.push(`${start}-${end}`);
    }
  }
  return freeSlots;
}
