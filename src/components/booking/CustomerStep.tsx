'use client';

import { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { CustomerForm } from '@/types';
import { formatPrice } from '@/lib/utils';
import { matchCoupon } from '@/lib/coupon';

interface CustomerStepProps {
  customer: CustomerForm;
  depositAmount: number;
  couponCode: string | null;
  discount: number;
  onCouponChange: (code: string | null) => void;
  onChange: (data: Partial<CustomerForm>) => void;
  onConfirm: () => Promise<void>;
  onBack: () => void;
}

export default function CustomerStep({
  customer,
  depositAmount,
  couponCode,
  discount,
  onCouponChange,
  onChange,
  onConfirm,
  onBack,
}: CustomerStepProps) {
  const t = useTranslations('booking.step5');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState(false);
  const hasDeposit = depositAmount > 0;
  const isPt = locale === 'pt';

  // Pasting (or typing) a valid code applies it at once — no button needed.
  const onCouponInput = (value: string) => {
    setCouponInput(value);
    setCouponError(false);
    const coupon = matchCoupon(value);
    if (coupon) onCouponChange(coupon.code);
  };

  const applyCoupon = () => {
    const coupon = matchCoupon(couponInput);
    if (coupon) onCouponChange(coupon.code);
    else setCouponError(couponInput.trim().length > 0);
  };

  const isValid =
    customer.name.trim() &&
    customer.email.trim() &&
    customer.phone.trim() &&
    customer.carModel.trim() &&
    customer.licensePlate.trim();

  const handleBook = async () => {
    setLoading(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const field = (
    key: keyof CustomerForm,
    label: string,
    placeholder: string,
    required = true,
    type = 'text',
    isTextarea = false,
  ) => (
    <div>
      <label className="block text-sm font-semibold text-black mb-1.5">
        {label}
        {required && <span className="text-gold ml-1">*</span>}
      </label>
      {isTextarea ? (
        <textarea
          value={customer[key]}
          onChange={(e) => onChange({ [key]: e.target.value })}
          placeholder={placeholder}
          rows={3}
          className="w-full px-4 py-3 border-2 border-surface-200 rounded-lg text-black placeholder-surface-400 focus:outline-none focus:border-black transition-colors resize-none text-sm"
        />
      ) : (
        <input
          type={type}
          value={customer[key]}
          onChange={(e) => onChange({ [key]: e.target.value })}
          placeholder={placeholder}
          className="w-full px-4 py-3 border-2 border-surface-200 rounded-lg text-black placeholder-surface-400 focus:outline-none focus:border-black transition-colors text-sm"
        />
      )}
    </div>
  );

  return (
    <div className="animate-slide-up">
      <h2 className="text-2xl sm:text-3xl font-black text-black mb-2">{t('title')}</h2>
      <p className="text-surface-500 mb-8">{t('subtitle')}</p>

      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {field('name', t('name'), t('namePlaceholder'))}
          {field('phone', t('phone'), t('phonePlaceholder'), true, 'tel')}
        </div>
        {field('email', t('email'), t('emailPlaceholder'), true, 'email')}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {field('carModel', t('carModel'), t('carModelPlaceholder'))}
          {field('licensePlate', t('licensePlate'), t('licensePlatePlaceholder'))}
        </div>
        {field('notes', t('notes'), t('notesPlaceholder'), false, 'text', true)}

        {/* Discount code */}
        <div>
          <label htmlFor="coupon" className="block text-sm font-semibold text-black mb-1.5">
            {isPt ? 'Código de desconto' : 'Discount code'}
          </label>
          {couponCode ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-green-600/30 bg-green-50 px-4 py-3">
              <p className="text-sm text-green-800">
                <span className="font-bold tracking-wider">{couponCode}</span>{' '}
                {isPt ? 'aplicado' : 'applied'} · −{formatPrice(discount)}
              </p>
              <button
                type="button"
                onClick={() => {
                  onCouponChange(null);
                  setCouponInput('');
                }}
                className="text-xs text-surface-500 underline underline-offset-2 hover:text-black"
              >
                {isPt ? 'Remover' : 'Remove'}
              </button>
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                <input
                  id="coupon"
                  type="text"
                  value={couponInput}
                  onChange={(e) => onCouponInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyCoupon();
                  }}
                  placeholder={isPt ? 'Cole aqui o seu código' : 'Paste your code here'}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  aria-invalid={couponError}
                  aria-describedby={couponError ? 'coupon-error' : undefined}
                  className="min-w-0 flex-1 px-4 py-3 border-2 border-surface-200 rounded-lg text-black uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal placeholder-surface-400 focus:outline-none focus:border-black transition-colors text-sm"
                />
                <button
                  type="button"
                  onClick={applyCoupon}
                  className="px-5 py-3 border-2 border-black text-black text-sm font-bold rounded-lg hover:bg-black hover:text-white transition-colors"
                >
                  {isPt ? 'Aplicar' : 'Apply'}
                </button>
              </div>
              {couponError && (
                <p id="coupon-error" role="alert" className="mt-1.5 text-xs text-red-600">
                  {isPt ? 'Este código não é válido ou já expirou.' : 'This code is not valid or has expired.'}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {hasDeposit && (
        <div className="mt-6 flex items-start gap-3 rounded-lg border-2 border-surface-200 bg-surface-50 p-4">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="mt-0.5 flex-shrink-0">
            <rect x="2" y="5" width="16" height="11" rx="2" stroke="#C9A84C" strokeWidth="1.5" />
            <path d="M2 8.5h16" stroke="#C9A84C" strokeWidth="1.5" />
          </svg>
          <p className="text-sm text-surface-600">
            {locale === 'pt'
              ? `Para confirmar a marcação é pago um sinal de ${depositAmount}€ online (Stripe). Este valor é descontado do total — o restante é pago no local. O sinal não é reembolsável em caso de falta.`
              : `To confirm your booking a ${depositAmount}€ deposit is paid online (Stripe). It is deducted from the total — the rest is paid on-site. The deposit is non-refundable in case of a no-show.`}
          </p>
        </div>
      )}

      <p className="mt-4 text-xs text-surface-400">{t('privacy')}</p>

      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex justify-between mt-8">
        <button
          onClick={onBack}
          disabled={loading}
          className="px-6 py-3 border border-surface-300 text-black font-medium rounded hover:border-black transition-colors disabled:opacity-40"
        >
          ← {tCommon('back')}
        </button>
        <button
          onClick={handleBook}
          disabled={!isValid || loading}
          className="px-8 py-4 bg-black text-white font-black text-lg rounded hover:bg-surface-800 transition-all duration-200 hover:scale-105 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center gap-3"
        >
          {loading ? (
            <>
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              {hasDeposit
                ? (locale === 'pt' ? 'A redirecionar...' : 'Redirecting...')
                : (locale === 'pt' ? 'A confirmar...' : 'Confirming...')}
            </>
          ) : hasDeposit ? (
            locale === 'pt' ? `Reservar e pagar ${depositAmount}€` : `Book & pay ${depositAmount}€`
          ) : (
            locale === 'pt' ? 'Reservar Agora' : 'Book Now'
          )}
        </button>
      </div>
    </div>
  );
}
