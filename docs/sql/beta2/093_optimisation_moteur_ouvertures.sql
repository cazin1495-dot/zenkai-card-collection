-- Prototype temporaire : aucune installation en production.
BEGIN;
CREATE OR REPLACE FUNCTION pg_temp.draw_pack_cards_optimized(_pack text, _count integer, _pity integer DEFAULT 0, _divine text DEFAULT NULL::text, _guaranteed text DEFAULT NULL::text, _rolls double precision[] DEFAULT NULL::double precision[])
 RETURNS TABLE(booster_index integer, card_index integer, card_id text, custom_transcendance boolean, pity_after integer)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
    b integer;
    i integer;
    v_roll double precision;
    v_rarity public.card_rarity;
    v_actual public.card_rarity;
    v_min public.card_rarity;
    v_eligible public.card_rarity[];
    v_pool text[];
    v_cache jsonb := '{}'::jsonb;
    v_cache_key text;
    v_pack_used text[];
    v_batch_used text[] := ARRAY[]::text[];
    v_selected text;
    v_pity integer := _pity;
    v_mythic boolean;
    v_epique_plus boolean := false;
    v_guarantee_met boolean;
    v_replace integer;
    v_is_custom boolean;
BEGIN
    IF _count IS NULL OR _count NOT IN (1, 5, 10)
       OR _pity IS NULL OR _pity NOT BETWEEN 0 AND 250 THEN
        RAISE EXCEPTION 'Parametres invalides';
    END IF;

    IF _guaranteed IS NOT NULL
       AND _guaranteed NOT IN ('rare','epique','legendaire') THEN
        RAISE EXCEPTION 'Garantie invalide';
    END IF;

    IF _rolls IS NOT NULL AND (
        array_ndims(_rolls) IS DISTINCT FROM 1
        OR array_lower(_rolls, 1) IS DISTINCT FROM 1
        OR cardinality(_rolls) <> _count * 5
    ) THEN
        RAISE EXCEPTION 'Nombre de tirages de test invalide';
    END IF;

    PERFORM zenkai_private.roll_rarity(0, _pack, _divine);

    IF cardinality(zenkai_private.pack_candidates(
        _pack, NULL, ARRAY[]::text[]
    )) < 5 THEN
        RAISE EXCEPTION 'Catalogue insuffisant';
    END IF;

    v_eligible := CASE _guaranteed
        WHEN 'rare' THEN
            ARRAY['rare','epique','legendaire','mythique']
                ::public.card_rarity[]
        WHEN 'epique' THEN
            ARRAY['epique','legendaire','mythique']
                ::public.card_rarity[]
        WHEN 'legendaire' THEN
            ARRAY['legendaire','mythique']
                ::public.card_rarity[]
        ELSE ARRAY[]::public.card_rarity[]
    END;

    FOR b IN 1.._count LOOP
        v_pack_used := ARRAY[]::text[];
        v_mythic := false;
        v_guarantee_met := false;

        FOR i IN 1..5 LOOP
            IF _rolls IS NULL THEN
                v_roll := random() * 100;
            ELSE
                v_roll := _rolls[(b - 1) * 5 + i];
            END IF;

            v_rarity := zenkai_private.roll_rarity(
                v_roll, _pack, _divine
            );

            -- Garantie des ouvertures x10.
            IF _count = 10 AND b = 10 AND i = 5
               AND NOT v_epique_plus
               AND v_rarity IN ('commune','non_commune','rare') THEN
                v_rarity := 'epique';
            END IF;

            -- Garantie Mythique.
            IF i = 5 AND NOT v_mythic AND v_pity >= 249
               AND v_rarity NOT IN ('transcendance','duo') THEN
                v_rarity := 'mythique';
            END IF;

            IF v_rarity = 'transcendance' THEN
                v_cache_key := COALESCE((v_rarity)::text, '__all__');
                IF NOT (v_cache ? v_cache_key) THEN
                    v_cache := jsonb_set(v_cache, ARRAY[v_cache_key], to_jsonb(zenkai_private.pack_candidates(_pack, v_rarity, ARRAY[]::text[])), true);
                END IF;
                SELECT ARRAY(SELECT x.id FROM jsonb_array_elements_text(v_cache -> v_cache_key) WITH ORDINALITY AS x(id, ord) WHERE NOT (x.id = ANY(v_batch_used)) ORDER BY x.ord) INTO v_pool;

                IF cardinality(v_pool) = 0 THEN
                    v_cache_key := COALESCE(('mythique')::text, '__all__');
                IF NOT (v_cache ? v_cache_key) THEN
                    v_cache := jsonb_set(v_cache, ARRAY[v_cache_key], to_jsonb(zenkai_private.pack_candidates(_pack, 'mythique', ARRAY[]::text[])), true);
                END IF;
                SELECT ARRAY(SELECT x.id FROM jsonb_array_elements_text(v_cache -> v_cache_key) WITH ORDINALITY AS x(id, ord) WHERE NOT (x.id = ANY(v_pack_used)) ORDER BY x.ord) INTO v_pool;
                END IF;
            ELSE
                v_cache_key := COALESCE((v_rarity)::text, '__all__');
                IF NOT (v_cache ? v_cache_key) THEN
                    v_cache := jsonb_set(v_cache, ARRAY[v_cache_key], to_jsonb(zenkai_private.pack_candidates(_pack, v_rarity, ARRAY[]::text[])), true);
                END IF;
                SELECT ARRAY(SELECT x.id FROM jsonb_array_elements_text(v_cache -> v_cache_key) WITH ORDINALITY AS x(id, ord) WHERE NOT (x.id = ANY(v_pack_used)) ORDER BY x.ord) INTO v_pool;

                IF cardinality(v_pool) = 0 THEN
                    v_cache_key := COALESCE(('commune')::text, '__all__');
                IF NOT (v_cache ? v_cache_key) THEN
                    v_cache := jsonb_set(v_cache, ARRAY[v_cache_key], to_jsonb(zenkai_private.pack_candidates(_pack, 'commune', ARRAY[]::text[])), true);
                END IF;
                SELECT ARRAY(SELECT x.id FROM jsonb_array_elements_text(v_cache -> v_cache_key) WITH ORDINALITY AS x(id, ord) WHERE NOT (x.id = ANY(v_pack_used)) ORDER BY x.ord) INTO v_pool;
                END IF;
            END IF;

            IF cardinality(v_pool) = 0 THEN
                v_cache_key := COALESCE((NULL)::text, '__all__');
                IF NOT (v_cache ? v_cache_key) THEN
                    v_cache := jsonb_set(v_cache, ARRAY[v_cache_key], to_jsonb(zenkai_private.pack_candidates(_pack, NULL, ARRAY[]::text[])), true);
                END IF;
                SELECT ARRAY(SELECT x.id FROM jsonb_array_elements_text(v_cache -> v_cache_key) WITH ORDINALITY AS x(id, ord) WHERE NOT (x.id = ANY(v_pack_used)) ORDER BY x.ord) INTO v_pool;
            END IF;

            IF cardinality(v_pool) = 0 THEN
                RAISE EXCEPTION 'Aucune carte disponible';
            END IF;

            v_selected := v_pool[
                1 + floor(random() * cardinality(v_pool))::integer
            ];

            -- Relance probabiliste de 45 % entre boosters.
            IF v_rarity <> 'transcendance'
               AND v_selected = ANY(v_batch_used)
               AND cardinality(v_pool) > 1
               AND random() < 0.45 THEN
                v_selected := v_pool[
                    1 + floor(random() * cardinality(v_pool))::integer
                ];
            END IF;

            SELECT c.rarity, c.is_custom_transcendance
            INTO STRICT v_actual, custom_transcendance
            FROM public.cards c
            WHERE c.id = v_selected;

            -- Boosters de recompense garantis.
            IF _guaranteed IS NOT NULL AND i = 5
               AND NOT v_guarantee_met
               AND NOT custom_transcendance
               AND NOT (v_actual = ANY(v_eligible)) THEN

                v_pool := ARRAY[]::text[];

                FOREACH v_min IN ARRAY v_eligible LOOP
                    v_cache_key := COALESCE((v_min)::text, '__all__');
                IF NOT (v_cache ? v_cache_key) THEN
                    v_cache := jsonb_set(v_cache, ARRAY[v_cache_key], to_jsonb(zenkai_private.pack_candidates(_pack, v_min, ARRAY[]::text[])), true);
                END IF;
                SELECT ARRAY(SELECT x.id FROM jsonb_array_elements_text(v_cache -> v_cache_key) WITH ORDINALITY AS x(id, ord) WHERE NOT (x.id = ANY(v_pack_used)) ORDER BY x.ord) INTO v_pool;

                    EXIT WHEN cardinality(v_pool) > 0;
                END LOOP;

                IF cardinality(v_pool) = 0 THEN
                    RAISE EXCEPTION 'Garantie impossible';
                END IF;

                v_selected := v_pool[
                    1 + floor(random() * cardinality(v_pool))::integer
                ];

                v_actual := v_min;
                custom_transcendance := false;
            END IF;

            -- Garantie x10 apres les remplacements.
            IF _count = 10 AND b = 10 AND i = 5
               AND NOT v_epique_plus
               AND NOT custom_transcendance
               AND v_actual IN ('commune','non_commune','rare') THEN

                FOREACH v_min IN ARRAY
                    ARRAY['epique','legendaire','mythique']
                        ::public.card_rarity[]
                LOOP
                    v_cache_key := COALESCE((v_min)::text, '__all__');
                IF NOT (v_cache ? v_cache_key) THEN
                    v_cache := jsonb_set(v_cache, ARRAY[v_cache_key], to_jsonb(zenkai_private.pack_candidates(_pack, v_min, ARRAY[]::text[])), true);
                END IF;
                SELECT ARRAY(SELECT x.id FROM jsonb_array_elements_text(v_cache -> v_cache_key) WITH ORDINALITY AS x(id, ord) WHERE NOT (x.id = ANY(v_pack_used)) ORDER BY x.ord) INTO v_pool;

                    IF cardinality(v_pool) > 0 THEN
                        v_selected := v_pool[
                            1 + floor(random() * cardinality(v_pool))::integer
                        ];
                        v_actual := v_min;
                        EXIT;
                    END IF;
                END LOOP;
            END IF;

            IF custom_transcendance OR v_actual IN (
                'epique','legendaire','mythique','duo'
            ) THEN
                v_epique_plus := true;
            END IF;

            IF v_actual = 'mythique'
               AND NOT custom_transcendance THEN
                v_mythic := true;
            END IF;

            IF custom_transcendance
               OR v_actual = ANY(v_eligible) THEN
                v_guarantee_met := true;
            END IF;

            v_pack_used := array_append(v_pack_used, v_selected);
            v_batch_used := array_append(v_batch_used, v_selected);
        END LOOP;

        -- The five original rolls are retained. Upgrade only a standard
        -- card if there is no Mythic; never discard an actual Transcendance.
        IF _divine IS NOT NULL AND _pack <> 'duo' AND NOT v_mythic THEN
            v_replace := 0;
            FOR i IN REVERSE 5..1 LOOP
                SELECT c.is_custom_transcendance INTO STRICT v_is_custom
                FROM public.cards c WHERE c.id = v_pack_used[i];
                IF NOT v_is_custom THEN
                    v_replace := i;
                    EXIT;
                END IF;
            END LOOP;

            -- Five actual Transcendances are the sole exception.
            IF v_replace > 0 THEN
                v_cache_key := COALESCE(('mythique')::text, '__all__');
                IF NOT (v_cache ? v_cache_key) THEN
                    v_cache := jsonb_set(v_cache, ARRAY[v_cache_key], to_jsonb(zenkai_private.pack_candidates(_pack, 'mythique', ARRAY[]::text[])), true);
                END IF;
                SELECT ARRAY(SELECT x.id FROM jsonb_array_elements_text(v_cache -> v_cache_key) WITH ORDINALITY AS x(id, ord) WHERE NOT (x.id = ANY(v_pack_used)) ORDER BY x.ord) INTO v_pool;
                IF cardinality(v_pool) = 0 THEN
                    RAISE EXCEPTION 'Catalogue insuffisant pour la garantie Mythique divine';
                END IF;

                v_selected := v_pool[
                    1 + floor(random() * cardinality(v_pool))::integer
                ];
                v_pack_used[v_replace] := v_selected;
                v_batch_used[(b - 1) * 5 + v_replace] := v_selected;
                v_mythic := true;
                v_epique_plus := true;
            END IF;
        END IF;

        v_pity := CASE
            WHEN v_mythic THEN 0
            ELSE least(250, v_pity + 1)
        END;

        -- Emit the final five cards in original slot order.
        FOR i IN 1..5 LOOP
            booster_index := b;
            card_index := i;
            card_id := v_pack_used[i];
            SELECT c.is_custom_transcendance INTO STRICT custom_transcendance
            FROM public.cards c WHERE c.id = v_pack_used[i];
            pity_after := CASE WHEN i = 5 THEN v_pity END;
            RETURN NEXT;
        END LOOP;
    END LOOP;
