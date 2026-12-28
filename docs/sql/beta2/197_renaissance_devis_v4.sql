-- 197: devis consultatif uniquement. Aucun DML sur les donnees du jeu.
BEGIN;
SET LOCAL search_path = public, pg_catalog;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
DO $guard$
DECLARE r record; actual text; n bigint;
BEGIN
    FOR r IN SELECT * FROM (VALUES
        ('public','recycle_copies','_copy_ids uuid[], _expected_total bigint, _rarities card_rarity[]','c7e2b02e9dc26df0b2625b2b4fe384a4'),
        ('public','recycle_quote','','11c83f00a47cafee9e8ffb915fd4f0e7'),
        ('zenkai_private','allocate_reward_zen','_user_id uuid, _reward bigint, _coins bigint','f2e5e6cbf33fc209de93ffdd85518d52'),
        ('zenkai_private','card_market_price','_rarity card_rarity, _name text, _popularity integer','8e8662a5a68a21a2ae1a2855e2c7c25d'),
        ('zenkai_private','card_recycle_value','_rarity card_rarity, _name text, _popularity integer','86f7613e29fb870437f2a0e054a6ad2f'),
        ('zenkai_private','market_copy_locked','_copy_id uuid','8a227a38c097ab7d67e4ad078eb09741'),
        ('public','renaissance_state','','549da7ba129071eca3a039cc3ab4a37b'),
        ('public','renaissance_state_v3','','a5516b285314c73359984a951a31e7ce'),
        ('zenkai_private','protect_market_copy','','254e803fd90143472cc1d3a538787646'),
        ('zenkai_private','zen_commitments','_user_id uuid','d3ff520ad7397c3574c2783a2023f662'),
        ('zenkai_private','protect_event_ownership','','f88e03cf9883cb0a6729cc99c07dae80'),
        ('zenkai_private','protect_secret_ownership','','420bd2ebd5a32319c79c98b1bafcf09b')
    ) AS v(ns,fn,args,expected) LOOP
        SELECT count(*), min(md5(pg_get_functiondef(p.oid))) INTO n,actual
        FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace s ON s.oid=p.pronamespace
        WHERE s.nspname=r.ns AND p.proname=r.fn AND p.prokind='f'
          AND pg_get_function_identity_arguments(p.oid)=r.args;
        IF n <> 1 OR actual IS DISTINCT FROM r.expected THEN
            RAISE EXCEPTION 'Dependance modifiee: %.%',r.ns,r.fn;
        END IF;
    END LOOP;
END $guard$;

CREATE FUNCTION zenkai_private.renaissance_classification_v4(
    _id text, _rarity text, _active boolean, _packs integer,
    _exclusive boolean, _custom boolean, _awakened boolean
) RETURNS text LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path TO ''
AS $f$
 SELECT CASE
    WHEN _id IS NULL OR _rarity IS NULL THEN 'invalid'
    WHEN lower(_id) LIKE 'noel-%' THEN 'event'
    WHEN _rarity = 'secrete' THEN 'secret'
    WHEN _rarity NOT IN ('commune','non_commune','rare','epique','legendaire','mythique','duo','transcendance') THEN 'unknown'
    WHEN _active IS NOT TRUE THEN 'inactive'
    WHEN _exclusive IS NULL OR _custom IS NULL OR _awakened IS NULL THEN 'invalid'
    WHEN _rarity = 'transcendance' OR _exclusive OR _custom THEN 'exclusive'
    WHEN _rarity = 'duo' THEN 'duo'
    WHEN _awakened THEN 'awakened'
    WHEN coalesce(_packs,0) <= 0 THEN 'outside_packs'
    ELSE 'classic' END;
$f$;
REVOKE ALL ON FUNCTION zenkai_private.renaissance_classification_v4(text,text,boolean,integer,boolean,boolean,boolean) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.renaissance_quote_v4()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $f$
DECLARE
    u uuid := auth.uid();
    etat jsonb;
    balance bigint;
    commitments numeric;
    result jsonb;
    total numeric;
    credited numeric;
