import { useEffect, useState } from 'react';

interface MenuImageProps {
  src?: string;
  alt: string;
  /** Item name shown in Playfair Display if the photo cannot load. */
  name: string;
  className?: string;
  imgClassName?: string;
  fallbackTextClassName?: string;
  eager?: boolean;
}

/**
 * Photo wrapper that degrades to a warm brand placeholder card with the item
 * name in Playfair Display when a file is missing or fails to load. Replacing a
 * file at /public/menu/<item-id>.jpg needs no code change.
 */
export function MenuImage({
  src,
  alt,
  name,
  className = '',
  imgClassName = '',
  fallbackTextClassName = 'text-[16px]',
  eager = false,
}: MenuImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showFallback = failed || !src;
  const decorative = alt === '';
  const fallbackLabelProps = decorative
    ? { 'aria-hidden': true as const }
    : { role: 'img', 'aria-label': alt };

  return (
    <div className={`relative overflow-hidden bg-gold/15 ${className}`}>
      {showFallback ? (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-peach via-cream to-seafoam px-3 text-center"
          {...fallbackLabelProps}
        >
          <span aria-hidden="true" className="block h-0.5 w-5 rounded-full bg-coral/60" />
          <span className={`font-display font-semibold leading-tight text-ink ${fallbackTextClassName}`}>
            {name}
          </span>
          <span aria-hidden="true" className="block h-0.5 w-5 rounded-full bg-teal/60" />
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover ${imgClassName}`}
        />
      )}
    </div>
  );
}
