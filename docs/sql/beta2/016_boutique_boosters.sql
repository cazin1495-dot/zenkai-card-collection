BEGIN;

DO $$
BEGIN
    IF to_regprocedure('public.recycle_quote()') IS NULL THEN
        RAISE EXCEPTION 'Script 015 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

-- Configuration officielle de la boutique.
-- Fermee par defaut.
CREATE TABLE zenkai_private.booster_shop_settings (
    singleton boolean PRIMARY KEY DEFAULT true
        CHECK (singleton),
    enabled boolean NOT NULL DEFAULT false,
    unit_price integer NOT NULL DEFAULT 100
        CHECK (unit_price > 0)
);

INSERT INTO zenkai_private.booster_shop_settings
    (singleton,enabled,unit_price)
VALUES (true,false,100);

REVOKE ALL ON zenkai_private.booster_shop_settings
FROM PUBLIC, anon, authenticated;

-- Informations officielles pour la future interface.
CREATE FUNCTION public.booster_shop_state()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    settings zenkai_private.booster_shop_settings%ROWTYPE;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    SELECT * INTO STRICT settings
    FROM zenkai_private.booster_shop_settings
    WHERE singleton;

    RETURN jsonb_build_object(
        'enabled',settings.enabled,
        'unit_price',settings.unit_price,
        'quantities',jsonb_build_array(1,5,10),
        'stock_type','bonus'
    );
END;
$$;

-- Achat securise et idempotent.
CREATE FUNCTION public.buy_boosters(
    _count integer,
    _request_id uuid,
    _expected_total bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    settings zenkai_private.booster_shop_settings%ROWTYPE;
    receipt zenkai_private.opening_receipts%ROWTYPE;
    v_payload jsonb;
    v_result jsonb;
    v_cost bigint;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _count IS NULL
       OR _count NOT IN (1,5,10)
       OR _request_id IS NULL
       OR _expected_total IS NULL
       OR _expected_total <= 0 THEN
        RAISE EXCEPTION 'Achat invalide'
            USING ERRCODE = '22023';
    END IF;

    v_payload := jsonb_build_object(
        'kind','buy_boosters',
        'count',_count,
        'expected_total',_expected_total
    );

    -- Verrou economique du joueur.
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    -- Retourner le resultat original si la requete
    -- a deja ete traitee.
    SELECT * INTO receipt
    FROM zenkai_private.opening_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM v_payload THEN
            RAISE EXCEPTION 'Identifiant de requete deja utilise'
                USING ERRCODE = '22023';
        END IF;

        RETURN receipt.result;
    END IF;

    SELECT * INTO STRICT settings
    FROM zenkai_private.booster_shop_settings
    WHERE singleton
    FOR SHARE;

    IF NOT settings.enabled THEN
        RAISE EXCEPTION 'Boutique fermee';
    END IF;

    v_cost := settings.unit_price::bigint * _count;

    IF v_cost <> _expected_total THEN
        RAISE EXCEPTION 'Le prix a change';
    END IF;

    IF p.coins < v_cost THEN
        RAISE EXCEPTION 'Solde de Zen insuffisant';
    END IF;

    -- Aucun changement du stock gratuit.
    -- Aucun tirage ni attribution d'XP.
    UPDATE public.profiles
    SET coins = coins - v_cost,
        bonus_boosters = bonus_boosters + _count
    WHERE id = u
    RETURNING * INTO STRICT p;

    v_result := jsonb_build_object(
        'request_id',_request_id,
        'purchased',_count,
        'unit_price',settings.unit_price,
        'zen_cost',v_cost,
        'bonus_boosters',p.bonus_boosters,
        'coins',p.coins
    );

    -- Reutilisation du registre des requetes economiques.
    -- Pas de cle pack : aucun secret d'ouverture declenche.
    INSERT INTO zenkai_private.opening_receipts (
        user_id,request_id,payload,result
    )
    VALUES (
        u,_request_id,v_payload,v_result
    );

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION
    public.booster_shop_state(),
    public.buy_boosters(integer,uuid,bigint)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.booster_shop_state(),
    public.buy_boosters(integer,uuid,bigint)
TO authenticated;

-- TESTS TEMPORAIRES.
SAVEPOINT tests_shop;

INSERT INTO auth.users (id,email)
VALUES
('00000000-0000-4000-8000-000000000001',
 'shop-a@example.invalid'),
('00000000-0000-4000-8000-000000000002',
 'shop-b@example.invalid');

UPDATE public.profiles
SET coins = 2000
WHERE id = '00000000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
    r jsonb;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub',u::text,true
    );

    r := public.booster_shop_state();

    IF (r ->> 'enabled')::boolean IS DISTINCT FROM false
       OR (r ->> 'unit_price')::integer <> 100
       OR r -> 'quantities' IS DISTINCT FROM '[1,5,10]'::jsonb
    THEN
        RAISE EXCEPTION 'Configuration incorrecte';
    END IF;

    RAISE NOTICE 'OK 01 - Boutique fermee par defaut';

    BEGIN
        PERFORM public.buy_boosters(
            1,gen_random_uuid(),100
        );
        RAISE EXCEPTION 'Achat en boutique fermee autorise';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Boutique fermee' THEN
            RAISE;
        END IF;
    END;

    IF (SELECT coins FROM public.profiles
        WHERE id = u) <> 2000 THEN
        RAISE EXCEPTION 'Debit non autorise';
    END IF;

    RAISE NOTICE 'OK 02 - Achat bloque lorsque fermee';
