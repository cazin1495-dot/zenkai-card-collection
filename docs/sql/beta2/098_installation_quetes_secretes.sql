BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '60s';
DO $$
BEGIN
IF (SELECT md5(btrim(replace(prosrc,chr(13),''),chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid=to_regprocedure('zenkai_private.secret_after_acquisition()')) IS DISTINCT FROM 'dd1f10c9c70300fcefdc417872c3a9b6' THEN RAISE EXCEPTION 'Empreinte non conforme : zenkai_private.secret_after_acquisition()'; END IF;
IF (SELECT md5(btrim(replace(prosrc,chr(13),''),chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid=to_regprocedure('zenkai_private.grant_secret(uuid,text)')) IS DISTINCT FROM '1d1aa6f33d67eb2ce6dd9f70007378d8' THEN RAISE EXCEPTION 'Empreinte non conforme : zenkai_private.grant_secret(uuid,text)'; END IF;
IF (SELECT md5(btrim(replace(prosrc,chr(13),''),chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid=to_regprocedure('zenkai_private.award_xp(uuid,bigint)')) IS DISTINCT FROM '6ecc1f2c9d81678a810d4e4e9441283a' THEN RAISE EXCEPTION 'Empreinte non conforme : zenkai_private.award_xp(uuid,bigint)'; END IF;
END;
$$;
DO $$
BEGIN
IF (SELECT count(*) FROM zenkai_private.secret_rewards WHERE (secret_id='dragon' AND zen=500 AND xp=250 AND title='Invocateur de Shenron') OR (secret_id='crew' AND zen=900 AND xp=400 AND title='Roi des Pirates')) <> 2 THEN RAISE EXCEPTION 'Recompenses non conformes'; END IF;
IF EXISTS (SELECT 1 FROM public.cards c CROSS JOIN (VALUES ('dragon ball'),('one piece')) fam(family) WHERE (lower(btrim(c.series))=fam.family OR lower(btrim(c.series)) LIKE fam.family || ' %') IS DISTINCT FROM ((split_part(lower(btrim(c.series)),' ',1)||' '||split_part(lower(btrim(c.series)),' ',2))=fam.family)) THEN RAISE EXCEPTION 'Classification non conforme'; END IF;
END;
$$;
CREATE INDEX cards_secret_family_idx
ON public.cards (
    (split_part(lower(btrim(series)), ' ', 1) || ' ' ||
     split_part(lower(btrim(series)), ' ', 2)),
    id
);

CREATE OR REPLACE FUNCTION zenkai_private.secret_after_acquisition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_series text;
    v_family text;
    v_secret text;
    v_target integer;
    v_count integer;
BEGIN
    SELECT lower(btrim(series))
    INTO STRICT v_series
    FROM public.cards
    WHERE id = NEW.card_id;

    IF v_series = 'dragon ball'
       OR v_series LIKE 'dragon ball %' THEN
        v_family := 'dragon ball';
        v_secret := 'dragon';
        v_target := 7;

    ELSIF v_series = 'one piece'
       OR v_series LIKE 'one piece %' THEN
        v_family := 'one piece';
        v_secret := 'crew';
        v_target := 10;

    ELSE
        RETURN NEW;
    END IF;

    PERFORM 1
    FROM public.profiles
    WHERE id = NEW.user_id
    FOR UPDATE;

    IF EXISTS (
        SELECT 1
        FROM zenkai_private.secret_claims
        WHERE user_id = NEW.user_id
          AND secret_id = v_secret
    ) THEN
        RETURN NEW;
    END IF;

    SELECT count(DISTINCT uc.card_id)
    INTO v_count
    FROM public.user_cards uc
    JOIN public.cards c ON c.id = uc.card_id
    WHERE uc.user_id = NEW.user_id
      AND (
          split_part(lower(btrim(c.series)), ' ', 1)
          || ' ' ||
          split_part(lower(btrim(c.series)), ' ', 2) = v_family
      );

    IF v_count >= v_target THEN
        PERFORM zenkai_private.grant_secret(
            NEW.user_id, v_secret
        );
    END IF;

    RETURN NEW;
END;
$$;

DO $$
BEGIN
IF (SELECT md5(btrim(replace(prosrc,chr(13),''),chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid=to_regprocedure('zenkai_private.secret_after_acquisition()')) IS DISTINCT FROM '3862f1f492b54d116ebc36c86910bcca' THEN RAISE EXCEPTION 'Empreinte non conforme : zenkai_private.secret_after_acquisition()'; END IF;
IF (SELECT md5(btrim(replace(prosrc,chr(13),''),chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid=to_regprocedure('zenkai_private.grant_secret(uuid,text)')) IS DISTINCT FROM '1d1aa6f33d67eb2ce6dd9f70007378d8' THEN RAISE EXCEPTION 'Empreinte non conforme : zenkai_private.grant_secret(uuid,text)'; END IF;
IF (SELECT md5(btrim(replace(prosrc,chr(13),''),chr(32)||chr(10)||chr(9))) FROM pg_proc WHERE oid=to_regprocedure('zenkai_private.award_xp(uuid,bigint)')) IS DISTINCT FROM '6ecc1f2c9d81678a810d4e4e9441283a' THEN RAISE EXCEPTION 'Empreinte non conforme : zenkai_private.award_xp(uuid,bigint)'; END IF;
END;
$$;
DO $$
BEGIN
IF has_function_privilege('anon','zenkai_private.secret_after_acquisition()','EXECUTE') OR has_function_privilege('authenticated','zenkai_private.secret_after_acquisition()','EXECUTE') THEN RAISE EXCEPTION 'Permissions dangereuses'; END IF;
END;
$$;
COMMIT;
