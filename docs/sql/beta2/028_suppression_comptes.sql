BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '120s';

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.market_listings)
       OR EXISTS (SELECT 1 FROM public.friendships)
    THEN
        RAISE EXCEPTION 'Base non vide';
    END IF;
END;
$$;

SELECT pg_advisory_xact_lock(6756,26);

-- 1. Conservation des contraintes sociales historiques.
-- profiles -> player_usernames -> friendships
-- Les suppressions en cascade sont deja protegees.

-- 2. Moteur transactionnel de suppression.

CREATE FUNCTION zenkai_private.cleanup_deleted_account()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_participants uuid[];
    v_anonymous uuid;
    item record;
BEGIN
    -- Verrouiller les profils dans un ordre stable.

    SELECT ARRAY(
        SELECT id
        FROM (
            SELECT OLD.id AS id

            UNION

            SELECT seller_id
            FROM public.market_listings
            WHERE status = 'active'
              AND auction_bidder_id = OLD.id

            UNION

            SELECT auction_bidder_id
            FROM public.market_listings
            WHERE status = 'active'
              AND seller_id = OLD.id
        ) x
        WHERE id IS NOT NULL
        ORDER BY id
    )
    INTO v_participants;

    PERFORM 1
    FROM public.profiles
    WHERE id = ANY(v_participants)
    ORDER BY id
    FOR UPDATE;

    -- Si les participants ont change pendant
    -- le verrouillage, annuler et reessayer.

    IF EXISTS (
        SELECT 1
        FROM public.market_listings m
        WHERE m.status = 'active'
          AND (
              m.seller_id = OLD.id
              OR m.auction_bidder_id = OLD.id
          )
          AND (
              NOT (m.seller_id = ANY(v_participants))
              OR (
                  m.auction_bidder_id IS NOT NULL
                  AND NOT (
                      m.auction_bidder_id
                      = ANY(v_participants)
                  )
              )
          )
    ) THEN
        RAISE EXCEPTION 'Transactions modifiees'
            USING ERRCODE = '40001';
    END IF;

    -- Annuler les annonces et liberer les reservations.

    FOR item IN
        SELECT *
        FROM public.market_listings
        WHERE status = 'active'
          AND (
              seller_id = OLD.id
              OR auction_bidder_id = OLD.id
          )
        ORDER BY id
        FOR UPDATE
    LOOP
        -- Rembourser uniquement les joueurs restants.

        IF item.auction_bidder_id IS NOT NULL
           AND item.auction_bidder_id <> OLD.id
        THEN
            UPDATE public.profiles
            SET coins = coins + item.auction_bid
            WHERE id = item.auction_bidder_id
              AND coins <=
                  9007199254740991 - item.auction_bid;

            IF NOT FOUND THEN
                RAISE EXCEPTION
                    'Remboursement impossible ou hors limite';
            END IF;

            PERFORM zenkai_private.enqueue_notification(
                item.auction_bidder_id,
                'account-refund:' || item.id::text,
                'marche',
                item.card_name
                || ' : enchere annulee. '
                || item.auction_bid::text
                || ' Zen rembourses.',
                '/market#encheres'
            );
        END IF;

        UPDATE public.market_listings
        SET status = 'cancelled',
            resolved_at = clock_timestamp(),
            auction_bid = NULL,
            auction_bidder_id = NULL,
            auction_bid_count = 0,
            auction_final_price = NULL
        WHERE id = item.id;

        DELETE FROM
            zenkai_private.auction_settlement_failures
        WHERE listing_id = item.id;

        -- Informer le vendeur si son encherisseur
        -- a supprime son compte.

        IF item.seller_id <> OLD.id THEN
            PERFORM zenkai_private.enqueue_notification(
                item.seller_id,
                'account-cancel:' || item.id::text,
                'marche',
                item.card_name
                || ' : enchere annulee apres suppression '
                || 'du compte de l encherisseur. '
                || 'Ta carte est de nouveau disponible.',
                '/market#encheres'
            );
        END IF;
    END LOOP;

    -- Conserver les transactions historiques.
    -- Un identifiant de remplacement par annonce
    -- evite de relier entre elles les anciennes ventes.

    FOR item IN
        SELECT *
        FROM public.market_listings
        WHERE seller_id = OLD.id
           OR buyer_id = OLD.id
        ORDER BY id
        FOR UPDATE
    LOOP
        v_anonymous := gen_random_uuid();

        UPDATE public.market_listings
        SET seller_id = CASE
                WHEN seller_id = OLD.id
                THEN v_anonymous
                ELSE seller_id
            END,
            seller_name = CASE
                WHEN seller_id = OLD.id
                THEN 'Compte supprime'
                ELSE seller_name
            END,
            request_id = CASE
                WHEN seller_id = OLD.id
                THEN gen_random_uuid()
                ELSE request_id
            END,
            buyer_id = CASE
                WHEN buyer_id = OLD.id
                THEN v_anonymous
                ELSE buyer_id
            END
        WHERE id = item.id;

        -- Nettoyer egalement les recus JSON.

        UPDATE zenkai_private.auction_bid_receipts
        SET result = result
            || CASE
                WHEN result->>'seller_id' = OLD.id::text
                THEN jsonb_build_object(
                    'seller_id',v_anonymous,
                    'seller_name','Compte supprime'
                )
                ELSE '{}'::jsonb
            END
            || CASE
                WHEN result->>'buyer_id' = OLD.id::text
                THEN jsonb_build_object(
                    'buyer_id',v_anonymous
                )
                ELSE '{}'::jsonb
            END
            || CASE
                WHEN result->>'auction_bidder_id'
                     = OLD.id::text
                THEN jsonb_build_object(
                    'auction_bidder_id',v_anonymous
                )
                ELSE '{}'::jsonb
            END
        WHERE listing_id = item.id
          AND user_id <> OLD.id;
    END LOOP;

    -- Nettoyage explicite des relations et echanges.

    DELETE FROM public.friendships
    WHERE requester_id = OLD.id
       OR addressee_id = OLD.id;

    DELETE FROM public.trade_offers
    WHERE sender_id = OLD.id
       OR receiver_id = OLD.id;

    -- Les autres donnees personnelles sont
    -- supprimees par les cascades existantes.

    RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION
