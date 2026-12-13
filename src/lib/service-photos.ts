import { prisma } from '@/lib/prisma';
import type { ServiceCategory } from '@/types';

/**
 * Before/after gallery photos, matched to the services they illustrate.
 *
 * A photo belongs to a service through its "Serviço Realizado" field in
 * /admin → Galeria, which holds the service's Portuguese name. Photos then
 * illustrate every service of the same category — the express services show
 * the detailed work of their category until they get photos of their own —
 * and the Pacote Completo, which is the two detailed services together, shows
 * interior and exterior. Photos whose tag matches no active service (or that
 * have none) stay in the home gallery only.
 */

export type ServicePhoto = {
  id: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  descriptionPt: string | null;
  descriptionEn: string | null;
  /** Name of the service the photo is tagged with (Portuguese). */
  serviceName: string;
  category: ServiceCategory;
};

/** Which photo categories illustrate a service of each category. */
const SHOWN_FOR: Record<ServiceCategory, ServiceCategory[]> = {
  INTERIOR: ['INTERIOR'],
  EXTERIOR: ['EXTERIOR'],
  POLISHING: ['POLISHING'],
  FULL: ['FULL', 'INTERIOR', 'EXTERIOR'],
};

/** Category of each SEO service page (src/content/services.ts). */
export const PAGE_CATEGORY: Record<string, ServiceCategory> = {
  'interior-detailing': 'INTERIOR',
  'exterior-detailing': 'EXTERIOR',
  'headlight-restoration': 'POLISHING',
  'complete-package': 'FULL',
};

const normalise = (name: string) => name.trim().toLocaleLowerCase('pt');

/** Every active gallery photo that is tagged with an active service, in gallery order. */
export async function getServicePhotos(): Promise<ServicePhoto[]> {
  const [images, services] = await Promise.all([
    prisma.galleryImage.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }),
    prisma.service.findMany({ where: { isActive: true }, select: { namePt: true, category: true } }),
  ]);
  const categoryByName = new Map(services.map((s) => [normalise(s.namePt), s.category as ServiceCategory]));

  return images.flatMap((image) => {
    if (!image.servicePerformed) return [];
    const category = categoryByName.get(normalise(image.servicePerformed));
    if (!category) return [];
    return [
      {
        id: image.id,
        beforeImageUrl: image.beforeImageUrl,
        afterImageUrl: image.afterImageUrl,
        descriptionPt: image.descriptionPt,
        descriptionEn: image.descriptionEn,
        serviceName: image.servicePerformed,
        category,
      },
    ];
  });
}

/**
 * The photos to show for one service, its own photos first.
 * `serviceName` is the service's Portuguese name, when there is one.
 */
export function photosFor(
  photos: ServicePhoto[],
  category: ServiceCategory,
  serviceName?: string
): ServicePhoto[] {
  const shown = photos.filter((p) => SHOWN_FOR[category].includes(p.category));
  if (!serviceName) return shown;
  const own = normalise(serviceName);
  return [
    ...shown.filter((p) => normalise(p.serviceName) === own),
    ...shown.filter((p) => normalise(p.serviceName) !== own),
  ];
}

/**
 * One photo per card, dealt out in order so cards side by side don't show the
 * same one; a card only repeats a photo once its categories have run out.
 */
export function dealPhotos(
  photos: ServicePhoto[],
  cards: { key: string; category: ServiceCategory; serviceName?: string }[]
): Map<string, ServicePhoto | undefined> {
  const used = new Set<string>();
  return new Map(
    cards.map((card) => {
      const options = photosFor(photos, card.category, card.serviceName);
      const photo = options.find((p) => !used.has(p.id)) ?? options[0];
      if (photo) used.add(photo.id);
      return [card.key, photo];
    })
  );
}
