BEGIN;

DO $$
BEGIN
    IF to_regprocedure(
        'zenkai_private.refresh_booster_stock(uuid,timestamptz)'
    ) IS NULL THEN
        RAISE EXCEPTION 'Script 007 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

-- Conversion du nombre aleatoire en rarete.
CREATE FUNCTION zenkai_private.roll_rarity(
    _roll double precision,
    _pack text,
    _divine text DEFAULT NULL
)
RETURNS public.card_rarity
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
    t double precision;
BEGIN
    IF _roll IS NULL OR _roll < 0 OR _roll >= 100 THEN
        RAISE EXCEPTION 'Tirage invalide';
    END IF;

    IF _pack IS NULL OR _pack NOT IN (
        'shonen', 'seinen', 'shojo', 'sport',
        'protagoniste', 'antagoniste', 'zenkai', 'duo'
    ) THEN
        RAISE EXCEPTION 'Pack invalide';
    END IF;

    IF _divine IS NOT NULL AND _divine NOT IN (
        'divin_1', 'divin_2', 'divin_3', 'divin_ultime'
    ) THEN
        RAISE EXCEPTION 'Booster divin invalide';
    END IF;

    IF _divine IS NOT NULL AND _pack <> 'duo' THEN
        t := CASE _divine
            WHEN 'divin_1' THEN 0.1
            WHEN 'divin_2' THEN 0.2
            WHEN 'divin_3' THEN 0.5
            WHEN 'divin_ultime' THEN 1
        END;

        IF _roll >= 100 - t THEN RETURN 'transcendance'; END IF;
        IF _roll >= 99.65 - t THEN RETURN 'mythique'; END IF;
        IF _roll >= 98.05 - t THEN RETURN 'legendaire'; END IF;
        IF _roll >= 93.05 - t THEN RETURN 'epique'; END IF;
        IF _roll >= 75.55 - t THEN RETURN 'rare'; END IF;
        IF _roll >= 44.05 - t THEN RETURN 'non_commune'; END IF;
        RETURN 'commune';
    END IF;

    IF _pack IN ('zenkai', 'duo') THEN
        IF _roll < 30 THEN RETURN 'commune'; END IF;
        IF _roll < 62 THEN RETURN 'non_commune'; END IF;
        IF _roll < 86 THEN RETURN 'rare'; END IF;
        IF _roll < 96 THEN RETURN 'epique'; END IF;
        IF _roll < 99.2 THEN RETURN 'legendaire'; END IF;
        IF _roll < 99.9 THEN RETURN 'mythique'; END IF;

        IF _pack = 'duo' THEN RETURN 'duo'; END IF;
        RETURN 'transcendance';
    END IF;

    IF _roll < 44.03 THEN RETURN 'commune'; END IF;
    IF _roll < 75.53 THEN RETURN 'non_commune'; END IF;
    IF _roll < 93.03 THEN RETURN 'rare'; END IF;
    IF _roll < 98.03 THEN RETURN 'epique'; END IF;
    IF _roll < 99.63 THEN RETURN 'legendaire'; END IF;
    IF _roll < 99.98 THEN RETURN 'mythique'; END IF;

    RETURN 'transcendance';
END;
$$;

-- Selection des cartes autorisees dans un pack.
CREATE FUNCTION zenkai_private.pack_candidates(
    _pack text,
    _rarity public.card_rarity,
    _excluded text[]
)
RETURNS text[]
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT COALESCE(
        array_agg(c.id ORDER BY c.id),
        ARRAY[]::text[]
    )
    FROM public.cards c
    WHERE c.active
      AND _pack = ANY(c.draw_packs)
      AND lower(c.id) NOT LIKE 'noel-%'
      AND NOT (c.id = ANY(_excluded))
      AND (
          (
              _rarity = 'transcendance'
              AND c.is_custom_transcendance
          )
          OR (
              NOT c.is_transcendance
              AND NOT c.is_custom_transcendance
              AND c.rarity <> 'transcendance'
              AND (c.rarity <> 'duo' OR _pack = 'duo')
              AND (
                  c.rarity = _rarity
                  OR (_rarity IS NULL AND c.rarity <> 'duo')
              )
          )
      );
$$;