zenkai_private.cleanup_deleted_account()
FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER cleanup_account_before_delete
BEFORE DELETE ON auth.users
FOR EACH ROW
EXECUTE FUNCTION zenkai_private.cleanup_deleted_account();

-- 3. Conserver la repetition idempotente
-- d'un achat termine apres suppression du vendeur.

DO $patch$
DECLARE
    v_src text;
    v_old text := $old$    PERFORM zenkai_private.lock_trade_players(
        u,m.seller_id
    );$old$;

    v_new text := $new$    IF m.status = 'sold'
       AND m.buyer_id = u
       AND m.price = _expected_price THEN
        RETURN to_jsonb(m);
    END IF;

    PERFORM zenkai_private.lock_trade_players(
        u,m.seller_id
    );$new$;
BEGIN
    v_src := pg_get_functiondef(
        'zenkai_private.buy_market_listing(uuid,bigint)'
        ::regprocedure
    );

    IF length(v_src) - length(
        replace(v_src,v_old,'')
    ) <> length(v_old) THEN
        RAISE EXCEPTION 'Moteur achat inattendu';
    END IF;

    EXECUTE replace(v_src,v_old,v_new);

    RAISE NOTICE 'OK - Historique achat idempotent';
END;
$patch$;

-- 4. Verification des permissions.

DO $$
DECLARE
    r text;
BEGIN
    FOREACH r IN ARRAY
        ARRAY['anon','authenticated','service_role']
    LOOP
        IF has_function_privilege(
            r,
            'zenkai_private.cleanup_deleted_account()',
            'EXECUTE'
        ) OR has_table_privilege(
            r,'auth.users','DELETE'
        ) OR has_table_privilege(
            r,'public.profiles','DELETE'
        ) THEN
            RAISE EXCEPTION
                'Permission inattendue : %',r;
        END IF;
    END LOOP;

    RAISE NOTICE 'OK - Suppression administrative privee';
END;
$$;

-- 5. Tests temporaires.

SAVEPOINT tests_delete_028;

