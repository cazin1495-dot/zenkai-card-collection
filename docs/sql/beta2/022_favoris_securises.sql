BEGIN;

-- Verification des scripts precedents.

DO $$
BEGIN
    IF to_regprocedure(
        'zenkai_private.refresh_market_prices()'
    ) IS NULL THEN
        RAISE EXCEPTION 'Script 021 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.user_cards) THEN
        RAISE EXCEPTION 'La Beta 2 doit encore etre vierge';
    END IF;

    IF (SELECT count(*) FROM public.cards) <> 6756
       OR (
           SELECT count(*)
           FROM public.market_card_references
       ) <> 6748
       OR (
           SELECT count(*)
           FROM public.market_card_prices
       ) <> 6748
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.market_missing_references
       ) THEN
        RAISE EXCEPTION 'Catalogue ou Bourse incomplets';
    END IF;

    RAISE NOTICE 'OK 01 - Catalogue et Bourse complets';
END;
$$;

-- Favoris personnels et permanents.
-- Aucun exemplaire de la carte n'est necessaire.

CREATE TABLE zenkai_private.card_favorites (
    user_id uuid NOT NULL
        REFERENCES public.profiles(id)
        ON DELETE CASCADE,

    card_id text NOT NULL
        REFERENCES public.cards(id),

    created_at timestamptz NOT NULL
        DEFAULT clock_timestamp(),

    PRIMARY KEY (user_id,card_id)
);

-- Index utilise par les futures notifications.

CREATE INDEX card_favorites_card_idx
ON zenkai_private.card_favorites(card_id,user_id);

CREATE INDEX card_favorites_user_date_idx
ON zenkai_private.card_favorites(
    user_id,created_at,card_id
);

ALTER TABLE zenkai_private.card_favorites
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON zenkai_private.card_favorites
FROM PUBLIC,anon,authenticated;

-- Lecture des favoris du compte connecte.

CREATE FUNCTION public.list_card_favorites()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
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

    SELECT coalesce(
        jsonb_agg(
            f.card_id
            ORDER BY f.created_at,f.card_id
        ),
        '[]'::jsonb
    )
    INTO result
    FROM zenkai_private.card_favorites f
    WHERE f.user_id = u;

    RETURN result;
END;
$$;

-- Ajout ou retrait explicite d'un favori.
-- Pas de bascule aveugle pour eviter les doubles clics
-- et les repetitions apres interruption reseau.

