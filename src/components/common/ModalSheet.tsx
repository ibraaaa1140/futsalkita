import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function ModalSheet({ open, onClose, title, subtitle, children, footer }: ModalSheetProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const dialog = dialogRef.current;
    const focusableSelector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

    // Move initial focus inside dialog for keyboard users (R-32)
    requestAnimationFrame(() => {
      const focusables = dialog?.querySelectorAll<HTMLElement>(focusableSelector);
      if (focusables && focusables.length > 0) {
        focusables[0].focus();
      } else {
        dialog?.focus();
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !dialog) return;
      const focusables = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector));
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-[#0D120F]/65 backdrop-blur-[3px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[#DED7CA] bg-[#FFFDF8] shadow-2xl dark:border-[#2D3832] dark:bg-[#19201C] sm:rounded-2xl"
      >
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-[#C8BFB0] dark:bg-[#3F4E46]" />
        </div>

        <div className="flex items-start justify-between border-b border-[#DED7CA] px-5 py-3.5 dark:border-[#2D3832]">
          <div className="pr-3">
            <h3 id={titleId} className="font-display text-base font-bold text-[#181C19] dark:text-[#F4F0E8]">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#4E5650] dark:text-[#B2BCB5]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EDE7DC] text-[#181C19] transition hover:bg-[#DED7CA] active:scale-95 dark:bg-[#232C27] dark:text-[#F4F0E8] dark:hover:bg-[#2D3832]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="border-t border-[#DED7CA] bg-[#F6F3EC] px-5 py-3.5 pb-safe dark:border-[#2D3832] dark:bg-[#141A17]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
