import type { BackupPayload } from '../types';

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  payload?: BackupPayload;
  summary?: {
    venueName: string;
    exportedAt: string;
    courts: number;
    customers: number;
    products: number;
    bookings: number;
    transactions: number;
    users: number;
    activityLogs: number;
  };
}

export function validateBackupJson(rawText: string): BackupValidationResult {
  try {
    const parsed = JSON.parse(rawText) as Partial<BackupPayload>;
    if (
      !parsed ||
      (parsed.app !== 'FutsalKita' && parsed.app !== 'LapangKuFutsal') ||
      !parsed.data
    ) {
      return {
        valid: false,
        error: 'Format file bukan backup resmi dari aplikasi FutsalKita.',
      };
    }

    const d = parsed.data;
    if (
      !d.venue ||
      !Array.isArray(d.courts) ||
      !Array.isArray(d.customers) ||
      !Array.isArray(d.products) ||
      !Array.isArray(d.bookings) ||
      !Array.isArray(d.transactions)
    ) {
      return {
        valid: false,
        error: 'Struktur data di dalam file backup tidak lengkap atau rusak.',
      };
    }

    const payload = parsed as BackupPayload;
    return {
      valid: true,
      payload,
      summary: {
        venueName: payload.data.venue.name || 'FutsalKita',
        exportedAt: payload.exportedAt || '-',
        courts: payload.data.courts.length,
        customers: payload.data.customers.length,
        products: payload.data.products.length,
        bookings: payload.data.bookings.length,
        transactions: payload.data.transactions.length,
        users: Array.isArray(payload.data.users) ? payload.data.users.length : 0,
        activityLogs: Array.isArray(payload.data.activityLogs)
          ? payload.data.activityLogs.length
          : 0,
      },
    };
  } catch {
    return {
      valid: false,
      error: 'Gagal membaca file JSON. Pastikan file backup tidak rusak.',
    };
  }
}
