import { useState } from 'react';
import { isSafeUrl } from '../../shared/types';

export function ProductVisual({
  src,
  alt,
  category,
  sku,
  className = '',
}: {
  src?: string;
  alt: string;
  category?: string;
  sku?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const validSrc = src && isSafeUrl(src) ? src : '';

  if (!validSrc || failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-[#ECE8DF] text-[#1A1918] overflow-hidden select-none p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          width="56"
          height="56"
          viewBox="0 0 56 56"
          fill="none"
          aria-hidden="true"
          className="mb-3 text-[#66615A]"
        >
          <rect x="8" y="28" width="40" height="8" rx="1" stroke="currentColor" strokeWidth="1.25" />
          <circle cx="28" cy="21" r="6" stroke="currentColor" strokeWidth="1.25" />
          <line x1="12" y1="41" x2="44" y2="41" stroke="currentColor" strokeWidth="1.25" />
        </svg>
        <span className="text-[11px] uppercase tracking-[0.14em] text-[#66615A]">
          {category || 'Studio Edition'}
        </span>
        <span className="mt-1 font-display text-base leading-snug text-[#1A1918] max-w-[200px]">
          {alt}
        </span>
        {sku && <span className="mt-2 font-mono-tabular text-[11px] text-[#66615A]">{sku}</span>}
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover w-full h-full ${className}`}
      loading="lazy"
    />
  );
}
