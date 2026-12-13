/**
 * Christmas 2026 promotion — single source of truth.
 *
 * The two express services (Interior Expresso and Lavagem Exterior Express)
 * are shown at 39,90€ against a struck-through 50€ until 31 December. The
 * prices themselves live in the database (supabase/migrations/011); this file
 * decides *when* the campaign is shown.
 *
 * Every campaign surface — the popup, the "Natal" tag on the service cards,
 * and the struck-through 50€ on the promoted services — asks `isPromoLive()`,
 * so on 1 January they all switch off by themselves. The price stays at
 * 39,90€ afterwards; change it in /admin → Serviços if it should move.
 *
 * Owner's call (1 Dec 2026): show "antes 50€" even though both services were
 * at 19,90€ for the previous three months — flagged as a misleading-reference
 * price risk (DL 57/2008, DL 70/2007) and accepted.
 */

/** Database ids of the services on Christmas offer. */
export const PROMO_SERVICE_IDS = ['svc-express-interior', 'svc-hand-wash'] as const;

/** Slugs of the SEO service pages (src/content/services.ts) that front them. */
export const PROMO_PAGE_SLUGS = ['interior-detailing', 'exterior-detailing'] as const;

/**
 * The retired summer bundle (category FULL, sortOrder 0). Deactivated by
 * migration 011; the service lists still skip it so that, if it is ever
 * switched back on, it cannot take the Pacote Completo slot.
 */
export const SUMMER_BUNDLE_ID = 'svc-summer-promo';

/**
 * The two services the Pacote Completo bundles. Its "poupança" is measured
 * against booking these separately, at their live database prices.
 */
export const DETAILED_INTERIOR_ID = 'svc-full-interior';
export const DETAILED_EXTERIOR_ID = 'svc-exterior-premium';

/**
 * End of the campaign, in Lisbon time (WET, UTC+0 in December). Planned for
 * 31 December; the owner ended it on 13 Dec 2026 with the +30 % price rise
 * (migration 013), which lifted both express services to 51,90€.
 */
export const PROMO_ENDS_AT = new Date('2026-12-13T00:00:00+00:00');

export const PROMO = {
  endsAt: PROMO_ENDS_AT,
  /** Price of each promoted service for a small car, before size surcharges. */
  price: 39.9,
  /** Struck-through reference price shown while the campaign runs. */
  compareAtPrice: 50,
  /** Service the popup's two CTAs pre-select in the booking wizard. */
  interiorServiceId: 'svc-express-interior',
  exteriorServiceId: 'svc-hand-wash',
  /** Analytics id for promo_view / promo_click. */
  analyticsId: 'christmas-2026',
  /** localStorage key — versioned so a future campaign is not pre-dismissed. */
  storageKey: 'jw24:promo:christmas-2026:dismissed',
} as const;

/** Amount saved on each promoted service. */
export const PROMO_SAVING = PROMO.compareAtPrice - PROMO.price;

/**
 * Whether the campaign is still running.
 *
 * Takes `now` so callers on the server (which may render ahead of the client)
 * and the countdown tick can both ask the same question.
 */
export function isPromoLive(now: Date = new Date()): boolean {
  return now.getTime() < PROMO.endsAt.getTime();
}

/** Whether a service id (database) or slug (SEO page) is on Christmas offer. */
export function isPromoKey(key: string): boolean {
  return (
    (PROMO_SERVICE_IDS as readonly string[]).includes(key) ||
    (PROMO_PAGE_SLUGS as readonly string[]).includes(key)
  );
}

/** Whether to show the "Natal · até 31/12" tag next to this service right now. */
export function showsPromoTag(key: string, now: Date = new Date()): boolean {
  return isPromoKey(key) && isPromoLive(now);
}

/**
 * The struck-through price to show for a service, or null for none.
 *
 * Promoted services lose their reference price the moment the campaign ends,
 * so "antes 50€" can never outlive 31 December even though it is stored in the
 * database. Every other service shows its compareAtPrice unchanged.
 */
export function visibleCompareAt(
  key: string,
  compareAtPrice: number | null | undefined,
  now: Date = new Date()
): number | null {
  if (!compareAtPrice) return null;
  if (isPromoKey(key) && !isPromoLive(now)) return null;
  return compareAtPrice;
}

/** Milliseconds left, floored at 0 so a finished campaign never goes negative. */
export function promoTimeLeft(now: Date = new Date()): number {
  return Math.max(0, PROMO.endsAt.getTime() - now.getTime());
}

/** Splits the remaining milliseconds into the countdown's four cells. */
export function splitCountdown(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}
