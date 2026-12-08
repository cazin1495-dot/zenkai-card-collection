BEGIN;

-- Modification limitee a la mission miroir. Aucun credit ni changement des droits.
DO $migration$
DECLARE
    v_oid oid := to_regprocedure('zenkai_private.process_opening_secrets(uuid,timestamptz,integer,jsonb)');
    v_old text := $old$
DECLARE
    v_hour integer;
    v_minute integer;
    v_rare_count integer;
BEGIN
    v_hour := extract(
        hour FROM _opened_at AT TIME ZONE 'UTC'
    )::integer;

    v_minute := extract(
        minute FROM _opened_at AT TIME ZONE 'UTC'
    )::integer;

    IF v_hour < 5 THEN
        PERFORM zenkai_private.grant_secret(
            _user_id, 'night'
        );
    END IF;

    IF v_hour = v_minute THEN
        PERFORM zenkai_private.grant_secret(
            _user_id, 'mirror'
        );
    END IF;

    IF _count = 10 THEN
        SELECT count(*)
        INTO v_rare_count
        FROM jsonb_array_elements(_cards) item
        JOIN public.cards c
            ON c.id = item ->> 'card_id'
        WHERE c.rarity IN ('mythique','transcendance')
           OR c.is_transcendance
           OR c.is_custom_transcendance;

        IF v_rare_count >= 2 THEN
            PERFORM zenkai_private.grant_secret(
                _user_id, 'miracle'
            );
        END IF;
    END IF;
END;
$old$;
    v_from text := 'IF v_hour = v_minute THEN';
    v_to text := $new$IF extract(hour FROM _opened_at AT TIME ZONE 'Europe/Paris')
       = extract(minute FROM _opened_at AT TIME ZONE 'Europe/Paris') THEN$new$;
    v_actual text;
    v_definition text;
    v_acl aclitem[];
    v_owner oid;
BEGIN
    -- Normaliser aussi les textes de reference colles depuis Windows.
    v_old := replace(v_old, chr(13), '');
    v_to := replace(v_to, chr(13), '');

    IF v_oid IS NULL THEN
        RAISE EXCEPTION 'Fonction de missions introuvable';
    END IF;
    SELECT btrim(replace(prosrc, chr(13), ''), E' \n\t'),
           pg_get_functiondef(oid), proacl, proowner
    INTO STRICT v_actual, v_definition, v_acl, v_owner
    FROM pg_proc WHERE oid = v_oid;

    IF v_actual IS DISTINCT FROM btrim(v_old, E' \n\t') THEN
        RAISE EXCEPTION 'Definition de missions inattendue : aucune modification';
    END IF;
    IF (length(v_definition) - length(replace(v_definition, v_from, ''))) / length(v_from) <> 1 THEN
        RAISE EXCEPTION 'Condition miroir inattendue';
    END IF;

    EXECUTE replace(v_definition, v_from, v_to);

    IF NOT EXISTS (
        SELECT 1 FROM pg_proc
        WHERE oid = v_oid
          AND btrim(replace(prosrc, chr(13), ''), E' \n\t')
              = replace(v_actual, v_from, v_to)
          AND proacl IS NOT DISTINCT FROM v_acl
          AND proowner = v_owner
    ) THEN
        RAISE EXCEPTION 'Verification de la modification echouee';
    END IF;

    -- Tests des conditions temporelles (sans appeler grant_secret).
    IF EXISTS (
        SELECT 1 FROM (VALUES
            (TIMESTAMPTZ '2026-12-08 10:11:00+00', true),
            (TIMESTAMPTZ '2026-12-08 11:11:00+00', false),
            (TIMESTAMPTZ '2026-12-07 23:00:35+00', true),
            (TIMESTAMPTZ '2026-12-08 13:14:59+00', true),
            (TIMESTAMPTZ '2026-12-08 13:15:00+00', false),
            (TIMESTAMPTZ '2026-07-08 09:11:00+00', true),
            (TIMESTAMPTZ '2026-07-08 10:11:00+00', false)
        ) AS cases(instant, attendu)
        WHERE (extract(hour FROM instant AT TIME ZONE 'Europe/Paris')
             = extract(minute FROM instant AT TIME ZONE 'Europe/Paris'))
             IS DISTINCT FROM attendu
    ) THEN
        RAISE EXCEPTION 'Tests heure miroir echoues';
    END IF;
END;
$migration$;

COMMIT;

-- Diagnostic historique uniquement : created_at est le debut de transaction.
-- Une regularisation devra etre decidee separement.
SELECT 'HEURE MIROIR PARIS INSTALLEE' AS resultat,
       (SELECT count(*) FROM zenkai_private.secret_claims) AS missions_conservees,
       (SELECT count(*) FROM zenkai_private.secret_claims WHERE secret_id = 'mirror') AS miroirs_deja_attribues;

SELECT p.username, count(*) AS ouvertures_miroir_enregistrees,
       min(o.created_at AT TIME ZONE 'Europe/Paris') AS premiere_heure_paris
FROM zenkai_private.opening_receipts o
JOIN public.profiles p ON p.id = o.user_id
WHERE o.payload ? 'pack'
  AND extract(hour FROM o.created_at AT TIME ZONE 'Europe/Paris')
      = extract(minute FROM o.created_at AT TIME ZONE 'Europe/Paris')
  AND NOT EXISTS (
      SELECT 1 FROM zenkai_private.secret_claims c
      WHERE c.user_id = o.user_id AND c.secret_id = 'mirror'
  )
GROUP BY p.username
ORDER BY p.username;
