'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { splitCountdown } from '@/lib/promo';
import { COUPON, couponTimeLeft, isCouponLive } from '@/lib/coupon';

/**
 * Routes where the popup never opens on its own. Interrupting someone
 * mid-booking costs a conversion instead of winning one, and staff tools are
 * not a sales surface. The small reopen pill still shows on /booking, where
 * the code is actually needed.
 */
const MUTED_PATHS = ['/booking', '/admin', '/worker'];
const STAFF_PATHS = ['/admin', '/worker'];

/** Idle delay before the popup opens on its own, in ms. */
const OPEN_AFTER_MS = 7000;

/** Fraction of the page scrolled that opens the popup early. */
const OPEN_AFTER_SCROLL = 0.3;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/** Copy text, falling back to a hidden textarea where the Clipboard API is unavailable. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  }
}

/**
 * Year-end coupon popup: 20 % off with the code NATAL20 until 31 December.
 * The customer copies the code here and pastes it in the last booking step.
 *
 * Opens once per visitor on whichever comes first — a short dwell, a scroll
 * past the fold, or the mouse leaving for the tab bar — then remembers the
 * dismissal. A small "−20%" pill stays in the corner to bring it back, so a
 * visitor who closed it can still find the code. Everything disarms itself
 * when the offer ends (see lib/coupon).
 */