END;
$function$;
DO $compare$
DECLARE
    old_result jsonb;
    new_result jsonb;
BEGIN
    PERFORM setseed(0.42);
    SELECT jsonb_agg(to_jsonb(d) ORDER BY d.booster_index,d.card_index) INTO old_result FROM zenkai_private.draw_pack_cards('shonen',10,0,NULL,NULL,array_fill(0.0::double precision,ARRAY[50])) d;
    PERFORM setseed(0.42);
    SELECT jsonb_agg(to_jsonb(d) ORDER BY d.booster_index,d.card_index) INTO new_result FROM pg_temp.draw_pack_cards_optimized('shonen',10,0,NULL,NULL,array_fill(0.0::double precision,ARRAY[50])) d;
    IF old_result IS DISTINCT FROM new_result THEN RAISE EXCEPTION 'Tirages differents'; END IF;
    RAISE NOTICE 'OK - Tirages identiques';
END;
$compare$;

EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM zenkai_private.draw_pack_cards('shonen',10,0,NULL,NULL,array_fill(0.0::double precision,ARRAY[50]));

EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM pg_temp.draw_pack_cards_optimized('shonen',10,0,NULL,NULL,array_fill(0.0::double precision,ARRAY[50]));

DO $suite$
DECLARE
    pk text;
    nb integer;
    pity integer;
    seed double precision;
    a jsonb;
    b jsonb;
    total integer := 0;
