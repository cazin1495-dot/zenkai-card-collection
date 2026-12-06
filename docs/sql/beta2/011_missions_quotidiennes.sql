BEGIN;

DO $$
BEGIN
    IF to_regprocedure(
        'public.redeem_mythic_seal(uuid)'
    ) IS NULL THEN
        RAISE EXCEPTION 'Script 010 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

-- Bonus de connexion individuel et permanent.
ALTER TABLE public.profiles
    ADD COLUMN daily_login_streak integer
        NOT NULL DEFAULT 0
        CHECK (daily_login_streak BETWEEN 0 AND 7),
    ADD COLUMN daily_login_last_claim date,
    ADD CONSTRAINT daily_login_consistency CHECK (
        (
            daily_login_streak = 0
            AND daily_login_last_claim IS NULL
        )
        OR (
            daily_login_streak BETWEEN 1 AND 7
            AND daily_login_last_claim IS NOT NULL
        )
    );

-- Rotation exacte des missions de quests.ts.
CREATE FUNCTION zenkai_private.daily_quests(
    _day date
)
RETURNS TABLE (
    mission_id text,
    target integer,
    zen integer,
    xp integer
)
LANGUAGE sql
STABLE
STRICT
SET search_path = ''
AS $$
    WITH seed AS (
        SELECT to_char(_day, 'YYYYMMDD')::integer AS n
    )
    SELECT v.mission_id, v.target, v.zen, v.xp
    FROM seed s
    CROSS JOIN (VALUES
        ('open3',    0,  2, 100, 40),
        ('open3',    1,  3, 120, 50),
        ('open3',    2,  4, 150, 60),
        ('open10',   0,  6, 220, 75),
        ('open10',   1,  8, 280, 90),
        ('open10',   2, 10, 350, 100),
        ('recycle5', 0,  2, 100, 45),
        ('recycle5', 1,  3, 125, 60),
        ('recycle5', 2,  5, 150, 75)
    ) AS v(mission_id, variant, target, zen, xp)
    WHERE v.variant = CASE v.mission_id
        WHEN 'open3' THEN s.n % 3
        WHEN 'open10' THEN (s.n * 2 + 1) % 3
        WHEN 'recycle5' THEN (s.n + 2) % 3
    END;
$$;

CREATE FUNCTION zenkai_private.daily_login_rewards()
RETURNS TABLE (
    day_number integer,
    zen integer,
    xp integer
)
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    VALUES
        (1, 100, 50),
        (2, 150, 75),
        (3, 200, 100),
        (4, 250, 125),
        (5, 350, 150),
        (6, 500, 200),
        (7, 1000, 400);
$$;

-- Etat du cycle de connexion.
CREATE FUNCTION zenkai_private.daily_login_state(
    _last_claim date,
    _streak integer,
    _today date
)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
    next_day integer;
BEGIN
    IF _last_claim > _today THEN
        RAISE EXCEPTION 'Date de connexion incoherente';
    END IF;

    IF _last_claim = _today THEN
        RETURN jsonb_build_object(
            'streak', _streak,
            'day', _streak,
            'claimed', true
        );
    END IF;

    next_day := CASE
        WHEN _last_claim = _today - 1
             AND _streak < 7
        THEN _streak + 1
        ELSE 1
    END;

    RETURN jsonb_build_object(
        'streak', next_day - 1,
        'day', next_day,
        'claimed', false
    );
END;
$$;

