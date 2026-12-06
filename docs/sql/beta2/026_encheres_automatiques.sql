BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '120s';

DO $$
BEGIN
    IF to_regclass('cron.job') IS NULL THEN
        RAISE EXCEPTION 'Planificateur absent';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;

    IF EXISTS (
        SELECT 1 FROM cron.job
        WHERE jobname = 'zenkai-encheres-automatiques'
           OR command ILIKE '%run_due_market_auctions%'
    ) THEN
        RAISE EXCEPTION 'Automatisation deja presente';
    END IF;
END;
$$;

-- 1. Moteur interne de cloture.
-- Conservation des regles du moteur historique.

CREATE FUNCTION zenkai_private.settle_auction_internal(
    _listing_id uuid,
    _actor uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    m public.market_listings%ROWTYPE;
    r jsonb;
    empty_balance boolean;
BEGIN
    m := zenkai_private.lock_auction(
        _listing_id,_actor
    );

    IF m.status <> 'active' THEN
        RETURN to_jsonb(m) - 'request_id';
    END IF;

    IF clock_timestamp() < m.auction_ends_at THEN
        RAISE EXCEPTION 'Enchere encore active';
    END IF;

    IF m.auction_bid IS NULL THEN
        UPDATE public.market_listings
        SET status = 'cancelled',
            resolved_at = clock_timestamp()
        WHERE id = m.id
        RETURNING * INTO STRICT m;

        RETURN to_jsonb(m) - 'request_id';
    END IF;

    SELECT coins = 0 INTO STRICT empty_balance
    FROM public.profiles
    WHERE id = m.auction_bidder_id;

    r := zenkai_private.finish_auction(
        m.id,m.auction_bidder_id,m.auction_bid
    );

    IF empty_balance THEN
        PERFORM zenkai_private.grant_secret(
            m.auction_bidder_id,'zero'
        );
    END IF;

    RETURN r;
END;
$$;

REVOKE ALL ON FUNCTION
zenkai_private.settle_auction_internal(uuid,uuid)
FROM PUBLIC, anon, authenticated, service_role;

-- 2. Conservation de la fonction publique authentifiee.

CREATE OR REPLACE FUNCTION public.settle_market_auction(
    _listing_id uuid
)
RETURNS jsonb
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

    RETURN zenkai_private.settle_auction_internal(
        _listing_id,u
    );
END;
$$;

REVOKE ALL ON FUNCTION
public.settle_market_auction(uuid)
FROM PUBLIC, anon, service_role;

GRANT EXECUTE ON FUNCTION
public.settle_market_auction(uuid)
TO authenticated;

-- 3. Journal prive des erreurs et nouvelles tentatives.

CREATE TABLE zenkai_private.auction_settlement_failures (
    listing_id uuid PRIMARY KEY,
    attempts bigint NOT NULL DEFAULT 1,
    last_failure_at timestamptz NOT NULL,
    retry_after timestamptz NOT NULL,
    error_state text NOT NULL,
    error_message text NOT NULL
);

ALTER TABLE zenkai_private.auction_settlement_failures
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON zenkai_private.auction_settlement_failures
FROM PUBLIC, anon, authenticated, service_role;

-- 4. Traitement automatique par petits lots.

CREATE FUNCTION zenkai_private.run_due_market_auctions(
    _limit integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
SET lock_timeout = '2s'
AS $$
DECLARE
    item record;
    v_result jsonb;
    v_sold integer := 0;
    v_cancelled integer := 0;
    v_failed integer := 0;
    v_state text;
    v_message text;
BEGIN
    IF _limit IS NULL
       OR _limit NOT BETWEEN 1 AND 20 THEN
        RAISE EXCEPTION 'Limite invalide';
    END IF;

    IF NOT pg_try_advisory_xact_lock(6756,26) THEN
        RETURN jsonb_build_object(
            'status','already_running'
        );
    END IF;

    FOR item IN
        SELECT m.id,m.seller_id
        FROM public.market_listings m
        LEFT JOIN
            zenkai_private.auction_settlement_failures f
            ON f.listing_id = m.id
        WHERE m.kind = 'auction'
          AND m.status = 'active'
          AND m.auction_ends_at <= clock_timestamp()
          AND (
              f.listing_id IS NULL
              OR f.retry_after <= clock_timestamp()
          )
        ORDER BY m.auction_ends_at,m.id
        LIMIT _limit
    LOOP
        BEGIN
            v_result :=
                zenkai_private.settle_auction_internal(
                    item.id,item.seller_id
                );

            DELETE FROM
                zenkai_private.auction_settlement_failures
            WHERE listing_id = item.id;

            IF v_result->>'status' = 'sold' THEN
                v_sold := v_sold + 1;
            ELSIF v_result->>'status' = 'cancelled' THEN
                v_cancelled := v_cancelled + 1;
            ELSE
                RAISE EXCEPTION
                    'Resultat de cloture inattendu';
            END IF;

        EXCEPTION WHEN OTHERS THEN
            v_state := SQLSTATE;
            v_message := SQLERRM;

            INSERT INTO
                zenkai_private.auction_settlement_failures AS f
            (
                listing_id,
                attempts,
                last_failure_at,
                retry_after,
                error_state,
                error_message
            )
            VALUES (
                item.id,
                1,
                clock_timestamp(),
                clock_timestamp() + interval '5 minutes',
                v_state,
                left(v_message,500)
            )
            ON CONFLICT (listing_id)
            DO UPDATE SET
                attempts = f.attempts + 1,
                last_failure_at = EXCLUDED.last_failure_at,
                retry_after = EXCLUDED.retry_after,
                error_state = EXCLUDED.error_state,
                error_message = EXCLUDED.error_message;

            v_failed := v_failed + 1;
        END;
    END LOOP;

    -- Suppression des erreurs devenues sans objet.

    DELETE FROM
        zenkai_private.auction_settlement_failures f
    WHERE NOT EXISTS (
        SELECT 1
        FROM public.market_listings m
        WHERE m.id = f.listing_id
          AND m.status = 'active'
          AND m.kind = 'auction'
    );

    RETURN jsonb_build_object(
        'status','completed',
        'sold',v_sold,
        'cancelled',v_cancelled,
        'failed',v_failed
    );
END;
$$;

REVOKE ALL ON FUNCTION
zenkai_private.run_due_market_auctions(integer)
FROM PUBLIC, anon, authenticated, service_role;

-- 5. Verification des permissions.

DO $$
DECLARE
    r text;
BEGIN
    FOREACH r IN ARRAY
        ARRAY['anon','authenticated','service_role']
    LOOP
        IF has_function_privilege(
            r,
            'zenkai_private.run_due_market_auctions(integer)',
            'EXECUTE'
        ) OR has_function_privilege(
            r,
            'zenkai_private.settle_auction_internal(uuid,uuid)',
            'EXECUTE'
        ) THEN
            RAISE EXCEPTION
                'Permission privee inattendue : %',r;
        END IF;
    END LOOP;

    IF NOT has_function_privilege(
        'authenticated',
        'public.settle_market_auction(uuid)',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'RPC joueur indisponible';
    END IF;

    RAISE NOTICE 'OK - Moteur automatique prive';
    RAISE NOTICE 'OK - RPC joueur conservee';
END;
$$;

-- 6. Tests temporaires sans comptes reels.

SAVEPOINT tests_encheres_026;

DO $$
DECLARE
    seller uuid :=
        '00000000-0000-4000-8000-000000000001';
    buyer uuid :=
        '00000000-0000-4000-8000-000000000002';

    copy_sold uuid := gen_random_uuid();
    copy_unsold uuid := gen_random_uuid();
    copy_active uuid := gen_random_uuid();

    listing_sold uuid;
    listing_unsold uuid;
    listing_active uuid;

    v_result jsonb;
    v_seller_before bigint;
    v_buyer_reserved bigint;
BEGIN
    INSERT INTO auth.users(id,email)
    VALUES
        (seller,'test026-seller@example.invalid'),
        (buyer,'test026-buyer@example.invalid');

    SELECT coins INTO STRICT v_seller_before
    FROM public.profiles
    WHERE id = seller;

    INSERT INTO public.user_cards(id,user_id,card_id)
    VALUES
        (copy_sold,seller,'pc5-chousou'),
        (copy_unsold,seller,'pc5-chousou'),
        (copy_active,seller,'pc5-chousou');

    PERFORM set_config(
        'request.jwt.claims','{}',true
    );

    PERFORM set_config(
        'request.jwt.claim.sub',seller::text,true
    );

    PERFORM public.create_market_auction(
        copy_sold,100,60,NULL::bigint,gen_random_uuid()
    );

    PERFORM public.create_market_auction(
        copy_unsold,100,60,NULL::bigint,gen_random_uuid()
    );

    PERFORM public.create_market_auction(
        copy_active,100,60,NULL::bigint,gen_random_uuid()
    );

    SELECT id INTO STRICT listing_sold
    FROM public.market_listings
    WHERE copy_id = copy_sold;

    SELECT id INTO STRICT listing_unsold
    FROM public.market_listings
    WHERE copy_id = copy_unsold;

    SELECT id INTO STRICT listing_active
    FROM public.market_listings
    WHERE copy_id = copy_active;

    PERFORM set_config(
        'request.jwt.claim.sub',buyer::text,true
    );

    PERFORM public.place_market_bid(
        listing_sold,500,gen_random_uuid()
    );

    SELECT coins INTO STRICT v_buyer_reserved
    FROM public.profiles
    WHERE id = buyer;

    IF v_buyer_reserved <> 0 THEN
        RAISE EXCEPTION 'Reservation de Zen inattendue';
    END IF;

    -- Deux encheres expirees et une encore active.

    UPDATE public.market_listings
    SET created_at =
            statement_timestamp() - interval '2 hours',
        auction_ends_at =
            statement_timestamp() - interval '1 hour'
    WHERE id IN (listing_sold,listing_unsold);

    -- Aucun joueur authentifie pour la cloture.

    PERFORM set_config(
        'request.jwt.claim.sub','',true
    );

    IF auth.uid() IS NOT NULL THEN
        RAISE EXCEPTION 'Session de test encore active';
    END IF;

    BEGIN
        PERFORM public.settle_market_auction(listing_sold);

        RAISE EXCEPTION
            'RPC publique accessible sans authentification';

    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE
            'OK - Authentification publique obligatoire';
    END;

    v_result :=
        zenkai_private.run_due_market_auctions(20);

    IF (v_result->>'sold')::integer IS DISTINCT FROM 1
       OR (v_result->>'cancelled')::integer
            IS DISTINCT FROM 1
       OR (v_result->>'failed')::integer
            IS DISTINCT FROM 0 THEN
        RAISE EXCEPTION
            'Cloture automatique invalide : %',v_result;
    END IF;

    RAISE NOTICE 'OK - Cloture sans joueur connecte';

    IF NOT EXISTS (
        SELECT 1
        FROM public.market_listings
        WHERE id = listing_sold
          AND status = 'sold'
          AND buyer_id = buyer
          AND auction_final_price = 500
          AND auction_bid IS NULL
          AND auction_bidder_id IS NULL
    ) THEN
        RAISE EXCEPTION 'Vente non finalisee';
    END IF;

    IF (
        SELECT user_id
        FROM public.user_cards
        WHERE id = copy_sold
    ) IS DISTINCT FROM buyer THEN
        RAISE EXCEPTION 'Carte non transferee';
    END IF;

    IF (
        SELECT coins FROM public.profiles
        WHERE id = seller
    ) IS DISTINCT FROM v_seller_before + 500 THEN
        RAISE EXCEPTION 'Paiement vendeur incorrect';
    END IF;

    -- Le succes secret zero rapporte 600 Zen.
    -- Aucun nouveau debit ne doit etre applique.

    IF (
        SELECT coins FROM public.profiles
        WHERE id = buyer
    ) IS DISTINCT FROM v_buyer_reserved + 600 THEN
        RAISE EXCEPTION
            'Solde acheteur ou recompense zero incorrecte';
    END IF;

    RAISE NOTICE 'OK - Recompense zero de 600 Zen preservee';

    RAISE NOTICE 'OK - Carte transferee au gagnant';
    RAISE NOTICE 'OK - Vendeur paye exactement une fois';
    RAISE NOTICE 'OK - Aucun double debit acheteur';

    IF NOT EXISTS (
        SELECT 1
        FROM public.market_listings
        WHERE id = listing_unsold
          AND status = 'cancelled'
    ) OR (
        SELECT user_id
        FROM public.user_cards
        WHERE id = copy_unsold
    ) IS DISTINCT FROM seller THEN
        RAISE EXCEPTION 'Carte invendue non restituee';
    END IF;

    RAISE NOTICE 'OK - Enchere sans offre annulee';

    IF NOT EXISTS (
        SELECT 1
        FROM public.market_listings
        WHERE id = listing_active
          AND status = 'active'
    ) THEN
        RAISE EXCEPTION 'Enchere active modifiee';
    END IF;

    RAISE NOTICE 'OK - Enchere non expiree preservee';

    -- Une nouvelle execution ne doit rien payer.

    v_result :=
        zenkai_private.run_due_market_auctions(20);

    IF (v_result->>'sold')::integer IS DISTINCT FROM 0
       OR (v_result->>'cancelled')::integer
            IS DISTINCT FROM 0
       OR (v_result->>'failed')::integer
            IS DISTINCT FROM 0 THEN
        RAISE EXCEPTION 'Double traitement detecte';
    END IF;

    IF (
        SELECT coins FROM public.profiles
        WHERE id = seller
    ) IS DISTINCT FROM v_seller_before + 500 THEN
        RAISE EXCEPTION 'Double paiement detecte';
    END IF;

    IF (
        SELECT coins FROM public.profiles
        WHERE id = buyer
    ) IS DISTINCT FROM v_buyer_reserved + 600 THEN
        RAISE EXCEPTION
            'Double debit ou double recompense detecte';
    END IF;

    RAISE NOTICE 'OK - Aucun double versement du succes zero';
    RAISE NOTICE 'OK - Second passage sans modification';

    IF EXISTS (
        SELECT 1
        FROM zenkai_private.auction_settlement_failures
    ) THEN
        RAISE EXCEPTION 'Erreur automatique inattendue';
    END IF;

    RAISE NOTICE 'OK - Aucune erreur de cloture';
END;
$$;

SET CONSTRAINTS ALL IMMEDIATE;

DO $$
BEGIN
    IF (
        SELECT count(*)
        FROM zenkai_private.notification_events
        WHERE category = 'marche'
    ) < 2 THEN
        RAISE EXCEPTION 'Notifications de cloture absentes';
    END IF;

    RAISE NOTICE 'OK - Notifications de marche generees';
END;
$$;

ROLLBACK TO SAVEPOINT tests_encheres_026;
RELEASE SAVEPOINT tests_encheres_026;

-- 7. Verification apres annulation des tests.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (SELECT 1 FROM public.market_listings)
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.notification_events
       )
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.auction_settlement_failures
       ) THEN
        RAISE EXCEPTION 'Donnees de test residuelles';
    END IF;

    RAISE NOTICE 'OK - Toutes les donnees de test annulees';
END;
$$;

-- 8. Activation du planificateur.

SELECT cron.schedule(
    'zenkai-encheres-automatiques',
    '* * * * *',
    'SELECT zenkai_private.run_due_market_auctions(20);'
) AS job_id;

DO $$
BEGIN
    IF (
        SELECT count(*)
        FROM cron.job
        WHERE jobname = 'zenkai-encheres-automatiques'
          AND schedule = '* * * * *'
          AND active
          AND username = current_user
    ) <> 1 THEN
        RAISE EXCEPTION 'Planification invalide';
    END IF;

    RAISE NOTICE 'OK - Encheres automatiques activees';
END;
$$;

SELECT jobid,jobname,schedule,active
FROM cron.job
WHERE jobname IN (
    'zenkai-bourse-quotidienne',
    'zenkai-encheres-automatiques'
)
ORDER BY jobid;

COMMIT;
