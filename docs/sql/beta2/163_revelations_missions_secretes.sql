-- Correction installee en production le 21/12/2026.
-- Archive historique : ne pas reexecuter en production.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

ALTER TABLE zenkai_private.secret_claims
    ADD COLUMN reveal_requested_at timestamptz,
    ADD COLUMN reveal_acknowledged_at timestamptz;

ALTER TABLE zenkai_private.secret_claims
    ADD CONSTRAINT secret_reveal_dates_check
    CHECK (reveal_acknowledged_at IS NULL OR (reveal_requested_at IS NOT NULL AND reveal_acknowledged_at >= reveal_requested_at));

CREATE OR REPLACE FUNCTION public.secret_state()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    v_ids jsonb;
    v_rewards jsonb;
    v_recycled bigint;
    v_pending jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise' USING ERRCODE = '42501';
    END IF;
    SELECT recycled_total INTO STRICT v_recycled FROM public.profiles WHERE id = u;
    SELECT
        COALESCE(jsonb_agg(c.secret_id ORDER BY c.unlocked_at,c.secret_id),'[]'::jsonb),
        COALESCE(jsonb_agg(jsonb_build_object('id',c.secret_id,'zen',r.zen,'xp',r.xp,'title',r.title) ORDER BY c.unlocked_at,c.secret_id),'[]'::jsonb),
        COALESCE(jsonb_agg(c.secret_id ORDER BY c.reveal_requested_at,c.secret_id) FILTER (WHERE c.reveal_requested_at IS NOT NULL AND c.reveal_acknowledged_at IS NULL),'[]'::jsonb)
    INTO v_ids,v_rewards,v_pending
    FROM zenkai_private.secret_claims c
    JOIN zenkai_private.secret_rewards r ON r.secret_id = c.secret_id
    WHERE c.user_id = u;
    RETURN jsonb_build_object('unlocked',v_ids,'claimed',v_ids,'recycled',v_recycled,'rewards',v_rewards,'pending_reveals',v_pending);
END;
$function$;

CREATE FUNCTION public.acknowledge_secret_reveal(_secret text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise' USING ERRCODE = '42501';
    END IF;
    UPDATE zenkai_private.secret_claims
    SET reveal_acknowledged_at = clock_timestamp()
    WHERE user_id = u AND secret_id = _secret
      AND reveal_requested_at IS NOT NULL
      AND reveal_acknowledged_at IS NULL;
    RETURN EXISTS (
        SELECT 1 FROM zenkai_private.secret_claims
        WHERE user_id = u AND secret_id = _secret
          AND reveal_requested_at IS NOT NULL
          AND reveal_acknowledged_at IS NOT NULL
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.acknowledge_secret_reveal(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acknowledge_secret_reveal(text) TO authenticated;

-- La revelation individuelle manquee a deja ete programmee en production.
-- Aucun rejeu automatique des anciennes missions.
-- Aucune modification des recompenses.
COMMIT;
