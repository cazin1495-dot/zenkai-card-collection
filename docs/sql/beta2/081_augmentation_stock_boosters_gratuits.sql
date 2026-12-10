BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

CREATE OR REPLACE FUNCTION zenkai_private.stock_capacity(_tier text)
RETURNS integer
LANGUAGE sql
IMMUTABLE STRICT
SET search_path TO ''
AS $function$
    SELECT CASE _tier
        WHEN 'free' THEN 20
        WHEN 'plus' THEN 20
        WHEN 'premium' THEN 25
        WHEN 'ultimate' THEN 30
    END;
$function$;

ALTER TABLE public.profiles
    ALTER COLUMN stock_capacity SET DEFAULT 20;

DO $check$
BEGIN
    IF zenkai_private.stock_capacity('free') <> 20
       OR zenkai_private.stock_capacity('plus') <> 20
       OR zenkai_private.stock_capacity('premium') <> 25
       OR zenkai_private.stock_capacity('ultimate') <> 30 THEN
        RAISE EXCEPTION 'Capacites incorrectes';
    END IF;
END;
$check$;

COMMIT;

SELECT
    zenkai_private.stock_capacity('free') AS gratuit,
    zenkai_private.stock_capacity('plus') AS plus,
    zenkai_private.stock_capacity('premium') AS premium,
    zenkai_private.stock_capacity('ultimate') AS ultimate;