-- Moteur prive, sans attribution de cartes ni modification du stock.
CREATE FUNCTION zenkai_private.draw_pack_cards(
    _pack text,
    _count integer,
    _pity integer DEFAULT 0,
    _divine text DEFAULT NULL,
    _guaranteed text DEFAULT NULL,
    _rolls double precision[] DEFAULT NULL
)
RETURNS TABLE (
    booster_index integer,
    card_index integer,
    card_id text,
    custom_transcendance boolean,
    pity_after integer
)
LANGUAGE plpgsql
SET search_path = ''
AS $$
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

            IF i = 5 THEN
                v_pity := CASE
                    WHEN v_mythic THEN 0
                    ELSE least(250, v_pity + 1)
                END;
            END IF;

            v_pack_used := array_append(v_pack_used, v_selected);
            v_batch_used := array_append(v_batch_used, v_selected);

            booster_index := b;
            card_index := i;
            card_id := v_selected;
            pity_after := CASE WHEN i = 5 THEN v_pity END;

            RETURN NEXT;
        END LOOP;
    END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.roll_rarity(double precision,text,text),
    zenkai_private.pack_candidates(text,public.card_rarity,text[]),
    zenkai_private.draw_pack_cards(
        text,integer,integer,text,text,double precision[]
    )
FROM PUBLIC, anon, authenticated;

-- Tests du moteur sans aucune attribution de cartes.
DO $$
DECLARE
    p text;
    n integer;
    distinct_n integer;
    last_rarity public.card_rarity;
    final_pity integer;
