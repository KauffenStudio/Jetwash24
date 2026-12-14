-- Year-end coupon (NATAL20, 20 % off until 31 Dec 2026): a booking records the
-- code it used and the discount it got, so the emails, the success page and
-- the admin can show it. totalPrice stays the amount actually due.
--
-- Additive only, and harmless to the code currently live. It MUST run before
-- the code that reads these columns is deployed: Prisma selects every column
-- of a booking, so without them every booking query would fail.

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS "couponCode" TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS "discountAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;
