BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '120s';

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.market_listings)
    THEN
        RAISE EXCEPTION 'Des comptes ou annonces existent';
    END IF;
END;
$$;

-- 1. Autorisation des annonces Duo.

ALTER TABLE public.market_listings
DROP CONSTRAINT market_listings_rarity_check;

ALTER TABLE public.market_listings
ADD CONSTRAINT market_listings_rarity_check
CHECK (
    rarity IN (
        'commune','non_commune','rare',
        'epique','legendaire','mythique','duo'
    )
);

ALTER TABLE public.market_listings
ADD COLUMN premium_reference_price bigint;

ALTER TABLE public.market_listings
ADD CONSTRAINT market_premium_reference_check
CHECK (
    (
        rarity = 'duo'
        AND premium_reference_price IS NOT NULL
        AND premium_reference_price BETWEEN
            1 AND 9007199254740991
    )
    OR (
        rarity <> 'duo'
        AND premium_reference_price IS NULL
    )
);

-- 2. Adaptation ciblee des fonctions existantes.
-- Chaque modification exige une correspondance exacte.

DO $patch$
DECLARE
    item record;
    v_src text;
BEGIN
    FOR item IN
        SELECT *
        FROM (VALUES

        (
            'zenkai_private.create_market_listing(uuid,bigint,uuid)',

            $old$    c public.cards%ROWTYPE;
    m public.market_listings%ROWTYPE;$old$,

            $new$    c public.cards%ROWTYPE;
    m public.market_listings%ROWTYPE;
    v_reference bigint;$new$
        ),

        (
            'zenkai_private.create_market_listing(uuid,bigint,uuid)',

            $old$    IF c.rarity IN ('duo','transcendance')
       OR c.is_transcendance
       OR c.is_custom_transcendance
       OR v_copy.transcended THEN
        RAISE EXCEPTION 'Marche premium non disponible';
    END IF;

    INSERT INTO public.market_listings (
        request_id,seller_id,seller_name,
        copy_id,card_id,card_name,rarity,price
    )
    VALUES (
        _request_id,u,p.username,
        _copy_id,c.id,c.name,c.rarity,_price
    )$old$,

            $new$    IF c.rarity = 'transcendance'
       OR c.is_transcendance
       OR c.is_custom_transcendance
       OR v_copy.transcended THEN
        RAISE EXCEPTION 'Marche premium non disponible';
    END IF;

    IF c.rarity = 'duo' THEN
        SELECT reference_price INTO v_reference
        FROM public.market_card_references
        WHERE card_id = c.id
          AND form = 'base'
          AND rarity = 'duo';

        IF v_reference IS NULL OR v_reference <= 0 THEN
            RAISE EXCEPTION
                'Prix de reference premium indisponible';
        END IF;
    END IF;

    INSERT INTO public.market_listings (
        request_id,seller_id,seller_name,
        copy_id,card_id,card_name,rarity,price,
        premium_reference_price
    )
    VALUES (
        _request_id,u,p.username,
        _copy_id,c.id,c.name,c.rarity,_price,
        v_reference
    )$new$
        ),

        (
            'zenkai_private.buy_market_listing(uuid,bigint)',

            $old$       OR c.rarity IN ('duo','transcendance')$old$,

            $new$       OR c.rarity = 'transcendance'$new$
        ),

        (
            'public.place_market_bid(uuid,bigint,uuid)',

            $old$      AND c.rarity NOT IN ('duo','transcendance')$old$,

            $new$      AND c.rarity <> 'transcendance'
      AND c.id = m.card_id
      AND c.rarity = m.rarity$new$
        )

        ) AS patches(signature,old_text,new_text)
    LOOP
        v_src := pg_get_functiondef(
            item.signature::regprocedure
        );

        IF length(v_src) - length(
            replace(v_src,item.old_text,'')
        ) <> length(item.old_text) THEN
            RAISE EXCEPTION
                'Fonction inattendue : %',item.signature;
        END IF;

        EXECUTE replace(
            v_src,item.old_text,item.new_text
        );

        RAISE NOTICE 'OK - Fonction adaptee : %',
            item.signature;
    END LOOP;
END;
$patch$;


-- Correction atomique de l'achat immediat.

DO $buyout_patch$
DECLARE
    item record;
    v_src text;
