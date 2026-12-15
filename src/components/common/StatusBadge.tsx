import type { BookingStatus } from '../../types';

const STATUS_STYLE: Record<BookingStatus, { label: string; cls: string }> = {
  dp: {
    label: 'Booking (DP)',
    cls: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30',
  },
  lunas: {
    label: 'Lunas',
    cls: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30',
  },
  playing: {
    label: 'Sedang Main',
    cls: 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/30',
  },
  completed: {
    label: 'Selesai',
    cls: 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600',
  },
  cancelled: {
    label: 'Batal',
    cls: 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/30',
  },
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  const item = STATUS_STYLE[status] || STATUS_STYLE.dp;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${item.cls}`}
    >
      {status === 'playing' && (
        <span className="mr-1.5 h-1.5 w-1.5 animate-pulse rounded-full bg-sky-500" />
      )}
      {item.label}
    </span>
  );
}
