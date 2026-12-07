-- 058 : recharge de Noel 2026, raccordement serveur.
-- Le calendrier reste FERME. Ne pas relancer 057.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';
DO $guard$
BEGIN
    IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.refresh_booster_stock(uuid,timestamptz)'))) IS DISTINCT FROM '9c7fa38301a2ebeec302fec889e39cef' THEN
        RAISE EXCEPTION 'Signature inattendue : refresh_booster_stock';
    END IF;
    IF md5(pg_get_functiondef(to_regprocedure('public.game_state()'))) IS DISTINCT FROM 'ae4616a93aa9f9029cff2cd224198b13' THEN
        RAISE EXCEPTION 'Signature inattendue : game_state';
    END IF;
    IF (SELECT count(*) FROM zenkai_private.advent_2026_settings) <> 1 OR
       EXISTS(SELECT 1 FROM zenkai_private.advent_2026_settings WHERE enabled_at IS NOT NULL) OR
       EXISTS(SELECT 1 FROM zenkai_private.advent_2026_claims) THEN
        RAISE EXCEPTION 'Calendrier deja actif ou socle incorrect';
    END IF;
END;
$guard$;

CREATE FUNCTION zenkai_private.advent_2026_recharge_seconds(_at timestamptz, _enabled timestamptz)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = '' AS $fn$
    SELECT CASE WHEN zenkai_private.advent_2026_available_through(_at,_enabled) BETWEEN 1 AND 25
        THEN 600 - 60 * ((zenkai_private.advent_2026_available_through(_at,_enabled)-1)/5+1)
        ELSE 600 END;
$fn$;

-- A recharge is one unit of work. Each elapsed second contributes 1 / interval_seconds.
-- The exact calendar boundaries are midnight Europe/Paris (UTC+1 in December 2026).
CREATE FUNCTION zenkai_private.advent_2026_next_booster_at(_anchor timestamptz, _enabled timestamptz)
RETURNS timestamptz LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $fn$
DECLARE
    v_at timestamptz := _anchor;
    v_remaining numeric := 1;
    v_rate integer;
    v_boundary timestamptz;
    v_seconds numeric;
BEGIN
    IF _anchor IS NULL THEN RETURN NULL; END IF;
    IF _enabled IS NULL OR _anchor >= TIMESTAMPTZ '2026-12-25 23:00:00+00' THEN
        RETURN _anchor + interval '10 minutes';
    END IF;
    LOOP
        v_rate := zenkai_private.advent_2026_recharge_seconds(v_at,_enabled);
        SELECT min(b) INTO v_boundary FROM unnest(ARRAY[
            _enabled,
            TIMESTAMPTZ '2026-12-05 23:00:00+00',
            TIMESTAMPTZ '2026-12-10 23:00:00+00',
            TIMESTAMPTZ '2026-12-15 23:00:00+00',
            TIMESTAMPTZ '2026-12-20 23:00:00+00',
            TIMESTAMPTZ '2026-12-25 23:00:00+00'
        ]) AS boundaries(b) WHERE b > v_at;
        IF v_boundary IS NULL THEN
            RETURN v_at + make_interval(secs => (v_remaining * v_rate)::double precision);
        END IF;
        v_seconds := extract(epoch FROM v_boundary-v_at);
        IF v_remaining * v_rate <= v_seconds THEN
            RETURN v_at + make_interval(secs => (v_remaining * v_rate)::double precision);
        END IF;
        v_remaining := v_remaining - v_seconds / v_rate;
        v_at := v_boundary;
    END LOOP;
