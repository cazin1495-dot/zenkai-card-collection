BEGIN;

CREATE FUNCTION zenkai_private.assert_trade_special_balance(_offered uuid[], _requested uuid[], _offered_coins bigint, _requested_coins bigint)
RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    ot bigint; rt bigint; od bigint; rd bigint;
BEGIN
    SELECT count(*) FILTER (WHERE kind = 'transcendance'), count(*) FILTER (WHERE kind = 'duo') INTO ot, od FROM (SELECT CASE WHEN c.rarity = 'transcendance' OR c.is_transcendance OR c.is_custom_transcendance OR uc.transcended THEN 'transcendance' WHEN c.rarity = 'duo' THEN 'duo' ELSE 'classic' END AS kind FROM public.user_cards uc JOIN public.cards c ON c.id = uc.card_id WHERE uc.id = ANY(_offered)) t;
    SELECT count(*) FILTER (WHERE kind = 'transcendance'), count(*) FILTER (WHERE kind = 'duo') INTO rt, rd FROM (SELECT CASE WHEN c.rarity = 'transcendance' OR c.is_transcendance OR c.is_custom_transcendance OR uc.transcended THEN 'transcendance' WHEN c.rarity = 'duo' THEN 'duo' ELSE 'classic' END AS kind FROM public.user_cards uc JOIN public.cards c ON c.id = uc.card_id WHERE uc.id = ANY(_requested)) t;
    IF ot + rt + od + rd = 0 THEN RETURN; END IF;
    IF ot <> rt OR od <> rd OR ot + od <> cardinality(_offered) OR rt + rd <> cardinality(_requested) OR (ot > 0 AND od > 0) OR _offered_coins <> 0 OR _requested_coins <> 0 THEN
        RAISE EXCEPTION 'Transcendance contre Transcendance et Duo contre Duo uniquement, a quantite egale et sans Zen' USING ERRCODE = '22023';
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION zenkai_private.assert_trade_special_balance(uuid[],uuid[],bigint,bigint) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION zenkai_private.trade_copy_allowed(_copy public.user_cards, _card public.cards)
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT _card.active AND lower(_card.id) NOT LIKE 'noel-%' AND NOT zenkai_private.market_copy_locked(_copy.id);
$$;

DO $$
DECLARE
    d text;
    anchor text;
BEGIN
    d := pg_get_functiondef('public.create_trade_offer(uuid,uuid[],uuid[],bigint,bigint,uuid)'::regprocedure);
    anchor := '    INSERT INTO public.trade_offers (';
    IF (length(d)-length(replace(d,anchor,'')))/length(anchor) <> 1 THEN RAISE EXCEPTION 'Ancrage creation invalide'; END IF;
    EXECUTE replace(d,anchor,'    PERFORM zenkai_private.assert_trade_special_balance(offered,requested,_offered_coins,_requested_coins);' || chr(10) || chr(10) || anchor);
    d := pg_get_functiondef('public.accept_trade_offer(uuid)'::regprocedure);
    anchor := '    SELECT coins INTO STRICT sender_balance';
    IF (length(d)-length(replace(d,anchor,'')))/length(anchor) <> 1 THEN RAISE EXCEPTION 'Ancrage acceptation invalide'; END IF;
    EXECUTE replace(d,anchor,'    PERFORM zenkai_private.assert_trade_special_balance(o.offered_copy_ids,o.requested_copy_ids,o.offered_coins,o.requested_coins);' || chr(10) || chr(10) || anchor);
END;
$$;

DO $$
DECLARE
    d text;
    anchor text := '''rarity'',c.rarity';
BEGIN
    d := pg_get_functiondef('zenkai_private.trade_snapshot(uuid,uuid[])'::regprocedure);
    IF (length(d)-length(replace(d,anchor,'')))/length(anchor) <> 1 THEN
        RAISE EXCEPTION 'Ancrage snapshot invalide';
    END IF;
    EXECUTE replace(d,anchor,anchor || ',''transcended'',uc.transcended,''custom_transcendence'',c.is_custom_transcendance');
END;
$$;

COMMIT;
