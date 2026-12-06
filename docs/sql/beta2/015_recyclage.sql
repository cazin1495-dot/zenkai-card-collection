BEGIN;

DO $$
BEGIN
    IF to_regprocedure('public.secret_state()') IS NULL THEN
        RAISE EXCEPTION 'Script 014 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

-- Prix de reference : reproduction de cards.ts.
CREATE FUNCTION zenkai_private.card_market_price(
    _rarity public.card_rarity,
    _name text,
    _popularity integer
)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
    base integer;
    factor numeric;
    pop bigint;
    iconic jsonb := '{
        "ken kaneki": 3.5,
        "lelouch lamperouge": 3.45,
        "monkey d. luffy": 3.4,
        "satoru gojo": 3.35,
        "levi": 3.3,
        "l lawliet": 3.25,
        "roronoa zoro": 3.2,
        "killua zoldyck": 3.15,
        "eren yeager": 3.1,
        "edward elric": 3.05,
        "light yagami": 3.0,
        "son goku": 2.95,
        "naruto uzumaki": 2.9,
        "itachi uchiha": 2.85,
        "guts": 2.8,
        "mikasa ackerman": 2.7,
        "ichigo kurosaki": 2.65,
        "sasuke uchiha": 2.6,
        "vegeta": 2.55,
        "saitama": 2.5,
        "tanjiro kamado": 2.45,
        "denji": 2.4,
        "makima": 2.38,
        "kakashi hatake": 2.35,
        "nezuko kamado": 2.3,
        "izuku midoriya": 2.25,
        "katsuki bakugo": 2.2,
        "sanji": 2.18,
        "trafalgar law": 2.15,
        "portgas d. ace": 2.12,
        "shanks": 2.1,
        "madara uchiha": 2.08,
        "sukuna": 2.05,
        "gon freecss": 2.02,
        "kurapika": 2.0,
        "hisoka morow": 1.98,
        "rimuru tempest": 1.95,
        "cid kagenou": 1.92,
        "shouko komi": 1.9,
        "nazuna nanakusa": 1.88,
        "rudeus greyrat": 1.85,
        "kamina": 1.82,
        "kusuo saiki": 1.8,
        "shinei nouzen": 1.78
    }'::jsonb;
BEGIN
    base := CASE _rarity
        WHEN 'commune' THEN 10
        WHEN 'non_commune' THEN 25
        WHEN 'rare' THEN 60
        WHEN 'epique' THEN 150
        WHEN 'legendaire' THEN 400
        WHEN 'mythique' THEN 1200
        WHEN 'transcendance' THEN 5000
        WHEN 'duo' THEN 0
    END;

    IF _rarity = 'transcendance' THEN
        factor := 1;
    ELSE
        factor := (
            iconic ->> lower(btrim(_name))
        )::numeric;

        IF factor IS NULL THEN
            pop := greatest(0,coalesce(_popularity,0));

            IF pop <= 5000 THEN
                pop := pop * 12;
            END IF;

            factor := 1 + least(
                1.4::numeric,
                pop::numeric / 50000
            );
        END IF;
    END IF;

    RETURN (round(base * factor / 5) * 5)::integer;
END;
$$;

CREATE FUNCTION zenkai_private.card_recycle_value(
    _rarity public.card_rarity,
    _name text,
    _popularity integer
)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT CASE
        WHEN _rarity IN ('transcendance','duo') THEN 0
        ELSE greatest(
            2,
            round(
                zenkai_private.card_market_price(
                    _rarity,_name,_popularity
                ) * 0.4
            )::integer
        )
    END;
$$;

-- Avantages officiels des abonnements.
CREATE FUNCTION zenkai_private.recycle_bonus_percent(
    _tier text
)
RETURNS integer
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = ''
AS $$
    SELECT CASE _tier
        WHEN 'free' THEN 0
        WHEN 'plus' THEN 20
        WHEN 'premium' THEN 35
        WHEN 'ultimate' THEN 50
    END;
$$;

