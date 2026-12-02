-- Christmas 2026 promotion (1 Dec 2026, runs until 31 Dec):
--   svc-express-interior — 19,90€ → 39,90€, struck-through "antes" 50€
--   svc-hand-wash        — 19,90€ → 39,90€, struck-through "antes" 40€ → 50€
--   svc-summer-promo     — retired; the summer campaign ended 30 Sep but the
--                          29,90€ bundle was still bookable in the wizard.
--
-- This supersedes the never-run 007_end_summer_promo.sql.
--
-- The struck-through 50€ is hidden by the site itself from 1 January
-- (visibleCompareAt in src/lib/promo.ts), so nothing has to be run when the
-- campaign ends. The price stays 39,90€ until changed in /admin → Serviços.
--
-- Owner's decision: the 50€ reference was shown at their request after being
-- told it was never charged in the previous 30 days (both were 19,90€ since
-- 23 Aug) — see the note in src/lib/promo.ts.
--
-- Guarded on the current price so a re-run is a no-op.

BEGIN;

UPDATE services SET price = 39.9, "compareAtPrice" = 50, "updatedAt" = NOW()
WHERE id IN ('svc-express-interior', 'svc-hand-wash') AND price = 19.9;

UPDATE services SET "isActive" = false, "updatedAt" = NOW()
WHERE id = 'svc-summer-promo';

COMMIT;
