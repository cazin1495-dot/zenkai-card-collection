-- Zenkai Beta 2 : garantie Mythique des Boosters Divins.
-- Base: export pg_get_functiondef de production du 2026-12-07.
-- Controle des cinq corps: CR et espaces externes normalises uniquement.
-- Aucune modification des donnees joueurs.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';

DO $guard$
BEGIN
    IF (SELECT pg_catalog.md5(pg_catalog.btrim(pg_catalog.replace(prosrc, chr(13), ''), E' \n\t'))
        FROM pg_catalog.pg_proc WHERE oid = pg_catalog.to_regprocedure('zenkai_private.draw_pack_cards(text,integer,integer,text,text,double precision[])'))
        IS DISTINCT FROM '23883ca947c04e243a5838df3eae2187' THEN
        RAISE EXCEPTION 'Definition de production differente : draw_pack_cards';
    END IF;

    IF (SELECT pg_catalog.md5(pg_catalog.btrim(pg_catalog.replace(prosrc, chr(13), ''), E' \n\t'))
        FROM pg_catalog.pg_proc WHERE oid = pg_catalog.to_regprocedure('public.open_boosters(text,integer,uuid,text,boolean)'))
        IS DISTINCT FROM 'e8889610c9a4f704098be3ff096d87ae' THEN
        RAISE EXCEPTION 'Definition de production differente : open_boosters';
    END IF;

    IF (SELECT pg_catalog.md5(pg_catalog.btrim(pg_catalog.replace(prosrc, chr(13), ''), E' \n\t'))
        FROM pg_catalog.pg_proc WHERE oid = pg_catalog.to_regprocedure('public.redeem_reward_seal(text,uuid)'))
        IS DISTINCT FROM '80f5ce9f1f5946157460b0ad5c677f6f' THEN
        RAISE EXCEPTION 'Definition de production differente : redeem_reward_seal';
    END IF;

    IF (SELECT pg_catalog.md5(pg_catalog.btrim(pg_catalog.replace(prosrc, chr(13), ''), E' \n\t'))
        FROM pg_catalog.pg_proc WHERE oid = pg_catalog.to_regprocedure('zenkai_private.roll_rarity(double precision,text,text)'))
        IS DISTINCT FROM '46602059bd406543479a6e6601b92378' THEN
        RAISE EXCEPTION 'Definition de production differente : roll_rarity';
    END IF;

    IF (SELECT pg_catalog.md5(pg_catalog.btrim(pg_catalog.replace(prosrc, chr(13), ''), E' \n\t'))
        FROM pg_catalog.pg_proc WHERE oid = pg_catalog.to_regprocedure('zenkai_private.pack_candidates(text,public.card_rarity,text[])'))
        IS DISTINCT FROM 'a061680052658131514f69ea52492839' THEN
        RAISE EXCEPTION 'Definition de production differente : pack_candidates';
    END IF;
    RAISE NOTICE 'OK - Cinq fonctions de production verifiees';
END;
$guard$;

CREATE OR REPLACE FUNCTION zenkai_private.draw_pack_cards(_pack text, _count integer, _pity integer DEFAULT 0, _divine text DEFAULT NULL::text, _guaranteed text DEFAULT NULL::text, _rolls double precision[] DEFAULT NULL::double precision[])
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
                v_pool := zenkai_private.pack_candidates(
                    _pack, v_rarity, v_batch_used
                );

                IF cardinality(v_pool) = 0 THEN
                    v_pool := zenkai_private.pack_candidates(
                        _pack, 'mythique', v_pack_used
                    );
                END IF;
            ELSE
                v_pool := zenkai_private.pack_candidates(
                    _pack, v_rarity, v_pack_used
                );

                IF cardinality(v_pool) = 0 THEN
                    v_pool := zenkai_private.pack_candidates(
                        _pack, 'commune', v_pack_used
                    );
                END IF;
            END IF;

            IF cardinality(v_pool) = 0 THEN
                v_pool := zenkai_private.pack_candidates(
                    _pack, NULL, v_pack_used
                );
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
                    v_pool := zenkai_private.pack_candidates(
                        _pack, v_min, v_pack_used
                    );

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
                    v_pool := zenkai_private.pack_candidates(
                        _pack, v_min, v_pack_used
                    );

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
                v_pool := zenkai_private.pack_candidates(
                    _pack, 'mythique', v_pack_used
                );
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

-- Deterministic engine-only tests. No profile, inventory or card writes.
DO $tests$
DECLARE
    v_divine text;
    v_count integer;
    v_bad integer;
    v_n integer;
    v_last public.card_rarity;
    v_pity integer;
    v_trans boolean;
