import { Link } from 'react-router-dom';

type WordmarkSize = 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<WordmarkSize, { script: string; tavern: string }> = {
  sm: {
    script: 'text-[30px] leading-none',
    tavern: 'mt-0.5 pl-[0.44em] text-[8px] tracking-[0.44em]',
  },
  md: {
    script: 'text-[42px] leading-none',
    tavern: 'mt-0.5 pl-[0.46em] text-[10px] tracking-[0.46em]',
  },
  lg: {
    script: 'text-[58px] leading-none',
    tavern: 'mt-1 pl-[0.5em] text-[11px] tracking-[0.5em]',
  },
};

interface WordmarkProps {
  size?: WordmarkSize;
  asLink?: boolean;
}

/**
 * The brand lockup: Caveat Brush "Laurino's" over letter-spaced gold TAVERN.
 * The coral TAVERN is decorative (it sits on cream by brand rule), so screen
 * readers get "Tavern" from visually hidden text instead.
 */
export function Wordmark({ size = 'md', asLink = true }: WordmarkProps) {
  const classes = SIZE_CLASSES[size];
  const content = (
    <span className="inline-flex select-none flex-col items-center">
      <span className={`font-wordmark text-ink ${classes.script}`}>Laurino&apos;s</span>
      <span
        aria-hidden="true"
        className={`font-sans font-bold uppercase text-coral after:content-['TAVERN'] ${classes.tavern}`}
      />
      <span className="sr-only">Tavern</span>
    </span>
  );

  if (!asLink) {
    return <span className="inline-flex">{content}</span>;
  }

  return (
    <Link to="/" className="inline-flex rounded-2xl transition-opacity hover:opacity-85">
      {content}
    </Link>
  );
}