END;
$fn$;
REVOKE ALL ON FUNCTION zenkai_private.advent_2026_recharge_seconds(timestamptz,timestamptz),
    zenkai_private.advent_2026_next_booster_at(timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION zenkai_private.refresh_booster_stock(_user_id uuid, _now timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS profiles
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
    p public.profiles%ROWTYPE;
    previous_cap integer;
    capacity integer;
    gained integer;
    v_now timestamptz;
    v_enabled timestamptz;
    v_next timestamptz;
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

    SELECT enabled_at INTO STRICT v_enabled
    FROM zenkai_private.advent_2026_settings WHERE singleton FOR SHARE;

    IF p.boosters_stored < previous_cap
       AND v_enabled IS NOT NULL AND v_now > v_enabled
       AND p.stock_updated_at < TIMESTAMPTZ '2026-12-25 23:00:00+00' THEN
        -- Each completion keeps its real timestamp; carry partial progress across rate boundaries.
        WHILE p.boosters_stored < previous_cap LOOP
            v_next := zenkai_private.advent_2026_next_booster_at(p.stock_updated_at, v_enabled);
            EXIT WHEN v_next > v_now;
            p.boosters_stored := p.boosters_stored + 1;
            p.stock_updated_at := v_next;
        END LOOP;
        IF p.boosters_stored = previous_cap THEN
            p.stock_updated_at := v_now;
        END IF;
    ELSIF p.boosters_stored < previous_cap THEN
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
$function$
;

CREATE OR REPLACE FUNCTION public.game_state()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    v_now timestamptz;
    v_today date;
    v_missions jsonb;
    v_login jsonb;
    v_pity integer;
    v_enabled timestamptz;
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

    SELECT enabled_at INTO STRICT v_enabled
    FROM zenkai_private.advent_2026_settings WHERE singleton;

    RETURN to_jsonb(p) || jsonb_build_object(
        'stock_next_at', CASE WHEN p.boosters_stored < p.stock_capacity THEN
            zenkai_private.advent_2026_next_booster_at(p.stock_updated_at, v_enabled) ELSE NULL END,
        'stock_interval_seconds', zenkai_private.advent_2026_recharge_seconds(v_now, v_enabled),
        'stock_reduction_percent', (600 - zenkai_private.advent_2026_recharge_seconds(v_now, v_enabled)) / 6,
        'pity', v_pity,
        'daily_login', v_login,
        'daily_missions', v_missions,
        'server_time', v_now,
        'mission_day', v_today,
        'next_daily_reset',
            (v_today + 1)::timestamp AT TIME ZONE 'UTC'
    );
END;
$function$
;

REVOKE ALL ON FUNCTION zenkai_private.refresh_booster_stock(uuid,timestamptz) FROM PUBLIC,anon,authenticated;

SAVEPOINT stock_tests;
DO $test$
DECLARE
    u uuid := gen_random_uuid();
    p public.profiles%ROWTYPE;
    r jsonb;
    a timestamptz := '2026-12-07 20:00:00+00';
    t timestamptz := '2026-12-10 22:56:00+00';
    expected timestamptz := '2026-12-10 23:03:30+00';
    i integer;
BEGIN
    -- All five intervals, exact boundaries, and no retrospective acceleration.
    FOR i IN 0..4 LOOP
        IF zenkai_private.advent_2026_recharge_seconds(
            TIMESTAMPTZ '2026-11-30 23:00:00+00' + i * interval '5 days',
            TIMESTAMPTZ '2026-11-30 23:00:00+00') <> 540-60*i THEN
            RAISE EXCEPTION 'Palier incorrect : %',i;
        END IF;
    END LOOP;
    IF zenkai_private.advent_2026_next_booster_at(a-interval '5 minutes',a) IS DISTINCT FROM a+interval '4 minutes'
       OR zenkai_private.advent_2026_next_booster_at(t,a) IS DISTINCT FROM expected
       OR zenkai_private.advent_2026_next_booster_at('2026-12-25 22:58:00+00',a) IS DISTINCT FROM TIMESTAMPTZ '2026-12-25 23:06:00+00'
       OR zenkai_private.advent_2026_next_booster_at(a,NULL) IS DISTINCT FROM a+interval '10 minutes'
       OR zenkai_private.advent_2026_recharge_seconds(a-interval '1 second',a) <> 600
       OR zenkai_private.advent_2026_recharge_seconds('2026-12-25 23:00:00+00',a) <> 600 THEN
        RAISE EXCEPTION 'Frontiere de recharge incorrecte';
    END IF;
    INSERT INTO auth.users(id,email) VALUES(u,'advent-stock-'||u||'@example.invalid');
    UPDATE public.profiles SET boosters_stored=10,stock_updated_at=t WHERE id=u;
    p := zenkai_private.refresh_booster_stock(u,t+interval '9 minutes 59 seconds');
    IF p.boosters_stored<>10 OR p.stock_updated_at<>t THEN RAISE EXCEPTION 'Recharge fermee modifiee'; END IF;
    p := zenkai_private.refresh_booster_stock(u,t+interval '10 minutes');
    IF p.boosters_stored<>11 OR p.stock_updated_at<>t+interval '10 minutes' THEN RAISE EXCEPTION 'Recharge normale incorrecte'; END IF;
    UPDATE zenkai_private.advent_2026_settings SET enabled_at=a WHERE singleton;
    UPDATE public.profiles SET boosters_stored=10,stock_updated_at=t WHERE id=u;
    p := zenkai_private.refresh_booster_stock(u,expected-interval '1 second');
    IF p.boosters_stored<>10 OR p.stock_updated_at<>t THEN RAISE EXCEPTION 'Recharge prematuree'; END IF;
    p := zenkai_private.refresh_booster_stock(u,expected);
    IF p.boosters_stored<>11 OR p.stock_updated_at<>expected THEN RAISE EXCEPTION 'Recharge au changement de palier incorrecte'; END IF;
    p := zenkai_private.refresh_booster_stock(u,expected+interval '16 minutes');
    IF p.boosters_stored<>13 OR p.stock_updated_at<>expected+interval '14 minutes' THEN RAISE EXCEPTION 'Temps restant perdu'; END IF;
    p := zenkai_private.refresh_booster_stock(u,expected+interval '1 hour');
    IF p.boosters_stored<>15 OR p.stock_updated_at<>expected+interval '1 hour' THEN RAISE EXCEPTION 'Plafond incorrect'; END IF;
    p := zenkai_private.refresh_booster_stock(u,expected+interval '2 hours');
    IF p.boosters_stored<>15 THEN RAISE EXCEPTION 'Depassement plafond'; END IF;
    UPDATE public.profiles SET subscription_tier='plus' WHERE id=u;
    p := zenkai_private.refresh_booster_stock(u,expected+interval '2 hours');
    IF p.stock_capacity<>20 OR p.boosters_stored<>15 OR p.stock_updated_at<>expected+interval '2 hours' THEN RAISE EXCEPTION 'Capacite plus incorrecte'; END IF;
    p := zenkai_private.refresh_booster_stock(u,expected+interval '2 hours 7 minutes');
    IF p.boosters_stored<>16 THEN RAISE EXCEPTION 'Recharge plus incorrecte'; END IF;
    UPDATE public.profiles SET subscription_tier='free' WHERE id=u;
    p := zenkai_private.refresh_booster_stock(u,expected+interval '2 hours 7 minutes');
    IF p.stock_capacity<>15 OR p.boosters_stored<>16 THEN RAISE EXCEPTION 'Perte apres baisse capacite'; END IF;
    -- Absence across multiple phases: only fill to cap.
    UPDATE public.profiles SET boosters_stored=0,stock_updated_at=a-interval '1 hour' WHERE id=u;
    p := zenkai_private.refresh_booster_stock(u,'2026-12-26 12:00:00+00');
    IF p.boosters_stored<>15 OR p.stock_updated_at<>TIMESTAMPTZ '2026-12-26 12:00:00+00' THEN RAISE EXCEPTION 'Retour apres absence incorrect'; END IF;
    -- Check the real public RPC in its normal closed state.
    UPDATE zenkai_private.advent_2026_settings SET enabled_at=NULL WHERE singleton;
    UPDATE public.profiles SET boosters_stored=10, stock_updated_at=clock_timestamp()-interval '2 minutes' WHERE id=u;
    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
    r := public.game_state();
    IF (r->>'stock_interval_seconds')::integer IS DISTINCT FROM 600 OR
       (r->>'stock_reduction_percent')::integer IS DISTINCT FROM 0 OR
       (r->>'stock_next_at')::timestamptz IS DISTINCT FROM (r->>'stock_updated_at')::timestamptz+interval '10 minutes' OR
       (r->>'boosters_stored')::integer IS DISTINCT FROM 10 OR
       r->>'server_time' IS NULL OR r->'daily_missions' IS NULL THEN RAISE EXCEPTION 'RPC et compteur incompatibles'; END IF;
    RAISE NOTICE 'OK - Paliers, activation, minuit, fin, recharge, plafonds, abonnements et RPC';
END;
$test$;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK TO SAVEPOINT stock_tests;
DO $verify$
BEGIN
    IF EXISTS(SELECT 1 FROM zenkai_private.advent_2026_settings WHERE enabled_at IS NOT NULL) OR
       EXISTS(SELECT 1 FROM zenkai_private.advent_2026_claims) OR
       has_function_privilege('authenticated','zenkai_private.advent_2026_next_booster_at(timestamptz,timestamptz)','EXECUTE') OR
       has_function_privilege('authenticated','zenkai_private.advent_2026_recharge_seconds(timestamptz,timestamptz)','EXECUTE') OR
       has_function_privilege('authenticated','zenkai_private.refresh_booster_stock(uuid,timestamptz)','EXECUTE') OR
       has_function_privilege('anon','public.game_state()','EXECUTE') OR
       NOT has_function_privilege('authenticated','public.game_state()','EXECUTE') THEN
        RAISE EXCEPTION 'Etat final ou permissions incorrectes';
    END IF;
END;
$verify$;
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT 'RECHARGE INSTALLEE - CALENDRIER FERME' AS resultat,
    (SELECT enabled_at FROM zenkai_private.advent_2026_settings WHERE singleton) AS activation,
    zenkai_private.advent_2026_recharge_seconds(clock_timestamp(),NULL) AS recharge_actuelle_secondes,
    (SELECT count(*) FROM zenkai_private.advent_2026_claims) AS attributions;
