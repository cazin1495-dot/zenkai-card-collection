BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
DO $$
BEGIN
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'zenkai_private.observe_collection_achievements()'::regprocedure) IS DISTINCT FROM 'd4368d20cf41e243d56f52f1a2bd07ff' THEN RAISE EXCEPTION 'Empreinte inattendue : zenkai_private.observe_collection_achievements()'; END IF;
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'zenkai_private.check_profile_zen_capacity()'::regprocedure) IS DISTINCT FROM '0a9351ec1ea1fe43cc832e3278d6ee27' THEN RAISE EXCEPTION 'Empreinte inattendue : zenkai_private.check_profile_zen_capacity()'; END IF;
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'zenkai_private.collection_achievements(uuid)'::regprocedure) IS DISTINCT FROM '144fc8481789ab60c7034c3673281d12' THEN RAISE EXCEPTION 'Empreinte inattendue : zenkai_private.collection_achievements(uuid)'; END IF;
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'zenkai_private.claim_achievement(uuid,text)'::regprocedure) IS DISTINCT FROM '21b95726137f0af8c915e80e851b0c14' THEN RAISE EXCEPTION 'Empreinte inattendue : zenkai_private.claim_achievement(uuid,text)'; END IF;
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'public.achievement_state()'::regprocedure) IS DISTINCT FROM '4b378b5abebb93e5007fb634279c1eb2' THEN RAISE EXCEPTION 'Empreinte inattendue : public.achievement_state()'; END IF;
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'public.claim_mission(text)'::regprocedure) IS DISTINCT FROM '9f45abb9cadd348ebb918b85547b8a81' THEN RAISE EXCEPTION 'Empreinte inattendue : public.claim_mission(text)'; END IF;
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'public.claim_all_missions()'::regprocedure) IS DISTINCT FROM 'd2e51a271378d9521c7312d55278af9d' THEN RAISE EXCEPTION 'Empreinte inattendue : public.claim_all_missions()'; END IF;
END;
$$;
CREATE OR REPLACE FUNCTION zenkai_private.observe_collection_achievements()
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
    WHERE id = NEW.user_id
      AND (
          achievement_unique_peak IS DISTINCT FROM greatest(achievement_unique_peak, unique_count)
          OR achievement_mythic IS DISTINCT FROM (achievement_mythic OR (c.rarity = 'mythique' AND NOT c.is_transcendance AND NOT c.is_custom_transcendance))
          OR achievement_transcendance IS DISTINCT FROM (achievement_transcendance OR NEW.transcended OR c.is_transcendance OR c.is_custom_transcendance OR c.rarity = 'transcendance')
      );

    RETURN NEW;
END;
$$;

DO $$
BEGIN
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'zenkai_private.observe_collection_achievements()'::regprocedure) IS DISTINCT FROM '529a3746fa3b054ad0a354fca1b25401' THEN RAISE EXCEPTION 'Empreinte inattendue : zenkai_private.observe_collection_achievements()'; END IF;
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'zenkai_private.check_profile_zen_capacity()'::regprocedure) IS DISTINCT FROM '0a9351ec1ea1fe43cc832e3278d6ee27' THEN RAISE EXCEPTION 'Empreinte inattendue : zenkai_private.check_profile_zen_capacity()'; END IF;
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'zenkai_private.collection_achievements(uuid)'::regprocedure) IS DISTINCT FROM '144fc8481789ab60c7034c3673281d12' THEN RAISE EXCEPTION 'Empreinte inattendue : zenkai_private.collection_achievements(uuid)'; END IF;
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'zenkai_private.claim_achievement(uuid,text)'::regprocedure) IS DISTINCT FROM '21b95726137f0af8c915e80e851b0c14' THEN RAISE EXCEPTION 'Empreinte inattendue : zenkai_private.claim_achievement(uuid,text)'; END IF;
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'public.achievement_state()'::regprocedure) IS DISTINCT FROM '4b378b5abebb93e5007fb634279c1eb2' THEN RAISE EXCEPTION 'Empreinte inattendue : public.achievement_state()'; END IF;
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'public.claim_mission(text)'::regprocedure) IS DISTINCT FROM '9f45abb9cadd348ebb918b85547b8a81' THEN RAISE EXCEPTION 'Empreinte inattendue : public.claim_mission(text)'; END IF;
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid = 'public.claim_all_missions()'::regprocedure) IS DISTINCT FROM 'd2e51a271378d9521c7312d55278af9d' THEN RAISE EXCEPTION 'Empreinte inattendue : public.claim_all_missions()'; END IF;
END;
$$;
COMMIT;
