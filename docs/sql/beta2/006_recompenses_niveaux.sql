BEGIN;

DO $$
BEGIN
    IF to_regprocedure(
        'zenkai_private.xp_required_for_level(integer)'
    ) IS NULL THEN
        RAISE EXCEPTION 'Script 005 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

CREATE TABLE zenkai_private.level_rewards (
    level integer PRIMARY KEY
        CHECK (level BETWEEN 2 AND 350),
    zen integer NOT NULL CHECK (zen >= 0),
    boosters jsonb NOT NULL DEFAULT '{}',
    cosmetics text[] NOT NULL DEFAULT '{}',
    showcase_slots integer NOT NULL DEFAULT 0
        CHECK (showcase_slots >= 0)
);

REVOKE ALL ON zenkai_private.level_rewards
    FROM PUBLIC, anon, authenticated;

-- Recompenses classiques.
INSERT INTO zenkai_private.level_rewards
    (level, zen, boosters)
SELECT level, 100, '{"classique":1}'::jsonb
FROM generate_series(2, 350) AS levels(level)
WHERE level % 15 <> 0 AND level <> 350;

-- Recompenses des paliers speciaux.
INSERT INTO zenkai_private.level_rewards
    (level, zen, boosters, cosmetics, showcase_slots)
VALUES
(15, 300, '{"rare":1}', '{}', 0),
(30, 500, '{"epique":1}', '{cadre_argent}', 0),
(45, 750, '{"epique":2}', '{}', 1),
(60, 1000, '{"legendaire":1}', '{}', 0),
(75, 0, '{"sceau_mythique":1}', '{cadre_or}', 0),
(90, 1500, '{"legendaire":2}', '{}', 1),
(105, 2000, '{}', '{banniere_personnalisable}', 0),
(120, 0, '{"sceau_mythique":1}', '{aura_profil}', 0),
(135, 2500, '{"divin_1":1}', '{}', 0),
(150, 3000, '{"divin_1":2}',
    '{couronne,aura_cosmique,banniere_divinite}', 0),
(165, 2000, '{"legendaire":2}', '{}', 0),
(180, 2500, '{"divin_1":1}', '{cadre_celeste}', 0),
(195, 2500, '{"divin_2":1}', '{}', 0),
(210, 3000, '{}', '{}', 1),
(225, 3000, '{"sceau_mythique":2}', '{}', 0),
(240, 3500, '{}', '{aura_astrale}', 0),
(255, 4000, '{"divin_2":2}', '{}', 0),
(270, 4500, '{}', '{banniere_animee_exclusive}', 0),
(285, 4500, '{"divin_3":1}', '{cadre_cosmique}', 0),
(300, 5000, '{"divin_3":2}', '{couronne_celeste}', 0),
(315, 5000, '{}', '{aura_divine}', 1),
(330, 6000, '{"divin_ultime":1}', '{}', 0),
(345, 7500, '{}', '{cadre_ultime,banniere_omnipotence}', 0),
(350, 10000, '{"divin_ultime":3}',
    '{couronne_ultime,aura_ultime,banniere_zenkai_ultime}', 0);

