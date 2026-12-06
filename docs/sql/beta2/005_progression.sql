BEGIN;

DO $$
BEGIN
    IF to_regprocedure('zenkai_private.protect_catalogue()') IS NULL THEN
        RAISE EXCEPTION 'Mauvaise base de donnees';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

ALTER TABLE public.profiles
    DROP CONSTRAINT profiles_level_check,
    ADD CONSTRAINT profiles_level_check
        CHECK (level BETWEEN 1 AND 350);

ALTER TABLE public.booster_pity
    DROP CONSTRAINT booster_pity_counter_check,
    ADD CONSTRAINT booster_pity_counter_check
        CHECK (counter BETWEEN 0 AND 250);

CREATE FUNCTION zenkai_private.xp_required_for_level(
    _level integer
)
RETURNS integer
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = ''
AS $$
    WITH bounded AS (
        SELECT greatest(1, least(350, _level)) AS l
    )
    SELECT
        600
        + greatest(0, least(l, 25) - 1) * 25
        + greatest(0, least(l, 50) - 25) * 30
        + greatest(0, least(l, 100) - 50) * 35
        + greatest(0, least(l, 150) - 100) * 40
        + greatest(0, least(l, 200) - 150) * 45
        + greatest(0, least(l, 250) - 200) * 50
        + greatest(0, least(l, 300) - 250) * 55
        + greatest(0, l - 300) * 60
    FROM bounded;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.xp_required_for_level(integer)
    FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM (VALUES
            (1, 600),
            (25, 1200),
            (50, 1950),
            (100, 3700),
            (150, 5700),
            (200, 7950),
            (250, 10450),
            (300, 13200),
            (350, 16200)
        ) AS expected(lvl, xp)
        WHERE zenkai_private.xp_required_for_level(lvl) <> xp
    ) THEN
        RAISE EXCEPTION 'Courbe XP incorrecte';
    END IF;

    RAISE NOTICE 'OK - Courbe XP validee';
END;
$$;

COMMIT;

SELECT
    level,
    zenkai_private.xp_required_for_level(level)
        AS xp_required
FROM unnest(
    ARRAY[1,25,50,100,150,200,250,300,350]
) AS levels(level);
