-- 189 : Light Yagami V8, installation INACTIVE uniquement.
-- V2 : definition complete verifiee par MD5, six modifications ciblees.
-- Ne pas reexecuter. Aucune activation, attribution, modification de profil ou stock.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';
LOCK TABLE public.cards IN SHARE ROW EXCLUSIVE MODE;
DO $install$
DECLARE
    x record;
    sig constant regprocedure := 'zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure;
    historical constant text[] := ARRAY['sukuna-secret','luffy-secret','izuku-secret','bakugo-secret','vegetto-secret','levi-secret','gohan-secret'];
    before_catalog jsonb;
    before_privileges jsonb;
    after_privileges jsonb;
    pack text;
    ghost text[];
    engine_def text;
BEGIN
    IF current_user <> 'postgres' THEN RAISE EXCEPTION 'Role postgres requis'; END IF;
    FOR x IN SELECT * FROM (VALUES
        ('public.open_boosters(text,integer,uuid,text,boolean)','6fc52b2b1aac316ba06fd900c9124d42'),
        ('public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)','76d76cfc7c03412b43f16a74094d5a7a'),
        ('public.redeem_secret_seal(uuid)','756891f0db09b99fc77f74e8d3ea4821'),
        ('zenkai_private.assert_trade_special_balance(uuid[],uuid[],bigint,bigint)','7a0f01f5d4cc2aa10a529e401fd0c4a5'),
        ('zenkai_private.draw_ghost_pack_cards(text[])','de41ffed2c7ef7773b166a0f71121f70'),
        ('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)','f576f87e569bf5ffd55954c55ddd1d34'),
        ('zenkai_private.ghost_pack_roll()','76f002c02766742a1db9d1cbfab24c05'),
        ('zenkai_private.ghost_pack_roll_for_request(uuid,uuid)','78e0581613f5a01691af0dc0e7eea00e'),
        ('zenkai_private.market_listing_card_form(cards,user_cards)','7dac8513f37ad651b1390433b8cc691a'),
        ('zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)','3daf57abf150db12f9626e35643650da'),
        ('zenkai_private.pack_candidates(text,card_rarity,text[])','1c8b7fab4675ba833b4529e1d96e2d62'),
        ('zenkai_private.protect_secret_ownership()','d9c26a3a2e0067d1431dc055989b3032'),
        ('zenkai_private.record_discovery(uuid,text)','461438ea9b52fb9b29a248c170cd7f52'),
        ('zenkai_private.recycle_candidates(uuid)','64c562d5800d14ff9c4a7fd60dd2be80'),
        ('zenkai_private.secret_after_opening()','0d4414215ba24328a2407eee277b1542'),
        ('zenkai_private.trade_copy_allowed(user_cards,cards)','5d28285e3c0586d0840bb610014d64fe'),
        ('zenkai_private.award_xp(uuid,bigint)','837680c116b0cb2fcfc538bb1a088e7d')
    ) AS t(sig,expected) LOOP
        IF md5(replace(pg_get_functiondef(to_regprocedure(x.sig)),chr(13),'')) IS DISTINCT FROM x.expected THEN
            RAISE EXCEPTION 'Empreinte changee : %',x.sig;
        END IF;
    END LOOP;
    IF EXISTS (SELECT 1 FROM public.cards WHERE id='light-secret' OR sort_order=1000006)
       OR to_regclass('public.user_cards_light_unique_owner') IS NOT NULL
       OR (SELECT count(*) FROM public.cards WHERE rarity='secrete')<>7
       OR (SELECT count(*) FROM public.cards WHERE active AND rarity='secrete' AND id IN ('sukuna-secret','luffy-secret','izuku-secret','bakugo-secret','vegetto-secret','levi-secret','gohan-secret'))<>7 THEN
        RAISE EXCEPTION 'Catalogue initial inattendu';
    END IF;
    IF (SELECT count(*) FROM pg_index i WHERE i.indexrelid IN ('public.user_cards_secret_unique_owner'::regclass,'public.user_cards_bakugo_unique_owner'::regclass,'public.user_cards_vegetto_unique_owner'::regclass,'public.user_cards_levi_unique_owner'::regclass,'public.user_cards_gohan_unique_owner'::regclass)
        AND i.indrelid='public.user_cards'::regclass AND i.indisunique AND i.indisvalid AND i.indisready)<>5 THEN
        RAISE EXCEPTION 'Index historiques invalides'; END IF;
    IF EXISTS (SELECT 1 FROM public.user_cards uc JOIN public.cards c ON c.id=uc.card_id
        WHERE c.rarity='secrete' GROUP BY uc.user_id,uc.card_id HAVING count(*)>1) THEN
        RAISE EXCEPTION 'Doublons historiques'; END IF;
    SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) INTO before_catalog FROM public.cards c WHERE c.rarity='secrete';
    SELECT jsonb_build_object('owner',proowner,'acl',proacl,'security_definer',prosecdef,'config',proconfig,'volatility',provolatile)
        INTO STRICT before_privileges FROM pg_proc WHERE oid=sig;
    IF has_function_privilege('authenticated',sig,'EXECUTE') OR has_function_privilege('anon',sig,'EXECUTE') OR has_function_privilege('service_role',sig,'EXECUTE') THEN
        RAISE EXCEPTION 'Moteur prive expose'; END IF;
