-- Retire the paint polishing services: Polimento de Brilho and Correção de
-- Pintura. The owner no longer offers either. (008 retired paint correction
-- but was never applied to prod, so it is repeated here.)
--
-- Deactivated rather than deleted: past bookings reference these rows, and
-- isActive = false is what takes them off the home page and out of the booking
-- wizard. Restauro de Faróis stays: it is the only active POLISHING service
-- left, so that group now renders under the label "Faróis". Bookings already
-- made are left as they are.

UPDATE services SET "isActive" = false, "updatedAt" = NOW()
WHERE id IN ('svc-gloss-polish', 'svc-paint-correction');