END;
$$;

RESET ROLE;

-- Ouverture uniquement pendant les tests.
UPDATE zenkai_private.booster_shop_settings
SET enabled = true
WHERE singleton;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';

    req1 uuid := '00000000-0000-4000-9000-000000000001';
    req5 uuid := '00000000-0000-4000-9000-000000000005';
    req10 uuid := '00000000-0000-4000-9000-000000000010';

    r jsonb;
    original jsonb;
    p public.profiles%ROWTYPE;
    invalid_count integer;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    FOREACH invalid_count IN ARRAY ARRAY[-1,0,2,100]
    LOOP
        BEGIN
            PERFORM public.buy_boosters(
                invalid_count,gen_random_uuid(),100
            );
            RAISE EXCEPTION 'Quantite invalide acceptee';
        EXCEPTION WHEN invalid_parameter_value THEN
            NULL;
        END;
    END LOOP;

    RAISE NOTICE 'OK 03 - Quantites invalides refusees';

    BEGIN
        PERFORM public.buy_boosters(
            1,gen_random_uuid(),1
        );
        RAISE EXCEPTION 'Prix falsifie accepte';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Le prix a change' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 04 - Prix falsifie refuse';

    original := public.buy_boosters(1,req1,100);

    IF (original ->> 'purchased')::integer <> 1
       OR (original ->> 'coins')::bigint <> 1900
       OR (original ->> 'bonus_boosters')::integer <> 1
    THEN
        RAISE EXCEPTION 'Achat x1 incorrect';
    END IF;

    RAISE NOTICE 'OK 05 - Achat x1 conforme';

    r := public.buy_boosters(5,req5,500);

    IF (r ->> 'coins')::bigint <> 1400
       OR (r ->> 'bonus_boosters')::integer <> 6 THEN
        RAISE EXCEPTION 'Achat x5 incorrect';
    END IF;

    RAISE NOTICE 'OK 06 - Achat x5 conforme';

    r := public.buy_boosters(10,req10,1000);

    IF (r ->> 'coins')::bigint <> 400
       OR (r ->> 'bonus_boosters')::integer <> 16 THEN
        RAISE EXCEPTION 'Achat x10 incorrect';
    END IF;

    RAISE NOTICE 'OK 07 - Achat x10 conforme';

    r := public.buy_boosters(1,req1,100);

    IF r IS DISTINCT FROM original
       OR (SELECT coins FROM public.profiles
           WHERE id = a) <> 400 THEN
        RAISE EXCEPTION 'Double achat';
    END IF;

    RAISE NOTICE 'OK 08 - Nouvelle tentative sans double debit';

    BEGIN
        PERFORM public.buy_boosters(5,req1,500);
        RAISE EXCEPTION 'Requete reutilisee';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    RAISE NOTICE 'OK 09 - Identifiant reutilise bloque';

    BEGIN
        PERFORM public.buy_boosters(
            5,gen_random_uuid(),500
        );
        RAISE EXCEPTION 'Achat sans fonds autorise';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Solde de Zen insuffisant' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 10 - Solde insuffisant bloque';

    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = a;

    IF p.coins <> 400
       OR p.bonus_boosters <> 16
       OR p.boosters_stored <> 15
       OR p.xp <> 0
       OR p.level <> 1
       OR p.mission_opened <> 0
       OR p.mission_cards <> 0
       OR p.boosters_opened_total <> 0
       OR p.reward_packs <> '{}'::jsonb
       OR EXISTS (
           SELECT 1 FROM public.user_cards
           WHERE user_id = a
       )
       OR jsonb_array_length(
           public.secret_state() -> 'claimed'
       ) <> 0 THEN
        RAISE EXCEPTION 'Effets secondaires non autorises';
    END IF;

    RAISE NOTICE 'OK 11 - Stocks et progression independants';

    -- Une requete d'achat ne peut pas etre reutilisee
    -- pour ouvrir des boosters.
    BEGIN
        PERFORM public.open_boosters(
            'shonen',1,req1,NULL,true
        );
        RAISE EXCEPTION 'Requete interfonction acceptee';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    RAISE NOTICE 'OK 12 - Reutilisation interfonction bloquee';

    -- Ouverture reelle depuis le stock bonus.
    r := public.open_boosters(
        'shonen',1,gen_random_uuid(),NULL,true
    );

    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = a;

    IF jsonb_array_length(r -> 'cards') <> 5
       OR (r ->> 'bonus_used')::integer <> 1
       OR (r ->> 'stock_used')::integer <> 0
       OR p.bonus_boosters <> 15
       OR p.boosters_stored <> 15
       OR p.mission_opened <> 1 THEN
        RAISE EXCEPTION 'Ouverture bonus incorrecte';
    END IF;

    RAISE NOTICE 'OK 13 - Ouverture depuis le stock bonus';

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    IF (SELECT coins FROM public.profiles
        WHERE id = b) <> 500
       OR (SELECT bonus_boosters FROM public.profiles
           WHERE id = b) <> 0 THEN
        RAISE EXCEPTION 'Comptes non isoles';
    END IF;

    -- Le meme identifiant est independant par compte.
    r := public.buy_boosters(1,req1,100);

    IF (r ->> 'coins')::bigint <> 400
       OR (r ->> 'bonus_boosters')::integer <> 1 THEN
        RAISE EXCEPTION 'Isolation des requetes incorrecte';
    END IF;

    RAISE NOTICE 'OK 14 - Comptes et requetes isoles';