BEGIN
    FOREACH v_divine IN ARRAY ARRAY['divin_1','divin_2','divin_3','divin_ultime']
    LOOP
        FOREACH v_count IN ARRAY ARRAY[1,5,10]
        LOOP
            WITH d AS MATERIALIZED (
                SELECT * FROM zenkai_private.draw_pack_cards(
                    'shonen', v_count, 0, v_divine, NULL,
                    array_fill(0::double precision, ARRAY[v_count * 5])
                )
            ), per_booster AS (
                SELECT d.booster_index,
                       count(*) AS n,
                       count(DISTINCT d.card_id) AS distinct_n,
                       count(*) FILTER (WHERE c.rarity = 'mythique'
                           AND NOT d.custom_transcendance) AS mythics,
                       max(d.pity_after) AS pity
                FROM d JOIN public.cards c ON c.id = d.card_id
                GROUP BY d.booster_index
            )
            SELECT count(*), count(*) FILTER (
                WHERE n <> 5 OR distinct_n <> 5 OR mythics <> 1
                      OR pity IS DISTINCT FROM 0
            ) INTO v_n, v_bad FROM per_booster;

            IF v_n <> v_count OR v_bad <> 0 THEN
                RAISE EXCEPTION 'Garantie divine incorrecte : % x%', v_divine, v_count;
            END IF;
        END LOOP;

        WITH d AS MATERIALIZED (
            SELECT * FROM zenkai_private.draw_pack_cards(
                'shonen', 1, 0, v_divine, NULL,
                ARRAY[0,0,0,0,99.99]::double precision[]
            )
        )
        SELECT count(*) FILTER (WHERE c.rarity = 'mythique' AND NOT d.custom_transcendance),
               bool_or(d.custom_transcendance) FILTER (WHERE d.card_index = 5),
               max(d.pity_after)
        INTO v_n, v_trans, v_pity
        FROM d JOIN public.cards c ON c.id = d.card_id;

        IF v_n <> 1 OR v_trans IS DISTINCT FROM true OR v_pity IS DISTINCT FROM 0 THEN
            RAISE EXCEPTION 'Transcendance finale ou garantie perdue : %', v_divine;
        END IF;
        RAISE NOTICE 'OK - % x1/x5/x10, Mythique et Transcendance preservees', v_divine;
    END LOOP;

    IF cardinality(zenkai_private.pack_candidates(
        'shonen', 'transcendance', ARRAY[]::text[]
    )) >= 5 THEN
        SELECT count(*) FILTER (WHERE d.custom_transcendance), max(d.pity_after)
        INTO v_n, v_pity
        FROM zenkai_private.draw_pack_cards(
            'shonen', 1, 0, 'divin_ultime', NULL,
            array_fill(99.99::double precision, ARRAY[5])
        ) d;
        IF v_n <> 5 OR v_pity IS DISTINCT FROM 1 THEN
            RAISE EXCEPTION 'Cinq Transcendances non preservees';
        END IF;
        RAISE NOTICE 'OK - Cinq Transcendances preservees';
    ELSE
        RAISE NOTICE 'Cas cinq Transcendances non testable : catalogue insuffisant';
    END IF;

    SELECT c.rarity, d.pity_after INTO STRICT v_last, v_pity
    FROM zenkai_private.draw_pack_cards(
        'shonen', 1, 249, NULL, NULL,
        array_fill(0::double precision, ARRAY[5])
    ) d JOIN public.cards c ON c.id = d.card_id
    WHERE d.card_index = 5;
    IF v_last <> 'mythique' OR v_pity <> 0 THEN
        RAISE EXCEPTION 'Pity classique modifie';
    END IF;

    SELECT c.rarity, d.pity_after INTO STRICT v_last, v_pity
    FROM zenkai_private.draw_pack_cards(
        'shonen', 1, 0, NULL, NULL,
        array_fill(0::double precision, ARRAY[5])
    ) d JOIN public.cards c ON c.id = d.card_id
    WHERE d.card_index = 5;
    IF v_last <> 'commune' OR v_pity <> 1 THEN
        RAISE EXCEPTION 'Tirage classique modifie';
    END IF;

    IF has_function_privilege('authenticated',
        'zenkai_private.draw_pack_cards(text,integer,integer,text,text,double precision[])', 'EXECUTE')
    OR has_function_privilege('anon',
        'zenkai_private.draw_pack_cards(text,integer,integer,text,text,double precision[])', 'EXECUTE') THEN
        RAISE EXCEPTION 'Moteur accessible aux joueurs';
    END IF;
    RAISE NOTICE 'OK - Pity classique et permissions';
END;
$tests$;

DO $extra$
DECLARE
    r public.card_rarity;
BEGIN
    FOREACH r IN ARRAY ARRAY['commune','non_commune','rare','epique','mythique']::public.card_rarity[] LOOP
        IF cardinality(zenkai_private.pack_candidates('shonen', r, ARRAY[]::text[])) < 1 THEN
            RAISE EXCEPTION 'Catalogue insuffisant pour le Sceau Mythique : %', r;
        END IF;
    END LOOP;
    IF zenkai_private.roll_rarity(99.9, 'shonen', 'divin_1') <> 'transcendance'
       OR zenkai_private.roll_rarity(99.8, 'shonen', 'divin_2') <> 'transcendance'
       OR zenkai_private.roll_rarity(99.5, 'shonen', 'divin_3') <> 'transcendance'
       OR zenkai_private.roll_rarity(99, 'shonen', 'divin_ultime') <> 'transcendance' THEN
        RAISE EXCEPTION 'Seuils divins incorrects';
    END IF;
    RAISE NOTICE 'OK - Catalogue Sceau Mythique et seuils divins';
END;
$extra$;

COMMIT;