-- Attribution interne et atomique de l'XP.
CREATE FUNCTION zenkai_private.award_xp(
    _user_id uuid,
    _amount bigint
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    p public.profiles%ROWTYPE;
    reward zenkai_private.level_rewards%ROWTYPE;
    item record;
    spent bigint;
    unlocked jsonb;
BEGIN
    IF _amount IS NULL OR _amount < 0 THEN
        RAISE EXCEPTION 'Gain XP invalide';
    END IF;

    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = _user_id
    FOR UPDATE;

    IF _amount > 9007199254740991 - p.xp THEN
        RAISE EXCEPTION 'Limite XP depassee';
    END IF;

    SELECT COALESCE(sum(
        zenkai_private.xp_required_for_level(n)
    ), 0)
    INTO spent
    FROM generate_series(1, p.level - 1) AS levels(n);

    IF p.xp < spent OR (
        p.level < 350 AND
        p.xp >= spent +
            zenkai_private.xp_required_for_level(p.level)
    ) THEN
        RAISE EXCEPTION 'Progression incoherente';
    END IF;

    p.xp := p.xp + _amount;

    WHILE p.level < 350 LOOP
        EXIT WHEN p.xp < spent +
            zenkai_private.xp_required_for_level(p.level);

        spent := spent +
            zenkai_private.xp_required_for_level(p.level);

        p.level := p.level + 1;

        SELECT * INTO STRICT reward
        FROM zenkai_private.level_rewards
        WHERE level = p.level;

        p.coins := p.coins + reward.zen;

        FOR item IN
            SELECT key, value
            FROM jsonb_each_text(reward.boosters)
        LOOP
            p.reward_packs := jsonb_set(
                p.reward_packs,
                ARRAY[item.key],
                to_jsonb(
                    COALESCE(
                        (p.reward_packs ->> item.key)::bigint, 0
                    ) + item.value::bigint
                ),
                true
            );
        END LOOP;

        SELECT COALESCE(
            jsonb_agg(DISTINCT value ORDER BY value),
            '[]'::jsonb
        )
        INTO unlocked
        FROM jsonb_array_elements(
            COALESCE(p.cosmetics -> 'unlocked', '[]'::jsonb)
            || to_jsonb(reward.cosmetics)
        );

        p.cosmetics := jsonb_set(
            p.cosmetics, '{unlocked}', unlocked, true
        );

        p.cosmetics := jsonb_set(
            p.cosmetics,
            '{showcaseSlots}',
            to_jsonb(
                COALESCE(
                    (p.cosmetics ->> 'showcaseSlots')::integer,
                    0
                ) + reward.showcase_slots
            ),
            true
        );
    END LOOP;

    UPDATE public.profiles
    SET xp = p.xp,
        level = p.level,
        coins = p.coins,
        reward_packs = p.reward_packs,
        cosmetics = p.cosmetics
    WHERE id = _user_id;
END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.award_xp(uuid, bigint)
    FROM PUBLIC, anon, authenticated;

-- Tests temporaires avant validation.
SAVEPOINT tests_progression;

INSERT INTO auth.users (id, email)
VALUES (
    '00000000-0000-4000-8000-000000000001',
    'progression@example.invalid'
);

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
    p public.profiles%ROWTYPE;
    total_xp bigint;
BEGIN
    IF (SELECT count(*) FROM zenkai_private.level_rewards)
        <> 349 THEN
        RAISE EXCEPTION 'Recompenses incompletes';
    END IF;

    RAISE NOTICE 'OK 01 - 349 recompenses disponibles';

    PERFORM zenkai_private.award_xp(u, 599);

    SELECT * INTO p FROM public.profiles WHERE id = u;

    IF p.level <> 1 OR p.coins <> 500 OR p.xp <> 599 THEN
        RAISE EXCEPTION 'Progression prematuree';
    END IF;

    RAISE NOTICE 'OK 02 - Seuil XP respecte';

    PERFORM zenkai_private.award_xp(u, 1);

    SELECT * INTO p FROM public.profiles WHERE id = u;

    IF p.level <> 2 OR p.coins <> 600
        OR p.reward_packs IS DISTINCT FROM
            '{"classique":1}'::jsonb THEN
        RAISE EXCEPTION 'Recompense classique incorrecte';
    END IF;

    RAISE NOTICE 'OK 03 - Recompense classique';

    SELECT sum(zenkai_private.xp_required_for_level(n))
    INTO total_xp
    FROM generate_series(1, 349) AS levels(n);

    PERFORM zenkai_private.award_xp(u, total_xp - 600);

    SELECT * INTO p FROM public.profiles WHERE id = u;

    IF p.level <> 350 OR p.xp <> total_xp THEN
        RAISE EXCEPTION 'Niveau maximal incorrect';
    END IF;

    RAISE NOTICE 'OK 04 - Progression jusqu au niveau 350';

    IF p.coins <> 107550 THEN
        RAISE EXCEPTION 'Total Zen incorrect : %', p.coins;
    END IF;

    RAISE NOTICE 'OK 05 - Toutes les recompenses Zen';

    IF p.reward_packs IS DISTINCT FROM '{
        "classique":325,
        "rare":1,
        "epique":3,
        "legendaire":5,
        "sceau_mythique":4,
        "divin_1":4,
        "divin_2":3,
        "divin_3":3,
        "divin_ultime":4
    }'::jsonb THEN
        RAISE EXCEPTION 'Boosters incorrects : %', p.reward_packs;
    END IF;

    RAISE NOTICE 'OK 06 - Toutes les recompenses boosters';

    IF p.cosmetics -> 'showcaseSlots' IS DISTINCT FROM '4'::jsonb
       OR jsonb_array_length(p.cosmetics -> 'unlocked')
            IS DISTINCT FROM 18 THEN
        RAISE EXCEPTION 'Cosmetiques incorrects';
    END IF;

    RAISE NOTICE 'OK 07 - Cosmetiques et emplacements';

    PERFORM zenkai_private.award_xp(u, 1000);

    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = u
        AND level = 350
        AND coins = p.coins
        AND reward_packs = p.reward_packs
        AND cosmetics = p.cosmetics
        AND xp = total_xp + 1000
    ) THEN
        RAISE EXCEPTION 'Recompense attribuee deux fois';
    END IF;

    RAISE NOTICE 'OK 08 - Aucun doublon de recompense';

    IF has_function_privilege(
        'authenticated',
        'zenkai_private.award_xp(uuid,bigint)',
        'EXECUTE'
    ) OR has_function_privilege(
        'anon',
        'zenkai_private.award_xp(uuid,bigint)',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Attribution XP accessible aux joueurs';
    END IF;

    RAISE NOTICE 'OK 09 - Attribution XP privee';
END;
$$;

ROLLBACK TO SAVEPOINT tests_progression;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.cards) AS cartes,
    (SELECT count(*) FROM zenkai_private.level_rewards)
        AS recompenses;
