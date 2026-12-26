-- Zenkai Beta 2 : optimisation du recyclage massif.
-- Correctif des deux fonctions uniquement. Aucun recyclage execute.
-- Les memes modifications ont ete simulees avec 28118 doublons, puis annulees.
-- Executer le fichier entier. En cas d'erreur, aucune modification n'est validee.
BEGIN;
SET LOCAL lock_timeout = '3s';
DO $migration$
DECLARE
    v_definition text;
    v_candidate_before text;
    v_candidate_acl aclitem[];
    v_rpc_acl aclitem[];
    v_quote_before text;
    v_lock_before text;
    v_expected_candidate constant text := $old_candidate$WITH ranked AS (
        SELECT uc.id,uc.card_id,c.rarity,c.name,c.popularity,uc.obtained_at,row_number() OVER (PARTITION BY uc.card_id ORDER BY uc.obtained_at,uc.id) AS position
        FROM public.user_cards uc JOIN public.cards c ON c.id=uc.card_id
        WHERE uc.user_id=_user_id AND c.active AND lower(c.id) NOT LIKE 'noel-%' AND c.rarity NOT IN ('duo','transcendance','secrete') AND NOT c.is_transcendance AND NOT c.is_custom_transcendance AND NOT uc.transcended AND NOT zenkai_private.market_copy_locked(uc.id)
    )
    SELECT r.id,r.card_id,r.rarity,zenkai_private.card_recycle_value(r.rarity,r.name,r.popularity),r.obtained_at FROM ranked r WHERE r.position>1;$old_candidate$;
    v_old_price constant text := E'FROM zenkai_private.recycle_candidates(u) c\n        WHERE c.copy_id = ANY(v_ids)';
    v_new_price constant text := E'FROM zenkai_private.recycle_candidates(u) c\n        JOIN unnest(v_ids) AS selected(copy_id) ON selected.copy_id = c.copy_id';
    v_old_delete constant text := E'DELETE FROM public.user_cards\n    WHERE user_id = u\n      AND id = ANY(v_ids);';
    v_new_delete constant text := E'DELETE FROM public.user_cards AS uc\n    USING unnest(v_ids) AS selected(copy_id)\n    WHERE uc.user_id = u\n      AND uc.id = selected.copy_id;';