-- Attribution interne du bonus de connexion.
CREATE FUNCTION zenkai_private.claim_daily_login(
    _user_id uuid,
    _now timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    p public.profiles%ROWTYPE;
    v_today date;
    v_state jsonb;
    v_day integer;
    reward record;
BEGIN
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = _user_id
    FOR UPDATE;

    v_today := (
        COALESCE(_now, clock_timestamp())
        AT TIME ZONE 'UTC'
    )::date;

    v_state := zenkai_private.daily_login_state(
        p.daily_login_last_claim,
        p.daily_login_streak,
        v_today
    );

    IF (v_state ->> 'claimed')::boolean THEN
        RAISE EXCEPTION 'Bonus deja reclame aujourd hui';
    END IF;

    v_day := (v_state ->> 'day')::integer;

    SELECT * INTO STRICT reward
    FROM zenkai_private.daily_login_rewards()
    WHERE day_number = v_day;

    UPDATE public.profiles
    SET daily_login_streak = v_day,
        daily_login_last_claim = v_today,
        coins = coins + reward.zen
    WHERE id = _user_id;

    PERFORM zenkai_private.award_xp(
        _user_id, reward.xp
    );

    RETURN jsonb_build_object(
        'day', v_day,
        'zen', reward.zen,
        'xp', reward.xp
    );
END;
$$;

-- Attribution interne d'une mission quotidienne.
CREATE FUNCTION zenkai_private.claim_daily_quest(
    _user_id uuid,
    _mission text,
    _now timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    p public.profiles%ROWTYPE;
    v_now timestamptz;
    reward record;
    progress integer;
BEGIN
    PERFORM 1
    FROM public.profiles
    WHERE id = _user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil introuvable';
    END IF;

    v_now := COALESCE(_now, clock_timestamp());

    PERFORM zenkai_private.sync_daily(
        _user_id, v_now
    );

    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = _user_id;

    SELECT * INTO reward
    FROM zenkai_private.daily_quests(
        (v_now AT TIME ZONE 'UTC')::date
    )
    WHERE mission_id = _mission;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Mission inconnue'
            USING ERRCODE = '22023';
    END IF;

    IF _mission = ANY(p.mission_claims) THEN
        RAISE EXCEPTION 'Mission deja reclamee';
    END IF;

    progress := CASE _mission
        WHEN 'open3' THEN p.mission_opened
        WHEN 'open10' THEN p.mission_opened
        WHEN 'recycle5' THEN p.mission_recycled
    END;

    IF progress < reward.target THEN
        RAISE EXCEPTION 'Objectif non atteint';
    END IF;

    UPDATE public.profiles
    SET coins = coins + reward.zen,
        mission_claims = array_append(
            mission_claims, _mission
        )
    WHERE id = _user_id;

    PERFORM zenkai_private.award_xp(
        _user_id, reward.xp
    );

    RETURN jsonb_build_object(
        'mission', _mission,
        'zen', reward.zen,
        'xp', reward.xp
    );
END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.daily_quests(date),
    zenkai_private.daily_login_rewards(),
    zenkai_private.daily_login_state(date,integer,date),
    zenkai_private.claim_daily_login(uuid,timestamptz),
    zenkai_private.claim_daily_quest(uuid,text,timestamptz)
FROM PUBLIC, anon, authenticated;

-- Fonctions publiques reservees au compte connecte.
CREATE FUNCTION public.claim_daily_login()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    RETURN zenkai_private.claim_daily_login(auth.uid());
END;
$$;

CREATE FUNCTION public.claim_mission(
    _mission text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    RETURN zenkai_private.claim_daily_quest(
        auth.uid(), _mission
    );
END;
$$;

-- Etat officiel du compte et des missions.
CREATE FUNCTION public.game_state()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    v_now timestamptz;
    v_today date;
    v_missions jsonb;
    v_login jsonb;
    v_pity integer;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    PERFORM 1
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil introuvable';
    END IF;

    v_now := clock_timestamp();
    v_today := (v_now AT TIME ZONE 'UTC')::date;

    PERFORM zenkai_private.sync_daily(u, v_now);

    p := zenkai_private.refresh_booster_stock(
        u, v_now
    );

    SELECT counter INTO STRICT v_pity
    FROM public.booster_pity
    WHERE user_id = u;

    v_login := zenkai_private.daily_login_state(
        p.daily_login_last_claim,
        p.daily_login_streak,
        v_today
    );

    SELECT jsonb_agg(
        jsonb_build_object(
            'id', q.mission_id,
            'target', q.target,
            'reward', q.zen,
            'xp', q.xp,
            'daily', true,
            'progress', CASE q.mission_id
                WHEN 'recycle5' THEN p.mission_recycled
                ELSE p.mission_opened
            END,
            'claimed', q.mission_id = ANY(p.mission_claims),
            'label', CASE q.mission_id
                WHEN 'recycle5' THEN
                    'Recycler ' || q.target ||
                    ' doublons aujourd''hui'
                ELSE
                    'Ouvrir ' || q.target ||
                    ' boosters aujourd''hui'
            END
        )
        ORDER BY CASE q.mission_id
            WHEN 'open3' THEN 1
            WHEN 'open10' THEN 2
            ELSE 3
        END
    )
    INTO v_missions
    FROM zenkai_private.daily_quests(v_today) q;

    RETURN to_jsonb(p) || jsonb_build_object(
        'pity', v_pity,
        'daily_login', v_login,
        'daily_missions', v_missions,
        'server_time', v_now,
        'mission_day', v_today,
        'next_daily_reset',
            (v_today + 1)::timestamp AT TIME ZONE 'UTC'
    );
END;
$$;

REVOKE ALL ON FUNCTION
    public.claim_daily_login(),
    public.claim_mission(text),
    public.game_state()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.claim_daily_login(),
    public.claim_mission(text),
    public.game_state()
TO authenticated;

-- TESTS TEMPORAIRES.
SAVEPOINT tests_daily;

INSERT INTO auth.users (id, email)
VALUES
('00000000-0000-4000-8000-000000000001',
 'daily-a@example.invalid'),
('00000000-0000-4000-8000-000000000002',
 'daily-b@example.invalid');

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';
    t timestamptz := '2026-01-01 12:00:00+00';
    p public.profiles%ROWTYPE;
    r jsonb;
    d integer;
    total_zen integer := 0;
    total_xp integer := 0;
BEGIN
    IF (
        SELECT array_agg(target ORDER BY mission_id)
        FROM zenkai_private.daily_quests('2026-01-01')
    ) IS DISTINCT FROM ARRAY[8,2,5]
    OR (
        SELECT array_agg(target ORDER BY mission_id)
        FROM zenkai_private.daily_quests('2026-01-02')
    ) IS DISTINCT FROM ARRAY[6,3,2]
    OR (
        SELECT array_agg(target ORDER BY mission_id)
        FROM zenkai_private.daily_quests('2026-01-03')
    ) IS DISTINCT FROM ARRAY[10,4,3]
    THEN
        RAISE EXCEPTION 'Rotation incorrecte';
    END IF;

    RAISE NOTICE 'OK 01 - Rotation des missions conforme';

    UPDATE public.profiles
    SET mission_started_at = t
    WHERE id = a;

    BEGIN
        PERFORM zenkai_private.claim_daily_quest(
            a, 'open3', t
        );
        RAISE EXCEPTION 'Mission prematuree autorisee';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Objectif non atteint' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 02 - Objectif obligatoire';

    UPDATE public.profiles
    SET mission_opened = 8,
        mission_recycled = 5,
        mission_cards = 40
    WHERE id = a;

    PERFORM zenkai_private.claim_daily_quest(a,'open3',t);
    PERFORM zenkai_private.claim_daily_quest(a,'open10',t);
    PERFORM zenkai_private.claim_daily_quest(a,'recycle5',t);

    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = a;

    IF p.coins <> 1030
       OR p.xp <> 205
       OR cardinality(p.mission_claims) <> 3 THEN
        RAISE EXCEPTION 'Recompenses incorrectes';
    END IF;

    RAISE NOTICE 'OK 03 - Trois missions et recompenses conformes';

    BEGIN
        PERFORM zenkai_private.claim_daily_quest(
            a, 'open3', t
        );
        RAISE EXCEPTION 'Double recompense autorisee';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Mission deja reclamee' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 04 - Double recompense bloquee';

    PERFORM zenkai_private.sync_daily(
        a, '2026-01-01 23:59:59+00'
    );

    IF (SELECT mission_opened
        FROM public.profiles WHERE id = a) <> 8 THEN
        RAISE EXCEPTION 'Reinitialisation prematuree';
    END IF;

    PERFORM zenkai_private.sync_daily(
        a, '2026-01-02 00:00:00+00'
    );

    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = a;

    IF p.mission_opened <> 0
       OR p.mission_recycled <> 0
       OR p.mission_cards <> 0
       OR cardinality(p.mission_claims) <> 0
       OR p.coins <> 1030
       OR p.xp <> 205 THEN
        RAISE EXCEPTION 'Reinitialisation incorrecte';
    END IF;

    RAISE NOTICE 'OK 05 - Reinitialisation a minuit UTC';

    FOR d IN 1..7 LOOP
        r := zenkai_private.claim_daily_login(
            b, t + (d - 1) * interval '1 day'
        );

        IF (r ->> 'day')::integer <> d THEN
            RAISE EXCEPTION 'Serie incorrecte';
        END IF;

        total_zen := total_zen + (r ->> 'zen')::integer;
        total_xp := total_xp + (r ->> 'xp')::integer;

        IF d = 1 THEN
            IF (r ->> 'zen')::integer <> 100
               OR (r ->> 'xp')::integer <> 50 THEN
                RAISE EXCEPTION 'Premier bonus incorrect';
            END IF;

            RAISE NOTICE 'OK 06 - Premier bonus';

            BEGIN
                PERFORM zenkai_private.claim_daily_login(b,t);
                RAISE EXCEPTION 'Double bonus autorise';
            EXCEPTION WHEN raise_exception THEN
                IF SQLERRM <> 'Bonus deja reclame aujourd hui'
                THEN
                    RAISE;
                END IF;
            END;

            RAISE NOTICE 'OK 07 - Bonus unique par jour';
        END IF;
    END LOOP;

    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = b;

    IF total_zen <> 2550
       OR total_xp <> 1100
       OR p.xp <> 1100
       OR p.level <> 2
       OR p.coins <> 3150
       OR p.daily_login_streak <> 7 THEN
        RAISE EXCEPTION 'Cycle de sept jours incorrect';
    END IF;

    RAISE NOTICE 'OK 08 - Cycle complet et recompenses conformes';

    r := zenkai_private.claim_daily_login(
        b, t + interval '7 days'
    );

    IF (r ->> 'day')::integer <> 1 THEN
        RAISE EXCEPTION 'Nouveau cycle incorrect';
    END IF;

    RAISE NOTICE 'OK 09 - Nouveau cycle apres le jour 7';

    r := zenkai_private.claim_daily_login(
        b, t + interval '9 days'
    );

    IF (r ->> 'day')::integer <> 1 THEN
        RAISE EXCEPTION 'Serie interrompue incorrecte';
    END IF;

    RAISE NOTICE 'OK 10 - Serie remise a zero apres absence';
END;
$$;

-- Test des fonctions accessibles aux joueurs.
SET LOCAL ROLE authenticated;

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    r jsonb;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub', a::text, true
    );

    r := public.game_state();

    IF r ->> 'id' IS DISTINCT FROM a::text
       OR jsonb_array_length(r -> 'daily_missions') <> 3
       OR (r -> 'daily_login' ->> 'claimed')::boolean THEN
        RAISE EXCEPTION 'Etat du joueur incorrect';
    END IF;

    r := public.claim_daily_login();

    IF (r ->> 'day')::integer <> 1
       OR (r ->> 'zen')::integer <> 100 THEN
        RAISE EXCEPTION 'Bonus public incorrect';
    END IF;

    r := public.game_state();

    IF NOT (r -> 'daily_login' ->> 'claimed')::boolean THEN
        RAISE EXCEPTION 'Etat non synchronise';
    END IF;

    BEGIN
        PERFORM public.claim_mission('mission_inconnue');
        RAISE EXCEPTION 'Mission inconnue acceptee';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    RAISE NOTICE 'OK 11 - Fonctions publiques et etat du compte';
END;
$$;

RESET ROLE;

DO $$
BEGIN
    IF has_function_privilege(
        'anon','public.game_state()','EXECUTE'
    ) OR has_function_privilege(
        'anon','public.claim_daily_login()','EXECUTE'
    ) OR has_function_privilege(
        'anon','public.claim_mission(text)','EXECUTE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.claim_daily_login(uuid,timestamptz)',
        'EXECUTE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.claim_daily_quest(uuid,text,timestamptz)',
        'EXECUTE'
    ) OR has_column_privilege(
        'authenticated','public.profiles',
        'daily_login_streak','UPDATE'
    ) OR has_column_privilege(
        'authenticated','public.profiles',
        'daily_login_last_claim','UPDATE'
    ) OR has_column_privilege(
        'authenticated','public.profiles',
        'mission_claims','UPDATE'
    ) THEN
        RAISE EXCEPTION 'Permissions dangereuses';
    END IF;

    RAISE NOTICE 'OK 12 - Permissions et compteurs proteges';
END;
$$;

ROLLBACK TO SAVEPOINT tests_daily;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.user_cards) AS collections,
    (SELECT count(*) FROM public.cards) AS cartes;
