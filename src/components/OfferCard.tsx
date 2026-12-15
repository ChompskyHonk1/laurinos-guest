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
      className="group w-[270px] shrink-0 snap-start overflow-hidden rounded-[24px] border border-gold/45 bg-cream text-left shadow-card transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-gold active:scale-[0.99]"
    >
      <MenuImage
        src={offer.imageUrl}
        alt=""
        name={offer.title}
        className="h-[138px] w-full border-b border-gold/30"
        fallbackTextClassName="text-[19px]"
      />
      <div className="p-4">
        <p className="eyebrow text-[10px]">Current offer</p>
        <h3 className="mt-1 font-display text-[21px] font-semibold leading-snug text-navy">
          {offer.title}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-navy/85">
          {offer.description}
        </p>
        <div className="mt-3.5 flex items-center justify-between gap-2">
          <span className="rounded-full border border-dashed border-gold/80 px-2.5 py-1 text-[11px] font-black uppercase tracking-[0.12em] text-navy">
            {offer.code}
          </span>
          <span className="inline-flex items-center gap-1 text-[12px] font-bold text-navy">
            View
            <ArrowUpRight aria-hidden="true" className="size-3.5 text-navy/85" strokeWidth={2.2} />
          </span>
        </div>
      </div>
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
    <article className="overflow-hidden rounded-[26px] border border-gold/45 bg-cream shadow-card">
      <MenuImage
        src={offer.imageUrl}
        alt=""
        name={offer.title}
        className="h-[180px] w-full border-b border-gold/30"
        fallbackTextClassName="text-[23px]"
      />
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-[24px] font-semibold leading-tight text-navy">
            {offer.title}
          </h2>
          <span className="mt-1 shrink-0 rounded-full border border-gold/55 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-navy/85">
            {expired ? 'Expired' : 'Offer'}
          </span>
        </div>
        <p className="mt-2 text-[14px] leading-relaxed text-navy/85">{offer.description}</p>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <span className="inline-flex min-h-10 items-center rounded-full border border-dashed border-gold px-4 font-display text-[16px] font-bold tracking-[0.08em] text-navy">
            {offer.code}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            disabled={expired}
            className="btn-outline min-h-10 px-4 text-[13px]"
          >
            {copied ? (
              <>
                <Check aria-hidden="true" className="size-4" strokeWidth={2.4} />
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

        <div className="mt-4 flex items-start gap-2 text-[12px] font-bold leading-relaxed text-navy/85">
          <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy/85" />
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