SET CONSTRAINTS ALL IMMEDIATE;

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';
    c uuid := '00000000-0000-4000-8000-000000000003';

    copy_sold uuid := gen_random_uuid();
    copy_bought uuid := gen_random_uuid();
    copy_auction uuid := gen_random_uuid();
    copy_other uuid := gen_random_uuid();
    copy_unsold uuid := gen_random_uuid();
    copy_noel uuid := gen_random_uuid();

    listing_sold uuid;
    listing_bought uuid;
    listing_auction uuid;
    listing_other uuid;
    listing_unsold uuid;

    v_result jsonb;
    v_anonymous uuid;
BEGIN
    INSERT INTO auth.users(id,email)
    VALUES
        (a,'delete-a@example.invalid'),
        (b,'delete-b@example.invalid'),
        (c,'delete-c@example.invalid');

    INSERT INTO public.user_cards(id,user_id,card_id)
    VALUES
        (copy_sold,a,'pc5-chousou'),
        (copy_bought,c,'pc5-chousou'),
        (copy_auction,a,'pc5-chousou'),
        (copy_other,c,'pc5-chousou'),
        (copy_unsold,a,'pc5-chousou'),
        (copy_noel,a,'noel-001');

    PERFORM zenkai_private.record_discovery(
        a,'pc5-chousou'
    );

    PERFORM zenkai_private.record_discovery(
        c,'pc5-chousou'
    );

    UPDATE public.profiles
    SET coins = 1000
    WHERE id IN (a,b,c);

    INSERT INTO public.player_usernames(
        user_id,username,locked
    )
    VALUES
        (a,'Test028-A',true),
        (b,'Test028-B',true),
        (c,'Test028-C',true);

    INSERT INTO public.friendships(
        id,requester_id,addressee_id,status,created_at
    )
    VALUES
        (gen_random_uuid(),a,c,'accepted',now()),
        (gen_random_uuid(),b,c,'accepted',now());

    RAISE NOTICE 'OK - Pseudonymes de test enregistres';

    PERFORM set_config(
        'request.jwt.claims','{}',true
    );

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    -- Vente terminee de A vers C.

    v_result := public.create_market_listing(
        copy_sold,100,gen_random_uuid()
    );

    listing_sold := (v_result->>'id')::uuid;

    PERFORM set_config(
        'request.jwt.claim.sub',c::text,true
    );

    PERFORM public.buy_market_listing(
        listing_sold,100
    );

    -- Vente terminee de C vers A.

    v_result := public.create_market_listing(
        copy_bought,100,gen_random_uuid()
    );

    listing_bought := (v_result->>'id')::uuid;

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    PERFORM public.buy_market_listing(
        listing_bought,100
    );

    -- Enchere de A avec une offre de B.

    v_result := public.create_market_auction(
        copy_auction,100,60,NULL::bigint,
        gen_random_uuid()
    );

    listing_auction := (v_result->>'id')::uuid;

    v_result := public.create_market_auction(
        copy_unsold,100,60,NULL::bigint,
        gen_random_uuid()
    );

    listing_unsold := (v_result->>'id')::uuid;

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    PERFORM public.place_market_bid(
        listing_auction,100,gen_random_uuid()
    );

    -- Enchere de C avec une offre de A.

    PERFORM set_config(
        'request.jwt.claim.sub',c::text,true
    );

    v_result := public.create_market_auction(
        copy_other,100,60,NULL::bigint,
        gen_random_uuid()
    );

    listing_other := (v_result->>'id')::uuid;

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    PERFORM public.place_market_bid(
        listing_other,100,gen_random_uuid()
    );

    -- Proposition d'echange non acceptee.

    PERFORM public.create_trade_offer(
        c,
        ARRAY[]::uuid[],
        ARRAY[]::uuid[],
        10,0,gen_random_uuid()
    );

    IF (
        SELECT coins FROM public.profiles WHERE id = b
    ) IS DISTINCT FROM 900::bigint
    OR (
        SELECT coins FROM public.profiles WHERE id = a
    ) IS DISTINCT FROM 900::bigint
    OR (
        SELECT coins FROM public.profiles WHERE id = c
    ) IS DISTINCT FROM 1000::bigint THEN
        RAISE EXCEPTION 'Soldes initiaux inattendus';
    END IF;

    -- Test d'echec : remboursement hors limite.

    BEGIN
        UPDATE public.profiles
        SET coins = 9007199254740991
        WHERE id = b;

        DELETE FROM auth.users WHERE id = a;

        RAISE EXCEPTION 'TEST - Suppression non bloquee';

    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <>
            'Remboursement impossible ou hors limite'
        THEN
            RAISE;
        END IF;
    END;

    IF NOT EXISTS (
        SELECT 1 FROM auth.users WHERE id = a
    ) OR NOT EXISTS (
        SELECT 1 FROM public.market_listings
        WHERE id = listing_auction
          AND status = 'active'
          AND auction_bid = 100
          AND auction_bidder_id = b
    ) OR (
        SELECT coins FROM public.profiles WHERE id = b
    ) IS DISTINCT FROM 900::bigint THEN
        RAISE EXCEPTION 'Annulation incomplete';
    END IF;

    RAISE NOTICE 'OK - Suppression annulee en cas erreur';

    -- Suppression effective du compte A.

    PERFORM set_config(
        'request.jwt.claim.sub','',true
    );

    DELETE FROM auth.users WHERE id = a;

    IF EXISTS (
        SELECT 1 FROM auth.users WHERE id = a
    ) OR EXISTS (
        SELECT 1 FROM public.profiles WHERE id = a
    ) OR EXISTS (
        SELECT 1 FROM public.user_cards WHERE user_id = a
    ) THEN
        RAISE EXCEPTION 'Compte ou collection residuelle';
    END IF;

    RAISE NOTICE 'OK - Compte et collection supprimes';

    IF (
        SELECT coins FROM public.profiles WHERE id = b
    ) IS DISTINCT FROM 1000::bigint
    OR (
        SELECT coins FROM public.profiles WHERE id = c
    ) IS DISTINCT FROM 1000::bigint THEN
        RAISE EXCEPTION 'Solde survivant incorrect';
    END IF;

    RAISE NOTICE 'OK - Remboursement exact de 100 Zen';

    IF (
        SELECT count(*)
        FROM public.market_listings
        WHERE id IN (
            listing_auction,
            listing_other,
            listing_unsold
        )
          AND status = 'cancelled'
          AND auction_bid IS NULL
          AND auction_bidder_id IS NULL
    ) <> 3 THEN
        RAISE EXCEPTION 'Encheres non annulees';
    END IF;

    IF zenkai_private.market_copy_locked(copy_other)
       OR (
           SELECT user_id FROM public.user_cards
           WHERE id = copy_other
       ) IS DISTINCT FROM c THEN
        RAISE EXCEPTION 'Carte vendeur non liberee';
    END IF;

    RAISE NOTICE 'OK - Encheres annulees et carte liberee';

    IF (
        SELECT user_id FROM public.user_cards
        WHERE id = copy_sold
    ) IS DISTINCT FROM c THEN
        RAISE EXCEPTION 'Carte deja achetee perdue';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.user_cards
        WHERE id = copy_noel
    ) THEN
        RAISE EXCEPTION 'Carte Noel personnelle residuelle';
    END IF;

    RAISE NOTICE 'OK - Cartes acquises preservees';
    RAISE NOTICE 'OK - Carte Noel personnelle supprimee';

    IF EXISTS (
        SELECT 1 FROM public.friendships
        WHERE requester_id = a OR addressee_id = a
    ) OR NOT EXISTS (
        SELECT 1 FROM public.friendships
        WHERE requester_id = b AND addressee_id = c
    ) OR EXISTS (
        SELECT 1 FROM public.trade_offers
        WHERE sender_id = a OR receiver_id = a
    ) THEN
        RAISE EXCEPTION 'Nettoyage social incorrect';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.player_usernames
        WHERE user_id = a
    ) OR (
        SELECT count(*)
        FROM public.player_usernames
        WHERE user_id IN (b,c)
    ) <> 2 THEN
        RAISE EXCEPTION 'Nettoyage des pseudonymes incorrect';
    END IF;

    RAISE NOTICE 'OK - Pseudonyme supprime';
    RAISE NOTICE 'OK - Pseudonymes des autres joueurs preserves';
    RAISE NOTICE 'OK - Amities et echanges nettoyes';

    -- Les transactions terminees restent disponibles.

    IF NOT EXISTS (
        SELECT 1 FROM public.market_listings
        WHERE id = listing_sold
          AND status = 'sold'
          AND buyer_id = c
          AND seller_name = 'Compte supprime'
          AND seller_id <> a
    ) OR NOT EXISTS (
        SELECT 1 FROM public.market_listings
        WHERE id = listing_bought
          AND status = 'sold'
          AND seller_id = c
          AND buyer_id <> a
    ) THEN
        RAISE EXCEPTION 'Historique non preserve';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.market_listings
        WHERE seller_id = a
           OR buyer_id = a
           OR auction_bidder_id = a
    ) THEN
        RAISE EXCEPTION 'Ancien identifiant encore present';
    END IF;

    SELECT seller_id INTO STRICT v_anonymous
    FROM public.market_listings
    WHERE id = listing_auction;

    IF NOT EXISTS (
        SELECT 1
        FROM zenkai_private.auction_bid_receipts
        WHERE listing_id = listing_auction
          AND user_id = b
          AND result->>'seller_id' = v_anonymous::text
          AND result->>'seller_name' = 'Compte supprime'
    ) THEN
        RAISE EXCEPTION 'Recu JSON non nettoye';
    END IF;

    RAISE NOTICE 'OK - Historique et recus pseudonymises';

    -- Repetition d'un achat deja termine.

    PERFORM set_config(
        'request.jwt.claim.sub',c::text,true
    );

    PERFORM public.buy_market_listing(
        listing_sold,100
    );

    IF (
        SELECT coins FROM public.profiles WHERE id = c
    ) IS DISTINCT FROM 1000::bigint THEN
        RAISE EXCEPTION 'Double debit apres suppression';
    END IF;

    v_result := public.list_my_market_transactions();

    IF position(a::text IN v_result::text) > 0 THEN
        RAISE EXCEPTION 'Historique non nettoye';
    END IF;

    RAISE NOTICE 'OK - Achat historique sans double debit';

    IF NOT EXISTS (
        SELECT 1
        FROM zenkai_private.notification_events
        WHERE user_id = b
          AND event_key =
              'account-refund:' || listing_auction::text
    ) OR NOT EXISTS (
        SELECT 1
        FROM zenkai_private.notification_events
        WHERE user_id = c
          AND event_key =
              'account-cancel:' || listing_other::text
    ) THEN
        RAISE EXCEPTION 'Notifications absentes';
    END IF;

    RAISE NOTICE 'OK - Notifications des joueurs restants';

    -- Impossible de recreer une relation
    -- avec un compte qui n'existe plus.

    BEGIN
        INSERT INTO public.friendships(
            id,requester_id,addressee_id,status,created_at
        )
        VALUES (
            gen_random_uuid(),a,c,'pending',now()
        );

        RAISE EXCEPTION 'TEST - Relation orpheline autorisee';

    EXCEPTION WHEN foreign_key_violation THEN
        RAISE NOTICE 'OK - Relations orphelines interdites';
    END;

    PERFORM set_config(
        'request.jwt.claim.sub','',true
    );
END;
$$;

ROLLBACK TO SAVEPOINT tests_delete_028;
RELEASE SAVEPOINT tests_delete_028;

-- 6. Verification finale.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (SELECT 1 FROM public.market_listings)
       OR EXISTS (SELECT 1 FROM public.friendships)
       OR EXISTS (SELECT 1 FROM public.trade_offers)
       OR EXISTS (SELECT 1 FROM public.player_usernames)
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.notification_events
       ) OR EXISTS (
           SELECT 1
           FROM zenkai_private.auction_bid_receipts
       ) THEN
        RAISE EXCEPTION 'Donnees de test residuelles';
    END IF;

    IF (SELECT count(*) FROM public.cards) <> 6756 THEN
        RAISE EXCEPTION 'Catalogue inattendu';
    END IF;

    RAISE NOTICE 'OK - Toutes les donnees de test annulees';
    RAISE NOTICE 'OK - Catalogue intact';
END;
$$;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.user_cards) AS copies,
    (SELECT count(*) FROM public.cards) AS cartes,
    (SELECT count(*) FROM public.market_card_prices) AS prix;

COMMIT;