CREATE FUNCTION public.set_card_favorite(
    _card_id text,
    _favorite boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _card_id IS NULL
       OR btrim(_card_id) = ''
       OR _favorite IS NULL THEN
        RAISE EXCEPTION 'Favori invalide'
            USING ERRCODE = '22023';
    END IF;

    -- Serialisation des modifications du compte.

    PERFORM 1
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil introuvable';
    END IF;

    IF _favorite THEN

        -- Toutes les raretes sont autorisees.
        -- La possession de la carte est facultative.

        PERFORM 1
        FROM public.cards
        WHERE id = _card_id
          AND active
        FOR SHARE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Carte indisponible'
                USING ERRCODE = '22023';
        END IF;

        INSERT INTO zenkai_private.card_favorites (
            user_id,card_id
        )
        VALUES (
            u,_card_id
        )
        ON CONFLICT (user_id,card_id)
        DO NOTHING;

    ELSE

        -- Le retrait reste possible meme si la carte
        -- devient inactive.

        DELETE FROM zenkai_private.card_favorites
        WHERE user_id = u
          AND card_id = _card_id;

    END IF;

    RETURN _favorite;
END;
$$;

-- Permissions reservees aux comptes connectes.

REVOKE ALL ON FUNCTION
    public.list_card_favorites(),
    public.set_card_favorite(text,boolean)
FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION
    public.list_card_favorites(),
    public.set_card_favorite(text,boolean)
TO authenticated;

-- TESTS TEMPORAIRES.

SAVEPOINT tests_favorites;

INSERT INTO auth.users(id,email)
VALUES
(
    '00000000-0000-4000-8000-000000000001',
    'favorites-a@example.invalid'
),
(
    '00000000-0000-4000-8000-000000000002',
    'favorites-b@example.invalid'
);

-- Tests sous les permissions reelles d'un joueur.

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';

    result jsonb;
    original jsonb;
    v_card text;
BEGIN
    -- Absence d'authentification.

    PERFORM set_config(
        'request.jwt.claim.sub','',true
    );

    PERFORM set_config(
        'request.jwt.claims','{}',true
    );

    BEGIN
        PERFORM public.list_card_favorites();

        RAISE EXCEPTION
            'Lecture sans authentification autorisee';

    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM <> 'Authentification requise' THEN
            RAISE;
        END IF;
    END;

    BEGIN
        PERFORM public.set_card_favorite(
            'al-30',true
        );

        RAISE EXCEPTION
            'Ajout sans authentification autorise';

    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM <> 'Authentification requise' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 02 - Authentification obligatoire';

    -- Connexion joueur A.

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    IF public.list_card_favorites()
       IS DISTINCT FROM '[]'::jsonb THEN
        RAISE EXCEPTION 'Favoris initiaux non vides';
    END IF;

    RAISE NOTICE 'OK 03 - Nouveau compte sans favoris';

    -- Validation des parametres.

    BEGIN
        PERFORM public.set_card_favorite(
            NULL,true
        );

        RAISE EXCEPTION 'Identifiant NULL accepte';

    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM <> 'Favori invalide' THEN
            RAISE;
        END IF;
    END;

    BEGIN
        PERFORM public.set_card_favorite(
            '',true
        );

        RAISE EXCEPTION 'Identifiant vide accepte';

    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM <> 'Favori invalide' THEN
            RAISE;
        END IF;
    END;

    BEGIN
        PERFORM public.set_card_favorite(
            'al-30',NULL
        );

        RAISE EXCEPTION 'Etat NULL accepte';

    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM <> 'Favori invalide' THEN
            RAISE;
        END IF;
    END;

    BEGIN
        PERFORM public.set_card_favorite(
            'carte-inexistante-test-022',true
        );

        RAISE EXCEPTION 'Carte inconnue acceptee';

    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM <> 'Carte indisponible' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 04 - Parametres et identifiants proteges';

    -- Ajout de plusieurs types de cartes.

    FOREACH v_card IN ARRAY ARRAY[
        'al-30',
        'duo-akaza-rengoku',
        'goku-ui-transcendance',
        'noel-001'
    ]
    LOOP
        IF public.set_card_favorite(
            v_card,true
        ) IS DISTINCT FROM true THEN
            RAISE EXCEPTION 'Ajout favori incorrect';
        END IF;
    END LOOP;

    original := public.list_card_favorites();

    IF jsonb_array_length(original) <> 4
       OR NOT (
           original @> '[
               "al-30",
               "duo-akaza-rengoku",
               "goku-ui-transcendance",
               "noel-001"
           ]'::jsonb
       ) THEN
        RAISE EXCEPTION 'Liste de favoris incorrecte';
    END IF;

    RAISE NOTICE 'OK 05 - Favoris classiques, Duo, TR et Noel';

    -- Le joueur ne possede aucune carte.

    IF EXISTS (
        SELECT 1
        FROM public.user_cards
        WHERE user_id = a
    ) THEN
        RAISE EXCEPTION 'Favori confondu avec possession';
    END IF;

    RAISE NOTICE 'OK 06 - Possession non obligatoire';

    -- Repetition d'un ajout.

    PERFORM public.set_card_favorite(
        'al-30',true
    );

    PERFORM public.set_card_favorite(
        'al-30',true
    );

    IF public.list_card_favorites()
       IS DISTINCT FROM original THEN
        RAISE EXCEPTION 'Doublon ou ordre modifie';
    END IF;

    RAISE NOTICE 'OK 07 - Ajouts idempotents sans doublon';

    -- Connexion joueur B.

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    IF public.list_card_favorites()
       IS DISTINCT FROM '[]'::jsonb THEN
        RAISE EXCEPTION 'Favoris du joueur A visibles';
    END IF;

    PERFORM public.set_card_favorite(
        'al-30',true
    );

    IF public.list_card_favorites()
       IS DISTINCT FROM '["al-30"]'::jsonb THEN
        RAISE EXCEPTION 'Favoris du joueur B incorrects';
    END IF;

    RAISE NOTICE 'OK 08 - Comptes strictement isoles';

    -- Retrait par le joueur A.

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    IF public.list_card_favorites()
       IS DISTINCT FROM original THEN
        RAISE EXCEPTION 'Favoris du joueur A modifies';
    END IF;

    IF public.set_card_favorite(
        'al-30',false
    ) IS DISTINCT FROM false THEN
        RAISE EXCEPTION 'Retrait incorrect';
    END IF;

    PERFORM public.set_card_favorite(
        'al-30',false
    );

    result := public.list_card_favorites();

    IF jsonb_array_length(result) <> 3
       OR result @> '["al-30"]'::jsonb THEN
        RAISE EXCEPTION 'Retrait non confirme';
    END IF;

    RAISE NOTICE 'OK 09 - Retrait idempotent';

    -- Verification que le joueur B conserve son favori.

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    IF public.list_card_favorites()
       IS DISTINCT FROM '["al-30"]'::jsonb THEN
        RAISE EXCEPTION 'Favori du joueur B supprime';
    END IF;

    RAISE NOTICE 'OK 10 - Retraits sans effet sur autrui';

    -- Nouvelle connexion du joueur A.

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    IF public.list_card_favorites()
       IS DISTINCT FROM result THEN
        RAISE EXCEPTION 'Favoris non persistants';
    END IF;

    RAISE NOTICE 'OK 11 - Persistance des favoris';

    -- Verification economique.

    IF (SELECT coins FROM public.profiles
        WHERE id = a) <> 500
       OR EXISTS (
           SELECT 1 FROM public.user_cards
           WHERE user_id = a
       ) THEN
        RAISE EXCEPTION 'Economie du joueur modifiee';
    END IF;

    RAISE NOTICE 'OK 12 - Aucun debit ni creation de carte';
