/**
 * "Natal · até 31/12" tag shown on the services in the Christmas promotion.
 *
 * Render it only when `showsPromoTag()` from lib/promo is true — the tag itself
 * does not check the date, so server and client callers stay in control of
 * when it disappears.
 */
export default function PromoTag({
  locale,
  variant = 'light',
  className = '',
}: {
  locale: string;
  variant?: 'light' | 'dark';
  className?: string;
}) {
  const palette =
    variant === 'dark'
      ? 'border-gold/50 text-gold'
      : 'border-gold text-[#8A6D1F] bg-gold/10';

  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wider ${palette} ${className}`}
    >
      <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2l2.9 6.9L22 9.3l-5.5 4.8L18.2 21 12 17.3 5.8 21l1.7-6.9L2 9.3l7.1-.4z" />
      </svg>
      {locale === 'pt' ? 'Natal · até 31/12' : 'Christmas · until 31 Dec'}
    </span>
  );
}