-- Detection des doublons eligibles.
-- Le plus ancien exemplaire classique reste protege.
CREATE FUNCTION zenkai_private.recycle_candidates(
    _user_id uuid
)
RETURNS TABLE (
    copy_id uuid,
    card_id text,
    rarity public.card_rarity,
    base_value integer,
    obtained_at timestamptz
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    WITH ranked AS (
        SELECT
            uc.id,
            uc.card_id,
            c.rarity,
            c.name,
            c.popularity,
            uc.obtained_at,
            row_number() OVER (
                PARTITION BY uc.card_id
                ORDER BY uc.obtained_at,uc.id
            ) AS position
        FROM public.user_cards uc
        JOIN public.cards c ON c.id = uc.card_id
        WHERE uc.user_id = _user_id
          AND c.active
          AND lower(c.id) NOT LIKE 'noel-%'
          AND c.rarity NOT IN ('duo','transcendance')
          AND NOT c.is_transcendance
          AND NOT c.is_custom_transcendance
          AND NOT uc.transcended
    )
    SELECT
        r.id,
        r.card_id,
        r.rarity,
        zenkai_private.card_recycle_value(
            r.rarity,r.name,r.popularity
        ),
        r.obtained_at
    FROM ranked r
    WHERE r.position > 1;
$$;

-- Consultation du devis officiel.
CREATE FUNCTION public.recycle_quote()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    tier text;
    percent integer;
    result jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    SELECT subscription_tier INTO STRICT tier
    FROM public.profiles
    WHERE id = u;

    percent := zenkai_private.recycle_bonus_percent(tier);

    IF percent IS NULL THEN
        RAISE EXCEPTION 'Abonnement invalide';
    END IF;

    WITH groups AS (
        SELECT
            c.rarity,
            count(*) AS quantity,
            sum(c.base_value) AS base,
            jsonb_agg(
                jsonb_build_object(
                    'copy_id',c.copy_id,
                    'card_id',c.card_id,
                    'base_value',c.base_value
                )
                ORDER BY c.obtained_at,c.copy_id
            ) AS copies
        FROM zenkai_private.recycle_candidates(u) c
        GROUP BY c.rarity
    ),
    priced AS (
        SELECT *,
            ceil(base::numeric * percent / 100)::bigint
                AS bonus
        FROM groups
    )
    SELECT jsonb_build_object(
        'subscription_tier',tier,
        'bonus_percent',percent,
        'count',coalesce(sum(quantity),0),
        'base',coalesce(sum(base),0),
        'bonus',coalesce(sum(bonus),0),
        'total',coalesce(sum(base + bonus),0),
        'groups',coalesce(
            jsonb_agg(
                jsonb_build_object(
                    'rarity',rarity,
                    'count',quantity,
                    'base',base,
                    'bonus',bonus,
                    'gain',base + bonus,
                    'copies',copies
                )
                ORDER BY rarity
            ),
            '[]'::jsonb
        )
    )
    INTO result
    FROM priced;

    RETURN result;
END;
$$;

-- Recyclage individuel ou groupe.
CREATE FUNCTION public.recycle_copies(
    _copy_ids uuid[],
    _expected_total bigint,
    _rarities public.card_rarity[] DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    v_now timestamptz;
    percent integer;
    v_count integer;
    v_found bigint;
    v_deleted bigint;
    v_base bigint;
    v_bonus bigint;
    v_total bigint;
    v_recycled bigint;
    v_before bigint;
    v_after bigint;
    v_secret boolean := false;
    v_ids uuid[];
    v_group_ids uuid[];
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    v_count := cardinality(_copy_ids);

    IF coalesce(v_count,0) = 0
       OR array_ndims(_copy_ids) IS DISTINCT FROM 1
       OR array_position(_copy_ids,NULL) IS NOT NULL
       OR _expected_total IS NULL
       OR _expected_total <= 0
       OR (
           SELECT count(DISTINCT id)
           FROM unnest(_copy_ids) AS t(id)
       ) <> v_count THEN

        RAISE EXCEPTION 'Selection invalide'
            USING ERRCODE = '22023';
    END IF;

    SELECT array_agg(id ORDER BY id)
    INTO v_ids
    FROM unnest(_copy_ids) AS t(id);

    -- Toutes les operations economiques utilisent
    -- le verrou du profil.
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    v_now := clock_timestamp();
    v_before := p.coins;

    PERFORM zenkai_private.sync_daily(u,v_now);

    percent := zenkai_private.recycle_bonus_percent(
        p.subscription_tier
    );

    IF percent IS NULL THEN
        RAISE EXCEPTION 'Abonnement invalide';
    END IF;

    -- Pour le recyclage par raretes, la selection
    -- doit correspondre a tous les doublons actuels.
    IF _rarities IS NOT NULL THEN
        IF cardinality(_rarities) = 0
           OR array_ndims(_rarities) IS DISTINCT FROM 1
           OR array_position(_rarities,NULL) IS NOT NULL
           OR 'duo' = ANY(_rarities)
           OR 'transcendance' = ANY(_rarities)
           OR (
               SELECT count(DISTINCT r)
               FROM unnest(_rarities) AS t(r)
           ) <> cardinality(_rarities) THEN

            RAISE EXCEPTION 'Raretes invalides'
                USING ERRCODE = '22023';
        END IF;

        SELECT array_agg(c.copy_id ORDER BY c.copy_id)
        INTO v_group_ids
        FROM zenkai_private.recycle_candidates(u) c
        WHERE c.rarity = ANY(_rarities);

        IF v_group_ids IS DISTINCT FROM v_ids THEN
            RAISE EXCEPTION 'Les doublons ont change';
        END IF;
    END IF;

    WITH groups AS (
        SELECT
            c.rarity,
            count(*) AS quantity,
            sum(c.base_value) AS base
        FROM zenkai_private.recycle_candidates(u) c
        WHERE c.copy_id = ANY(v_ids)
        GROUP BY c.rarity
    )
    SELECT
        coalesce(sum(quantity),0),
        coalesce(sum(base),0),
        coalesce(
            sum(ceil(base::numeric * percent / 100)),
            0
        )
    INTO v_found,v_base,v_bonus
    FROM groups;

    IF v_found <> v_count THEN
        RAISE EXCEPTION 'Les doublons ont change';
    END IF;

    v_total := v_base + v_bonus;

    IF v_total <> _expected_total THEN
        RAISE EXCEPTION 'Le gain a change';
    END IF;

    -- Suppression et recompenses dans une transaction.
    DELETE FROM public.user_cards
    WHERE user_id = u
      AND id = ANY(v_ids);

    GET DIAGNOSTICS v_deleted = ROW_COUNT;

    IF v_deleted <> v_count THEN
        RAISE EXCEPTION 'Suppression incomplete';
    END IF;

    UPDATE public.profiles
    SET coins = coins + v_total,
        mission_recycled = mission_recycled + v_count,
        recycled_total = recycled_total + v_count
    WHERE id = u
    RETURNING recycled_total INTO STRICT v_recycled;

    PERFORM zenkai_private.award_xp(
        u,v_count::bigint * 10
    );

    -- Attribution unique du secret Maître Alchimiste.
    -- Le compteur est incremente en une seule operation.
    IF v_recycled >= 50 THEN
        v_secret := zenkai_private.grant_secret(
            u,'recycle'
        );
    END IF;

    SELECT coins INTO STRICT v_after
    FROM public.profiles WHERE id = u;

    RETURN jsonb_build_object(
        'count',v_count,
        'copy_ids',to_jsonb(v_ids),
        'base',v_base,
        'bonus',v_bonus,
        'gain',v_total,
        'xp',v_count::bigint * 10,
        'secret_unlocked',v_secret,
        'recycled_total',v_recycled,
        'total_zen_credited',v_after - v_before,
        'balance',v_after
    );
END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.card_market_price(
        public.card_rarity,text,integer
    ),
    zenkai_private.card_recycle_value(
        public.card_rarity,text,integer
    ),
    zenkai_private.recycle_bonus_percent(text),
    zenkai_private.recycle_candidates(uuid),
    public.recycle_quote(),
    public.recycle_copies(
        uuid[],bigint,public.card_rarity[]
    )
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.recycle_quote(),
    public.recycle_copies(
        uuid[],bigint,public.card_rarity[]
    )
TO authenticated;

-- TESTS TEMPORAIRES.
SAVEPOINT tests_recycle;

DO $$
BEGIN
    IF zenkai_private.card_market_price(
        'rare','Test',32000
    ) <> 100
    OR zenkai_private.card_market_price(
        'rare','Test',100000
    ) <> 145
    OR zenkai_private.card_recycle_value(
        'rare','Test',32000
    ) <> 40
    OR zenkai_private.card_recycle_value(
        'commune','Test',0
    ) <> 4
    OR zenkai_private.card_market_price(
        'mythique','Ken Kaneki',0
    ) <> 4200
    OR zenkai_private.card_recycle_value(
        'transcendance','Test',80000
    ) <> 0
    OR zenkai_private.card_recycle_value(
        'duo','Test',0
    ) <> 0 THEN
        RAISE EXCEPTION 'Formule de prix incorrecte';
    END IF;

    RAISE NOTICE 'OK 01 - Prix et coefficients conformes';

    IF (
        SELECT array_agg(
            44 + ceil(
                44::numeric *
                zenkai_private.recycle_bonus_percent(tier)
                / 100
            )::integer
            ORDER BY n
        )
        FROM (VALUES
            (1,'free'),
            (2,'plus'),
            (3,'premium'),
            (4,'ultimate')
        ) t(n,tier)
    ) IS DISTINCT FROM ARRAY[44,53,60,66] THEN
        RAISE EXCEPTION 'Bonus abonnement incorrect';
    END IF;

    RAISE NOTICE 'OK 02 - Quatre abonnements conformes';
END;
$$;

INSERT INTO auth.users (id,email)
VALUES
('00000000-0000-4000-8000-000000000001',
 'recycle-a@example.invalid'),
('00000000-0000-4000-8000-000000000002',
 'recycle-b@example.invalid');

INSERT INTO public.cards (
    id,name,title,rarity,popularity,active
)
VALUES
(
    'test-beta2-recycle-common',
    'Test Commune','Test','commune',32000,true
),
(
    'test-beta2-recycle-rare',
    'Test Rare','Test','rare',0,true
);

-- Trois communes normales, deux rares,
-- une commune transcendee et une copie du compte B.
INSERT INTO public.user_cards (
    id,user_id,card_id,obtained_at,transcended
)
VALUES
(
    '00000000-0000-4000-9000-000000000001',
    '00000000-0000-4000-8000-000000000001',
    'test-beta2-recycle-common',
    '2026-01-01 08:00:00+00',false
),
(
    '00000000-0000-4000-9000-000000000002',
    '00000000-0000-4000-8000-000000000001',
    'test-beta2-recycle-common',
    '2026-01-01 09:00:00+00',false
),
(
    '00000000-0000-4000-9000-000000000003',
    '00000000-0000-4000-8000-000000000001',
    'test-beta2-recycle-common',
    '2026-01-01 10:00:00+00',false
),
(
    '00000000-0000-4000-9000-000000000004',
    '00000000-0000-4000-8000-000000000001',
    'test-beta2-recycle-rare',
    '2026-01-01 08:00:00+00',false
),
(
    '00000000-0000-4000-9000-000000000005',
    '00000000-0000-4000-8000-000000000001',
    'test-beta2-recycle-rare',
    '2026-01-01 09:00:00+00',false
),
(
    '00000000-0000-4000-9000-000000000006',
    '00000000-0000-4000-8000-000000000001',
    'test-beta2-recycle-common',
    '2026-01-01 11:00:00+00',true
),
(
    '00000000-0000-4000-9000-000000000007',
    '00000000-0000-4000-8000-000000000002',
    'test-beta2-recycle-common',
    '2026-01-01 09:00:00+00',false
);

-- Cartes speciales reelles protegees.
INSERT INTO public.user_cards (user_id,card_id)
SELECT
    '00000000-0000-4000-8000-000000000001',
    c.id
FROM public.cards c
WHERE lower(c.id) = 'noel-001';

INSERT INTO public.user_cards (user_id,card_id)
SELECT
    '00000000-0000-4000-8000-000000000001',
    c.id
FROM (
    SELECT id FROM public.cards
    WHERE rarity = 'duo'
    ORDER BY id LIMIT 1
) c
CROSS JOIN generate_series(1,2);

INSERT INTO public.user_cards (user_id,card_id)
SELECT
    '00000000-0000-4000-8000-000000000001',
    c.id
FROM (
    SELECT id FROM public.cards
    WHERE is_custom_transcendance
    ORDER BY id LIMIT 1
) c
CROSS JOIN generate_series(1,2);

UPDATE public.profiles
SET subscription_tier = 'plus',
    recycled_total = 49,
    mission_started_at = clock_timestamp()
WHERE id = '00000000-0000-4000-8000-000000000001';

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
BEGIN
    IF (
        SELECT array_agg(copy_id ORDER BY copy_id)
        FROM zenkai_private.recycle_candidates(u)
    ) IS DISTINCT FROM ARRAY[
        '00000000-0000-4000-9000-000000000002'::uuid,
        '00000000-0000-4000-9000-000000000003'::uuid,
        '00000000-0000-4000-9000-000000000005'::uuid
    ] THEN
        RAISE EXCEPTION 'Doublons incorrects';
    END IF;

    RAISE NOTICE 'OK 03 - Exemplaires anciens conserves';
    RAISE NOTICE 'OK 04 - Noel, Duo et Transcendances exclus';
END;
$$;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';
    c1 uuid := '00000000-0000-4000-9000-000000000001';
    c2 uuid := '00000000-0000-4000-9000-000000000002';
    c3 uuid := '00000000-0000-4000-9000-000000000003';
    r2 uuid := '00000000-0000-4000-9000-000000000005';
    tr uuid := '00000000-0000-4000-9000-000000000006';
    foreign_copy uuid :=
        '00000000-0000-4000-9000-000000000007';
    selected uuid[];
    blocked uuid;
    r jsonb;
    p public.profiles%ROWTYPE;
    before_balance bigint;
    before_xp bigint;
    before_count bigint;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    SELECT coins,xp INTO before_balance,before_xp
    FROM public.profiles WHERE id = a;

    SELECT count(*) INTO before_count
    FROM public.user_cards WHERE user_id = a;

    r := public.recycle_quote();

    IF (r ->> 'count')::integer <> 3
       OR (r ->> 'base')::integer <> 36
       OR (r ->> 'bonus')::integer <> 8
       OR (r ->> 'total')::integer <> 44 THEN
        RAISE EXCEPTION 'Devis incorrect : %',r;
    END IF;

    RAISE NOTICE 'OK 05 - Bonus arrondi par rarete';

    FOREACH blocked IN ARRAY ARRAY[c1,tr,foreign_copy]
    LOOP
        BEGIN
            PERFORM public.recycle_copies(
                ARRAY[blocked],10
            );
            RAISE EXCEPTION 'Carte protegee acceptee';
        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM <> 'Les doublons ont change' THEN
                RAISE;
            END IF;
        END;
    END LOOP;

    RAISE NOTICE 'OK 06 - Cartes protegees et tierces refusees';

    BEGIN
        PERFORM public.recycle_copies(ARRAY[c2,c2],16);
        RAISE EXCEPTION 'Identifiant repete accepte';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    RAISE NOTICE 'OK 07 - Identifiants repetes refuses';

    BEGIN
        PERFORM public.recycle_copies(
            ARRAY[c2,r2],37,
            ARRAY['commune','rare']::public.card_rarity[]
        );
        RAISE EXCEPTION 'Selection obsolete acceptee';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Les doublons ont change' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 08 - Selection obsolete refusee';

    selected := ARRAY[c2,c3,r2];

    BEGIN
        PERFORM public.recycle_copies(selected,43);
        RAISE EXCEPTION 'Gain falsifie accepte';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Le gain a change' THEN
            RAISE;
        END IF;
    END;

    IF (SELECT coins FROM public.profiles WHERE id = a)
           <> before_balance
       OR (SELECT xp FROM public.profiles WHERE id = a)
           <> before_xp
       OR (SELECT count(*) FROM public.user_cards
           WHERE user_id = a) <> before_count THEN
        RAISE EXCEPTION 'Operation refusee non atomique';
    END IF;

    RAISE NOTICE 'OK 09 - Gain falsifie refuse sans perte';

    r := public.recycle_copies(
        selected,44,
        ARRAY['commune','rare']::public.card_rarity[]
    );

    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = a;

    IF (r ->> 'count')::integer <> 3
       OR (r ->> 'gain')::integer <> 44
       OR (r ->> 'xp')::integer <> 30
       OR p.mission_recycled <> 3
       OR p.recycled_total <> 52
       OR (SELECT count(*) FROM public.user_cards
           WHERE user_id = a) <> before_count - 3 THEN
        RAISE EXCEPTION 'Recyclage groupe incorrect';
    END IF;

    RAISE NOTICE 'OK 10 - Recyclage, Zen, XP et missions';

    IF (r ->> 'secret_unlocked')::boolean
           IS DISTINCT FROM true
       OR NOT (
           (public.secret_state() -> 'claimed') ? 'recycle'
       )
       OR p.coins <> before_balance + 344
       OR p.xp <> before_xp + 180 THEN
        RAISE EXCEPTION 'Secret recyclage incorrect';
    END IF;

    RAISE NOTICE 'OK 11 - Maître Alchimiste credite';

    BEGIN
        PERFORM public.recycle_copies(selected,44);
        RAISE EXCEPTION 'Double recyclage autorise';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Les doublons ont change' THEN
            RAISE;
        END IF;
    END;

    IF (public.recycle_quote() ->> 'count')::integer <> 0
    THEN
        RAISE EXCEPTION 'Dernieres copies recyclables';
    END IF;

    RAISE NOTICE 'OK 12 - Double recyclage bloque';

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    IF (public.recycle_quote() ->> 'count')::integer <> 0
       OR (SELECT coins FROM public.profiles
           WHERE id = b) <> 500
       OR (SELECT count(*) FROM public.user_cards
           WHERE user_id = b) <> 1 THEN
        RAISE EXCEPTION 'Isolation incorrecte';
    END IF;

    RAISE NOTICE 'OK 13 - Comptes isoles';
END;
$$;

RESET ROLE;

DO $$
BEGIN
    IF has_function_privilege(
        'anon','public.recycle_quote()','EXECUTE'
    ) OR has_function_privilege(
        'anon',
        'public.recycle_copies(uuid[],bigint,public.card_rarity[])',
        'EXECUTE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.recycle_candidates(uuid)',
        'EXECUTE'
    ) OR has_table_privilege(
        'authenticated','public.user_cards','DELETE'
    ) OR has_column_privilege(
        'authenticated','public.profiles','coins','UPDATE'
    ) OR has_column_privilege(
        'authenticated','public.profiles',
        'subscription_tier','UPDATE'
    ) THEN
        RAISE EXCEPTION 'Permissions dangereuses';
    END IF;

    RAISE NOTICE 'OK 14 - Permissions securisees';
END;
$$;

ROLLBACK TO SAVEPOINT tests_recycle;

DO $$
BEGIN
    IF (SELECT count(*) FROM public.cards) <> 6756
       OR EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (
           SELECT 1 FROM zenkai_private.secret_claims
       ) THEN
        RAISE EXCEPTION 'Donnees de test residuelles';
    END IF;
END;
$$;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.user_cards) AS collections,
    (SELECT count(*) FROM public.cards) AS cartes,
    (SELECT count(*) FROM zenkai_private.secret_claims)
        AS secrets_reclames;
