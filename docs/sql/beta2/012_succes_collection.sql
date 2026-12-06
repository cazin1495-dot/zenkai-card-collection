BEGIN;

DO $$
BEGIN
    IF to_regprocedure('public.game_state()') IS NULL THEN
        RAISE EXCEPTION 'Script 011 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

-- Progression permanente des succes.
ALTER TABLE public.profiles
    ADD COLUMN achievement_unique_peak integer
        NOT NULL DEFAULT 0
        CHECK (achievement_unique_peak >= 0),
    ADD COLUMN achievement_mythic boolean
        NOT NULL DEFAULT false,
    ADD COLUMN achievement_transcendance boolean
        NOT NULL DEFAULT false,
    ADD COLUMN achievement_claims text[]
        NOT NULL DEFAULT '{}';

-- Observation automatique de la collection.
CREATE FUNCTION zenkai_private.observe_collection_achievements()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    c public.cards%ROWTYPE;
    unique_count integer;
BEGIN
    SELECT * INTO STRICT c
    FROM public.cards
    WHERE id = NEW.card_id;

    PERFORM 1
    FROM public.profiles
    WHERE id = NEW.user_id
    FOR UPDATE;

    SELECT count(DISTINCT uc.card_id)
    INTO unique_count
    FROM public.user_cards uc
    WHERE uc.user_id = NEW.user_id;

    UPDATE public.profiles
    SET achievement_unique_peak = greatest(
            achievement_unique_peak, unique_count
        ),
        achievement_mythic = achievement_mythic OR (
            c.rarity = 'mythique'
            AND NOT c.is_transcendance
            AND NOT c.is_custom_transcendance
        ),
        achievement_transcendance =
            achievement_transcendance
            OR NEW.transcended
            OR c.is_transcendance
            OR c.is_custom_transcendance
            OR c.rarity = 'transcendance'
    WHERE id = NEW.user_id;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.observe_collection_achievements()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER observe_collection_achievements
AFTER INSERT OR UPDATE OF user_id, card_id, transcended
ON public.user_cards
FOR EACH ROW
EXECUTE FUNCTION
    zenkai_private.observe_collection_achievements();