BEGIN
    FOREACH pk IN ARRAY ARRAY['antagoniste','duo','protagoniste','seinen','shojo','shonen','sport','zenkai'] LOOP
        FOREACH nb IN ARRAY ARRAY[1,5,10] LOOP
            FOREACH pity IN ARRAY ARRAY[0,249,250] LOOP
                FOREACH seed IN ARRAY ARRAY[0.12,0.42,0.82]::double precision[] LOOP
                    PERFORM setseed(seed);
                    SELECT jsonb_agg(to_jsonb(d) ORDER BY d.booster_index,d.card_index) INTO a FROM zenkai_private.draw_pack_cards(pk,nb,pity,NULL,NULL,NULL) d;
                    PERFORM setseed(seed);
                    SELECT jsonb_agg(to_jsonb(d) ORDER BY d.booster_index,d.card_index) INTO b FROM pg_temp.draw_pack_cards_optimized(pk,nb,pity,NULL,NULL,NULL) d;
                    IF a IS DISTINCT FROM b OR jsonb_array_length(b) IS DISTINCT FROM nb*5 THEN
                        RAISE EXCEPTION 'Difference : pack=%, nombre=%, pity=%, seed=%',pk,nb,pity,seed;
                    END IF;
                    total := total+1;
                END LOOP;
            END LOOP;
        END LOOP;
    END LOOP;
    RAISE NOTICE '% tests comparatifs valides',total;
END;
$suite$;
ROLLBACK;
