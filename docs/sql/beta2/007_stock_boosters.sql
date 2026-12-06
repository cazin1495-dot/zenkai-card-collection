BEGIN;

DO $$
BEGIN
    IF to_regprocedure(
        'zenkai_private.award_xp(uuid,bigint)'
    ) IS NULL THEN
        RAISE EXCEPTION 'Script 006 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

-- Capacites et abonnements geres par le serveur.
ALTER TABLE public.profiles
    ADD COLUMN subscription_tier text
        NOT NULL DEFAULT 'free'
        CHECK (
            subscription_tier IN (
                'free', 'plus', 'premium', 'ultimate'
            )
        ),
    ADD COLUMN stock_capacity integer
        NOT NULL DEFAULT 15
        CHECK (stock_capacity IN (15, 20, 25, 30)),
    ADD CONSTRAINT profiles_stock_maximum
        CHECK (boosters_stored <= 30);

CREATE FUNCTION zenkai_private.stock_capacity(
    _tier text
)
RETURNS integer
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = ''
AS $$
    SELECT CASE _tier
        WHEN 'free' THEN 15
        WHEN 'plus' THEN 20
        WHEN 'premium' THEN 25
        WHEN 'ultimate' THEN 30
    END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.stock_capacity(text)
    FROM PUBLIC, anon, authenticated;

-- Recharge interne avec verrouillage du profil.
CREATE FUNCTION zenkai_private.refresh_booster_stock(
    _user_id uuid,
    _now timestamptz DEFAULT NULL
)
RETURNS public.profiles
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    p public.profiles%ROWTYPE;
    previous_cap integer;
    capacity integer;
    gained integer;
    v_now timestamptz;
BEGIN
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = _user_id
    FOR UPDATE;

    v_now := COALESCE(_now, clock_timestamp());

    previous_cap := p.stock_capacity;

    capacity := zenkai_private.stock_capacity(
        p.subscription_tier
    );

    IF p.boosters_stored < previous_cap THEN
        gained := least(
            previous_cap - p.boosters_stored,
            greatest(
                0,
                floor(
                    extract(epoch FROM (
                        v_now - p.stock_updated_at
                    )) / 600
                )
            )
        )::integer;

        IF gained > 0 THEN
            p.boosters_stored :=
                p.boosters_stored + gained;

            IF p.boosters_stored = previous_cap THEN
                p.stock_updated_at := v_now;
            ELSE
                p.stock_updated_at :=
                    p.stock_updated_at
                    + gained * interval '10 minutes';
            END IF;
        END IF;
    END IF;

    -- Conserver les boosters acquis lors d'un changement
    -- de capacite, meme apres une baisse d'abonnement.
    IF capacity <> previous_cap THEN
        IF p.boosters_stored >= previous_cap
           OR p.boosters_stored >= capacity THEN
            p.stock_updated_at := v_now;
        END IF;

        p.stock_capacity := capacity;
    END IF;

    UPDATE public.profiles
    SET boosters_stored = p.boosters_stored,
        stock_updated_at = p.stock_updated_at,
        stock_capacity = p.stock_capacity
    WHERE id = _user_id;

    RETURN p;
END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.refresh_booster_stock(uuid, timestamptz)
    FROM PUBLIC, anon, authenticated;

-- Tests avant validation definitive.
SAVEPOINT tests_stock;

INSERT INTO auth.users (id, email)
VALUES (
    '00000000-0000-4000-8000-000000000001',
    'stock@example.invalid'
);

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
    t timestamptz := '2026-01-01 12:00:00+00';
    p public.profiles%ROWTYPE;