BEGIN
    FOR item IN
        SELECT *
        FROM (VALUES

        (
            'public.place_market_bid(uuid,bigint,uuid)',

            $old$        UPDATE public.market_listings
        SET auction_bid_count = auction_bid_count + 1
        WHERE id = m.id;

        r := zenkai_private.finish_auction($old$,

            $new$        r := zenkai_private.finish_auction($new$
        ),

        (
            'zenkai_private.finish_auction(uuid,uuid,bigint)',

            $old$    SET status = 'sold',
        buyer_id = _winner,
        auction_final_price = _amount,$old$,

            $new$    SET status = 'sold',
        buyer_id = _winner,
        auction_final_price = _amount,
        auction_bid_count = m.auction_bid_count +
            CASE
                WHEN m.buyout_price IS NOT NULL
                 AND _amount = m.buyout_price
                THEN 1
                ELSE 0
            END,$new$
        )

        ) AS patches(signature,old_text,new_text)
    LOOP
        v_src := pg_get_functiondef(
            item.signature::regprocedure
        );

        IF length(v_src) - length(
            replace(v_src,item.old_text,'')
        ) <> length(item.old_text) THEN
            RAISE EXCEPTION
                'Correction impossible : %',item.signature;
        END IF;

        EXECUTE replace(
            v_src,item.old_text,item.new_text
        );

        RAISE NOTICE 'OK - Achat immediat corrige : %',
            item.signature;
    END LOOP;
END;
$buyout_patch$;

-- 3. Tests sans comptes reels.

SAVEPOINT tests_duo_027a;

DO $$
DECLARE
    seller uuid :=
        '00000000-0000-4000-8000-000000000001';
    buyer uuid :=
        '00000000-0000-4000-8000-000000000002';

    v_duo text := 'duo-goku-vegeta';
    v_trans text;

    v_fixed uuid := gen_random_uuid();
    v_auction uuid := gen_random_uuid();
    v_buyout uuid := gen_random_uuid();
    v_cancel uuid := gen_random_uuid();
    v_exclusive uuid := gen_random_uuid();
    v_awakened uuid := gen_random_uuid();
    v_noel uuid := gen_random_uuid();

    v_listing uuid;
    v_request uuid;
    v_result jsonb;
    v_reference bigint;
    v_seller_before bigint;
    v_buyer_before bigint;
BEGIN
    SELECT reference_price INTO STRICT v_reference
    FROM public.market_card_references
    WHERE card_id = v_duo
      AND form = 'base'
      AND rarity = 'duo';

    SELECT r.card_id INTO STRICT v_trans
    FROM public.market_card_references r
    JOIN public.cards c ON c.id = r.card_id
    WHERE r.form = 'exclusive'
      AND r.rarity = 'transcendance'
      AND c.active
    ORDER BY r.card_id
    LIMIT 1;

    INSERT INTO auth.users(id,email)
    VALUES
        (seller,'test027a-seller@example.invalid'),
        (buyer,'test027a-buyer@example.invalid');

    INSERT INTO public.user_cards(id,user_id,card_id)
    VALUES
        (v_fixed,seller,v_duo),
        (v_auction,seller,v_duo),
        (v_buyout,seller,v_duo),
        (v_cancel,seller,v_duo),
        (v_exclusive,seller,v_trans),
        (v_noel,seller,'noel-001');

    INSERT INTO public.user_cards(
        id,user_id,card_id,transcended,awaken_attempted
    )
    VALUES (
        v_awakened,seller,'pc5-chousou',true,true
    );

    -- Isoler les paiements des recompenses de decouverte.

    PERFORM zenkai_private.record_discovery(buyer,v_duo);

    SELECT coins INTO STRICT v_seller_before
    FROM public.profiles WHERE id = seller;

    SELECT coins INTO STRICT v_buyer_before
    FROM public.profiles WHERE id = buyer;

    PERFORM set_config(
        'request.jwt.claims','{}',true
    );

    PERFORM set_config(
        'request.jwt.claim.sub',seller::text,true
    );

    -- Vente directe et prix officiel.

    v_result := public.create_market_listing(
        v_fixed,100,gen_random_uuid()
    );

    v_listing := (v_result->>'id')::uuid;

    IF v_result->>'rarity' IS DISTINCT FROM 'duo'
       OR (v_result->>'premium_reference_price')::bigint
            IS DISTINCT FROM v_reference THEN
        RAISE EXCEPTION 'Reference Duo incorrecte';
    END IF;

    RAISE NOTICE 'OK - Vente Duo et reference officielle';

    -- Une copie ne peut pas etre vendue deux fois.

    BEGIN
        PERFORM public.create_market_listing(
            v_fixed,100,gen_random_uuid()
        );

        RAISE EXCEPTION 'TEST - Double vente autorisee';

    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Cette carte est deja en vente' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK - Double vente interdite';

    -- Une copie en vente ne peut pas etre supprimee.

    BEGIN
        DELETE FROM public.user_cards
        WHERE id = v_fixed;

        RAISE EXCEPTION 'TEST - Copie non protegee';

    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Cette carte est deja en vente' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK - Copie en vente verrouillee';

    -- Achat direct et repetition de la requete.

    PERFORM set_config(
        'request.jwt.claim.sub',buyer::text,true
    );

    PERFORM public.buy_market_listing(v_listing,100);
    PERFORM public.buy_market_listing(v_listing,100);

    IF (
        SELECT user_id FROM public.user_cards
        WHERE id = v_fixed
    ) IS DISTINCT FROM buyer THEN
        RAISE EXCEPTION 'Transfert Duo incorrect';
    END IF;

    IF (
        SELECT coins FROM public.profiles
        WHERE id = buyer
    ) IS DISTINCT FROM v_buyer_before - 100
    OR (
        SELECT coins FROM public.profiles
        WHERE id = seller
    ) IS DISTINCT FROM v_seller_before + 100 THEN
        RAISE EXCEPTION 'Paiement direct incorrect';
    END IF;

    RAISE NOTICE 'OK - Achat Duo sans double paiement';

    -- Enchere avec cloture automatique.

    PERFORM set_config(
        'request.jwt.claim.sub',seller::text,true
    );

    v_result := public.create_market_auction(
        v_auction,100,60,NULL::bigint,gen_random_uuid()
    );

    v_listing := (v_result->>'id')::uuid;

    PERFORM set_config(
        'request.jwt.claim.sub',buyer::text,true
    );

    v_request := gen_random_uuid();

    PERFORM public.place_market_bid(
        v_listing,100,v_request
    );

    PERFORM public.place_market_bid(
        v_listing,100,v_request
    );

    UPDATE public.market_listings
    SET created_at =
            statement_timestamp() - interval '2 hours',
        auction_ends_at =
            statement_timestamp() - interval '1 hour'
    WHERE id = v_listing;

    PERFORM set_config(
        'request.jwt.claim.sub','',true
    );

    v_result :=
        zenkai_private.run_due_market_auctions(20);

    IF (v_result->>'sold')::integer IS DISTINCT FROM 1
       OR (v_result->>'failed')::integer IS DISTINCT FROM 0
       OR (
           SELECT user_id FROM public.user_cards
           WHERE id = v_auction
       ) IS DISTINCT FROM buyer THEN
        RAISE EXCEPTION 'Cloture Duo incorrecte';
    END IF;


    IF (
        SELECT auction_bid_count
        FROM public.market_listings
        WHERE id = v_listing
    ) IS DISTINCT FROM 1::bigint THEN
        RAISE EXCEPTION 'Compteur de cloture incorrect';
    END IF;

    RAISE NOTICE 'OK - Enchere Duo cloturee automatiquement';

    -- Achat immediat.

    PERFORM set_config(
        'request.jwt.claim.sub',seller::text,true
    );

    v_result := public.create_market_auction(
        v_buyout,100,60,150,gen_random_uuid()
    );

    v_listing := (v_result->>'id')::uuid;

    PERFORM set_config(
        'request.jwt.claim.sub',buyer::text,true
    );

    v_request := gen_random_uuid();

    PERFORM public.buyout_market_auction(
        v_listing,150,v_request
    );

    PERFORM public.buyout_market_auction(
        v_listing,150,v_request
    );

    IF (
        SELECT user_id FROM public.user_cards
        WHERE id = v_buyout
    ) IS DISTINCT FROM buyer THEN
        RAISE EXCEPTION 'Achat immediat Duo incorrect';
    END IF;

    RAISE NOTICE 'OK - Achat immediat Duo';

    -- Verification globale des paiements :
    -- 100 + 100 + 150 = 350 Zen.

    IF (
        SELECT coins FROM public.profiles
        WHERE id = buyer
    ) IS DISTINCT FROM v_buyer_before - 350
    OR (
        SELECT coins FROM public.profiles
        WHERE id = seller
    ) IS DISTINCT FROM v_seller_before + 350 THEN
        RAISE EXCEPTION 'Solde final Duo incorrect';
    END IF;

    RAISE NOTICE 'OK - Conservation exacte des 350 Zen';

    -- Annulation et conservation de la copie.

    PERFORM set_config(
        'request.jwt.claim.sub',seller::text,true
    );

    v_result := public.create_market_listing(
        v_cancel,100,gen_random_uuid()
    );

    v_listing := (v_result->>'id')::uuid;

    PERFORM public.cancel_market_listing(v_listing);

    IF zenkai_private.market_copy_locked(v_cancel)
       OR (
           SELECT user_id FROM public.user_cards
           WHERE id = v_cancel
       ) IS DISTINCT FROM seller THEN
        RAISE EXCEPTION 'Annulation Duo incorrecte';
    END IF;

    RAISE NOTICE 'OK - Copie Duo restituee';

    -- Transcendances toujours interdites.

    FOREACH v_listing IN ARRAY
        ARRAY[v_exclusive,v_awakened]
    LOOP
        BEGIN
            PERFORM public.create_market_listing(
                v_listing,100,gen_random_uuid()
            );

            RAISE EXCEPTION
                'TEST - Transcendance autorisee';

        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM <> 'Marche premium non disponible'
            THEN
                RAISE;
            END IF;
        END;
    END LOOP;

    RAISE NOTICE 'OK - Transcendances protegees';

    -- Protection des cartes evenementielles.

    BEGIN
        PERFORM public.create_market_listing(
            v_noel,100,gen_random_uuid()
        );

        RAISE EXCEPTION 'TEST - Carte Noel autorisee';

    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Carte non commercialisable' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK - Cartes Noel interdites';
END;
$$;

SET CONSTRAINTS ALL IMMEDIATE;

ROLLBACK TO SAVEPOINT tests_duo_027a;
RELEASE SAVEPOINT tests_duo_027a;

-- Regression : achat immediat classique et Duo.

SAVEPOINT tests_buyout_027a;

SET CONSTRAINTS ALL IMMEDIATE;

DO $$
DECLARE
    seller uuid :=
        '00000000-0000-4000-8000-000000000001';
    buyer uuid :=
        '00000000-0000-4000-8000-000000000002';
    rival uuid :=
        '00000000-0000-4000-8000-000000000003';

    v_card text;
    v_mode text;
    v_copy uuid;
    v_listing uuid;
    v_request uuid;
    v_result jsonb;
    v_replay jsonb;
    v_expected_debit bigint;
    v_expected_count bigint;
    v_expected_refund_events bigint;
BEGIN
    INSERT INTO auth.users(id,email)
    VALUES
        (seller,'buyout-seller@example.invalid'),
        (buyer,'buyout-buyer@example.invalid'),
        (rival,'buyout-rival@example.invalid');

    PERFORM set_config(
        'request.jwt.claims','{}',true
    );

    FOREACH v_card IN ARRAY
        ARRAY['pc5-chousou','duo-goku-vegeta']
    LOOP
        -- Neutraliser les recompenses de decouverte
        -- pour isoler les transactions financieres.

        PERFORM zenkai_private.record_discovery(
            buyer,v_card
        );

        FOREACH v_mode IN ARRAY
            ARRAY['sans_offre','offre_adverse','offre_propre']
        LOOP
            UPDATE public.profiles
            SET coins = 1000
            WHERE id IN (seller,buyer,rival);

            v_copy := gen_random_uuid();

            INSERT INTO public.user_cards(
                id,user_id,card_id
            )
            VALUES (v_copy,seller,v_card);

            PERFORM set_config(
                'request.jwt.claim.sub',seller::text,true
            );

            v_result := public.create_market_auction(
                v_copy,100,60,150,gen_random_uuid()
            );

            v_listing := (v_result->>'id')::uuid;

            IF v_mode = 'offre_adverse' THEN
                PERFORM set_config(
                    'request.jwt.claim.sub',rival::text,true
                );

                PERFORM public.place_market_bid(
                    v_listing,100,gen_random_uuid()
                );

            ELSIF v_mode = 'offre_propre' THEN
                PERFORM set_config(
                    'request.jwt.claim.sub',buyer::text,true
                );

                PERFORM public.place_market_bid(
                    v_listing,100,gen_random_uuid()
                );
            END IF;

            v_expected_debit := CASE
                WHEN v_mode = 'offre_propre' THEN 50
                ELSE 150
            END;

            v_expected_count := CASE
                WHEN v_mode = 'sans_offre' THEN 1
                ELSE 2
            END;

            v_expected_refund_events := CASE
                WHEN v_mode = 'offre_adverse' THEN 1
                ELSE 0
            END;

            PERFORM set_config(
                'request.jwt.claim.sub',buyer::text,true
            );

            v_request := gen_random_uuid();

            v_result := public.buyout_market_auction(
                v_listing,150,v_request
            );

            v_replay := public.buyout_market_auction(
                v_listing,150,v_request
            );

            IF v_result IS DISTINCT FROM v_replay
               OR (v_result->>'debited')::bigint
                   IS DISTINCT FROM v_expected_debit
               OR (v_result->>'amount')::bigint
                   IS DISTINCT FROM 150::bigint THEN
                RAISE EXCEPTION
                    'Requete ou debit incorrect : % %',
                    v_card,v_mode;
            END IF;

            IF NOT EXISTS (
                SELECT 1
                FROM public.market_listings
                WHERE id = v_listing
                  AND status = 'sold'
                  AND buyer_id = buyer
                  AND auction_final_price = 150
                  AND auction_bid IS NULL
                  AND auction_bidder_id IS NULL
                  AND auction_bid_count = v_expected_count
            ) THEN
                RAISE EXCEPTION
                    'Cloture invalide : % %',v_card,v_mode;
            END IF;

            IF (
                SELECT user_id
                FROM public.user_cards
                WHERE id = v_copy
            ) IS DISTINCT FROM buyer THEN
                RAISE EXCEPTION 'Carte non transferee';
            END IF;

            IF (
                SELECT coins FROM public.profiles
                WHERE id = seller
            ) IS DISTINCT FROM 1150::bigint
            OR (
                SELECT coins FROM public.profiles
                WHERE id = buyer
            ) IS DISTINCT FROM 850::bigint
            OR (
                SELECT coins FROM public.profiles
                WHERE id = rival
            ) IS DISTINCT FROM 1000::bigint THEN
                RAISE EXCEPTION
                    'Paiement incorrect : % %',v_card,v_mode;
            END IF;

            IF (
                SELECT sum(coins)
                FROM public.profiles
                WHERE id IN (seller,buyer,rival)
            ) IS DISTINCT FROM 3000::numeric THEN
                RAISE EXCEPTION 'Conservation des Zen invalide';
            END IF;

            IF (
                SELECT count(*)
                FROM zenkai_private.notification_events
                WHERE user_id = rival
                  AND event_key =
                      'outbid-buyout:' || v_listing::text
            ) <> v_expected_refund_events THEN
                RAISE EXCEPTION
                    'Notification remboursement incorrecte';
            END IF;

            IF (
                SELECT count(*)
                FROM zenkai_private.notification_events
                WHERE user_id = seller
                  AND event_key =
                      'sold:' || v_listing::text
            ) <> 1
            OR (
                SELECT count(*)
                FROM zenkai_private.notification_events
                WHERE user_id = buyer
                  AND event_key =
                      'bought:' || v_listing::text
            ) <> 1 THEN
                RAISE EXCEPTION 'Notifications vente invalides';
            END IF;

            RAISE NOTICE 'OK - Achat immediat : % / %',
                v_card,v_mode;
        END LOOP;
    END LOOP;

    PERFORM set_config(
        'request.jwt.claim.sub','',true
    );
END;
$$;

ROLLBACK TO SAVEPOINT tests_buyout_027a;
RELEASE SAVEPOINT tests_buyout_027a;



-- 4. Verification finale.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (SELECT 1 FROM public.market_listings)
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.notification_events
       ) THEN
        RAISE EXCEPTION 'Donnees de test residuelles';
    END IF;

    RAISE NOTICE 'OK - Toutes les donnees de test annulees';
END;
$$;

SELECT
    (SELECT count(*) FROM public.cards) AS cartes,
    (SELECT count(*) FROM public.cards
     WHERE rarity = 'duo') AS duo,
    (SELECT count(*) FROM public.market_card_prices)
        AS prix;

COMMIT;
