-- Price rise, 13 Dec 2026 (owner's call): every active service +30 %,
-- rounded to the usual ,90 ending; headlight restoration to 49€.
--
--   Limpeza Interior Expresso    39,90 → 51,90
--   Lavagem Exterior Express     39,90 → 51,90   (Christmas promo ended early)
--   Limpeza Exterior Detalhada   69,90 → 90,90
--   Limpeza Interior Detalhada   79,90 → 103,90
--   Pacote Completo             139,90 → 181,90
--   Restauro de Faróis           40,00 → 49,00   (service and booking extra)
--
-- compareAtPrice is cleared on all of them: the old "antes" prices sit below
-- the new ones, and on a price rise there is no valid reference price to strike
-- through (Omnibus, DL 109-G/2021). Other booking extras are unchanged.
--
-- Run after the code from the same PR is live, so the Christmas popup is gone
-- before the express prices move off 39,90€.

UPDATE services SET price = 51.9,  "compareAtPrice" = NULL, "updatedAt" = NOW() WHERE id = 'svc-express-interior';
UPDATE services SET price = 51.9,  "compareAtPrice" = NULL, "updatedAt" = NOW() WHERE id = 'svc-hand-wash';
UPDATE services SET price = 90.9,  "compareAtPrice" = NULL, "updatedAt" = NOW() WHERE id = 'svc-exterior-premium';
UPDATE services SET price = 103.9, "compareAtPrice" = NULL, "updatedAt" = NOW() WHERE id = 'svc-full-interior';
UPDATE services SET price = 181.9, "compareAtPrice" = NULL, "updatedAt" = NOW() WHERE id = 'svc-full-package';
UPDATE services SET price = 49,    "compareAtPrice" = NULL, "updatedAt" = NOW() WHERE id = 'cmu1aiyue0000gjhxay3lf7ib';
UPDATE addons   SET price = 49,                             "updatedAt" = NOW() WHERE id = 'addon-headlights';
