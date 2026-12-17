import { Coffee, ExternalLink } from 'lucide-react';

interface SupportDeveloperButtonProps {
  hasBottomDock?: boolean;
}

const SUPPORT_URL = 'https://sociabuzz.com/ibraaaa1140/support';

export function SupportDeveloperButton({ hasBottomDock = false }: SupportDeveloperButtonProps) {
  return (
    <a
      href={SUPPORT_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Traktir Developer di SociaBuzz (buka di tab baru)"
      title="Dukung pengembangan FutsalKita di SociaBuzz"
      className={`group fixed z-40 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#9A3109]/30 bg-[#B83B0B] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_20px_-8px_rgba(24,28,25,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#9A3109] active:translate-y-0 dark:border-[#FB923C]/30 dark:bg-[#C2410C] dark:hover:bg-[#D94C12] ${
        hasBottomDock
          ? 'bottom-[86px] right-3.5 lg:bottom-5 lg:right-5'
          : 'bottom-4 right-4 sm:bottom-5 sm:right-5'
      }`}
    >
      <Coffee className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Traktir Developer</span>
      <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
    </a>
  );
}
