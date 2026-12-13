import Image from 'next/image';

/**
 * A static before/after pair, side by side, for use inside clickable service
 * cards — where a draggable slider would fight the card's own link. The
 * interactive comparison lives on each service page (BeforeAfterSlider).
 */
export default function BeforeAfterThumb({
  beforeSrc,
  afterSrc,
  alt,
  locale,
  sizes = '(min-width: 1024px) 280px, 50vw',
  className = '',
}: {
  beforeSrc: string;
  afterSrc: string;
  alt: string;
  locale: string;
  /** `sizes` for each half — roughly half the card's rendered width. */
  sizes?: string;
  className?: string;
}) {
  const isPt = locale === 'pt';
  const halves = [
    { src: beforeSrc, label: isPt ? 'Antes' : 'Before' },
    { src: afterSrc, label: isPt ? 'Depois' : 'After' },
  ];

  return (
    <div className={`grid grid-cols-2 gap-0.5 overflow-hidden rounded-lg bg-surface-100 ${className}`}>
      {halves.map((half) => (
        <div key={half.label} className="relative aspect-[4/3]">
          <Image
            src={half.src}
            alt={`${alt} — ${half.label.toLowerCase()}`}
            fill
            sizes={sizes}
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <span className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
            {half.label}
          </span>
        </div>
      ))}
    </div>
  );
}