BEGIN
    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = u;

    IF p.boosters_stored <> 15
       OR p.stock_capacity <> 15
       OR p.subscription_tier <> 'free' THEN
        RAISE EXCEPTION 'Stock initial incorrect';
    END IF;

    RAISE NOTICE 'OK 01 - Stock initial gratuit';

    IF zenkai_private.stock_capacity('free') <> 15
       OR zenkai_private.stock_capacity('plus') <> 20
       OR zenkai_private.stock_capacity('premium') <> 25
       OR zenkai_private.stock_capacity('ultimate') <> 30 THEN
        RAISE EXCEPTION 'Capacites incorrectes';
    END IF;

    RAISE NOTICE 'OK 02 - Quatre capacites conformes';

    UPDATE public.profiles
    SET boosters_stored = 10,
        stock_updated_at = t
    WHERE id = u;

    p := zenkai_private.refresh_booster_stock(
        u, t + interval '9 minutes 59 seconds'
    );

    IF p.boosters_stored <> 10 THEN
        RAISE EXCEPTION 'Recharge prematuree';
    END IF;

    RAISE NOTICE 'OK 03 - Delai minimum respecte';

    p := zenkai_private.refresh_booster_stock(
        u, t + interval '10 minutes'
    );

    IF p.boosters_stored <> 11 THEN
        RAISE EXCEPTION 'Recharge manquante';
    END IF;

    RAISE NOTICE 'OK 04 - Recharge apres 10 minutes';

    p := zenkai_private.refresh_booster_stock(
        u, t + interval '25 minutes'
    );

    IF p.boosters_stored <> 12
       OR p.stock_updated_at <> t + interval '20 minutes' THEN
        RAISE EXCEPTION 'Temps restant perdu';
    END IF;

    RAISE NOTICE 'OK 05 - Temps restant conserve';

    p := zenkai_private.refresh_booster_stock(
        u, t + interval '1 hour'
    );

    IF p.boosters_stored <> 15
       OR p.stock_updated_at <> t + interval '1 hour' THEN
        RAISE EXCEPTION 'Plafond incorrect';
    END IF;

    RAISE NOTICE 'OK 06 - Stock plafonne a 15';

    p := zenkai_private.refresh_booster_stock(
        u, t + interval '2 hours'
    );

    IF p.boosters_stored <> 15 THEN
        RAISE EXCEPTION 'Accumulation au-dela du plafond';
    END IF;

    RAISE NOTICE 'OK 07 - Aucun depassement du stock';

    UPDATE public.profiles
    SET subscription_tier = 'plus'
    WHERE id = u;

    p := zenkai_private.refresh_booster_stock(
        u, t + interval '2 hours'
    );

    IF p.stock_capacity <> 20
       OR p.boosters_stored <> 15
       OR p.stock_updated_at <> t + interval '2 hours' THEN
        RAISE EXCEPTION 'Changement de capacite incorrect';
    END IF;

    p := zenkai_private.refresh_booster_stock(
        u, t + interval '130 minutes'
    );

    IF p.boosters_stored <> 16 THEN
        RAISE EXCEPTION 'Recharge abonnement incorrecte';
    END IF;

    RAISE NOTICE 'OK 08 - Capacite superieure respectee';

    UPDATE public.profiles
    SET subscription_tier = 'free'
    WHERE id = u;

    p := zenkai_private.refresh_booster_stock(
        u, t + interval '130 minutes'
    );

    IF p.stock_capacity <> 15
       OR p.boosters_stored <> 16 THEN
        RAISE EXCEPTION 'Boosters acquis perdus';
    END IF;

    p := zenkai_private.refresh_booster_stock(
        u, t + interval '3 hours'
    );

    IF p.boosters_stored <> 16 THEN
        RAISE EXCEPTION 'Recharge apres baisse incorrecte';
    END IF;

    RAISE NOTICE 'OK 09 - Retour gratuit sans perte';

    IF has_column_privilege(
        'authenticated', 'public.profiles',
        'subscription_tier', 'UPDATE'
    ) OR has_column_privilege(
        'authenticated', 'public.profiles',
        'stock_capacity', 'UPDATE'
    ) OR has_column_privilege(
        'authenticated', 'public.profiles',
        'boosters_stored', 'UPDATE'
    ) OR has_column_privilege(
        'authenticated', 'public.profiles',
        'stock_updated_at', 'UPDATE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.refresh_booster_stock(uuid,timestamptz)',
        'EXECUTE'
    ) OR has_function_privilege(
        'anon',
        'zenkai_private.refresh_booster_stock(uuid,timestamptz)',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Permissions de stock dangereuses';
    END IF;

    RAISE NOTICE 'OK 10 - Stock et abonnements proteges';
END;
$$;

ROLLBACK TO SAVEPOINT tests_stock;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.cards) AS cartes;
