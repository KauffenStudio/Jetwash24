/**
 * Year-end 2026 coupon — single source of truth.
 *
 * 20 % off the whole booking (service, vehicle-size surcharge and extras) on
 * bookings made until 31 December. Customers copy the code from the site's
 * popup and paste it in the last step of the booking wizard. The wizard checks
 * it for instant feedback; the booking API checks it again and works out the
 * discount itself, so a tampered request can't change what is charged.
 *
 * After `endsAt` the code stops working and the popup disarms on its own.
 */

export const COUPON = {
  code: 'NATAL20',
  percent: 20,
  /** End of the offer, in Lisbon time (WET, UTC+0 in December). */
  endsAt: new Date('2026-12-31T23:59:59+00:00'),
  /** Analytics id for promo_view / promo_click / coupon_copy. */
  analyticsId: 'natal20-2026',
  /** localStorage key — versioned so a future campaign is not pre-dismissed. */
  storageKey: 'jw24:promo:natal20-2026:dismissed',
} as const;

export type AppliedCoupon = { code: string; percent: number };

export function isCouponLive(now: Date = new Date()): boolean {
  return now.getTime() <= COUPON.endsAt.getTime();
}

/** Milliseconds left on the offer, floored at 0. */
export function couponTimeLeft(now: Date = new Date()): number {
  return Math.max(0, COUPON.endsAt.getTime() - now.getTime());
}

/**
 * The coupon a customer typed or pasted, if it is valid right now. Case,
 * spaces and stray punctuation from a sloppy copy are forgiven.
 */
export function matchCoupon(input: string | null | undefined, now: Date = new Date()): AppliedCoupon | null {
  if (!input) return null;
  const normalised = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalised !== COUPON.code || !isCouponLive(now)) return null;
  return { code: COUPON.code, percent: COUPON.percent };
}

/** Discount in euros on a total, rounded to the cent. */
export function couponDiscount(total: number, coupon: AppliedCoupon | null): number {
  if (!coupon || total <= 0) return 0;
  return Math.round(total * coupon.percent) / 100;
}