BEGIN
    IF zenkai_private.roll_rarity(0, 'shonen') <> 'commune'
       OR zenkai_private.roll_rarity(44.03, 'shonen') <> 'non_commune'
       OR zenkai_private.roll_rarity(75.53, 'shonen') <> 'rare'
       OR zenkai_private.roll_rarity(93.03, 'shonen') <> 'epique'
       OR zenkai_private.roll_rarity(98.03, 'shonen') <> 'legendaire'
       OR zenkai_private.roll_rarity(99.63, 'shonen') <> 'mythique'
       OR zenkai_private.roll_rarity(99.98, 'shonen') <> 'transcendance' THEN
        RAISE EXCEPTION 'Seuils classiques incorrects';
    END IF;

    RAISE NOTICE 'OK 01 - Probabilites classiques';

    IF zenkai_private.roll_rarity(99.95, 'zenkai') <> 'transcendance'
       OR zenkai_private.roll_rarity(99.95, 'duo') <> 'duo' THEN
        RAISE EXCEPTION 'Probabilites speciales incorrectes';
    END IF;

    RAISE NOTICE 'OK 02 - Probabilites Zenkai et Duo';

    IF zenkai_private.roll_rarity(99.91, 'shonen', 'divin_1') <> 'transcendance'
       OR zenkai_private.roll_rarity(99.81, 'shonen', 'divin_2') <> 'transcendance'
       OR zenkai_private.roll_rarity(99.51, 'shonen', 'divin_3') <> 'transcendance'
       OR zenkai_private.roll_rarity(99.01, 'shonen', 'divin_ultime') <> 'transcendance' THEN
        RAISE EXCEPTION 'Probabilites divines incorrectes';
    END IF;

    RAISE NOTICE 'OK 03 - Quatre boosters Divins';

    FOREACH p IN ARRAY ARRAY[
        'shonen','seinen','shojo','sport',
        'protagoniste','antagoniste','zenkai','duo'
    ] LOOP
        SELECT count(*), count(DISTINCT d.card_id)
        INTO n, distinct_n
        FROM zenkai_private.draw_pack_cards(p, 1) d
        JOIN public.cards c ON c.id = d.card_id
        WHERE p = ANY(c.draw_packs)
          AND lower(c.id) NOT LIKE 'noel-%';

        IF n <> 5 OR distinct_n <> 5 THEN
            RAISE EXCEPTION 'Pack incorrect : %', p;
        END IF;
    END LOOP;

    RAISE NOTICE 'OK 04 - Huit packs et absence de doublons internes';

    SELECT count(*) INTO n
    FROM zenkai_private.draw_pack_cards('shonen', 5);

    IF n <> 25 THEN
        RAISE EXCEPTION 'Ouverture x5 incorrecte';
    END IF;

    RAISE NOTICE 'OK 05 - Ouverture x5';

    SELECT c.rarity INTO STRICT last_rarity
    FROM zenkai_private.draw_pack_cards(
        'shonen', 10, 0, NULL, NULL,
        array_fill(0::double precision, ARRAY[50])
    ) d
    JOIN public.cards c ON c.id = d.card_id
    WHERE d.booster_index = 10 AND d.card_index = 5;

    IF last_rarity <> 'epique' THEN
        RAISE EXCEPTION 'Garantie x10 incorrecte';
    END IF;

    RAISE NOTICE 'OK 06 - Garantie Epique x10';

    SELECT c.rarity, d.pity_after
    INTO STRICT last_rarity, final_pity
    FROM zenkai_private.draw_pack_cards(
        'shonen', 1, 249, NULL, NULL,
        array_fill(0::double precision, ARRAY[5])
    ) d
    JOIN public.cards c ON c.id = d.card_id
    WHERE d.card_index = 5;

    IF last_rarity <> 'mythique' OR final_pity <> 0 THEN
        RAISE EXCEPTION 'Garantie Mythique incorrecte';
    END IF;

    RAISE NOTICE 'OK 07 - Garantie Mythique au booster 250';

    SELECT count(*) INTO n
    FROM zenkai_private.draw_pack_cards(
        'shojo', 1, 0, NULL, NULL,
        array_fill(99.99::double precision, ARRAY[5])
    ) d
    JOIN public.cards c ON c.id = d.card_id
    WHERE c.rarity = 'mythique';

    IF n <> 5 THEN
        RAISE EXCEPTION 'Report Mythique incorrect';
    END IF;

    RAISE NOTICE 'OK 08 - Transcendance indisponible reportee';

    SELECT count(*), count(DISTINCT d.card_id)
    INTO n, distinct_n
    FROM zenkai_private.draw_pack_cards(
        'shonen', 10, 0, NULL, NULL,
        array_fill(99.99::double precision, ARRAY[50])
    ) d
    WHERE d.custom_transcendance;

    IF n <> 30 OR distinct_n <> 30 THEN
        RAISE EXCEPTION 'Transcendances incorrectes';
    END IF;

    RAISE NOTICE 'OK 09 - 30 Transcendances sans repetition';

    SELECT count(*) INTO n
    FROM zenkai_private.draw_pack_cards(
        'duo', 1, 0, NULL, NULL,
        array_fill(99.99::double precision, ARRAY[5])
    ) d
    JOIN public.cards c ON c.id = d.card_id
    WHERE c.rarity = 'duo'
      AND NOT d.custom_transcendance;

    IF n <> 5 THEN
        RAISE EXCEPTION 'Tirage Duo incorrect';
    END IF;

    RAISE NOTICE 'OK 10 - Tirages Duo';

    FOREACH p IN ARRAY ARRAY['rare','epique','legendaire']
    LOOP
        SELECT c.rarity INTO STRICT last_rarity
        FROM zenkai_private.draw_pack_cards(
            'shonen', 1, 0, NULL, p,
            array_fill(0::double precision, ARRAY[5])
        ) d
        JOIN public.cards c ON c.id = d.card_id
        WHERE d.card_index = 5;

        IF last_rarity::text <> p THEN
            RAISE EXCEPTION 'Booster garanti incorrect';
        END IF;
    END LOOP;

    RAISE NOTICE 'OK 11 - Boosters de recompense garantis';

    IF has_function_privilege(
        'authenticated',
        'zenkai_private.draw_pack_cards(text,integer,integer,text,text,double precision[])',
        'EXECUTE'
    ) OR has_function_privilege(
        'anon',
        'zenkai_private.draw_pack_cards(text,integer,integer,text,text,double precision[])',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Moteur accessible aux joueurs';
    END IF;

    RAISE NOTICE 'OK 12 - Moteur prive';

    IF (SELECT count(*) FROM public.cards) <> 6756
       OR EXISTS (SELECT 1 FROM public.user_cards) THEN
        RAISE EXCEPTION 'Donnees inattendues';
    END IF;

    RAISE NOTICE 'OK 13 - Catalogue et collections intacts';
END;
$$;

COMMIT;