BEGIN
    SELECT prosrc, proacl INTO STRICT v_candidate_before, v_candidate_acl
    FROM pg_proc WHERE oid = 'zenkai_private.recycle_candidates(uuid)'::regprocedure;
    SELECT proacl INTO STRICT v_rpc_acl
    FROM pg_proc WHERE oid = 'public.recycle_copies(uuid[],bigint,public.card_rarity[])'::regprocedure;
    v_quote_before := pg_get_functiondef('public.recycle_quote()'::regprocedure);
    v_lock_before := pg_get_functiondef('zenkai_private.market_copy_locked(uuid)'::regprocedure);
    IF btrim(regexp_replace(v_candidate_before, '[[:space:]]+', ' ', 'g'))
       IS DISTINCT FROM btrim(regexp_replace(v_expected_candidate, '[[:space:]]+', ' ', 'g')) THEN
        RAISE EXCEPTION 'ARRET : la selection actuelle ne correspond pas au diagnostic';
    END IF;
    IF btrim(regexp_replace((SELECT prosrc FROM pg_proc WHERE oid = 'zenkai_private.market_copy_locked(uuid)'::regprocedure), '[[:space:]]+', ' ', 'g'))
       IS DISTINCT FROM 'SELECT EXISTS ( SELECT 1 FROM public.market_listings m WHERE m.copy_id = _copy_id AND m.status = ''active'' );' THEN
        RAISE EXCEPTION 'ARRET : protection du marche modifiee';
    END IF;
    EXECUTE $candidate$
        CREATE OR REPLACE FUNCTION zenkai_private.recycle_candidates(_user_id uuid)
        RETURNS TABLE(copy_id uuid, card_id text, rarity public.card_rarity,
                      base_value integer, obtained_at timestamp with time zone)
        LANGUAGE sql STABLE SET search_path TO ''
        AS $body$
            WITH eligible_cards AS MATERIALIZED (
                SELECT c.id, c.rarity,
                    zenkai_private.card_recycle_value(c.rarity,c.name,c.popularity) AS base_value
                FROM public.cards c
                WHERE c.active AND lower(c.id) NOT LIKE 'noel-%'
                  AND c.rarity NOT IN ('duo','transcendance','secrete')
                  AND NOT c.is_transcendance AND NOT c.is_custom_transcendance
            ), ranked AS (
                SELECT uc.id AS copy_id, uc.card_id, c.rarity, c.base_value,
                    uc.obtained_at,
                    row_number() OVER (PARTITION BY uc.card_id ORDER BY uc.obtained_at,uc.id) AS position
                FROM public.user_cards uc
                JOIN eligible_cards c ON c.id = uc.card_id
                WHERE uc.user_id = _user_id AND NOT uc.transcended
                  AND NOT EXISTS (
                      SELECT 1 FROM public.market_listings m
                      WHERE m.copy_id = uc.id AND m.status = 'active'
                  )
            )
            SELECT r.copy_id,r.card_id,r.rarity,r.base_value,r.obtained_at
            FROM ranked r WHERE r.position > 1;
        $body$;
    $candidate$;

    -- Conserver tout le moteur actuel sauf les deux comparaisons de grands tableaux.
    SELECT replace(pg_get_functiondef('public.recycle_copies(uuid[],bigint,public.card_rarity[])'::regprocedure), E'\r\n', E'\n')
    INTO STRICT v_definition;
    IF length(v_definition) - length(replace(v_definition,v_old_price,'')) <> length(v_old_price)
       OR length(v_definition) - length(replace(v_definition,v_old_delete,'')) <> length(v_old_delete) THEN
        RAISE EXCEPTION 'ARRET : le moteur recycle_copies ne correspond pas au diagnostic';
    END IF;
    v_definition := replace(replace(v_definition,v_old_price,v_new_price),v_old_delete,v_new_delete);
    EXECUTE v_definition;

    IF (SELECT proacl FROM pg_proc WHERE oid = 'zenkai_private.recycle_candidates(uuid)'::regprocedure) IS DISTINCT FROM v_candidate_acl
       OR (SELECT proacl FROM pg_proc WHERE oid = 'public.recycle_copies(uuid[],bigint,public.card_rarity[])'::regprocedure) IS DISTINCT FROM v_rpc_acl
       OR pg_get_functiondef('public.recycle_quote()'::regprocedure) IS DISTINCT FROM v_quote_before
       OR pg_get_functiondef('zenkai_private.market_copy_locked(uuid)'::regprocedure) IS DISTINCT FROM v_lock_before
       OR NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.recycle_copies(uuid[],bigint,public.card_rarity[])'::regprocedure)
       THEN RAISE EXCEPTION 'ARRET : droits ou fonctions de protection modifies';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.user_cards'::regclass AND tgname = 'protect_market_copy_rows' AND tgenabled IN ('O','A')) THEN
        RAISE EXCEPTION 'ARRET : trigger de protection du marche absent ou inactif';
    END IF;
END;
$migration$;
COMMIT;
SELECT jsonb_build_object(
    'installation_validee', (
        SELECT position('WITH eligible_cards AS MATERIALIZED' IN prosrc) > 0
        FROM pg_proc WHERE oid = 'zenkai_private.recycle_candidates(uuid)'::regprocedure
    ) AND (
        SELECT position('JOIN unnest(v_ids) AS selected(copy_id)' IN prosrc) > 0
           AND position('USING unnest(v_ids) AS selected(copy_id)' IN prosrc) > 0
        FROM pg_proc WHERE oid = 'public.recycle_copies(uuid[],bigint,public.card_rarity[])'::regprocedure
    ),
    'hash_selection', md5(pg_get_functiondef('zenkai_private.recycle_candidates(uuid)'::regprocedure)),
    'hash_recyclage', md5(pg_get_functiondef('public.recycle_copies(uuid[],bigint,public.card_rarity[])'::regprocedure)),
    'hash_devis', md5(pg_get_functiondef('public.recycle_quote()'::regprocedure)),
    'hash_protection_marche', md5(pg_get_functiondef('zenkai_private.market_copy_locked(uuid)'::regprocedure))
) AS installation_recyclage;
