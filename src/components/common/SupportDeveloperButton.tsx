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
      aria-label="Traktir Developer di SociaBuzz"
      title="Dukung pengembangan FutsalKita di SociaBuzz"
      className={`group fixed z-40 inline-flex items-center gap-2 rounded-full border border-white/25 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 px-3.5 py-2 text-[11px] font-extrabold text-white shadow-[0_10px_28px_-6px_rgba(245,158,11,0.6)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-[0_14px_32px_-6px_rgba(245,158,11,0.75)] active:scale-95 sm:px-4 sm:py-2.5 sm:text-xs ${
        hasBottomDock
          ? 'bottom-[84px] right-3.5 lg:bottom-5 lg:right-5'
          : 'bottom-4 right-4 sm:bottom-5 sm:right-5'
      }`}
    >
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20">
        <Coffee className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-rotate-12" />
      </span>
      <span>Traktir Developer</span>
      <ExternalLink className="h-3 w-3 opacity-85 transition-transform duration-200 group-hover:translate-x-0.5" />
    </a>
  );
}
