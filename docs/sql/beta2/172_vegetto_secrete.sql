BEGIN;
-- Migration 172 : Vegetto inactif. Les quatre anciennes secretes et le RPC restent inchanges.
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
DO $guard$
BEGIN
    IF md5(replace(pg_get_functiondef('zenkai_private.assert_trade_special_balance(uuid[],uuid[],bigint,bigint)'::regprocedure), chr(13), '')) IS DISTINCT FROM '7a0f01f5d4cc2aa10a529e401fd0c4a5' THEN
        RAISE EXCEPTION 'Definition modifiee depuis audit : zenkai_private.assert_trade_special_balance';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure), chr(13), '')) IS DISTINCT FROM '417a1d5357a440472d83628e31bd5878' THEN
        RAISE EXCEPTION 'Definition modifiee depuis audit : zenkai_private.draw_pack_cards_with_secret';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.market_listing_card_form(cards,user_cards)'::regprocedure), chr(13), '')) IS DISTINCT FROM '7dac8513f37ad651b1390433b8cc691a' THEN
        RAISE EXCEPTION 'Definition modifiee depuis audit : zenkai_private.market_listing_card_form';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.pack_candidates(text,card_rarity,text[])'::regprocedure), chr(13), '')) IS DISTINCT FROM '1c8b7fab4675ba833b4529e1d96e2d62' THEN
        RAISE EXCEPTION 'Definition modifiee depuis audit : zenkai_private.pack_candidates';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.protect_secret_ownership()'::regprocedure), chr(13), '')) IS DISTINCT FROM 'd9c26a3a2e0067d1431dc055989b3032' THEN
        RAISE EXCEPTION 'Definition modifiee depuis audit : zenkai_private.protect_secret_ownership';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.record_discovery(uuid,text)'::regprocedure), chr(13), '')) IS DISTINCT FROM '461438ea9b52fb9b29a248c170cd7f52' THEN
        RAISE EXCEPTION 'Definition modifiee depuis audit : zenkai_private.record_discovery';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.recycle_candidates(uuid)'::regprocedure), chr(13), '')) IS DISTINCT FROM '64c562d5800d14ff9c4a7fd60dd2be80' THEN
        RAISE EXCEPTION 'Definition modifiee depuis audit : zenkai_private.recycle_candidates';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.trade_copy_allowed(user_cards,cards)'::regprocedure), chr(13), '')) IS DISTINCT FROM '5d28285e3c0586d0840bb610014d64fe' THEN
        RAISE EXCEPTION 'Definition modifiee depuis audit : zenkai_private.trade_copy_allowed';
    END IF;
    IF md5(replace(pg_get_functiondef('public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM '9bfd204c0fd7fc205c146347aa5d6112' THEN
        RAISE EXCEPTION 'RPC boosters different de l audit (garanties personnelles a proteger)';
    END IF;
    IF (SELECT count(*) FROM public.cards WHERE rarity='secrete') <> 4 OR
       (SELECT count(*) FROM public.cards WHERE rarity='secrete' AND active AND id IN ('sukuna-secret','luffy-secret','izuku-secret','bakugo-secret')) <> 4 THEN
        RAISE EXCEPTION 'Etat des quatre secretes inattendu';
    END IF;
    IF EXISTS (SELECT 1 FROM public.cards WHERE id='vegetto-secret' OR sort_order=1000003) OR to_regclass('public.user_cards_vegetto_unique_owner') IS NOT NULL THEN
        RAISE EXCEPTION 'Vegetto, ordre ou index deja present';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid=to_regclass('public.user_cards_secret_unique_owner') AND i.indisunique AND i.indisvalid AND i.indisready AND pg_get_indexdef(i.indexrelid) LIKE '%sukuna-secret%luffy-secret%izuku-secret%') OR
       NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid=to_regclass('public.user_cards_bakugo_unique_owner') AND i.indisunique AND i.indisvalid AND i.indisready AND pg_get_indexdef(i.indexrelid) LIKE '%bakugo-secret%') THEN
        RAISE EXCEPTION 'Index de protection existant absent ou modifie';
    END IF;
END;
$guard$;

INSERT INTO public.cards
(id,name,title,rarity,description,sort_order,series,image_url,voice_audio_url,subtitle_text,active,popularity,pack_ids,draw_packs,is_transcendance,is_custom_transcendance)
VALUES ('vegetto-secret','Vegetto Blue','Fusion divine','secrete','Carte secrète de Vegetto Blue.',1000003,'Dragon Ball Super','/secrets/vegetto/card-static.png','/secrets/vegetto/voice.m4a','YOSHAAAA ! Tu n''es devenu qu''un, alors nous aussi. Je suis la fusion entre Vegeta et Kakarotto... Vegetto. Et ça c''est... VEGETTO BLUE !',false,0,ARRAY[]::text[],ARRAY[]::text[],false,false);

CREATE UNIQUE INDEX user_cards_vegetto_unique_owner ON public.user_cards (user_id, card_id) WHERE card_id = 'vegetto-secret';

CREATE OR REPLACE FUNCTION zenkai_private.draw_pack_cards_with_secret(_pack text, _count integer, _pity integer, _divine text, _guaranteed text, _rolls double precision[], _allow_secret boolean)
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
    v_secret_roll integer;
    v_secret_slot integer;
    v_secret_candidates integer[];
    v_sukuna_rate double precision;
    v_luffy_rate double precision;
    v_izuku_rate double precision;
    v_bakugo_rate double precision;
    v_vegetto_rate double precision;
    v_secret_random double precision;
    v_secret_id text;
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

        -- Exclusive secret draw.
        IF _allow_secret IS TRUE
           AND _pack IN ('shonen','protagoniste','antagoniste','zenkai')
           AND _divine IS NULL
           AND _guaranteed IS NULL
           AND _rolls IS NULL THEN

            v_sukuna_rate := 0;
            v_luffy_rate := 0;
            v_izuku_rate := 0;
            v_bakugo_rate := 0;
            v_vegetto_rate := 0;

            IF _pack IN ('shonen','antagoniste','zenkai')
               AND EXISTS (
                   SELECT 1 FROM public.cards c
                   WHERE c.id = 'sukuna-secret'
                   AND NOT (c.id = ANY(v_batch_used))
                   AND NOT EXISTS (
                       SELECT 1 FROM public.user_cards uc
                       WHERE uc.user_id = auth.uid()
                         AND uc.card_id = c.id
                   )
                   AND c.active AND c.rarity = 'secrete'
               ) THEN
                v_sukuna_rate := CASE
                    WHEN _pack = 'zenkai' THEN 0.00002
                    ELSE 0.00001
                END;
            END IF;

            IF _pack IN ('shonen','protagoniste','zenkai')
               AND EXISTS (
                   SELECT 1 FROM public.cards c
                   WHERE c.id = 'luffy-secret'
                   AND NOT (c.id = ANY(v_batch_used))
                   AND NOT EXISTS (
                       SELECT 1 FROM public.user_cards uc
                       WHERE uc.user_id = auth.uid()
                         AND uc.card_id = c.id
                   )
                   AND c.active AND c.rarity = 'secrete'
               ) THEN
                v_luffy_rate := CASE
                    WHEN _pack = 'zenkai' THEN 0.00002
                    ELSE 0.00001
                END;
            END IF;


            IF _pack IN ('shonen','protagoniste','zenkai')
               AND EXISTS (
                   SELECT 1 FROM public.cards c
                   WHERE c.id = 'izuku-secret'
                   AND NOT (c.id = ANY(v_batch_used))
                   AND NOT EXISTS (
                       SELECT 1 FROM public.user_cards uc
                       WHERE uc.user_id = auth.uid()
                         AND uc.card_id = c.id
                   )
                   AND c.active AND c.rarity = 'secrete'
               ) THEN
                v_izuku_rate := CASE
                    WHEN _pack = 'zenkai' THEN 0.00002
                    ELSE 0.00001
                END;
            END IF;

            IF _pack IN ('shonen','protagoniste','zenkai')
               AND EXISTS (
                   SELECT 1 FROM public.cards c
                   WHERE c.id = 'bakugo-secret'
                   AND NOT (c.id = ANY(v_batch_used))
                   AND NOT EXISTS (
                       SELECT 1 FROM public.user_cards uc
                       WHERE uc.user_id = auth.uid()
                         AND uc.card_id = c.id
                   )
                   AND c.active AND c.rarity = 'secrete'
               ) THEN
                v_bakugo_rate := CASE
                    WHEN _pack = 'zenkai' THEN 0.00002
                    ELSE 0.00001
                END;
            END IF;

            IF _pack IN ('shonen','protagoniste','zenkai')
               AND EXISTS (
                   SELECT 1 FROM public.cards c
                   WHERE c.id = 'vegetto-secret'
                   AND NOT (c.id = ANY(v_batch_used))
                   AND NOT EXISTS (
                       SELECT 1 FROM public.user_cards uc
                       WHERE uc.user_id = auth.uid()
                         AND uc.card_id = c.id
                   )
                   AND c.active AND c.rarity = 'secrete'
               ) THEN
                v_vegetto_rate := CASE
                    WHEN _pack = 'zenkai' THEN 0.00002
                    ELSE 0.00001
                END;
            END IF;

            IF v_sukuna_rate + v_luffy_rate + v_izuku_rate + v_bakugo_rate + v_vegetto_rate > 0 THEN
                SELECT ARRAY(
                    SELECT j
                    FROM generate_series(1,5) AS g(j)
                    JOIN public.cards c
                    ON c.id = v_pack_used[j]
                    WHERE c.rarity IN (
                        'commune','non_commune','rare'
                    )
                    AND NOT c.is_custom_transcendance
                )
                INTO v_secret_candidates;

                IF cardinality(v_secret_candidates) > 0
                   AND NOT EXISTS (
                       SELECT 1 FROM public.cards c
                       WHERE c.id = ANY(v_pack_used)
                       AND c.rarity = 'secrete'
                   ) THEN

                    FOR v_secret_roll IN 1..5 LOOP
                        v_secret_random := random();
                        v_secret_id := NULL;

                        IF v_secret_random < v_sukuna_rate THEN
                            v_secret_id := 'sukuna-secret';
                        ELSIF v_secret_random <
                              v_sukuna_rate + v_luffy_rate THEN
                            v_secret_id := 'luffy-secret';
                        ELSIF v_secret_random <
                              v_sukuna_rate + v_luffy_rate + v_izuku_rate THEN
                            v_secret_id := 'izuku-secret';
                        ELSIF v_secret_random <
                              v_sukuna_rate + v_luffy_rate + v_izuku_rate + v_bakugo_rate THEN
                            v_secret_id := 'bakugo-secret';
                        ELSIF v_secret_random <
                              v_sukuna_rate + v_luffy_rate + v_izuku_rate + v_bakugo_rate + v_vegetto_rate THEN
                            v_secret_id := 'vegetto-secret';
                        END IF;

                        IF v_secret_id IS NOT NULL THEN
                            v_secret_slot :=
                                v_secret_candidates[
                                    1 + floor(
                                        random() *
                                        cardinality(v_secret_candidates)
                                    )::integer
                                ];

                            v_pack_used[v_secret_slot] :=
                                v_secret_id;

                            v_batch_used[
                                (b-1)*5+v_secret_slot
                            ] := v_secret_id;

                            EXIT;
                        END IF;
                    END LOOP;
                END IF;
            END IF;
        END IF;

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
$function$

;

DO $verify$
BEGIN
    IF md5(replace(pg_get_functiondef('public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM '9bfd204c0fd7fc205c146347aa5d6112' THEN
        RAISE EXCEPTION 'RPC boosters modifie';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM 'f54efc1476db6e53283a83e3c9025ed7' THEN
        RAISE EXCEPTION 'Definition Vegetto non conforme';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.cards WHERE id='vegetto-secret' AND rarity='secrete' AND NOT active AND cardinality(pack_ids)=0 AND cardinality(draw_packs)=0 AND NOT is_transcendance AND NOT is_custom_transcendance) THEN
        RAISE EXCEPTION 'Carte inactive non conforme';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_index WHERE indexrelid='public.user_cards_vegetto_unique_owner'::regclass AND indisunique AND indisvalid) THEN
        RAISE EXCEPTION 'Index Vegetto non valide';
    END IF;
    IF has_function_privilege('authenticated','zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)','EXECUTE') OR has_function_privilege('anon','zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)','EXECUTE') THEN
        RAISE EXCEPTION 'Permissions du moteur prive non conformes';
    END IF;
END;
$verify$;

COMMIT;
SELECT id, active, rarity FROM public.cards WHERE id='vegetto-secret';