-- Definitions officielles des trois succes.
CREATE FUNCTION zenkai_private.collection_achievements(
    _user_id uuid
)
RETURNS TABLE (
    mission_id text,
    label text,
    target integer,
    progress integer,
    zen integer,
    xp integer,
    claimed boolean
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT
        v.mission_id,
        v.label,
        v.target,
        v.progress,
        v.zen,
        v.xp,
        v.mission_id = ANY(p.achievement_claims)
    FROM public.profiles p
    CROSS JOIN LATERAL (
        VALUES
        (
            'unique25',
            'Posseder 25 cartes uniques',
            25,
            p.achievement_unique_peak,
            250,
            100
        ),
        (
            'mythic',
            'Obtenir une carte Mythique',
            1,
            p.achievement_mythic::integer,
            400,
            150
        ),
        (
            'transcendance',
            'Obtenir une carte Transcendance',
            1,
            p.achievement_transcendance::integer,
            1000,
            300
        )
    ) AS v(mission_id,label,target,progress,zen,xp)
    WHERE p.id = _user_id;
$$;

-- Attribution unique d'un succes.
CREATE FUNCTION zenkai_private.claim_achievement(
    _user_id uuid,
    _mission text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    reward record;
BEGIN
    PERFORM 1
    FROM public.profiles
    WHERE id = _user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil introuvable';
    END IF;

    SELECT * INTO reward
    FROM zenkai_private.collection_achievements(
        _user_id
    )
    WHERE mission_id = _mission;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Succes inconnu'
            USING ERRCODE = '22023';
    END IF;

    IF reward.claimed THEN
        RAISE EXCEPTION 'Succes deja reclame';
    END IF;

    IF reward.progress < reward.target THEN
        RAISE EXCEPTION 'Objectif non atteint';
    END IF;

    UPDATE public.profiles
    SET coins = coins + reward.zen,
        achievement_claims = array_append(
            achievement_claims, _mission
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
    zenkai_private.collection_achievements(uuid),
    zenkai_private.claim_achievement(uuid,text)
FROM PUBLIC, anon, authenticated;

-- Etat des succes du joueur connecte.
CREATE FUNCTION public.achievement_state()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    RETURN (
        SELECT COALESCE(
            jsonb_agg(
                jsonb_build_object(
                    'id', q.mission_id,
                    'label', q.label,
                    'target', q.target,
                    'progress', q.progress,
                    'reward', q.zen,
                    'xp', q.xp,
                    'claimed', q.claimed,
                    'daily', false
                )
                ORDER BY CASE q.mission_id
                    WHEN 'unique25' THEN 1
                    WHEN 'mythic' THEN 2
                    ELSE 3
                END
            ),
            '[]'::jsonb
        )
        FROM zenkai_private.collection_achievements(
            auth.uid()
        ) q
    );
END;
$$;

-- La meme fonction gere les missions et les succes.
CREATE OR REPLACE FUNCTION public.claim_mission(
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

    IF _mission IN (
        'unique25','mythic','transcendance'
    ) THEN
        RETURN zenkai_private.claim_achievement(
            auth.uid(), _mission
        );
    END IF;

    RETURN zenkai_private.claim_daily_quest(
        auth.uid(), _mission
    );
END;
$$;

-- Reclamer toutes les missions et succes disponibles.
CREATE FUNCTION public.claim_all_missions()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    q record;
    v_now timestamptz;
    v_count integer := 0;
    v_zen integer := 0;
    v_xp integer := 0;
    v_before bigint;
    v_after bigint;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    v_before := p.coins;
    v_now := clock_timestamp();

    PERFORM zenkai_private.sync_daily(u, v_now);

    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = u;

    FOR q IN
        SELECT *
        FROM zenkai_private.daily_quests(
            (v_now AT TIME ZONE 'UTC')::date
        )
    LOOP
        IF NOT (q.mission_id = ANY(p.mission_claims))
           AND (
               CASE q.mission_id
                   WHEN 'recycle5' THEN p.mission_recycled
                   ELSE p.mission_opened
               END
           ) >= q.target THEN

            PERFORM zenkai_private.claim_daily_quest(
                u, q.mission_id, v_now
            );

            v_count := v_count + 1;
            v_zen := v_zen + q.zen;
            v_xp := v_xp + q.xp;
        END IF;
    END LOOP;

    FOR q IN
        SELECT *
        FROM zenkai_private.collection_achievements(u)
        WHERE NOT claimed AND progress >= target
    LOOP
        PERFORM zenkai_private.claim_achievement(
            u, q.mission_id
        );

        v_count := v_count + 1;
        v_zen := v_zen + q.zen;
        v_xp := v_xp + q.xp;
    END LOOP;

    SELECT coins INTO STRICT v_after
    FROM public.profiles WHERE id = u;

    RETURN jsonb_build_object(
        'count', v_count,
        'zen', v_after - v_before,
        'quest_zen', v_zen,
        'xp', v_xp
    );
END;
$$;

REVOKE ALL ON FUNCTION
    public.achievement_state(),
    public.claim_mission(text),
    public.claim_all_missions()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.achievement_state(),
    public.claim_mission(text),
    public.claim_all_missions()
TO authenticated;

-- TESTS TEMPORAIRES.
SAVEPOINT tests_achievements;

INSERT INTO auth.users (id,email)
VALUES
('00000000-0000-4000-8000-000000000001',
 'achievements-a@example.invalid'),
('00000000-0000-4000-8000-000000000002',
 'achievements-b@example.invalid');

-- Joueur sans aucune carte.
SET LOCAL ROLE authenticated;

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub', u::text, true
    );

    IF jsonb_array_length(public.achievement_state()) <> 3
    THEN
        RAISE EXCEPTION 'Liste des succes incomplete';
    END IF;

    RAISE NOTICE 'OK 01 - Trois succes disponibles';

    BEGIN
        PERFORM public.claim_mission('unique25');
        RAISE EXCEPTION 'Succes premature autorise';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Objectif non atteint' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 02 - Objectif obligatoire';
END;
$$;

RESET ROLE;

-- Acquisition de 24 communes differentes.
INSERT INTO public.user_cards (user_id,card_id)
SELECT
    '00000000-0000-4000-8000-000000000001',
    c.id
FROM public.cards c
WHERE c.active
  AND c.rarity = 'commune'
  AND NOT c.is_transcendance
  AND 'shonen' = ANY(c.draw_packs)
ORDER BY c.id
LIMIT 24;

-- Ajouter un doublon.
INSERT INTO public.user_cards (user_id,card_id)
SELECT user_id, card_id
FROM public.user_cards
WHERE user_id = '00000000-0000-4000-8000-000000000001'
LIMIT 1;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = '00000000-0000-4000-8000-000000000001'
          AND achievement_unique_peak = 24
          AND NOT achievement_mythic
          AND NOT achievement_transcendance
    ) THEN
        RAISE EXCEPTION 'Comptage des cartes incorrect';
    END IF;

    RAISE NOTICE 'OK 03 - Doublons non comptabilises';
END;
$$;

-- Ajouter une Mythique.
INSERT INTO public.user_cards (user_id,card_id)
SELECT
    '00000000-0000-4000-8000-000000000001',
    c.id
FROM public.cards c
WHERE c.rarity = 'mythique'
  AND c.active
  AND NOT c.is_transcendance
  AND 'shonen' = ANY(c.draw_packs)
ORDER BY c.id
LIMIT 1;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = '00000000-0000-4000-8000-000000000001'
          AND achievement_unique_peak = 25
          AND achievement_mythic
    ) THEN
        RAISE EXCEPTION 'Succes non enregistres';
    END IF;

    RAISE NOTICE 'OK 04 - 25 cartes uniques et Mythique';
END;
$$;

-- Supprimer les copies sans perdre les succes acquis.
DELETE FROM public.user_cards
WHERE user_id = '00000000-0000-4000-8000-000000000001';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = '00000000-0000-4000-8000-000000000001'
          AND achievement_unique_peak = 25
          AND achievement_mythic
    ) THEN
        RAISE EXCEPTION 'Succes acquis perdu';
    END IF;

    RAISE NOTICE 'OK 05 - Succes conserves apres suppression';
