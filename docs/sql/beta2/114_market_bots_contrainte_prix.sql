BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
ALTER TABLE zenkai_private.market_bot_purchases
DROP CONSTRAINT market_bot_purchases_check,
ADD CONSTRAINT market_bot_purchases_check
CHECK (price::numeric <= quote::numeric * 1.20);
COMMIT;
