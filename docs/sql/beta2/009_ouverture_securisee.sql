BEGIN;

DO $$
BEGIN
    IF to_regprocedure(
        'zenkai_private.draw_pack_cards(text,integer,integer,text,text,double precision[])'
    ) IS NULL THEN
        RAISE EXCEPTION 'Script 008 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

-- Historique permanent des cartes decouvertes.
CREATE TABLE zenkai_private.card_discoveries (
    user_id uuid NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    card_id text NOT NULL
        REFERENCES public.cards(id),
    discovered_at timestamptz NOT NULL DEFAULT now(),
    discovery_xp integer NOT NULL CHECK (discovery_xp >= 0),
    PRIMARY KEY (user_id, card_id)
);

-- Historique des requetes pour empecher les doubles ouvertures.
CREATE TABLE zenkai_private.opening_receipts (
    user_id uuid NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    request_id uuid NOT NULL,
    payload jsonb NOT NULL,
    result jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, request_id)
);

REVOKE ALL ON
    zenkai_private.card_discoveries,
    zenkai_private.opening_receipts
FROM PUBLIC, anon, authenticated;

-- Compteurs necessaires aux futures missions et succes.
ALTER TABLE public.profiles
    ADD COLUMN mission_cards integer NOT NULL DEFAULT 0
        CHECK (mission_cards >= 0),
    ADD COLUMN mission_zenkai_opened integer NOT NULL DEFAULT 0
        CHECK (mission_zenkai_opened >= 0),
    ADD COLUMN boosters_opened_total bigint NOT NULL DEFAULT 0
        CHECK (boosters_opened_total >= 0);