END;
$$;

-- Ajouter une Transcendance.
INSERT INTO public.user_cards (user_id,card_id)
SELECT
    '00000000-0000-4000-8000-000000000001',
    c.id
FROM public.cards c
WHERE c.is_custom_transcendance
  AND c.active
ORDER BY c.id
LIMIT 1;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = '00000000-0000-4000-8000-000000000001'
          AND achievement_transcendance
    ) THEN
        RAISE EXCEPTION 'Transcendance non detectee';
    END IF;

    RAISE NOTICE 'OK 06 - Succes Transcendance';
END;
$$;

-- Simuler les trois objectifs quotidiens atteints.
UPDATE public.profiles
SET mission_started_at = clock_timestamp(),
    mission_opened = 10,
    mission_recycled = 5
WHERE id = '00000000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';
    r jsonb;
    p public.profiles%ROWTYPE;
    before_balance bigint;
    before_xp bigint;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub', a::text, true
    );

    r := public.claim_mission('unique25');

    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = a;

    IF p.coins <> 750
       OR p.xp <> 100
       OR (r ->> 'zen')::integer <> 250 THEN
        RAISE EXCEPTION 'Recompense du succes incorrecte';
    END IF;

    RAISE NOTICE 'OK 07 - Recompense individuelle';

    BEGIN
        PERFORM public.claim_mission('unique25');
        RAISE EXCEPTION 'Double succes autorise';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Succes deja reclame' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 08 - Double recompense bloquee';

    before_balance := p.coins;
    before_xp := p.xp;

    r := public.claim_all_missions();

    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = a;

    IF (r ->> 'count')::integer <> 5
       OR cardinality(p.mission_claims) <> 3
       OR cardinality(p.achievement_claims) <> 3
       OR p.coins <> before_balance
            + (r ->> 'zen')::bigint
       OR p.xp <> before_xp + (r ->> 'xp')::integer
    THEN
        RAISE EXCEPTION 'Reclamation groupee incorrecte';
    END IF;

    RAISE NOTICE 'OK 09 - Reclamation groupee';

    r := public.claim_all_missions();

    IF (r ->> 'count')::integer <> 0
       OR (r ->> 'zen')::integer <> 0
       OR (r ->> 'xp')::integer <> 0 THEN
        RAISE EXCEPTION 'Double reclamation groupee';
    END IF;

    RAISE NOTICE 'OK 10 - Aucune recompense repetee';

    PERFORM set_config(
        'request.jwt.claim.sub', b::text, true
    );

    r := public.claim_all_missions();

    IF (r ->> 'count')::integer <> 0
       OR (SELECT coins FROM public.profiles
           WHERE id = b) <> 500 THEN
        RAISE EXCEPTION 'Isolation des succes incorrecte';
    END IF;

    RAISE NOTICE 'OK 11 - Comptes joueurs isoles';
END;
$$;

RESET ROLE;

DO $$
BEGIN
    IF has_function_privilege(
        'anon','public.achievement_state()','EXECUTE'
    ) OR has_function_privilege(
        'anon','public.claim_all_missions()','EXECUTE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.claim_achievement(uuid,text)',
        'EXECUTE'
    ) OR has_column_privilege(
        'authenticated','public.profiles',
        'achievement_claims','UPDATE'
    ) OR has_column_privilege(
        'authenticated','public.profiles',
        'achievement_unique_peak','UPDATE'
    ) OR has_column_privilege(
        'authenticated','public.profiles',
        'achievement_mythic','UPDATE'
    ) OR has_column_privilege(
        'authenticated','public.profiles',
        'achievement_transcendance','UPDATE'
    ) THEN
        RAISE EXCEPTION 'Permissions dangereuses';
    END IF;

    RAISE NOTICE 'OK 12 - Succes et permissions proteges';
END;
$$;

ROLLBACK TO SAVEPOINT tests_achievements;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.user_cards) AS collections,
    (SELECT count(*) FROM public.cards) AS cartes;
