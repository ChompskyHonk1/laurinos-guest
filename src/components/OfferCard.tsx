import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, Check, Copy } from 'lucide-react';
import type { Offer } from '../lib/api';
import { copyToClipboard } from '../lib/clipboard';
import { formatExpiry } from '../lib/format';
import { MenuImage } from './MenuImage';

interface OfferCardProps {
  offer: Offer;
  variant?: 'compact' | 'full';
  /** Called with whether the clipboard write succeeded. */
  onCodeCopied?: (copied: boolean) => void;
}

function CompactOfferCard({ offer }: { offer: Offer }) {
  return (
    <Link
      to="/offers"
      className="group relative w-[270px] shrink-0 snap-start overflow-hidden rounded-[26px] border border-navy/10 bg-cream text-left shadow-card transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-coral/40 active:scale-[0.99]"
    >
      <div className="relative">
        <MenuImage
          src={offer.imageUrl}
          alt=""
          name={offer.title}
          className="h-[142px] w-full border-b border-navy/10"
          fallbackTextClassName="text-[19px]"
        />
        <span className="absolute left-3 top-3 rounded-full bg-sunshine px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-ink shadow-sm">
          Deal
        </span>
      </div>
      <div className="p-4 pb-5">
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-coral">
          Current offer
        </p>
        <h3 className="mt-1 font-display text-[21px] font-semibold leading-snug text-ink">
          {offer.title}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ink/70">
          {offer.description}
        </p>
        <div className="mt-3.5 flex items-center justify-between gap-2">
          <span className="rounded-full border border-coral/25 bg-peach px-2.5 py-1 text-[11px] font-black uppercase tracking-[0.12em] text-coral">
            {offer.code}
          </span>
          <span className="flex size-8 items-center justify-center rounded-full bg-navy text-cream transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:bg-coral">
            <ArrowUpRight aria-hidden="true" className="size-4" strokeWidth={2.4} />
            <span className="sr-only">View offer</span>
          </span>
        </div>
      </div>
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-r from-coral via-sun to-teal"
      />
    </Link>
  );
}

function FullOfferCard({
  offer,
  onCodeCopied,
}: {
  offer: Offer;
  onCodeCopied?: (copied: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const expired = new Date(offer.expiresAt).getTime() < Date.now();

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    const ok = await copyToClipboard(offer.code);
    onCodeCopied?.(ok);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <article className="relative overflow-hidden rounded-[30px] border border-navy/10 bg-cream shadow-card">
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 z-10 h-1.5 bg-gradient-to-r from-coral via-sun to-teal"
      />
      <MenuImage
        src={offer.imageUrl}
        alt=""
        name={offer.title}
        className="h-[184px] w-full border-b border-navy/10"
        fallbackTextClassName="text-[23px]"
      />
      <div className="p-5 pb-6">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-[25px] font-semibold leading-tight text-ink">
            {offer.title}
          </h2>
          <span
            className={`mt-1 shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.14em] ${
              expired ? 'bg-navy/10 text-ink/60' : 'bg-sunshine text-ink'
            }`}
          >
            {expired ? 'Expired' : 'Offer'}
          </span>
        </div>
        <p className="mt-2 text-[14px] leading-relaxed text-ink/75">{offer.description}</p>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <span className="inline-flex min-h-11 items-center rounded-full border border-dashed border-coral/50 bg-peach px-4 font-display text-[16px] font-bold tracking-[0.08em] text-coral">
            {offer.code}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            disabled={expired}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-navy/20 bg-cream px-4 text-[13px] font-bold text-ink transition-[transform,background-color] duration-150 hover:bg-sky active:scale-[0.985] disabled:opacity-50"
          >
            {copied ? (
              <>
                <Check aria-hidden="true" className="size-4 text-teal" strokeWidth={2.4} />
                Copied
              </>
            ) : (
              <>
                <Copy aria-hidden="true" className="size-4" strokeWidth={2} />
                Copy code
              </>
            )}
          </button>
        </div>

        <div className="mt-4 flex items-start gap-2 text-[12px] font-bold leading-relaxed text-ink/70">
          <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal" />
          <span>
            {expired
              ? `Expired ${formatExpiry(offer.expiresAt)}`
              : `Valid through ${formatExpiry(offer.expiresAt)}`}{' '}
            · Show this code at pickup
          </span>
        </div>
      </div>
    </article>
  );
}

export function OfferCard({ offer, variant = 'compact', onCodeCopied }: OfferCardProps) {
  if (variant === 'full') {
    return <FullOfferCard offer={offer} onCodeCopied={onCodeCopied} />;
  }
  return <CompactOfferCard offer={offer} />;
}