export default function PromoPopup() {
  const t = useTranslations('promo');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  const [live, setLive] = useState(false);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [msLeft, setMsLeft] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<Element | null>(null);

  const onStaffPage = STAFF_PATHS.some((p) => pathname.startsWith(`/${locale}${p}`));
  const onBookingPage = pathname.startsWith(`/${locale}/booking`);

  const show = useCallback((source: string) => {
    openerRef.current = document.activeElement;
    setCopied(false);
    setOpen(true);
    window.gtag?.('event', 'promo_view', { promo_id: COUPON.analyticsId, source });
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    try {
      window.localStorage.setItem(COUPON.storageKey, '1');
    } catch {
      // Private browsing can refuse writes — a popup that reappears next
      // session is a far smaller problem than one that throws on close.
    }
    if (openerRef.current instanceof HTMLElement) openerRef.current.focus();
  }, []);

  const copy = useCallback(async () => {
    const ok = await copyText(COUPON.code);
    setCopied(ok);
    window.gtag?.('event', 'coupon_copy', { promo_id: COUPON.analyticsId });
    return ok;
  }, []);

  // Decided on the client: the server may render ahead of the visitor's clock.
  useEffect(() => {
    setLive(isCouponLive());
  }, []);

  // ── Arm the triggers ────────────────────────────────────────────────────
  useEffect(() => {
    if (!isCouponLive()) return;
    if (MUTED_PATHS.some((p) => pathname.startsWith(`/${locale}${p}`))) return;

    // ?promo=1 reopens it after a dismissal — for checking the live page, and
    // for ad or social links that should land on the offer directly.
    const forced = new URLSearchParams(window.location.search).get('promo') === '1';

    try {
      if (!forced && window.localStorage.getItem(COUPON.storageKey)) return;
    } catch {
      // Storage unavailable: fall through and show it.
    }

    let done = false;
    const fire = () => {
      if (done) return;
      done = true;
      show('auto');
      cleanup();
    };

    const onScroll = () => {
      const scrollable = document.body.scrollHeight - window.innerHeight;
      if (scrollable > 0 && window.scrollY / scrollable >= OPEN_AFTER_SCROLL) fire();
    };

    // Exit intent, pointer devices only — on touch there is no cursor to lose.
    const onMouseOut = (e: MouseEvent) => {
      if (!e.relatedTarget && e.clientY <= 0) fire();
    };

    // Asked for explicitly, so do not make them wait out the dwell timer.
    const timer = window.setTimeout(fire, forced ? 0 : OPEN_AFTER_MS);
    const pointer = window.matchMedia('(pointer: fine)').matches;

    window.addEventListener('scroll', onScroll, { passive: true });
    if (pointer) document.addEventListener('mouseout', onMouseOut);

    function cleanup() {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mouseout', onMouseOut);
    }
    return cleanup;
  }, [locale, pathname, show]);

  // ── Countdown, only while visible ───────────────────────────────────────
  useEffect(() => {
    if (!open) return;
    const tick = () => {
      const left = couponTimeLeft();
      setMsLeft(left);
      if (left === 0) {
        setOpen(false);
        setLive(false);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [open]);

  // ── Modal behaviour: scroll lock, Esc, focus trap ───────────────────────
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;

      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, close]);

  if (!live || onStaffPage) return null;

  // ── Reopen pill ─────────────────────────────────────────────────────────
  if (!open || msLeft === null) {
    return (
      <button
        type="button"
        onClick={() => show('pill')}
        aria-label={t('aria.open')}
        className="fixed bottom-6 left-4 z-40 flex items-center gap-2 rounded-full border border-gold/40 bg-[#0A0A0A] py-2 pl-2 pr-4 text-sm font-bold text-white shadow-[0_8px_30px_rgba(0,0,0,0.35)] transition-transform duration-200 hover:scale-[1.04] motion-reduce:hover:scale-100 sm:left-6"
      >
        <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-black text-black">−{COUPON.percent}%</span>
        <span className="tracking-wider">{COUPON.code}</span>
      </button>
    );
  }

  const { days, hours, minutes, seconds } = splitCountdown(msLeft);
  const cells = [
    { value: days, label: t('countdown.days') },
    { value: hours, label: t('countdown.hours') },
    { value: minutes, label: t('countdown.minutes') },
    { value: seconds, label: t('countdown.seconds') },
  ];
  const steps = t.raw('steps') as string[];

  const copyAndBook = async () => {
    await copy();
    window.gtag?.('event', 'promo_click', { promo_id: COUPON.analyticsId });
    close();
    if (!onBookingPage) router.push(`/${locale}/booking`);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="presentation"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label={t('aria.close')}
        onClick={close}
        className="absolute inset-0 h-full w-full cursor-default bg-black/80 backdrop-blur-sm animate-fade-in"
        tabIndex={-1}
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="promo-title"
        tabIndex={-1}
        className="relative w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-lg border border-gold/30 bg-[#0A0A0A] shadow-[0_24px_80px_rgba(0,0,0,0.7)] animate-slide-up motion-reduce:animate-none focus:outline-none"
      >
        {/* Gold glow behind the headline, echoing the hero treatment */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-64 opacity-70"
          style={{
            background:
              'radial-gradient(ellipse 60% 100% at 50% 0%, rgba(201,168,76,0.22) 0%, transparent 70%)',
          }}
        />
        {/* Gold hairline across the top edge */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(201,168,76,0.7) 50%, transparent 100%)',
          }}
        />

        <button
          type="button"
          onClick={close}
          aria-label={t('aria.close')}
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>

        <div className="relative px-6 pb-6 pt-7 sm:px-8 sm:pb-7 sm:pt-8">
          {/* Eyebrow */}
          <div className="mb-4 flex items-center gap-3">
            <div className="h-px w-6 bg-gold/60" />
            <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-gold sm:text-xs">
              {t('eyebrow')}
            </p>
          </div>

          <h2
            id="promo-title"
            className="text-3xl font-black leading-[1.05] tracking-tight text-white sm:text-4xl"
          >
            <span className="text-gold">−{COUPON.percent}%</span> {t('title')}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-white/55">{t('subtitle')}</p>

          {/* The code */}
          <div className="mt-6 rounded-lg border-2 border-dashed border-gold/60 bg-gold/[0.06] p-4">
            <p className="text-center text-[10px] font-semibold uppercase tracking-[0.25em] text-white/45">
              {t('codeLabel')}
            </p>
            <p className="mt-1.5 select-all text-center font-mono text-3xl font-black tracking-[0.2em] text-white sm:text-4xl">
              {COUPON.code}
            </p>
            <button
              type="button"
              onClick={copy}
              className={`mt-3 flex w-full items-center justify-center gap-2 rounded px-4 py-2.5 text-sm font-bold transition-colors ${
                copied ? 'bg-green-600 text-white' : 'bg-white text-black hover:bg-white/90'
              }`}
            >
              {copied ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
              )}
              <span aria-live="polite">{copied ? t('copied') : t('copy')}</span>
            </button>
          </div>

          {/* How it works */}
          <ol className="mt-5 grid gap-2">
            {steps.map((step, i) => (
              <li key={step} className="flex items-start gap-3 text-[13px] leading-snug text-white/70">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold/15 text-[11px] font-bold text-gold">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>

          {/* Countdown */}
          <div className="mt-5 rounded border border-white/10 bg-white/[0.03] p-3.5">
            <p className="mb-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.25em] text-white/45">
              {t('countdown.label')}
            </p>
            <div className="grid grid-cols-4 gap-2">
              {cells.map((cell) => (
                <div key={cell.label} className="rounded bg-black/60 py-2 text-center">
                  <div className="text-xl font-black tabular-nums text-gold sm:text-2xl">
                    {String(cell.value).padStart(2, '0')}
                  </div>
                  <div className="mt-0.5 text-[9px] uppercase tracking-wider text-white/40">
                    {cell.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={copyAndBook}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded bg-gold px-4 py-3.5 text-sm font-bold tracking-wide text-black transition-all duration-200 hover:bg-gold-light hover:scale-[1.02] motion-reduce:hover:scale-100"
          >
            {onBookingPage ? t('ctaOnBooking') : t('cta')}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>

          <p className="mt-5 text-center text-[11px] leading-relaxed text-white/35">
            {t('finePrint')}
          </p>

          <button
            type="button"
            onClick={close}
            className="mx-auto mt-3 block text-xs text-white/30 underline underline-offset-4 hover:text-white/60"
          >
            {t('dismiss')}
          </button>
        </div>
      </div>
    </div>
  );
}