INSERT INTO public.cards
(id,name,title,rarity,description,sort_order,series,image_url,voice_audio_url,subtitle_text,active,popularity,pack_ids,draw_packs,is_transcendance,is_custom_transcendance)
VALUES ('light-secret','Light Yagami','Kira','secrete','Carte secrète de Light Yagami.',1000006,'Death Note','/secrets/light/card-static.png','/secrets/light/voice.m4a',NULL,false,0,ARRAY[]::text[],ARRAY[]::text[],false,false);
CREATE UNIQUE INDEX user_cards_light_unique_owner ON public.user_cards(user_id,card_id) WHERE card_id='light-secret';
    -- Definition complete reconstruite depuis le moteur Gohan authentifie.
    -- Normalisation CRLF et restauration des espaces historiques pour le MD5.
    engine_def := replace(replace($light_engine$CREATE OR REPLACE FUNCTION zenkai_private.draw_pack_cards_with_secret(_pack text, _count integer, _pity integer, _divine text, _guaranteed text, _rolls double precision[], _allow_secret boolean)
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
    v_levi_rate double precision;
    v_gohan_rate double precision;
    v_light_rate double precision;
    v_light_active boolean;
    v_gohan_active boolean;
    v_levi_active boolean;
    v_secret_scale double precision;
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
            v_levi_rate := 0;
            v_gohan_rate := 0;
            v_light_rate := 0;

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

__ZENKAI_KEEP_12_SPACES__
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

            -- Levi : conserver le plafond historique de chaque pack.
            -- Les cinq anciennes probabilites restent identiques tant que Levi est inactif.
            SELECT EXISTS (SELECT 1 FROM public.cards c
                WHERE c.id='levi-secret' AND c.active AND c.rarity='secrete'
                  AND NOT c.is_transcendance AND NOT c.is_custom_transcendance)
            INTO v_levi_active;
            v_secret_scale := 1;
            IF v_levi_active AND _pack IN ('shonen','protagoniste','zenkai') THEN
                v_secret_scale := CASE WHEN _pack='protagoniste'
                    THEN 4.0::double precision / 5.0
                    ELSE 5.0::double precision / 6.0 END;
                IF NOT ('levi-secret'=ANY(v_batch_used))
                   AND NOT EXISTS (SELECT 1 FROM public.user_cards uc
                       WHERE uc.user_id=auth.uid() AND uc.card_id='levi-secret') THEN
                    v_levi_rate := CASE WHEN _pack='zenkai' THEN 0.00002 ELSE 0.00001 END;
                END IF;
            END IF;
            -- Gohan : meme plafond historique, sans redistribution des cartes possedees.
            SELECT EXISTS (SELECT 1 FROM public.cards c
                WHERE c.id='gohan-secret' AND c.active AND c.rarity='secrete'
                  AND NOT c.is_transcendance AND NOT c.is_custom_transcendance)
            INTO v_gohan_active;
            IF v_gohan_active AND _pack IN ('shonen','protagoniste','zenkai') THEN
                v_secret_scale := CASE WHEN _pack='protagoniste'
                    THEN 4.0::double precision / (5 + CASE WHEN v_levi_active THEN 1 ELSE 0 END)
                    ELSE 5.0::double precision / (6 + CASE WHEN v_levi_active THEN 1 ELSE 0 END) END;
                IF NOT ('gohan-secret'=ANY(v_batch_used))
                   AND NOT EXISTS (SELECT 1 FROM public.user_cards uc
                       WHERE uc.user_id=auth.uid() AND uc.card_id='gohan-secret') THEN
                    v_gohan_rate := CASE WHEN _pack='zenkai' THEN 0.00002 ELSE 0.00001 END;
                END IF;
            END IF;
            -- Light : partage des plafonds historiques, sans redistribution.
            SELECT EXISTS (SELECT 1 FROM public.cards c
                WHERE c.id='light-secret' AND c.active AND c.rarity='secrete'
                  AND NOT c.is_transcendance AND NOT c.is_custom_transcendance)
            INTO v_light_active;
            IF v_light_active AND _pack IN ('shonen','antagoniste','zenkai') THEN
                v_secret_scale := CASE WHEN _pack='antagoniste' THEN 0.5::double precision
                    ELSE 5.0::double precision / (6 + CASE WHEN v_levi_active THEN 1 ELSE 0 END + CASE WHEN v_gohan_active THEN 1 ELSE 0 END) END;
                IF NOT ('light-secret'=ANY(v_batch_used))
                   AND NOT EXISTS (SELECT 1 FROM public.user_cards uc
                       WHERE uc.user_id=auth.uid() AND uc.card_id='light-secret') THEN
                    v_light_rate := CASE WHEN _pack='zenkai' THEN 0.00002 ELSE 0.00001 END;
                END IF;
            END IF;
            v_sukuna_rate := v_sukuna_rate * v_secret_scale;
            v_luffy_rate := v_luffy_rate * v_secret_scale;
            v_izuku_rate := v_izuku_rate * v_secret_scale;
            v_bakugo_rate := v_bakugo_rate * v_secret_scale;
            v_vegetto_rate := v_vegetto_rate * v_secret_scale;
            v_levi_rate := v_levi_rate * v_secret_scale;
            v_gohan_rate := v_gohan_rate * v_secret_scale;
            v_light_rate := v_light_rate * v_secret_scale;

            IF v_sukuna_rate + v_luffy_rate + v_izuku_rate + v_bakugo_rate + v_vegetto_rate + v_levi_rate + v_gohan_rate + v_light_rate > 0 THEN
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
                        ELSIF v_secret_random <
                              v_sukuna_rate + v_luffy_rate + v_izuku_rate + v_bakugo_rate + v_vegetto_rate + v_levi_rate THEN
                            v_secret_id := 'levi-secret';
                        ELSIF v_secret_random <
                              v_sukuna_rate + v_luffy_rate + v_izuku_rate + v_bakugo_rate + v_vegetto_rate + v_levi_rate + v_gohan_rate THEN
                            v_secret_id := 'gohan-secret';
                        ELSIF v_secret_random <
                              v_sukuna_rate + v_luffy_rate + v_izuku_rate + v_bakugo_rate + v_vegetto_rate + v_levi_rate + v_gohan_rate + v_light_rate THEN
                            v_secret_id := 'light-secret';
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
$light_engine$,chr(13),''),'__ZENKAI_KEEP_12_SPACES__',repeat(' ',12));
    IF md5(engine_def) IS DISTINCT FROM '510ab33fbabc4fb4579a3fd440038a15' THEN
        RAISE EXCEPTION 'Empreinte du nouveau moteur inattendue';
    END IF;
    EXECUTE engine_def;

    FOR x IN SELECT * FROM (VALUES
        ('public.open_boosters(text,integer,uuid,text,boolean)','6fc52b2b1aac316ba06fd900c9124d42'),
        ('public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)','76d76cfc7c03412b43f16a74094d5a7a'),
        ('public.redeem_secret_seal(uuid)','756891f0db09b99fc77f74e8d3ea4821'),
        ('zenkai_private.assert_trade_special_balance(uuid[],uuid[],bigint,bigint)','7a0f01f5d4cc2aa10a529e401fd0c4a5'),
        ('zenkai_private.draw_ghost_pack_cards(text[])','de41ffed2c7ef7773b166a0f71121f70'),
        ('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)','510ab33fbabc4fb4579a3fd440038a15'),
        ('zenkai_private.ghost_pack_roll()','76f002c02766742a1db9d1cbfab24c05'),
        ('zenkai_private.ghost_pack_roll_for_request(uuid,uuid)','78e0581613f5a01691af0dc0e7eea00e'),
        ('zenkai_private.market_listing_card_form(cards,user_cards)','7dac8513f37ad651b1390433b8cc691a'),
        ('zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)','3daf57abf150db12f9626e35643650da'),
        ('zenkai_private.pack_candidates(text,card_rarity,text[])','1c8b7fab4675ba833b4529e1d96e2d62'),
        ('zenkai_private.protect_secret_ownership()','d9c26a3a2e0067d1431dc055989b3032'),
        ('zenkai_private.record_discovery(uuid,text)','461438ea9b52fb9b29a248c170cd7f52'),
        ('zenkai_private.recycle_candidates(uuid)','64c562d5800d14ff9c4a7fd60dd2be80'),
        ('zenkai_private.secret_after_opening()','0d4414215ba24328a2407eee277b1542'),
        ('zenkai_private.trade_copy_allowed(user_cards,cards)','5d28285e3c0586d0840bb610014d64fe'),
        ('zenkai_private.award_xp(uuid,bigint)','837680c116b0cb2fcfc538bb1a088e7d')
    ) AS t(sig,expected) LOOP
        IF md5(replace(pg_get_functiondef(to_regprocedure(x.sig)),chr(13),'')) IS DISTINCT FROM x.expected THEN
            RAISE EXCEPTION 'Empreinte changee : %',x.sig;
        END IF;
    END LOOP;

    SELECT jsonb_build_object('owner',proowner,'acl',proacl,'security_definer',prosecdef,'config',proconfig,'volatility',provolatile)
        INTO STRICT after_privileges FROM pg_proc WHERE oid=sig;
    IF before_privileges IS DISTINCT FROM after_privileges
        OR has_function_privilege('authenticated',sig,'EXECUTE') OR has_function_privilege('anon',sig,'EXECUTE') OR has_function_privilege('service_role',sig,'EXECUTE')
        OR position('zenkai.gohan_sim' IN pg_get_functiondef(sig))>0 OR position('zenkai.light_sim' IN pg_get_functiondef(sig))>0 THEN RAISE EXCEPTION 'Permissions ou moteur incorrects'; END IF;
    IF (SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM public.cards c WHERE c.rarity='secrete' AND c.id<>'light-secret') IS DISTINCT FROM before_catalog THEN
        RAISE EXCEPTION 'Anciennes secretes modifiees'; END IF;
    IF (SELECT count(*) FROM public.cards WHERE rarity='secrete')<>8
       OR (SELECT count(*) FROM public.cards WHERE rarity='secrete' AND active)<>7
       OR NOT EXISTS (SELECT 1 FROM public.cards WHERE id='light-secret' AND NOT active AND rarity='secrete'
          AND sort_order=1000006 AND series='Death Note' AND name='Light Yagami'
          AND image_url='/secrets/light/card-static.png' AND voice_audio_url='/secrets/light/voice.m4a'
          AND cardinality(pack_ids)=0 AND cardinality(draw_packs)=0 AND NOT is_transcendance AND NOT is_custom_transcendance)
       OR EXISTS (SELECT 1 FROM public.user_cards WHERE card_id='light-secret') THEN RAISE EXCEPTION 'Etat Light incorrect'; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid='public.user_cards_light_unique_owner'::regclass
       AND i.indrelid='public.user_cards'::regclass AND i.indisvalid AND i.indisready AND i.indisunique
       AND pg_get_indexdef(i.indexrelid) LIKE '%(user_id, card_id)%'
       AND pg_get_expr(i.indpred,i.indrelid) IN ('(card_id = ''light-secret''::text)','card_id = ''light-secret''::text')) THEN
       RAISE EXCEPTION 'Index Light incorrect'; END IF;
    FOREACH pack IN ARRAY ARRAY['shonen','zenkai','protagoniste','antagoniste','seinen','shojo','sport','duo'] LOOP
        IF 'light-secret'=ANY(zenkai_private.pack_candidates(pack,NULL,ARRAY[]::text[]))
           OR 'light-secret'=ANY(zenkai_private.pack_candidates(pack,'secrete',ARRAY[]::text[])) THEN
            RAISE EXCEPTION 'Light dans pool normal : %',pack;
        END IF;
    END LOOP;
    ghost:=zenkai_private.draw_ghost_pack_cards(historical);
    IF cardinality(ghost) IS DISTINCT FROM 5 OR 'light-secret'=ANY(ghost)
       OR (SELECT count(*) FROM unnest(ghost) AS ghost_card(id) JOIN public.cards c ON c.id=ghost_card.id WHERE c.rarity='transcendance')<>2 THEN
       RAISE EXCEPTION 'Ghost Pack inactif incorrect'; END IF;
    SET CONSTRAINTS ALL IMMEDIATE;
