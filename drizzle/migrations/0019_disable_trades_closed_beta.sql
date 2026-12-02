-- Blocage temporaire des echanges pendant la fermeture de la beta.

BEGIN;

REVOKE EXECUTE ON FUNCTION public.create_trade_offer(
    uuid, uuid[], uuid[], integer, integer
)
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.accept_trade_offer(uuid)
FROM PUBLIC, anon, authenticated;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, TRIGGER, REFERENCES
ON TABLE public.trade_offers
FROM PUBLIC, anon, authenticated;

COMMIT;
