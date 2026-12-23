-- Zenkai Beta 2 : compatibilite Ghost Pack, toujours INACTIF.
-- Archive des trois definitions installees et exportees depuis Supabase.
-- Empreintes live (fins de ligne mixtes) :
-- zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean) : 20ab44de0edc6748c1c6413585b81129
-- public.open_boosters(text,integer,uuid,text,boolean) : bf0a1814bf55971f2cc97438cef295c9
-- public.open_boosters_ghost_ready(text,integer,uuid,text,boolean) : e41b599f00c43effe993dad2d6bd7fa2
-- Verification normalisee LF, comme les migrations 177 et 178.
-- Aucune ouverture, modification de collection ou activation.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';

DO $guard$
BEGIN
    IF current_user <> 'postgres' THEN
        RAISE EXCEPTION 'Proprietaire SQL inattendu';
    END IF;
    IF to_regprocedure('zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)') IS NOT NULL
       OR to_regprocedure('public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)') IS NOT NULL THEN
        RAISE EXCEPTION 'Protection deja installee ou partielle';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.ghost_pack_roll()'::regprocedure),chr(13),'')) IS DISTINCT FROM 'ebccfba6a7f3d380609c96d050ec0421'
       OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='zenkai_private.ghost_pack_roll()'::regprocedure
           AND proowner='postgres'::regrole AND proacl::text='{postgres=X/postgres}') THEN
        RAISE EXCEPTION 'Definition ou permissions inattendues : zenkai_private.ghost_pack_roll()';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure),chr(13),'')) IS DISTINCT FROM 'de41ffed2c7ef7773b166a0f71121f70'
       OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure
           AND proowner='postgres'::regrole AND proacl::text='{postgres=X/postgres}') THEN
        RAISE EXCEPTION 'Definition ou permissions inattendues : zenkai_private.draw_ghost_pack_cards(text[])';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.secret_after_opening()'::regprocedure),chr(13),'')) IS DISTINCT FROM '0d4414215ba24328a2407eee277b1542'
       OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='zenkai_private.secret_after_opening()'::regprocedure
           AND proowner='postgres'::regrole AND proacl::text='{postgres=X/postgres}') THEN
        RAISE EXCEPTION 'Definition ou permissions inattendues : zenkai_private.secret_after_opening()';
    END IF;
    IF md5(replace(pg_get_functiondef('public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM '8363a519d8a4d1002e43b8ec251ea138'
       OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure
           AND proowner='postgres'::regrole AND proacl::text='{postgres=X/postgres,authenticated=X/postgres}') THEN
        RAISE EXCEPTION 'Definition ou permissions inattendues : public.open_boosters(text,integer,uuid,text,boolean)';
    END IF;
    IF zenkai_private.ghost_pack_roll() IS DISTINCT FROM false THEN
        RAISE EXCEPTION 'Ghost Pack doit rester inactif';
    END IF;
END;
$guard$;

-- Restitution des deux lignes de huit espaces sans espaces finaux dans Git.
DO $restore_core$
BEGIN
    EXECUTE replace($definition$CREATE OR REPLACE FUNCTION zenkai_private.open_boosters_core(_pack text, _count integer, _request_id uuid, _reward text, _use_bonus boolean, _ghost_pack_supported boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    receipt zenkai_private.opening_receipts%ROWTYPE;
    v_payload jsonb;
    v_result jsonb;
    v_now timestamptz;
    v_divine text;
    v_guaranteed text;
    v_cost bigint := 0;
    v_available bigint;
    v_stock_used integer := 0;
    v_bonus_used integer := 0;
    v_pity integer;
    v_initial_pity integer;
    v_cards jsonb := '[]'::jsonb;
    v_discoveries jsonb := '{}'::jsonb;
    v_discovery_xp integer := 0;
    v_new_xp integer;
    v_rarity text;
    v_copy uuid;
    v_new_collection boolean;
    d record;
    v_forced_card text;
    v_drawn jsonb;
    v_target jsonb;
    v_ghost_cards text[] := ARRAY[]::text[];
    v_ghost_owned text[];
    v_ghost_drawn jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _request_id IS NULL
       OR _count IS NULL
       OR _count NOT IN (1,5,10)
       OR _use_bonus IS NULL
       OR _pack IS NULL
       OR _pack NOT IN (
           'shonen','seinen','shojo','sport',
           'protagoniste','antagoniste','zenkai','duo'
       ) THEN
        RAISE EXCEPTION 'Ouverture invalide'
            USING ERRCODE = '22023';
    END IF;

    IF _reward IS NOT NULL AND (
        _reward NOT IN (
            'classique','rare','epique','legendaire',
            'divin_1','divin_2','divin_3','divin_ultime'
        )
        OR _pack <> 'shonen'
        OR _use_bonus
    ) THEN
        RAISE EXCEPTION 'Recompense invalide'
            USING ERRCODE = '22023';
    END IF;

    IF _use_bonus AND _pack IN ('zenkai','duo') THEN
        RAISE EXCEPTION 'Pack incompatible avec le stock bonus'
            USING ERRCODE = '22023';
    END IF;

    -- Toutes les ouvertures du meme compte sont serialisees.
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    v_payload := jsonb_build_object(
        'pack', _pack,
        'count', _count,
        'reward', _reward,
        'use_bonus', _use_bonus
    );

    SELECT * INTO receipt
    FROM zenkai_private.opening_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM v_payload THEN
            RAISE EXCEPTION 'Identifiant de requete deja utilise'
                USING ERRCODE = '22023';
        END IF;

__ZENKAI_ARCHIVE_8_SPACES__
        IF NOT _ghost_pack_supported
           AND receipt.result->>'ghost_pack' = 'true'
        THEN
            RAISE EXCEPTION
                'Actualisez Zenkai pour reprendre cette ouverture Ghost Pack'
                USING ERRCODE = '55000';
        END IF;

        RETURN receipt.result;
__ZENKAI_ARCHIVE_8_SPACES__
    END IF;

    v_now := clock_timestamp();

    PERFORM zenkai_private.sync_daily(u, v_now);

    p := zenkai_private.refresh_booster_stock(u, v_now);

    -- Consommation des ressources decidee par le serveur.
    IF _reward IS NOT NULL THEN
        v_available := COALESCE(
            (p.reward_packs ->> _reward)::bigint, 0
        );

        IF v_available < _count THEN
            RAISE EXCEPTION 'Stock de recompenses insuffisant';
        END IF;

        p.reward_packs := jsonb_set(
            p.reward_packs,
            ARRAY[_reward],
            to_jsonb(v_available - _count),
            true
        );

        IF _reward IN ('rare','epique','legendaire') THEN
            v_guaranteed := _reward;
        ELSIF _reward IN (
            'divin_1','divin_2','divin_3','divin_ultime'
        ) THEN
            v_divine := _reward;
        END IF;

    ELSIF _pack IN ('zenkai','duo') THEN
        v_cost := _count * CASE _pack
            WHEN 'zenkai' THEN 500
            WHEN 'duo' THEN 250
        END;

        IF p.coins < v_cost THEN
            RAISE EXCEPTION 'Solde Zen insuffisant';
        END IF;

        p.coins := p.coins - v_cost;

    ELSIF _use_bonus THEN
        IF p.bonus_boosters < _count THEN
            RAISE EXCEPTION 'Stock bonus insuffisant';
        END IF;

        p.bonus_boosters := p.bonus_boosters - _count;
        v_bonus_used := _count;

    ELSE
        IF p.boosters_stored < _count THEN
            RAISE EXCEPTION 'Stock de boosters insuffisant';
        END IF;

        IF p.boosters_stored >= p.stock_capacity THEN
            p.stock_updated_at := v_now;
        END IF;

        p.boosters_stored := p.boosters_stored - _count;
        v_stock_used := _count;
    END IF;

    UPDATE public.profiles
    SET coins = p.coins,
        boosters_stored = p.boosters_stored,
        stock_updated_at = p.stock_updated_at,
        bonus_boosters = p.bonus_boosters,
        reward_packs = p.reward_packs
    WHERE id = u;

    SELECT counter INTO STRICT v_initial_pity
    FROM public.booster_pity
    WHERE user_id = u
    FOR UPDATE;

    v_pity := v_initial_pity;


    -- Tirage normal, conserve avant attribution.
    SELECT jsonb_agg(
        to_jsonb(drawn)
        ORDER BY drawn.booster_index, drawn.card_index
    )
    INTO v_drawn
    FROM zenkai_private.draw_pack_cards_with_secret(
        _pack, _count, v_initial_pity,
        v_divine, v_guaranteed,
        NULL::double precision[], _reward IS NULL
    ) drawn;

    IF u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '7377d547-8aee-48a4-89e5-5d151aec7277'::uuid, 'd182c852-fa56-479c-a86a-4ffe8173f43f'::uuid, '231b3219-683e-4a0a-b73f-382e1a0eac84'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid)
       AND _pack = 'zenkai'
       AND _count = 10
       AND _reward IS NULL
       AND NOT _use_bonus THEN

        SELECT g.card_id INTO v_forced_card
        FROM zenkai_private.one_time_secret_guarantees g
        WHERE g.user_id = u
          AND (
              g.card_id IN ('luffy-secret', 'sukuna-secret', 'izuku-secret')
              OR (u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid) AND g.card_id = 'bakugo-secret') OR (u = '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid AND g.card_id = 'vegetto-secret')
          )
          AND g.consumed_at IS NULL
          AND NOT EXISTS (
              SELECT 1 FROM public.user_cards uc
              WHERE uc.user_id = u
                AND uc.card_id = g.card_id
          )
        FOR UPDATE;

        IF v_forced_card IS NOT NULL THEN

            IF NOT EXISTS (
                SELECT 1 FROM public.cards c
                WHERE c.id = v_forced_card
                  AND c.active
                  AND c.rarity = 'secrete'
            ) THEN
                RAISE EXCEPTION 'Carte garantie indisponible';
            END IF;

            IF NOT EXISTS (
                SELECT 1
                FROM jsonb_array_elements(v_drawn) x
                WHERE x->>'card_id' = v_forced_card
            ) THEN

                SELECT x.item INTO v_target
                FROM jsonb_array_elements(v_drawn)
                    WITH ORDINALITY AS x(item, pos)
                JOIN public.cards c
                  ON c.id = x.item->>'card_id'
                WHERE c.rarity IN (
                    'commune', 'non_commune', 'rare'
                )
                  AND NOT c.is_custom_transcendance
                  AND NOT EXISTS (
                      SELECT 1
                      FROM jsonb_array_elements(v_drawn) y
                      JOIN public.cards sc
                        ON sc.id = y->>'card_id'
                      WHERE y->>'booster_index' =
                            x.item->>'booster_index'
                        AND sc.rarity = 'secrete'
                  )
                ORDER BY random()
                LIMIT 1;

                IF v_target IS NULL THEN
                    RAISE EXCEPTION 'Aucun emplacement eligible';
                END IF;

                SELECT jsonb_agg(
                    CASE
                        WHEN x.item = v_target THEN
                            x.item || jsonb_build_object(
                                'card_id', v_forced_card,
                                'custom_transcendance', false
                            )
                        ELSE x.item
                    END ORDER BY x.pos
                )
                INTO v_drawn
                FROM jsonb_array_elements(v_drawn)
                    WITH ORDINALITY AS x(item, pos);

            END IF;

            UPDATE zenkai_private.one_time_secret_guarantees
            SET consumed_at = clock_timestamp(),
                consumed_request_id = _request_id
            WHERE user_id = u
              AND consumed_at IS NULL;

        END IF;
    END IF;

    -- Ghost Pack independant du tirage normal.
    IF _pack = 'zenkai'
       AND _count = 10
       AND _reward IS NULL
       AND NOT _use_bonus THEN

        IF _ghost_pack_supported AND zenkai_private.ghost_pack_roll() THEN

            IF jsonb_array_length(v_drawn)
                IS DISTINCT FROM 50 THEN
                RAISE EXCEPTION 'Tirage normal incomplet';
            END IF;

            -- Secretes possedees ou deja obtenues
            -- dans les 50 cartes normales.
            SELECT ARRAY(
                SELECT c.id
                FROM public.cards c
                WHERE c.rarity = 'secrete'
                  AND (
                      EXISTS (
                          SELECT 1
                          FROM public.user_cards uc
                          WHERE uc.user_id = u
                            AND uc.card_id = c.id
                      )
                      OR EXISTS (
                          SELECT 1
                          FROM jsonb_array_elements(v_drawn) x
                          WHERE x->>'card_id' = c.id
                      )
                  )
            ) INTO v_ghost_owned;

            v_ghost_cards :=
                zenkai_private.draw_ghost_pack_cards(
                    v_ghost_owned
                );

            IF cardinality(v_ghost_cards)
                IS DISTINCT FROM 5 THEN
                RAISE EXCEPTION 'Ghost Pack incomplet';
            END IF;

            SELECT jsonb_agg(
                jsonb_build_object(
                    'booster_index', 11,
                    'card_index', x.pos,
                    'card_id', x.id,
                    'custom_transcendance',
                        c.is_custom_transcendance,
                    'pity_after', NULL::integer
                )
                ORDER BY x.pos
            )
            INTO v_ghost_drawn
            FROM unnest(v_ghost_cards)
                WITH ORDINALITY AS x(id, pos)
            JOIN public.cards c
              ON c.id = x.id;

            IF jsonb_array_length(v_ghost_drawn)
                IS DISTINCT FROM 5 THEN
                RAISE EXCEPTION 'Cartes Ghost Pack invalides';
            END IF;

            v_drawn := v_drawn || v_ghost_drawn;
        END IF;
    END IF;

    FOR d IN
        SELECT drawn.*, c.rarity, c.is_transcendance
        FROM jsonb_to_recordset(v_drawn) AS drawn(
            booster_index integer,
            card_index integer,
            card_id text,
            custom_transcendance boolean,
            pity_after integer
        )
        JOIN public.cards c ON c.id = drawn.card_id
        ORDER BY drawn.booster_index, drawn.card_index

    LOOP
        SELECT NOT EXISTS (
            SELECT 1 FROM public.user_cards uc
            WHERE uc.user_id = u
              AND uc.card_id = d.card_id
        ) INTO v_new_collection;

        INSERT INTO public.user_cards
            (user_id, card_id, obtained_at)
        VALUES (u, d.card_id, v_now)
        RETURNING id INTO v_copy;

        v_new_xp := zenkai_private.record_discovery(
            u, d.card_id
        );

        IF v_new_xp > 0 THEN
            v_discovery_xp := v_discovery_xp + v_new_xp;

            v_rarity := CASE
                WHEN d.custom_transcendance
                  OR d.is_transcendance
                THEN 'transcendance'
                ELSE d.rarity::text
            END;

            v_discoveries := jsonb_set(
                v_discoveries,
                ARRAY[v_rarity],
                to_jsonb(
                    COALESCE(
                        (v_discoveries ->> v_rarity)::integer,
                        0
                    ) + 1
                ),
                true
            );
        END IF;

        v_cards := v_cards || jsonb_build_array(
            jsonb_build_object(
                'user_card_id', v_copy,
                'card_id', d.card_id,
                'booster_index', d.booster_index,
                'card_index', d.card_index,
                'custom_transcendance', d.custom_transcendance,
                'new_discovery', v_new_xp > 0,
                'new_to_collection', v_new_collection
            )
        );

        IF d.pity_after IS NOT NULL THEN
            v_pity := d.pity_after;
        END IF;
    END LOOP;

    IF jsonb_array_length(v_cards)
        <> _count * 5 + cardinality(v_ghost_cards) THEN
        RAISE EXCEPTION 'Tirage incomplet';
    END IF;

    UPDATE public.booster_pity
    SET counter = v_pity
    WHERE user_id = u;

    PERFORM zenkai_private.award_xp(
        u, _count * 50 + v_discovery_xp
    );

    UPDATE public.profiles
    SET last_booster_at = v_now,
        mission_opened = mission_opened + _count,
        mission_cards = mission_cards + _count * 5
            + cardinality(v_ghost_cards),
        mission_zenkai_opened = mission_zenkai_opened
            + CASE WHEN _pack = 'zenkai' THEN _count ELSE 0 END,
        boosters_opened_total = boosters_opened_total + _count
    WHERE id = u;

    v_result := jsonb_build_object(
        'request_id', _request_id,
        'pack', _pack,
        'opened', _count,
        'cards', v_cards,
        'zen_cost', v_cost,
        'stock_used', v_stock_used,
        'bonus_used', v_bonus_used,
        'consumed_reward', _reward,
        'pity_after', v_pity,
        'booster_xp', _count * 50,
        'discovery_xp', v_discovery_xp,
        'discoveries', v_discoveries
    );

    IF cardinality(v_ghost_cards) = 5 THEN
        v_result := v_result || jsonb_build_object(
            'ghost_pack', true
        );
    END IF;

    INSERT INTO zenkai_private.opening_receipts
        (user_id, request_id, payload, result)
    VALUES (u, _request_id, v_payload, v_result);

    RETURN v_result;
END;
$function$
$definition$,
        '__ZENKAI_ARCHIVE_8_SPACES__', repeat(' ',8));
END;
$restore_core$;

REVOKE ALL ON FUNCTION zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)
FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.open_boosters(_pack text, _count integer, _request_id uuid, _reward text DEFAULT NULL::text, _use_bonus boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT zenkai_private.open_boosters_core(
        $1, $2, $3, $4, $5, false
    );
$function$
;
CREATE OR REPLACE FUNCTION public.open_boosters_ghost_ready(_pack text, _count integer, _request_id uuid, _reward text DEFAULT NULL::text, _use_bonus boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT zenkai_private.open_boosters_core(
        $1, $2, $3, $4, $5, true
    );
$function$
;
REVOKE ALL ON FUNCTION public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)
FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.open_boosters_ghost_ready(text,integer,uuid,text,boolean) TO authenticated;

DO $verify$
DECLARE
    r text;
BEGIN
    IF md5(replace(pg_get_functiondef('zenkai_private.ghost_pack_roll()'::regprocedure),chr(13),'')) IS DISTINCT FROM 'ebccfba6a7f3d380609c96d050ec0421'
       OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='zenkai_private.ghost_pack_roll()'::regprocedure
           AND proowner='postgres'::regrole AND proacl::text='{postgres=X/postgres}') THEN
        RAISE EXCEPTION 'Definition ou permissions inattendues : zenkai_private.ghost_pack_roll()';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure),chr(13),'')) IS DISTINCT FROM 'de41ffed2c7ef7773b166a0f71121f70'
       OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure
           AND proowner='postgres'::regrole AND proacl::text='{postgres=X/postgres}') THEN
        RAISE EXCEPTION 'Definition ou permissions inattendues : zenkai_private.draw_ghost_pack_cards(text[])';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.secret_after_opening()'::regprocedure),chr(13),'')) IS DISTINCT FROM '0d4414215ba24328a2407eee277b1542'
       OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='zenkai_private.secret_after_opening()'::regprocedure
           AND proowner='postgres'::regrole AND proacl::text='{postgres=X/postgres}') THEN
        RAISE EXCEPTION 'Definition ou permissions inattendues : zenkai_private.secret_after_opening()';
    END IF;
    IF md5(replace(pg_get_functiondef('public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM '6fc52b2b1aac316ba06fd900c9124d42'
       OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure
           AND proowner='postgres'::regrole AND proacl::text='{postgres=X/postgres,authenticated=X/postgres}') THEN
        RAISE EXCEPTION 'Definition ou permissions inattendues : public.open_boosters(text,integer,uuid,text,boolean)';
    END IF;
    IF md5(replace(pg_get_functiondef('public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM '76d76cfc7c03412b43f16a74094d5a7a'
       OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)'::regprocedure
           AND proowner='postgres'::regrole AND proacl::text='{postgres=X/postgres,authenticated=X/postgres}') THEN
        RAISE EXCEPTION 'Definition ou permissions inattendues : public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM '0364f684c6e9b69b4b08393e17470eef'
       OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)'::regprocedure
           AND proowner='postgres'::regrole AND proacl::text='{postgres=X/postgres}') THEN
        RAISE EXCEPTION 'Definition ou permissions inattendues : zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)';
    END IF;
    IF zenkai_private.ghost_pack_roll() IS DISTINCT FROM false THEN
        RAISE EXCEPTION 'Ghost Pack actif par erreur';
    END IF;
    FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
        IF has_function_privilege(r,'zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)','EXECUTE') THEN
            RAISE EXCEPTION 'Acces moteur prive interdit : %',r;
        END IF;
        IF r <> 'authenticated' AND (
            has_function_privilege(r,'public.open_boosters(text,integer,uuid,text,boolean)','EXECUTE')
            OR has_function_privilege(r,'public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)','EXECUTE')
        ) THEN
            RAISE EXCEPTION 'Acces RPC interdit : %',r;
        END IF;
    END LOOP;
    IF NOT has_function_privilege('authenticated','public.open_boosters(text,integer,uuid,text,boolean)','EXECUTE')
       OR NOT has_function_privilege('authenticated','public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)','EXECUTE') THEN
        RAISE EXCEPTION 'RPC joueur inaccessible';
    END IF;
END;
$verify$;

NOTIFY pgrst, 'reload schema';
COMMIT;