END;
$install$;
COMMIT;
SELECT jsonb_pretty(jsonb_build_object(
    'installation_ok',c.active IS FALSE AND c.rarity='secrete' AND (SELECT count(*) FROM public.cards WHERE rarity='secrete' AND active)=7,
    'light_id',c.id,'light_actif',c.active,'rarete',c.rarity,'sort_order',c.sort_order,
    'secretes_totales',(SELECT count(*) FROM public.cards WHERE rarity='secrete'),
    'secretes_actives',(SELECT count(*) FROM public.cards WHERE rarity='secrete' AND active),
    'exemplaires_light',(SELECT count(*) FROM public.user_cards WHERE card_id='light-secret'),
    'index_anti_doublon',EXISTS(SELECT 1 FROM pg_index i WHERE i.indexrelid=to_regclass('public.user_cards_light_unique_owner') AND i.indisunique AND i.indisvalid AND i.indisready),
    'hash_moteur',md5(replace(pg_get_functiondef('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure),chr(13),'')),
    'hash_sceau_secret',md5(replace(pg_get_functiondef('public.redeem_secret_seal(uuid)'::regprocedure),chr(13),'')),
    'hash_ghost_roll',md5(replace(pg_get_functiondef('zenkai_private.ghost_pack_roll()'::regprocedure),chr(13),'')),
    'hash_ghost_selecteur',md5(replace(pg_get_functiondef('zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure),chr(13),''))
)) AS installation_light_inactif FROM public.cards c WHERE c.id='light-secret';
