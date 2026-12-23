import { Wordmark } from './Wordmark';

interface PrimaryHeaderProps {
  size?: 'sm' | 'md';
  /** Optional short line under the wordmark, e.g. "Brewster, Massachusetts". */
  caption?: string;
}

/** Centered wordmark header used on the four primary tab screens. */
export function PrimaryHeader({ size = 'sm', caption }: PrimaryHeaderProps) {
  return (
    <header
      className={[
        'flex flex-col items-center px-5',
        size === 'md'
          ? 'pt-[max(1.5rem,env(safe-area-inset-top))] pb-2'
          : 'pt-[max(1.1rem,env(safe-area-inset-top))] pb-3',
      ].join(' ')}
    >
      <Wordmark size={size} />
      {caption && (
        <p className="mt-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-navy/70">
          <span aria-hidden="true" className="h-px w-4 bg-navy/70" />
          {caption}
          <span aria-hidden="true" className="h-px w-4 bg-navy/70" />
        </p>
      )}
    </header>
  );
}
