DO $installation$
DECLARE
    fn text;
    role_name text;
    privilege_name text;
BEGIN
    PERFORM set_config('lock_timeout', '5s', true);

    IF to_regclass(
        'zenkai_private.card_wishlist'
    ) IS NOT NULL
    OR to_regprocedure(
        'public.list_card_wishlist()'
    ) IS NOT NULL
    OR to_regprocedure(
        'public.set_card_wishlist(text,boolean)'
    ) IS NOT NULL
    OR to_regprocedure(
        'public.get_friend_wishlist(uuid)'
    ) IS NOT NULL
    THEN
        RAISE EXCEPTION 'Objets wishlist deja presents';
    END IF;

    EXECUTE $ddl$
        CREATE TABLE zenkai_private.card_wishlist (
            user_id uuid NOT NULL
                REFERENCES public.profiles(id)
                ON DELETE CASCADE,
            card_id text NOT NULL
                REFERENCES public.cards(id),
            created_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (user_id, card_id)
        )
    $ddl$;

    EXECUTE '
        ALTER TABLE zenkai_private.card_wishlist
        ENABLE ROW LEVEL SECURITY
    ';

    EXECUTE '
        REVOKE ALL ON zenkai_private.card_wishlist
        FROM PUBLIC, anon, authenticated
    ';

    EXECUTE $ddl$
        CREATE FUNCTION public.list_card_wishlist()
        RETURNS jsonb
        LANGUAGE plpgsql
        STABLE
        SECURITY DEFINER
        SET search_path = ''
        AS $fn$
        DECLARE
            u uuid := auth.uid();
            result jsonb;
        BEGIN
            IF u IS NULL THEN
                RAISE EXCEPTION 'Authentification requise'
                    USING ERRCODE = '42501';
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM public.profiles
                WHERE id = u
            ) THEN
                RAISE EXCEPTION 'Profil introuvable';
            END IF;

            SELECT COALESCE(
                jsonb_agg(
                    w.card_id
                    ORDER BY w.created_at, w.card_id
                ),
                '[]'::jsonb
            )
            INTO result
            FROM zenkai_private.card_wishlist w
            JOIN public.cards c ON c.id = w.card_id
            WHERE w.user_id = u
              AND c.active IS TRUE;

            RETURN result;
        END;
        $fn$
    $ddl$;

    EXECUTE $ddl$
        CREATE FUNCTION public.set_card_wishlist(
            _card_id text,
            _wanted boolean
        )
        RETURNS boolean
        LANGUAGE plpgsql
        SECURITY DEFINER
        SET search_path = ''
        AS $fn$
        DECLARE
            u uuid := auth.uid();
        BEGIN
            IF u IS NULL THEN
                RAISE EXCEPTION 'Authentification requise'
                    USING ERRCODE = '42501';
            END IF;

            IF _card_id IS NULL
               OR btrim(_card_id) = ''
               OR _wanted IS NULL
            THEN
                RAISE EXCEPTION 'Carte invalide'
                    USING ERRCODE = '22023';
            END IF;

            PERFORM 1
            FROM public.profiles
            WHERE id = u
            FOR UPDATE;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'Profil introuvable';
            END IF;

            IF _wanted THEN
                PERFORM 1
                FROM public.cards
                WHERE id = _card_id
                  AND active IS TRUE
                FOR SHARE;

                IF NOT FOUND THEN
                    RAISE EXCEPTION 'Carte indisponible'
                        USING ERRCODE = '22023';
                END IF;

                INSERT INTO zenkai_private.card_wishlist (
                    user_id, card_id
                )
                VALUES (u, _card_id)
                ON CONFLICT (user_id, card_id)
                DO NOTHING;
            ELSE
                DELETE FROM zenkai_private.card_wishlist
                WHERE user_id = u
                  AND card_id = _card_id;
            END IF;

            RETURN _wanted;
        END;
        $fn$
    $ddl$;

    EXECUTE $ddl$
        CREATE FUNCTION public.get_friend_wishlist(
            _friend_id uuid
        )
        RETURNS jsonb
        LANGUAGE plpgsql
        STABLE
        SECURITY DEFINER
        SET search_path = ''
        AS $fn$
        DECLARE
            u uuid := auth.uid();
            result jsonb;
        BEGIN
            IF u IS NULL
               OR _friend_id IS NULL
               OR _friend_id = u
            THEN
                RAISE EXCEPTION 'Liste indisponible'
                    USING ERRCODE = '42501';
            END IF;

            IF NOT EXISTS (
                SELECT 1
                FROM public.list_friendships() f
                WHERE f.status = 'accepted'
                  AND (
                      (
                          f.requester_id = u
                          AND f.addressee_id = _friend_id
                      )
                      OR
                      (
                          f.addressee_id = u
                          AND f.requester_id = _friend_id
                      )
                  )
            ) THEN
                RAISE EXCEPTION 'Liste indisponible'
                    USING ERRCODE = '42501';
            END IF;

            SELECT COALESCE(
                jsonb_agg(
                    w.card_id
                    ORDER BY w.created_at, w.card_id
                ),
                '[]'::jsonb
            )
            INTO result
            FROM zenkai_private.card_wishlist w
            JOIN public.cards c ON c.id = w.card_id
            WHERE w.user_id = _friend_id
              AND c.active IS TRUE;

            RETURN result;
        END;
        $fn$
    $ddl$;

    EXECUTE '
        REVOKE ALL ON FUNCTION
            public.list_card_wishlist(),
            public.set_card_wishlist(text,boolean),
            public.get_friend_wishlist(uuid)
        FROM PUBLIC, anon, authenticated
    ';

    EXECUTE '
        GRANT EXECUTE ON FUNCTION
            public.list_card_wishlist(),
            public.set_card_wishlist(text,boolean),
            public.get_friend_wishlist(uuid)
        TO authenticated
    ';

    -- CONTROLE 01 : permissions des fonctions

    FOREACH fn IN ARRAY ARRAY[
        'public.list_card_wishlist()',
        'public.set_card_wishlist(text,boolean)',
        'public.get_friend_wishlist(uuid)'
    ]
    LOOP
        IF has_function_privilege(
            'anon', fn, 'EXECUTE'
        ) OR NOT has_function_privilege(
            'authenticated', fn, 'EXECUTE'
        ) THEN
            RAISE EXCEPTION
                'Permissions incorrectes : %', fn;
        END IF;
    END LOOP;

    -- CONTROLE 02 : interdiction des acces directs

    FOREACH role_name IN ARRAY ARRAY[
        'anon', 'authenticated'
    ]
    LOOP
        FOREACH privilege_name IN ARRAY ARRAY[
            'SELECT', 'INSERT', 'UPDATE',
            'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'
        ]
        LOOP
            IF has_table_privilege(
                role_name,
                'zenkai_private.card_wishlist',
                privilege_name
            ) THEN
                RAISE EXCEPTION
                    'Acces direct interdit : % / %',
                    role_name, privilege_name;
            END IF;
        END LOOP;
    END LOOP;

    -- CONTROLE 03 : RLS active

    IF NOT EXISTS (
        SELECT 1
        FROM pg_class
        WHERE oid = to_regclass(
            'zenkai_private.card_wishlist'
        )
        AND relrowsecurity
    ) THEN
        RAISE EXCEPTION 'RLS absente';
    END IF;

    -- CONTROLE 04 : table initiale vide

    IF EXISTS (
        SELECT 1
        FROM zenkai_private.card_wishlist
    ) THEN
        RAISE EXCEPTION 'Table initiale non vide';
    END IF;

    RAISE NOTICE 'INSTALLATION SQL 133 VALIDEE';
END;
$installation$;