BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TYPE public.card_rarity ADD VALUE IF NOT EXISTS 'secrete';
COMMIT;
