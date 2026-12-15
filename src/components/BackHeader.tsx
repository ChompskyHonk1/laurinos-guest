import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

interface BackHeaderProps {
  title: string;
  eyebrow?: string;
  /** Explicit destination. When omitted, navigates back in history. */
  backTo?: string;
  /** Used when there is no history and no explicit backTo. */
  fallbackTo?: string;
  backLabel?: string;
  right?: ReactNode;
}

/** Sticky top bar for task-flow screens (cart, checkout, order status). */
export function BackHeader({
  title,
  eyebrow,
  backTo,
  fallbackTo = '/',
  backLabel = 'Go back',
  right,
}: BackHeaderProps) {
  const navigate = useNavigate();

  function handleBack() {
    if (backTo) {
      navigate(backTo);
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(fallbackTo);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-gold/35 bg-cream/95 backdrop-blur-sm">
      <div className="flex min-h-14 items-center gap-3 px-4 pt-[env(safe-area-inset-top)]">
        <button
          type="button"
          onClick={handleBack}
          aria-label={backLabel}
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-gold/50 bg-cream text-navy transition-colors hover:bg-navy/[0.05] active:bg-navy/10"
        >
          <ArrowLeft aria-hidden="true" className="size-[18px]" strokeWidth={2.1} />
        </button>
        <div className="min-w-0 flex-1 py-2">
          {eyebrow && (
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.2em] text-navy/85">
              {eyebrow}
            </p>
          )}
          <h1 className="truncate font-display text-[21px] font-semibold leading-tight text-navy">
            {title}
          </h1>
        </div>
        {right}
      </div>
    </header>
  );
}
