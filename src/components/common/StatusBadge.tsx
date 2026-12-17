import type { BookingStatus } from '../../types';

const STATUS_STYLE: Record<BookingStatus, { label: string; cls: string; dotCls?: string }> = {
  dp: {
    label: 'Booking (DP)',
    cls: 'bg-[#FDEADF] text-[#9A3109] border-[#F6C8AE] dark:bg-[#C2410C]/20 dark:text-[#FDBA74] dark:border-[#C2410C]/40',
  },
  lunas: {
    label: 'Lunas',
    cls: 'bg-[#E6F0EA] text-[#14532D] border-[#C1DBC9] dark:bg-[#1F7A44]/25 dark:text-[#6EE7B7] dark:border-[#1F7A44]/45',
  },
  playing: {
    label: 'Sedang Main',
    cls: 'bg-[#14532D] text-white border-[#14532D] dark:bg-[#4ADE80] dark:text-[#0F1512] dark:border-[#4ADE80]',
    dotCls: 'bg-[#FDBA74] dark:bg-[#0F1512]',
  },
  completed: {
    label: 'Selesai',
    cls: 'bg-[#EDE7DC] text-[#4E5650] border-[#DED7CA] dark:bg-[#232C27] dark:text-[#B2BCB5] dark:border-[#2D3832]',
  },
  cancelled: {
    label: 'Batal',
    cls: 'bg-[#FCE8E6] text-[#9F1239] border-[#F4C2BE] dark:bg-[#9F1239]/25 dark:text-[#FDA4AF] dark:border-[#9F1239]/40',
  },
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  const item = STATUS_STYLE[status] || STATUS_STYLE.dp;
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-tight ${item.cls}`}
    >
      {item.dotCls && (
        <span className={`mr-1.5 h-1.5 w-1.5 rounded-full ${item.dotCls}`} aria-hidden="true" />
      )}
      {item.label}
    </span>
  );
}
