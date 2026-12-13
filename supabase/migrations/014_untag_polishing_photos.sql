-- Two gallery photos tagged "Limpeza Exterior Detalhada" show polishing work
-- (scratch removal, paint correction), a service retired on 13 Dec 2026.
-- Service cards and pages now show the photos tagged with each service, so
-- these would promise an exterior clean removes scratches. Owner's call:
-- take them off the services but keep them in the home-page gallery.
--
-- Clearing the tag does exactly that: untagged photos stay in the gallery
-- and are matched to no service.

UPDATE gallery_images SET "servicePerformed" = NULL, "updatedAt" = NOW()
WHERE "beforeImageUrl" IN ('/gallery/detail-10-before.jpg', '/gallery/detail-17-before.jpg');
