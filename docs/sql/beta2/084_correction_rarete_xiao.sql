BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
SELECT singleton FROM zenkai_private.market_bot_settings WHERE singleton FOR UPDATE;
SELECT pg_advisory_xact_lock(6756,21);
LOCK TABLE public.cards IN ACCESS EXCLUSIVE MODE;
LOCK TABLE public.market_listings IN SHARE ROW EXCLUSIVE MODE;
DO $migration$
DECLARE
    v_original text;
    v_temporary text;
    v_before public.cards%ROWTYPE;
    v_after public.cards%ROWTYPE;
    v_metadata jsonb;
    v_reference integer;
    v_floor integer;
    v_price integer;
    v_players bigint;
    v_owners bigint;
    v_copies bigint;
BEGIN
    SELECT pg_get_functiondef('zenkai_private.protect_catalogue()'::regprocedure) INTO STRICT v_original;
    SELECT * INTO STRICT v_before FROM public.cards WHERE id = 'gi-10000026';
    IF v_before.name IS DISTINCT FROM 'Xiao'
       OR v_before.series IS DISTINCT FROM 'Genshin Impact'
       OR v_before.rarity IS DISTINCT FROM 'legendaire'
       OR v_before.active IS DISTINCT FROM true
       OR v_before.is_transcendance IS DISTINCT FROM false
       OR v_before.is_custom_transcendance IS DISTINCT FROM false
       OR v_before.metadata->'source'->>'rarity' IS DISTINCT FROM 'legendaire'
       OR v_before.metadata->'source'->>'serverRarity' IS DISTINCT FROM 'legendaire'
    THEN RAISE EXCEPTION 'Etat initial inattendu'; END IF;
    IF (SELECT count(*) FROM pg_trigger WHERE tgrelid = 'public.cards'::regclass
        AND tgname IN ('protect_catalogue_rows','protect_catalogue_truncate')
        AND tgenabled = 'A' AND tgfoid = 'zenkai_private.protect_catalogue()'::regprocedure) <> 2
    THEN RAISE EXCEPTION 'Protections inattendues'; END IF;
    v_temporary := replace(v_original,
        'IF NEW.rarity IS DISTINCT FROM OLD.rarity THEN',
        $exception$
        IF NEW.rarity IS DISTINCT FROM OLD.rarity
           AND NOT (
               OLD.id = 'gi-10000026'
               AND NEW.id = 'gi-10000026'
               AND OLD.rarity = 'legendaire'
               AND NEW.rarity = 'mythique'
           )
        THEN
        $exception$);
    IF v_temporary = v_original THEN RAISE EXCEPTION 'Protection originale non reconnue'; END IF;
    EXECUTE v_temporary;
    v_metadata := jsonb_set(jsonb_set(v_before.metadata,'{source,rarity}','"mythique"'::jsonb,false),'{source,serverRarity}','"mythique"'::jsonb,false);
    UPDATE public.cards SET rarity = 'mythique', metadata = v_metadata
    WHERE id = 'gi-10000026' RETURNING * INTO STRICT v_after;
    IF to_jsonb(v_after) IS DISTINCT FROM (to_jsonb(v_before) || jsonb_build_object('rarity','mythique','metadata',v_metadata))
    THEN RAISE EXCEPTION 'Modification inattendue'; END IF;
    EXECUTE v_original;
    IF pg_get_functiondef('zenkai_private.protect_catalogue()'::regprocedure) IS DISTINCT FROM v_original
    THEN RAISE EXCEPTION 'Protection non restauree'; END IF;
    BEGIN
        UPDATE public.cards SET rarity = 'legendaire' WHERE id = 'gi-10000026';
        RAISE EXCEPTION 'TEST DE PROTECTION ECHOUE';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Rarete historique protegee' THEN RAISE; END IF;
    END;
    UPDATE public.market_listings SET rarity = 'mythique'
    WHERE card_id = 'gi-10000026' AND card_form = 'base' AND status = 'active' AND rarity = 'legendaire';
    SELECT reference_price INTO STRICT v_reference FROM zenkai_private.market_reference_candidates
    WHERE card_id = 'gi-10000026' AND form = 'base';
    IF v_reference <> 1200 THEN RAISE EXCEPTION 'Reference mythique inattendue'; END IF;
    v_floor := greatest(1,round(v_reference::numeric / 4)::integer);
    UPDATE public.market_card_references SET rarity = 'mythique', reference_price = v_reference,
        floor_price = v_floor, updated_at = now()
    WHERE card_id = 'gi-10000026' AND form = 'base' AND rarity = 'legendaire';
    IF NOT FOUND THEN RAISE EXCEPTION 'Reference historique introuvable'; END IF;
    SELECT count(*) INTO v_players FROM public.profiles;
    SELECT coalesce(max(unique_owners),0),coalesce(max(circulating_copies),0)
    INTO v_owners,v_copies FROM zenkai_private.market_ownership
    WHERE card_id = 'gi-10000026' AND form = 'base';
    v_price := zenkai_private.market_target_price(v_reference,v_floor,v_owners,v_players);
    UPDATE public.market_card_prices SET previous_price = current_price, current_price = v_price,
        unique_owners = v_owners, circulating_copies = v_copies, calculated_at = now()
    WHERE card_id = 'gi-10000026' AND form = 'base';
    IF NOT FOUND THEN RAISE EXCEPTION 'Cotation introuvable'; END IF;
    RAISE NOTICE 'XIAO MYTHIQUE';
    RAISE NOTICE 'NOUVELLE COTATION : %', v_price;
    RAISE NOTICE 'PROTECTION ORIGINALE RESTAUREE';
END;
$migration$;
SET CONSTRAINTS ALL IMMEDIATE;
COMMIT;
SELECT c.id,c.name,c.rarity,c.metadata->'source'->>'rarity' AS source_rarity,
    c.metadata->'source'->>'serverRarity' AS server_rarity,
    r.reference_price,r.floor_price,p.current_price,p.unique_owners,p.circulating_copies,
    (SELECT count(*) FROM public.user_cards u WHERE u.card_id = c.id) AS exemplaires_possedes,
    (SELECT coalesce(jsonb_agg(jsonb_build_object('vendeur',l.seller_name,'prix',l.price,'rarete',l.rarity)),'[]'::jsonb)
     FROM public.market_listings l WHERE l.card_id = c.id AND l.status = 'active') AS annonces_actives,
    (SELECT count(*) FROM pg_trigger WHERE tgrelid = 'public.cards'::regclass
     AND tgname IN ('protect_catalogue_rows','protect_catalogue_truncate') AND tgenabled = 'A') AS protections_actives
FROM public.cards c
JOIN public.market_card_references r ON r.card_id = c.id AND r.form = 'base'
JOIN public.market_card_prices p ON p.card_id = c.id AND p.form = 'base'
WHERE c.id = 'gi-10000026';
