import { Minus, Plus } from 'lucide-react';

interface QuantityStepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  /** Accessible item name, e.g. "Lobster Roll". */
  label: string;
  tone?: 'default' | 'compact';
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 20,
  label,
  tone = 'default',
}: QuantityStepperProps) {
  const buttonClass =
    tone === 'compact'
      ? 'flex size-8 items-center justify-center rounded-full text-navy transition-colors hover:bg-gold/15 active:bg-gold/20 disabled:opacity-30 disabled:hover:bg-transparent'
      : 'flex size-9 items-center justify-center rounded-full text-navy transition-colors hover:bg-gold/15 active:bg-gold/20 disabled:opacity-30 disabled:hover:bg-transparent';

  return (
    <div
      role="group"
      aria-label={`Quantity for ${label}`}
      className="inline-flex items-center rounded-full border border-navy/25 bg-cream p-0.5 shadow-[0_6px_14px_-12px_rgba(58,86,102,0.55)]"
    >
      <button
        type="button"
        aria-label={`Decrease ${label} quantity`}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        className={buttonClass}
      >
        <Minus aria-hidden="true" className="size-4" strokeWidth={2.3} />
      </button>
      <span
        aria-live="polite"
        className={`${tone === 'compact' ? 'min-w-6 text-[16px]' : 'min-w-7 text-[18px]'} text-center font-display font-semibold leading-none text-navy`}
      >
        {value}
      </span>
      <button
        type="button"
        aria-label={`Increase ${label} quantity`}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        className={buttonClass}
      >
        <Plus aria-hidden="true" className="size-4" strokeWidth={2.3} />
      </button>
    </div>
  );
}