END;
$$;

RESET ROLE;

-- Verification apres fermeture.
UPDATE zenkai_private.booster_shop_settings
SET enabled = false
WHERE singleton;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    b uuid := '00000000-0000-4000-8000-000000000002';
    req uuid := '00000000-0000-4000-9000-000000000001';
    r jsonb;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    r := public.buy_boosters(1,req,100);

    IF (r ->> 'coins')::bigint <> 400
       OR (SELECT coins FROM public.profiles
           WHERE id = b) <> 400 THEN
        RAISE EXCEPTION 'Recu original indisponible';
    END IF;

    BEGIN
        PERFORM public.buy_boosters(
            1,gen_random_uuid(),100
        );
        RAISE EXCEPTION 'Nouvel achat autorise';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Boutique fermee' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 15 - Recus conserves apres fermeture';
END;
$$;

RESET ROLE;

DO $$
BEGIN
    IF has_function_privilege(
        'anon',
        'public.buy_boosters(integer,uuid,bigint)',
        'EXECUTE'
    ) OR has_function_privilege(
        'anon','public.booster_shop_state()','EXECUTE'
    ) OR has_table_privilege(
        'authenticated',
        'zenkai_private.booster_shop_settings','UPDATE'
    ) OR has_table_privilege(
        'authenticated',
        'zenkai_private.booster_shop_settings','INSERT'
    ) OR has_table_privilege(
        'authenticated',
        'zenkai_private.booster_shop_settings','DELETE'
    ) OR has_column_privilege(
        'authenticated','public.profiles',
        'bonus_boosters','UPDATE'
    ) OR has_column_privilege(
        'authenticated','public.profiles',
        'coins','UPDATE'
    ) THEN
        RAISE EXCEPTION 'Permissions dangereuses';
    END IF;

    RAISE NOTICE 'OK 16 - Permissions securisees';
END;
$$;

ROLLBACK TO SAVEPOINT tests_shop;

-- La boutique doit rester fermee apres installation.
DO $$
BEGIN
    IF (SELECT enabled
        FROM zenkai_private.booster_shop_settings
        WHERE singleton)
       OR EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (
           SELECT 1 FROM zenkai_private.opening_receipts
       )
       OR (SELECT count(*) FROM public.cards) <> 6756 THEN
        RAISE EXCEPTION 'Etat final incorrect';
    END IF;
END;
$$;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.user_cards) AS collections,
    (SELECT count(*) FROM public.cards) AS cartes,
    (SELECT count(*) FROM zenkai_private.opening_receipts)
        AS recus,
    (SELECT enabled
     FROM zenkai_private.booster_shop_settings
     WHERE singleton) AS boutique_ouverte,
    (SELECT unit_price
     FROM zenkai_private.booster_shop_settings
     WHERE singleton) AS prix_booster;
