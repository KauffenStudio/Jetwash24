import Link from 'next/link';
import { getTranslations, getLocale } from 'next-intl/server';
import { prisma } from '@/lib/prisma';
import { formatDurationLabel } from '@/lib/utils';
import PromoTag from '@/components/ui/PromoTag';
import BeforeAfterThumb from '@/components/ui/BeforeAfterThumb';
import { SUMMER_BUNDLE_ID, showsPromoTag } from '@/lib/promo';
import {
  EXPRESS_SERVICE_IDS,
  getServicePhotos,
  photoDealer,
  type ServicePhoto,
} from '@/lib/service-photos';
import type { ServiceCategory } from '@/types';

async function getServices() {
  return prisma.service.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: 'asc' },
  });
}

export default async function ServicesSection() {
  const t = await getTranslations('services');
  const locale = await getLocale();
  const [services, photos] = await Promise.all([getServices(), getServicePhotos()]);

  const interior = services.filter((s) => s.category === 'INTERIOR');
  const exterior = services.filter((s) => s.category === 'EXTERIOR');
  const polishing = services.filter((s) => s.category === 'POLISHING');
  // The retired summer bundle is also category FULL and sorts first, so a
  // plain find() on the category would put the bundle in the Pacote Completo
  // slot if it were ever reactivated. This slot means one specific service.
  const fullPackage = services.find(
    (s) => s.category === 'FULL' && s.id !== SUMMER_BUNDLE_ID
  );

  // Prices are shown only in the booking wizard; each card shows real work
  // instead. The package card shows one interior and one exterior pair.
  const deal = photoDealer(photos);
  const cardPhoto = new Map(
    [...interior, ...exterior, ...polishing].map((service) => [
      service.id,
      EXPRESS_SERVICE_IDS.includes(service.id)
        ? deal.own(service.namePt)
        : deal.next(service.category as ServiceCategory, service.namePt),
    ])
  );
  const photoFor = (service: ServiceRow) => cardPhoto.get(service.id);
  // Two pairs nobody else on the section shows: one interior and one
  // exterior when there are enough, otherwise any unused one.
  const packagePhotos = fullPackage
    ? [deal.fresh('INTERIOR'), deal.fresh('EXTERIOR') ?? deal.fresh('FULL')].filter(
        (photo): photo is ServicePhoto => Boolean(photo)
      )
    : [];

  return (
    <section id="services" className="py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">

        {/* Header */}
        <div className="text-center mb-16">
          <p className="text-gold text-xs font-semibold tracking-[0.3em] uppercase mb-3">{t('subtitle')}</p>
          <h2 className="text-4xl sm:text-5xl font-black text-black">{t('title')}</h2>
        </div>

        {/* ── 4 individual services — 2 columns ──────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-12 gap-y-8 mb-6">
          {/* Interior column */}
          <div>
            <p className="text-sm font-black tracking-[0.2em] uppercase text-black mb-4 flex items-center gap-3">
              <span className="flex-1 h-px bg-surface-200" />
              {t('interior')}
              <span className="flex-1 h-px bg-surface-200" />
            </p>
            <div className="space-y-4">
              {interior.map((service) => (
                <ServiceCard key={service.id} service={service} locale={locale} photo={photoFor(service)} />
              ))}
            </div>
          </div>

          {/* Exterior column */}
          <div>
            <p className="text-sm font-black tracking-[0.2em] uppercase text-black mb-4 flex items-center gap-3">
              <span className="flex-1 h-px bg-surface-200" />
              {t('exterior')}
              <span className="flex-1 h-px bg-surface-200" />
            </p>
            <div className="space-y-4">
              {exterior.map((service) => (
                <ServiceCard key={service.id} service={service} locale={locale} photo={photoFor(service)} />
              ))}
            </div>
          </div>
        </div>

        {/* ── Faróis (POLISHING category) — full-width row ───────────────── */}
        {polishing.length > 0 && (
          <div className="mb-6">
            <p className="text-sm font-black tracking-[0.2em] uppercase text-black mb-4 flex items-center gap-3">
              <span className="flex-1 h-px bg-surface-200" />
              {t('polishing')}
              <span className="flex-1 h-px bg-surface-200" />
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-12 gap-y-4">
              {polishing.map((service) => (
                <ServiceCard key={service.id} service={service} locale={locale} photo={photoFor(service)} />
              ))}
            </div>
          </div>
        )}

        {/* Where the price is */}
        <p className="text-center text-surface-400 text-xs mb-12">
          {locale === 'pt'
            ? 'O preço depende do serviço e do tamanho do carro, e é apresentado ao fazer a reserva.'
            : 'The price depends on the service and the size of your car, and is shown when you book.'}
        </p>

        {/* ── Pacote Completo — full-width featured card ─────────────────── */}
        {fullPackage && (
          <div className="relative rounded-2xl overflow-hidden bg-[#0A0A0A] shadow-2xl">
            {/* Gold top accent line */}
            <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-gold to-transparent" />

            {/* Background texture */}
            <div
              className="absolute inset-0 opacity-[0.04]"
              style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
                backgroundSize: '200px 200px',
              }}
            />

            <div className="relative z-10 p-8 sm:p-10">

              {/* ── Row 1: header — name left, before/after right ── */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 mb-8">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-gold/15 border border-gold/30 rounded-full mb-3">
                    <svg width="9" height="9" viewBox="0 0 10 10" fill="none">
                      <path d="M5 1L6.18 3.64L9 4.09L7 6.04L7.45 9L5 7.64L2.55 9L3 6.04L1 4.09L3.82 3.64L5 1Z" fill="#C9A84C"/>
                    </svg>
                    <span className="text-gold text-[10px] font-bold tracking-[0.2em] uppercase">
                      {locale === 'pt' ? 'Melhor Valor' : 'Best Value'}
                    </span>
                  </div>
                  <h3 className="text-3xl sm:text-4xl font-black text-white leading-tight">
                    {locale === 'pt' ? 'Pacote ' : 'Complete '}
                    <span className="text-gold">{locale === 'pt' ? 'Completo' : 'Package'}</span>
                  </h3>
                  <p className="text-white/45 text-sm mt-2">
                    {locale === 'pt'
                      ? 'Interior + Exterior num único serviço · ' + formatDurationLabel(fullPackage.duration, locale)
                      : 'Interior + Exterior in one service · ' + formatDurationLabel(fullPackage.duration, locale)}
                  </p>
                </div>

                {/* Real work: one interior and one exterior transformation */}
                {packagePhotos.length > 0 && (
                  <div className="grid w-full flex-shrink-0 grid-cols-1 gap-3 sm:w-[300px] lg:w-[420px] lg:grid-cols-2">
                    {packagePhotos.map((photo) => (
                      <BeforeAfterThumb
                        key={photo.id}
                        beforeSrc={photo.beforeImageUrl}
                        afterSrc={photo.afterImageUrl}
                        alt={(locale === 'pt' ? photo.descriptionPt : photo.descriptionEn) ?? photo.serviceName}
                        locale={locale}
                        sizes="(min-width: 1024px) 105px, (min-width: 640px) 150px, 50vw"
                        className="bg-white/10"
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* ── Row 2: includes grid — full width ── */}
              <div className="border-t border-white/10 pt-7 mb-7">
                <p className="text-white/35 text-[10px] font-bold tracking-[0.2em] uppercase mb-5">
                  {locale === 'pt' ? 'Tudo incluído' : 'Everything included'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {(locale === 'pt' ? fullPackage.includesPt : fullPackage.includesEn).map((item, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full bg-gold/15 border border-gold/25 flex items-center justify-center flex-shrink-0">
                        <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                          <path d="M1.5 4L3 5.5L6.5 2" stroke="#C9A84C" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </div>
                      <span className="text-white/65 text-sm">{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* ── Row 3: CTA ── */}
              <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <p className="text-white/40 text-xs">
                  {locale === 'pt'
                    ? 'Interior e exterior detalhados numa só visita — mais em conta do que reservar os dois em separado.'
                    : 'Detailed interior and exterior in one visit — better value than booking the two separately.'}
                </p>
                <Link
                  href={`/${locale}/booking?serviceId=${fullPackage.id}`}
                  className="flex-shrink-0 inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-gold text-black font-black text-sm tracking-wide rounded-lg hover:bg-gold-light transition-all duration-200 hover:scale-[1.02]"
                  style={{ boxShadow: '0 0 20px rgba(201,168,76,0.25)' }}
                >
                  {locale === 'pt' ? 'Reservar Pacote' : 'Book Package'}
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path d="M2.5 7H11.5M8 3.5L11.5 7L8 10.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </Link>
              </div>
            </div>

            {/* Bottom gold line */}
            <div className="absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-r from-transparent via-gold/50 to-transparent" />
          </div>
        )}
      </div>
    </section>
  );
}

// ─── Clickable service card ───────────────────────────────────────────────────

type ServiceRow = Awaited<ReturnType<typeof getServices>>[0];

function ServiceCard({
  service,
  locale,
  photo,
}: {
  service: ServiceRow;
  locale: string;
  photo?: ServicePhoto;
}) {
  const name = locale === 'pt' ? service.namePt : service.nameEn;
  const includes = locale === 'pt' ? service.includesPt : service.includesEn;
  const onPromo = showsPromoTag(service.id);

  return (
    <Link
      href={`/${locale}/booking?serviceId=${service.id}`}
      className="group block border border-surface-100 rounded-xl p-5 hover:border-black hover:shadow-md transition-all duration-200 cursor-pointer"
    >
      {photo && (
        <BeforeAfterThumb
          beforeSrc={photo.beforeImageUrl}
          afterSrc={photo.afterImageUrl}
          alt={(locale === 'pt' ? photo.descriptionPt : photo.descriptionEn) ?? name}
          locale={locale}
          className="mb-4"
        />
      )}
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-bold text-black text-base group-hover:text-gold transition-colors">{name}</h3>
          {onPromo && <PromoTag locale={locale} className="mt-1.5" />}
          <p className="text-surface-400 text-xs mt-0.5">{formatDurationLabel(service.duration, locale)}</p>
        </div>
        <svg className="mt-1 opacity-0 group-hover:opacity-100 transition-opacity text-gold flex-shrink-0" width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M3 8H13M9 4L13 8L9 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>
      <ul className="space-y-1">
        {includes.map((item, i) => (
          <li key={i} className="flex items-center gap-2 text-xs text-surface-500">
            <span className="w-1 h-1 rounded-full bg-gold flex-shrink-0" />
            {item}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs font-semibold text-surface-400 group-hover:text-gold transition-colors">
        {locale === 'pt' ? 'Reservar →' : 'Book →'}
      </p>
    </Link>
  );
}