BEGIN
    IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
    SELECT coins INTO STRICT balance FROM public.profiles WHERE id=u;
    commitments := zenkai_private.zen_commitments(u);
    IF balance IS NULL OR balance < 0 OR balance > 9007199254740991 OR commitments IS NULL OR commitments < 0 OR balance::numeric + commitments > 9007199254740991 THEN
        RAISE EXCEPTION 'Capacite Zen incoherente';
    END IF;
    etat := public.renaissance_state_v3();
    WITH owned AS MATERIALIZED (
        SELECT uc.id,uc.card_id,c.rarity,c.name,c.popularity,
          zenkai_private.renaissance_classification_v4(c.id,c.rarity::text,c.active,cardinality(c.draw_packs),c.is_transcendance,c.is_custom_transcendance,uc.transcended) AS category
        FROM public.user_cards uc LEFT JOIN public.cards c ON c.id=uc.card_id WHERE uc.user_id=u
    ), locked AS MATERIALIZED (
        SELECT DISTINCT m.copy_id FROM public.market_listings m JOIN owned o ON o.id=m.copy_id WHERE m.status='active'
    ), grouped AS (
        SELECT o.card_id,o.rarity,o.name,o.popularity,o.category,count(*) AS qty,count(l.copy_id) AS locked_qty
        FROM owned o LEFT JOIN locked l ON l.copy_id=o.id GROUP BY 1,2,3,4,5
    ), priced AS (
        SELECT g.*, CASE
          WHEN category='classic' THEN zenkai_private.card_recycle_value(g.rarity,g.name,g.popularity)::numeric
          WHEN category IN ('duo','exclusive','awakened') THEN CASE WHEN r.reference_price>0 AND r.floor_price>0 AND r.floor_price<=r.reference_price THEN round(r.floor_price::numeric*0.4) END
          ELSE 0::numeric END AS unit_value
        FROM grouped g LEFT JOIN public.market_card_references r ON r.card_id=g.card_id AND r.form=CASE g.category WHEN 'duo' THEN 'base' WHEN 'exclusive' THEN 'exclusive' WHEN 'awakened' THEN 'awakened' END
    ), summary AS (
        SELECT category,coalesce(rarity::text,'unknown') AS rarity,sum(qty) AS copies,sum(locked_qty) AS locked_copies,
          sum(CASE WHEN category IN ('classic','duo','exclusive','awakened') AND (unit_value IS NULL OR unit_value<=0) THEN qty ELSE 0 END) AS invalid_prices,
          sum(CASE WHEN category IN ('classic','duo','exclusive','awakened') THEN qty*unit_value ELSE 0 END) AS zen
        FROM priced GROUP BY 1,2
    )
    SELECT jsonb_build_object(
        'copies_total',coalesce(sum(copies),0),
        'copies_sacrifiables',coalesce(sum(copies) FILTER (WHERE category IN ('classic','duo','exclusive','awakened')),0),
        'copies_protegees',coalesce(sum(copies) FILTER (WHERE category NOT IN ('classic','duo','exclusive','awakened')),0),
        'copies_verrouillees',coalesce(sum(locked_copies),0),
        'copies_invalides',coalesce(sum(invalid_prices),0)+coalesce(sum(copies) FILTER (WHERE category IN ('invalid','unknown')),0),
        'zen_total',coalesce(sum(zen),0),
        'groupes',coalesce(jsonb_agg(to_jsonb(summary) ORDER BY category,rarity),'[]'::jsonb)
    ) INTO result FROM summary;
    IF (result->>'copies_invalides')::numeric <> 0 THEN RAISE EXCEPTION 'Devis Renaissance incomplet: reference ou prix invalide'; END IF;
    IF (result->>'copies_total')::numeric <> (SELECT count(*) FROM public.user_cards WHERE user_id=u) THEN RAISE EXCEPTION 'Comptage Renaissance incoherent'; END IF;
    total := (result->>'zen_total')::numeric;
    IF total < 0 OR total > 9007199254740991 THEN RAISE EXCEPTION 'Montant du devis hors precision autorisee'; END IF;
    credited := least(total,greatest(0::numeric,9007199254740991::numeric-balance-commitments));
    RETURN result || jsonb_build_object('preview_only',true,'execution_enabled',false,'rang_suivant',etat->'rang_suivant',
        'conditions_remplies',coalesce((etat->>'conditions_remplies')::boolean,false) AND (result->>'copies_verrouillees')::numeric=0,
        'zen_creditable',credited,'zen_differe',total-credited,'bonus_vip',0,'xp',0);
END;
$f$;
REVOKE ALL ON FUNCTION public.renaissance_quote_v4() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.renaissance_quote_v4() TO authenticated;
DO $guard$
DECLARE r record; actual text; n bigint;
BEGIN
    FOR r IN SELECT * FROM (VALUES
        ('public','recycle_copies','_copy_ids uuid[], _expected_total bigint, _rarities card_rarity[]','c7e2b02e9dc26df0b2625b2b4fe384a4'),
        ('public','recycle_quote','','11c83f00a47cafee9e8ffb915fd4f0e7'),
        ('zenkai_private','allocate_reward_zen','_user_id uuid, _reward bigint, _coins bigint','f2e5e6cbf33fc209de93ffdd85518d52'),
        ('zenkai_private','card_market_price','_rarity card_rarity, _name text, _popularity integer','8e8662a5a68a21a2ae1a2855e2c7c25d'),
        ('zenkai_private','card_recycle_value','_rarity card_rarity, _name text, _popularity integer','86f7613e29fb870437f2a0e054a6ad2f'),
        ('zenkai_private','market_copy_locked','_copy_id uuid','8a227a38c097ab7d67e4ad078eb09741'),
        ('public','renaissance_state','','549da7ba129071eca3a039cc3ab4a37b'),
        ('public','renaissance_state_v3','','a5516b285314c73359984a951a31e7ce'),
        ('zenkai_private','protect_market_copy','','254e803fd90143472cc1d3a538787646'),
        ('zenkai_private','zen_commitments','_user_id uuid','d3ff520ad7397c3574c2783a2023f662'),
        ('zenkai_private','protect_event_ownership','','f88e03cf9883cb0a6729cc99c07dae80'),
        ('zenkai_private','protect_secret_ownership','','420bd2ebd5a32319c79c98b1bafcf09b')
    ) AS v(ns,fn,args,expected) LOOP
        SELECT count(*), min(md5(pg_get_functiondef(p.oid))) INTO n,actual
        FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace s ON s.oid=p.pronamespace
        WHERE s.nspname=r.ns AND p.proname=r.fn AND p.prokind='f'
          AND pg_get_function_identity_arguments(p.oid)=r.args;
        IF n <> 1 OR actual IS DISTINCT FROM r.expected THEN
            RAISE EXCEPTION 'Dependance modifiee: %.%',r.ns,r.fn;
        END IF;
    END LOOP;
END $guard$;

DO $check$
BEGIN
 IF has_function_privilege('anon','public.renaissance_quote_v4()','EXECUTE') OR has_function_privilege('service_role','public.renaissance_quote_v4()','EXECUTE') OR NOT has_function_privilege('authenticated','public.renaissance_quote_v4()','EXECUTE') THEN RAISE EXCEPTION 'Droits RPC incorrects'; END IF;
END $check$;
COMMIT;