-- Reinitialisation quotidienne en UTC.
CREATE FUNCTION zenkai_private.sync_daily(
    _user_id uuid,
    _now timestamptz
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    day_start timestamptz;
BEGIN
    day_start := date_trunc(
        'day', _now AT TIME ZONE 'UTC'
    ) AT TIME ZONE 'UTC';

    UPDATE public.profiles
    SET mission_started_at = day_start,
        mission_opened = 0,
        mission_recycled = 0,
        mission_cards = 0,
        mission_zenkai_opened = 0,
        mission_claims = ARRAY[]::text[]
    WHERE id = _user_id
      AND date_trunc(
          'day', mission_started_at AT TIME ZONE 'UTC'
      ) IS DISTINCT FROM
          date_trunc('day', _now AT TIME ZONE 'UTC');
END;
$$;

-- XP accordee uniquement lors de la premiere decouverte.
CREATE FUNCTION zenkai_private.record_discovery(
    _user_id uuid,
    _card_id text
)
RETURNS integer
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_xp integer;
    awarded integer;
BEGIN
    SELECT CASE
        WHEN c.is_transcendance
          OR c.is_custom_transcendance THEN 2500
        WHEN c.rarity = 'commune' THEN 40
        WHEN c.rarity = 'non_commune' THEN 60
        WHEN c.rarity = 'rare' THEN 100
        WHEN c.rarity = 'epique' THEN 200
        WHEN c.rarity = 'legendaire' THEN 400
        WHEN c.rarity = 'mythique' THEN 800
        WHEN c.rarity IN ('duo','transcendance') THEN 2500
    END
    INTO STRICT v_xp
    FROM public.cards c
    WHERE c.id = _card_id;

    INSERT INTO zenkai_private.card_discoveries
        (user_id, card_id, discovery_xp)
    VALUES (_user_id, _card_id, v_xp)
    ON CONFLICT (user_id, card_id) DO NOTHING
    RETURNING discovery_xp INTO awarded;

    RETURN COALESCE(awarded, 0);
END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.sync_daily(uuid,timestamptz),
    zenkai_private.record_discovery(uuid,text)
FROM PUBLIC, anon, authenticated;

-- Point d'entree officiel pour les ouvertures.
CREATE FUNCTION public.open_boosters(
    _pack text,
    _count integer,
    _request_id uuid,
    _reward text DEFAULT NULL,
    _use_bonus boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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

        RETURN receipt.result;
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

    -- Tirage exclusivement cote serveur.
    FOR d IN
        SELECT
            drawn.*,
            c.rarity,
            c.is_transcendance
        FROM zenkai_private.draw_pack_cards(
            _pack, _count, v_initial_pity,
            v_divine, v_guaranteed
        ) drawn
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

    IF jsonb_array_length(v_cards) <> _count * 5 THEN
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
        mission_cards = mission_cards + _count * 5,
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

    INSERT INTO zenkai_private.opening_receipts
        (user_id, request_id, payload, result)
    VALUES (u, _request_id, v_payload, v_result);

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION
    public.open_boosters(text,integer,uuid,text,boolean)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.open_boosters(text,integer,uuid,text,boolean)
TO authenticated;

-- TESTS TEMPORAIRES.
SAVEPOINT tests_opening;

INSERT INTO auth.users (id, email)
VALUES
('00000000-0000-4000-8000-000000000001',
 'opening-a@example.invalid'),
('00000000-0000-4000-8000-000000000002',
 'opening-b@example.invalid');

UPDATE public.profiles
SET coins = 10000,
    bonus_boosters = 1,
    reward_packs = '{"rare":1}'
WHERE id = '00000000-0000-4000-8000-000000000001';

UPDATE public.profiles
SET coins = 249
WHERE id = '00000000-0000-4000-8000-000000000002';

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';
    req uuid := gen_random_uuid();
    r jsonb;
    replay jsonb;
    p public.profiles%ROWTYPE;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub', a::text, true
    );

    r := public.open_boosters('shonen', 10, req);

    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = a;

    IF jsonb_array_length(r -> 'cards') <> 50
       OR p.boosters_stored <> 5
       OR (r ->> 'booster_xp')::integer <> 500
       OR (SELECT count(*) FROM public.user_cards) <> 50
    THEN
        RAISE EXCEPTION 'Ouverture x10 incorrecte';
    END IF;

    RAISE NOTICE 'OK 01 - Ouverture x10 et attribution';

    replay := public.open_boosters('shonen', 10, req);

    IF replay IS DISTINCT FROM r
       OR (SELECT count(*) FROM public.user_cards) <> 50
       OR (SELECT boosters_stored
           FROM public.profiles WHERE id = a) <> 5
    THEN
        RAISE EXCEPTION 'Double ouverture';
    END IF;

    RAISE NOTICE 'OK 02 - Requete repetee sans double debit';

    BEGIN
        PERFORM public.open_boosters('shonen', 5, req);
        RAISE EXCEPTION 'Requete modifiee acceptee';
    EXCEPTION WHEN invalid_parameter_value THEN
        RAISE NOTICE 'OK 03 - Identifiant reutilise bloque';
    END;

    r := public.open_boosters(
        'seinen', 5, gen_random_uuid()
    );

    IF jsonb_array_length(r -> 'cards') <> 25
       OR (SELECT boosters_stored
           FROM public.profiles WHERE id = a) <> 0
    THEN
        RAISE EXCEPTION 'Ouverture x5 incorrecte';
    END IF;

    RAISE NOTICE 'OK 04 - Ouverture x5';

    BEGIN
        PERFORM public.open_boosters(
            'shonen', 1, gen_random_uuid()
        );
        RAISE EXCEPTION 'Ouverture sans stock autorisee';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Stock de boosters insuffisant' THEN
            RAISE;
        END IF;
        RAISE NOTICE 'OK 05 - Stock insuffisant bloque';
    END;

    r := public.open_boosters(
        'duo', 1, gen_random_uuid()
    );

    IF (r ->> 'zen_cost')::integer <> 250
       OR (r ->> 'stock_used')::integer <> 0 THEN
        RAISE EXCEPTION 'Cout Duo incorrect';
    END IF;

    RAISE NOTICE 'OK 06 - Pack Duo a 250 Zen';

    r := public.open_boosters(
        'zenkai', 1, gen_random_uuid()
    );

    IF (r ->> 'zen_cost')::integer <> 500
       OR (r ->> 'stock_used')::integer <> 0 THEN
        RAISE EXCEPTION 'Cout Zenkai incorrect';
    END IF;

    RAISE NOTICE 'OK 07 - Pack Zenkai a 500 Zen';

    r := public.open_boosters(
        'shonen', 1, gen_random_uuid(), 'rare'
    );

    IF (r ->> 'zen_cost')::integer <> 0
       OR (r ->> 'stock_used')::integer <> 0
       OR r ->> 'consumed_reward' <> 'rare' THEN
        RAISE EXCEPTION 'Recompense incorrecte';
    END IF;

    RAISE NOTICE 'OK 08 - Booster de recompense';

    r := public.open_boosters(
        'shonen', 1, gen_random_uuid(), NULL, true
    );

    IF (r ->> 'bonus_used')::integer <> 1
       OR (SELECT bonus_boosters
           FROM public.profiles WHERE id = a) <> 0 THEN
        RAISE EXCEPTION 'Stock bonus incorrect';
    END IF;

    RAISE NOTICE 'OK 09 - Consommation du stock bonus';

    PERFORM set_config(
        'request.jwt.claim.sub', b::text, true
    );

    BEGIN
        PERFORM public.open_boosters(
            'duo', 1, gen_random_uuid()
        );
        RAISE EXCEPTION 'Achat sans Zen autorise';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Solde Zen insuffisant' THEN
            RAISE;
        END IF;
        RAISE NOTICE 'OK 10 - Solde insuffisant bloque';
    END;

    IF EXISTS (SELECT 1 FROM public.user_cards)
       OR (SELECT coins FROM public.profiles
           WHERE id = b) <> 249 THEN
        RAISE EXCEPTION 'Isolation ou debit incorrect';
    END IF;

    RAISE NOTICE 'OK 11 - Comptes isoles et refus sans debit';
END;
$$;

RESET ROLE;

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
    p public.profiles%ROWTYPE;
    v_xp bigint;
    v_zen bigint;
    v_card text;
BEGIN
    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = u;

    SELECT COALESCE(sum(discovery_xp), 0)
    INTO v_xp
    FROM zenkai_private.card_discoveries
    WHERE user_id = u;

    SELECT COALESCE(sum(zen), 0)
    INTO v_zen
    FROM zenkai_private.level_rewards
    WHERE level <= p.level;

    IF p.xp <> 19 * 50 + v_xp
       OR p.coins <> 10000 - 750 + v_zen
       OR (SELECT count(*) FROM public.user_cards
           WHERE user_id = u) <> 95
       OR (SELECT count(*) FROM zenkai_private.opening_receipts
           WHERE user_id = u) <> 6
    THEN
        RAISE EXCEPTION 'Comptabilite incorrecte';
    END IF;

    RAISE NOTICE 'OK 12 - Zen, XP et 95 cartes conformes';

    IF p.mission_opened <> 19
       OR p.mission_cards <> 95
       OR p.mission_zenkai_opened <> 1
       OR p.boosters_opened_total <> 19
    THEN
        RAISE EXCEPTION 'Compteurs incorrects';
    END IF;

    RAISE NOTICE 'OK 13 - Progression des missions';

    IF EXISTS (
        SELECT 1 FROM public.user_cards
        WHERE lower(card_id) LIKE 'noel-%'
    ) THEN
        RAISE EXCEPTION 'Carte Noel tiree';
    END IF;

    RAISE NOTICE 'OK 14 - Cartes Noel exclues';

    SELECT card_id INTO STRICT v_card
    FROM zenkai_private.card_discoveries
    WHERE user_id = u
    LIMIT 1;

    DELETE FROM public.user_cards
    WHERE user_id = u AND card_id = v_card;

    IF zenkai_private.record_discovery(u, v_card) <> 0 THEN
        RAISE EXCEPTION 'XP de decouverte repetee';
    END IF;

    RAISE NOTICE 'OK 15 - Decouverte permanente';

    IF has_function_privilege(
        'anon',
        'public.open_boosters(text,integer,uuid,text,boolean)',
        'EXECUTE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.record_discovery(uuid,text)',
        'EXECUTE'
    ) OR has_table_privilege(
        'authenticated',
        'zenkai_private.opening_receipts',
        'INSERT'
    ) THEN
        RAISE EXCEPTION 'Permissions dangereuses';
    END IF;

    RAISE NOTICE 'OK 16 - Fonctions internes protegees';
END;
$$;

ROLLBACK TO SAVEPOINT tests_opening;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.user_cards) AS collections,
    (SELECT count(*) FROM zenkai_private.card_discoveries)
        AS decouvertes,
    (SELECT count(*) FROM zenkai_private.opening_receipts)
        AS ouvertures,
    (SELECT count(*) FROM public.cards) AS cartes;
