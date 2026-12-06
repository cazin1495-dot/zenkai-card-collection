BEGIN;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION zenkai_private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_username text;
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.profiles (id, username)
        VALUES (
            NEW.id,
            'Joueur #' || left(NEW.id::text, 12)
        )
        ON CONFLICT (id) DO NOTHING;

        INSERT INTO public.booster_pity (user_id)
        VALUES (NEW.id)
        ON CONFLICT (user_id) DO NOTHING;
    END IF;

    IF NEW.email_confirmed_at IS NULL THEN
        RETURN NEW;
    END IF;

    IF jsonb_typeof(NEW.raw_user_meta_data->'username')
       IS DISTINCT FROM 'string' THEN
        RETURN NEW;
    END IF;

    v_username := btrim(
        NEW.raw_user_meta_data->>'username'
    );

    IF char_length(v_username) NOT BETWEEN 1 AND 30
       OR v_username ~ '[[:cntrl:]]' THEN
        RETURN NEW;
    END IF;

    INSERT INTO public.player_usernames (
        user_id, username, locked
    )
    VALUES (
        NEW.id, v_username, true
    )
    ON CONFLICT DO NOTHING;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION zenkai_private.handle_new_user()
FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER on_auth_user_confirmed
AFTER UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW
WHEN (
    OLD.email_confirmed_at IS NULL
    AND NEW.email_confirmed_at IS NOT NULL
)
EXECUTE FUNCTION zenkai_private.handle_new_user();

SAVEPOINT tests_pseudos;

DO $$
DECLARE
    a uuid := gen_random_uuid();
    b uuid := gen_random_uuid();
    c uuid := gen_random_uuid();
    d uuid := gen_random_uuid();
    e uuid := gen_random_uuid();
BEGIN
    INSERT INTO auth.users (
        id, email, raw_user_meta_data
    )
    VALUES (
        a, a::text || '@example.invalid',
        '{"username":"  ZenkaiTest  ",
          "coins":999999999,
          "level":350,
          "boosters_stored":9999}'::jsonb
    );

    IF EXISTS (
        SELECT 1 FROM public.player_usernames
        WHERE user_id = a
    ) THEN
        RAISE EXCEPTION 'Pseudo reserve avant confirmation';
    END IF;

    RAISE NOTICE 'OK - Aucun pseudo reserve avant confirmation';

    UPDATE auth.users
    SET email_confirmed_at = now()
    WHERE id = a;

    IF NOT EXISTS (
        SELECT 1 FROM public.player_usernames
        WHERE user_id = a
          AND username = 'ZenkaiTest'
          AND locked
    ) THEN
        RAISE EXCEPTION 'Pseudo non enregistre';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = a AND username = 'ZenkaiTest'
    ) THEN
        RAISE EXCEPTION 'Profil non synchronise';
    END IF;

    RAISE NOTICE 'OK - Pseudo verrouille et profil synchronise';

    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = a
          AND coins = 500
          AND level = 1
          AND xp = 0
          AND boosters_stored = 15
          AND bonus_boosters = 0
          AND reward_packs = '{}'::jsonb
    ) THEN
        RAISE EXCEPTION 'Valeurs initiales incorrectes';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.booster_pity
        WHERE user_id = a
    ) THEN
        RAISE EXCEPTION 'Pity manquante';
    END IF;

    RAISE NOTICE 'OK - Economie initiale protegee';

    INSERT INTO auth.users (
        id, email, raw_user_meta_data,
        email_confirmed_at
    )
    VALUES
        (b, b::text || '@example.invalid',
         '{"username":"zenkaitest"}', now()),
        (c, c::text || '@example.invalid',
         '{"username":"   "}', now()),
        (d, d::text || '@example.invalid',
         '{"username":123}', now()),
        (e, e::text || '@example.invalid',
         '{"username":"AutreJoueur"}', now());

    IF EXISTS (
        SELECT 1 FROM public.player_usernames
        WHERE user_id = b
    ) THEN
        RAISE EXCEPTION 'Pseudo duplique accepte';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.profiles WHERE id = b
    ) THEN
        RAISE EXCEPTION 'Compte perdu apres conflit';
    END IF;

    RAISE NOTICE 'OK - Unicite sans perte du compte';

    IF EXISTS (
        SELECT 1 FROM public.player_usernames
        WHERE user_id IN (c,d)
    ) THEN
        RAISE EXCEPTION 'Pseudo invalide accepte';
    END IF;

    RAISE NOTICE 'OK - Pseudos invalides refuses';

    IF NOT EXISTS (
        SELECT 1 FROM public.player_usernames
        WHERE user_id = e
          AND username = 'AutreJoueur'
          AND locked
    ) THEN
        RAISE EXCEPTION 'Compte deja confirme incorrect';
    END IF;

    RAISE NOTICE 'OK - Compte directement confirme';

    UPDATE auth.users
    SET raw_user_meta_data =
        '{"username":"PseudoModifie"}'::jsonb
    WHERE id = a;

    IF NOT EXISTS (
        SELECT 1 FROM public.player_usernames
        WHERE user_id = a
          AND username = 'ZenkaiTest'
          AND locked
    ) THEN
        RAISE EXCEPTION 'Pseudo verrouille modifie';
    END IF;

    RAISE NOTICE 'OK - Modification du pseudo bloquee';
END;
$$;

SET CONSTRAINTS ALL IMMEDIATE;

ROLLBACK TO SAVEPOINT tests_pseudos;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.player_usernames)
       OR EXISTS (SELECT 1 FROM public.booster_pity) THEN
        RAISE EXCEPTION 'Donnees de test residuelles';
    END IF;

    RAISE NOTICE 'OK - Aucun compte de test conserve';
END;
$$;

COMMIT;