END;
$$;

RESET ROLE;

-- Verification des permissions SQL.

DO $$
BEGIN
    IF has_table_privilege(
        'authenticated',
        'zenkai_private.card_favorites',
        'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'
    ) OR has_table_privilege(
        'anon',
        'zenkai_private.card_favorites',
        'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'
    ) OR has_function_privilege(
        'anon',
        'public.list_card_favorites()',
        'EXECUTE'
    ) OR has_function_privilege(
        'anon',
        'public.set_card_favorite(text,boolean)',
        'EXECUTE'
    ) OR NOT has_function_privilege(
        'authenticated',
        'public.list_card_favorites()',
        'EXECUTE'
    ) OR NOT has_function_privilege(
        'authenticated',
        'public.set_card_favorite(text,boolean)',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Permissions favoris dangereuses';
    END IF;

    RAISE NOTICE 'OK 13 - Acces directs interdits';
END;
$$;

-- Verification de la suppression d'un compte de test.

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';
BEGIN
    IF (
        SELECT count(*)
        FROM zenkai_private.card_favorites
        WHERE user_id = a
    ) <> 3 OR (
        SELECT count(*)
        FROM zenkai_private.card_favorites
        WHERE user_id = b
    ) <> 1 THEN
        RAISE EXCEPTION 'Stockage des favoris incorrect';
    END IF;

    DELETE FROM auth.users
    WHERE id = a;

    IF EXISTS (
        SELECT 1
        FROM zenkai_private.card_favorites
        WHERE user_id = a
    ) OR (
        SELECT count(*)
        FROM zenkai_private.card_favorites
        WHERE user_id = b
    ) <> 1 THEN
        RAISE EXCEPTION 'Suppression compte incorrecte';
    END IF;

    RAISE NOTICE 'OK 14 - Nettoyage personnel apres suppression';
END;
$$;

-- Annulation de toutes les donnees de test.

ROLLBACK TO SAVEPOINT tests_favorites;
RELEASE SAVEPOINT tests_favorites;

-- VERIFICATION FINALE.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.card_favorites
       )
       OR EXISTS (
           SELECT 1
           FROM public.market_listings
       ) THEN
        RAISE EXCEPTION 'Donnees de test residuelles';
    END IF;

    RAISE NOTICE 'OK 15 - Aucune donnee de test conservee';

    IF (SELECT count(*) FROM public.cards) <> 6756
       OR (
           SELECT count(*)
           FROM public.cards
           WHERE rarity = 'commune'
       ) <> 2362
       OR (
           SELECT count(*)
           FROM public.cards
           WHERE rarity = 'non_commune'
       ) <> 1403
       OR (
           SELECT count(*)
           FROM public.cards
           WHERE rarity = 'rare'
       ) <> 1132
       OR (
           SELECT count(*)
           FROM public.cards
           WHERE rarity = 'epique'
       ) <> 756
       OR (
           SELECT count(*)
           FROM public.cards
           WHERE rarity = 'legendaire'
       ) <> 617
       OR (
           SELECT count(*)
           FROM public.cards
           WHERE rarity = 'mythique'
       ) <> 433
       OR (
           SELECT count(*)
           FROM public.cards
           WHERE rarity = 'transcendance'
       ) <> 30
       OR (
           SELECT count(*)
           FROM public.cards
           WHERE rarity = 'duo'
       ) <> 23 THEN
        RAISE EXCEPTION 'Raretes du catalogue modifiees';
    END IF;

    RAISE NOTICE 'OK 16 - Catalogue et raretes preserves';

    IF (
        SELECT count(*)
        FROM public.market_card_references
    ) <> 6748 OR (
        SELECT count(*)
        FROM public.market_card_prices
    ) <> 6748 OR EXISTS (
        SELECT 1
        FROM zenkai_private.market_missing_references
    ) OR EXISTS (
        SELECT 1
        FROM public.market_card_prices
        WHERE unique_owners <> 0
           OR circulating_copies <> 0
    ) THEN
        RAISE EXCEPTION 'Bourse modifiee';
    END IF;

    RAISE NOTICE 'OK 17 - Bourse complete et intacte';

    IF (
        SELECT enabled
        FROM zenkai_private.christmas_shop_settings
        WHERE singleton
    ) IS DISTINCT FROM false THEN
        RAISE EXCEPTION 'Boutique Noel modifiee';
    END IF;

    RAISE NOTICE 'OK 18 - Boutique Noel toujours fermee';
END;
$$;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users)
        AS comptes,
    (SELECT count(*) FROM public.profiles)
        AS profils,
    (SELECT count(*) FROM public.user_cards)
        AS collections,
    (SELECT count(*) FROM public.cards)
        AS cartes,
    (SELECT count(*)
     FROM zenkai_private.card_favorites)
        AS favoris,
    (SELECT count(*)
     FROM public.market_card_references)
        AS references_bourse,
    (SELECT count(*)
     FROM public.market_card_prices)
        AS cotations,
    (SELECT count(*)
     FROM zenkai_private.market_missing_references)
        AS references_manquantes;
