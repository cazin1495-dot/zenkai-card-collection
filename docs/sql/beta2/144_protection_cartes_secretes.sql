BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.cards ADD CONSTRAINT cards_secrete_protection CHECK (rarity <> 'secrete' OR (cardinality(draw_packs) = 0 AND NOT is_transcendance AND NOT is_custom_transcendance));

ALTER TABLE public.user_cards ADD CONSTRAINT user_cards_sukuna_original_form CHECK (card_id <> 'sukuna-secret' OR (NOT transcended AND NOT awaken_attempted));

CREATE OR REPLACE FUNCTION zenkai_private.record_discovery(_user_id uuid, _card_id text)
RETURNS integer
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
DECLARE
    v_xp integer;
    awarded integer;
BEGIN
    SELECT CASE
        WHEN c.rarity = 'secrete' THEN 10000
        WHEN c.is_transcendance OR c.is_custom_transcendance THEN 2500
        WHEN c.rarity = 'commune' THEN 40
        WHEN c.rarity = 'non_commune' THEN 60
        WHEN c.rarity = 'rare' THEN 100
        WHEN c.rarity = 'epique' THEN 200
        WHEN c.rarity = 'legendaire' THEN 400
        WHEN c.rarity = 'mythique' THEN 800
        WHEN c.rarity IN ('duo','transcendance') THEN 2500
    END INTO STRICT v_xp FROM public.cards c WHERE c.id = _card_id;
    INSERT INTO zenkai_private.card_discoveries (user_id, card_id, discovery_xp)
    VALUES (_user_id, _card_id, v_xp)
    ON CONFLICT (user_id, card_id) DO NOTHING
    RETURNING discovery_xp INTO awarded;
    RETURN COALESCE(awarded, 0);
END;
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.market_listing_card_form(_card public.cards, _copy public.user_cards)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO ''
AS $function$
    SELECT CASE
        WHEN _card.id IS DISTINCT FROM _copy.card_id OR NOT _card.active OR lower(_card.id) LIKE 'noel-%' OR _card.rarity = 'secrete' THEN NULL
        WHEN _card.rarity = 'duo' AND _copy.transcended THEN NULL
        WHEN _card.rarity = 'transcendance' OR _card.is_transcendance OR _card.is_custom_transcendance THEN 'exclusive'
        WHEN _copy.transcended THEN 'awakened'
        ELSE 'base'
    END;
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.trade_copy_allowed(_copy public.user_cards, _card public.cards)
RETURNS boolean LANGUAGE sql STABLE SET search_path TO ''
AS $function$
    SELECT _card.active AND lower(_card.id) NOT LIKE 'noel-%' AND _card.rarity <> 'secrete' AND NOT zenkai_private.market_copy_locked(_copy.id);
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.card_recycle_value(_rarity public.card_rarity, _name text, _popularity integer)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO ''
AS $function$
    SELECT CASE WHEN _rarity IN ('transcendance','duo','secrete') THEN 0 ELSE greatest(2,round(zenkai_private.card_market_price(_rarity,_name,_popularity)*0.4)::integer) END;
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.recycle_candidates(_user_id uuid)
RETURNS TABLE(copy_id uuid, card_id text, rarity public.card_rarity, base_value integer, obtained_at timestamp with time zone)
LANGUAGE sql STABLE SET search_path TO ''
AS $function$
    WITH ranked AS (
        SELECT uc.id,uc.card_id,c.rarity,c.name,c.popularity,uc.obtained_at,row_number() OVER (PARTITION BY uc.card_id ORDER BY uc.obtained_at,uc.id) AS position
        FROM public.user_cards uc JOIN public.cards c ON c.id=uc.card_id
        WHERE uc.user_id=_user_id AND c.active AND lower(c.id) NOT LIKE 'noel-%' AND c.rarity NOT IN ('duo','transcendance','secrete') AND NOT c.is_transcendance AND NOT c.is_custom_transcendance AND NOT uc.transcended AND NOT zenkai_private.market_copy_locked(uc.id)
    )
    SELECT r.id,r.card_id,r.rarity,zenkai_private.card_recycle_value(r.rarity,r.name,r.popularity),r.obtained_at FROM ranked r WHERE r.position>1;
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.protect_secret_ownership()
RETURNS trigger LANGUAGE plpgsql SET search_path TO ''
AS $function$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF EXISTS (SELECT 1 FROM public.cards c WHERE c.id=OLD.card_id AND c.rarity='secrete') THEN
            IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.card_id IS DISTINCT FROM OLD.card_id OR NEW.id IS DISTINCT FROM OLD.id THEN
                RAISE EXCEPTION 'Carte secrete non transferable' USING ERRCODE='23514';
            END IF;
        ELSIF EXISTS (SELECT 1 FROM public.cards c WHERE c.id=NEW.card_id AND c.rarity='secrete') THEN
            RAISE EXCEPTION 'Conversion en carte secrete interdite' USING ERRCODE='23514';
        END IF;
    END IF;
    IF EXISTS (SELECT 1 FROM public.cards c WHERE c.id=NEW.card_id AND c.rarity='secrete') AND (NEW.transcended OR NEW.awaken_attempted) THEN
        RAISE EXCEPTION 'Transformation secrete interdite' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE TRIGGER protect_secret_card_ownership BEFORE INSERT OR UPDATE ON public.user_cards FOR EACH ROW EXECUTE FUNCTION zenkai_private.protect_secret_ownership();

DO $patch$
DECLARE
    v_definition text;
    v_anchor text := 'BEGIN';
BEGIN
    v_definition := pg_get_functiondef('zenkai_private.assert_trade_special_balance(uuid[],uuid[],bigint,bigint)'::regprocedure);
    IF length(v_definition)-length(replace(v_definition,v_anchor,'')) <> length(v_anchor) THEN
        RAISE EXCEPTION 'Structure inattendue de assert_trade_special_balance';
    END IF;
    v_definition := replace(v_definition,v_anchor,v_anchor || $guard$
    IF EXISTS (SELECT 1 FROM public.user_cards uc JOIN public.cards c ON c.id=uc.card_id WHERE c.rarity='secrete' AND (uc.id=ANY(_offered) OR uc.id=ANY(_requested))) THEN
        RAISE EXCEPTION 'Carte secrete non echangeable' USING ERRCODE='22023';
    END IF;
$guard$);
    EXECUTE v_definition;
END;
$patch$;

DO $price_patch$
DECLARE
    v_definition text;
    v_anchor text := 'WHEN ''duo'' THEN 0';
BEGIN
    v_definition := pg_get_functiondef('zenkai_private.card_market_price(public.card_rarity,text,integer)'::regprocedure);
    IF length(v_definition)-length(replace(v_definition,v_anchor,'')) <> length(v_anchor) THEN
        RAISE EXCEPTION 'Structure inattendue de card_market_price';
    END IF;
    EXECUTE replace(v_definition,v_anchor,v_anchor || chr(10) || '        WHEN ''secrete'' THEN 0');
END;
$price_patch$;

COMMIT;
