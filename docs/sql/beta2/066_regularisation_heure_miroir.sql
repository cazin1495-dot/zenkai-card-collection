BEGIN;

DO $$
DECLARE
    r record;
    v_user uuid;
    v_body text;
    v_awarded boolean;
BEGIN
    -- Ne pas contourner le mecanisme officiel d'attribution.
    SELECT btrim(replace(prosrc, chr(13), ''), E'\n\r\t ')
    INTO STRICT v_body
    FROM pg_proc
    WHERE oid = 'zenkai_private.grant_secret(uuid,text)'::regprocedure;

    -- Normaliser les fins de lignes Windows des deux cotes.
    IF v_body IS DISTINCT FROM btrim(replace($expected$
DECLARE
    reward zenkai_private.secret_rewards%ROWTYPE;
BEGIN
    SELECT * INTO STRICT reward
    FROM zenkai_private.secret_rewards
    WHERE secret_id = _secret;

    PERFORM 1
    FROM public.profiles
    WHERE id = _user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil introuvable';
    END IF;

    INSERT INTO zenkai_private.secret_claims (
        user_id, secret_id
    )
    VALUES (_user_id, _secret)
    ON CONFLICT (user_id, secret_id) DO NOTHING;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    UPDATE public.profiles
    SET coins = coins
        + zenkai_private.allocate_reward_zen(
            _user_id,reward.zen,coins
        )
    WHERE id = _user_id;

    PERFORM zenkai_private.award_xp(
        _user_id, reward.xp
    );

    RETURN true;
END;
$expected$, chr(13), ''), E'\n\r\t ') THEN
        RAISE EXCEPTION 'Fonction grant_secret inattendue : aucune regularisation';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM zenkai_private.secret_rewards
        WHERE secret_id = 'mirror' AND zen = 1111 AND xp = 400
    ) THEN
        RAISE EXCEPTION 'Recompense miroir inattendue';
    END IF;

    IF (SELECT count(*) FROM public.profiles WHERE username IN ('Dai','Kota')) <> 2
       OR (SELECT count(DISTINCT username) FROM public.profiles WHERE username IN ('Dai','Kota')) <> 2 THEN
        RAISE EXCEPTION 'Comptes cibles inattendus';
    END IF;

    -- Verrouillage dans un ordre stable, sans toucher aux autres comptes.
    PERFORM id FROM public.profiles
    WHERE username IN ('Dai','Kota') ORDER BY id FOR UPDATE;

    FOR r IN
        SELECT * FROM (VALUES
            ('Dai', timestamp '2026-12-06 20:20:20.216114', timestamp '2026-12-06 20:20:20.217916'),
            ('Kota', timestamp '2026-12-06 20:20:07.122065', timestamp '2026-12-06 20:20:07.125311')
        ) AS targets(username, receipt_paris, opened_paris)
        ORDER BY username
    LOOP
        SELECT id INTO STRICT v_user FROM public.profiles WHERE username = r.username;

        -- Si la mission est deja acquise, aucun nouveau credit.
        IF EXISTS (SELECT 1 FROM zenkai_private.secret_claims
                   WHERE user_id = v_user AND secret_id = 'mirror') THEN
            CONTINUE;
        END IF;

        -- Confirmer une ouverture historique et une carte correspondante.
        IF NOT EXISTS (
            SELECT 1
            FROM zenkai_private.opening_receipts o
            CROSS JOIN LATERAL jsonb_array_elements(o.result -> 'cards') AS item
            JOIN public.user_cards uc ON uc.id::text = item ->> 'user_card_id'
                AND uc.user_id = o.user_id AND uc.card_id = item ->> 'card_id'
            WHERE o.user_id = v_user
              AND o.payload ? 'pack'
              AND o.created_at = r.receipt_paris AT TIME ZONE 'Europe/Paris'
              AND uc.obtained_at = r.opened_paris AT TIME ZONE 'Europe/Paris'
              AND extract(hour FROM uc.obtained_at AT TIME ZONE 'Europe/Paris')
                  = extract(minute FROM uc.obtained_at AT TIME ZONE 'Europe/Paris')
        ) THEN
            RAISE EXCEPTION 'Preuve historique introuvable pour %', r.username;
        END IF;

        v_awarded := zenkai_private.grant_secret(v_user, 'mirror');
        IF v_awarded IS DISTINCT FROM true THEN
            RAISE EXCEPTION 'Attribution non confirmee pour %', r.username;
        END IF;
    END LOOP;

    IF (SELECT count(*) FROM zenkai_private.secret_claims c
        JOIN public.profiles p ON p.id = c.user_id
        WHERE p.username IN ('Dai','Kota') AND c.secret_id = 'mirror') <> 2 THEN
        RAISE EXCEPTION 'Validation finale impossible';
    END IF;
END;
$$;

COMMIT;

SELECT p.username, c.secret_id AS mission,
       r.zen AS zen_nominal, r.xp AS xp_nominal,
       c.unlocked_at AT TIME ZONE 'Europe/Paris' AS attribution_paris,
       'MISSION MIROIR ACQUISE' AS resultat
FROM zenkai_private.secret_claims c
JOIN public.profiles p ON p.id = c.user_id
JOIN zenkai_private.secret_rewards r ON r.secret_id = c.secret_id
WHERE p.username IN ('Dai','Kota') AND c.secret_id = 'mirror'
ORDER BY p.username;
