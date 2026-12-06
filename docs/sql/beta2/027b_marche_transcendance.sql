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

-- Protection contre une actualisation concurrente
-- de la Bourse pendant l'installation.

SELECT pg_advisory_xact_lock(6756,21);

-- 1. Identification de la forme dans les annonces.

ALTER TABLE public.market_listings
ADD COLUMN card_form text NOT NULL DEFAULT 'base';

ALTER TABLE public.market_listings
DROP CONSTRAINT market_listings_rarity_check;

ALTER TABLE public.market_listings
ADD CONSTRAINT market_listings_rarity_check
CHECK (
    rarity IN (
        'commune','non_commune','rare',
        'epique','legendaire','mythique',
        'duo','transcendance'
    )
);

ALTER TABLE public.market_listings
DROP CONSTRAINT market_premium_reference_check;

ALTER TABLE public.market_listings
ADD CONSTRAINT market_premium_reference_check
CHECK (
    (
        rarity IN ('duo','transcendance')
        AND premium_reference_price IS NOT NULL
        AND premium_reference_price BETWEEN
            1 AND 9007199254740991
    )
    OR (
        rarity NOT IN ('duo','transcendance')
        AND premium_reference_price IS NULL
    )
);

ALTER TABLE public.market_listings
ADD CONSTRAINT market_listing_form_check
CHECK (
    (
        card_form = 'base'
        AND rarity <> 'transcendance'
    )
    OR (
        card_form IN ('exclusive','awakened')
        AND rarity = 'transcendance'
    )
);

-- 2. Classification securisee des copies.

CREATE FUNCTION zenkai_private.market_listing_card_form(
    _card public.cards,
    _copy public.user_cards
)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT CASE
        WHEN _card.id IS DISTINCT FROM _copy.card_id
          OR NOT _card.active
          OR lower(_card.id) LIKE 'noel-%'
        THEN NULL

        WHEN _card.rarity = 'duo'
         AND _copy.transcended
        THEN NULL

        WHEN _card.rarity = 'transcendance'
          OR _card.is_transcendance
          OR _card.is_custom_transcendance
        THEN 'exclusive'

        WHEN _copy.transcended
        THEN 'awakened'

        ELSE 'base'
    END;
$$;

REVOKE ALL ON FUNCTION
zenkai_private.market_listing_card_form(
    public.cards,public.user_cards
)
FROM PUBLIC, anon, authenticated, service_role;

-- 3. Reference officielle d'une carte premium.
-- Creation immediate si la forme vient d'apparaitre.
-- Aucune modification des references historiques.

CREATE FUNCTION zenkai_private.ensure_premium_market_reference(
    _card_id text,
    _form text,
    _rarity text
)
RETURNS bigint
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_reference bigint;
BEGIN
    IF _card_id IS NULL
       OR _form IS NULL
       OR _rarity IS NULL
       OR lower(_card_id) LIKE 'noel-%'
       OR NOT (
           (_rarity = 'duo' AND _form = 'base')
           OR
           (_rarity = 'transcendance'
            AND _form IN ('exclusive','awakened'))
       )
    THEN
        RAISE EXCEPTION 'Reference premium invalide';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.market_card_references
        WHERE card_id = _card_id
          AND form = _form
    ) THEN
        INSERT INTO public.market_card_references (
            card_id,form,name,rarity,
            reference_price,floor_price
        )
        SELECT
            c.card_id,c.form,c.name,c.rarity,
            c.reference_price,
            greatest(
                1,
                round(
                    c.reference_price::numeric / 4
                )::integer
            )
        FROM zenkai_private.market_reference_candidates c
        WHERE c.card_id = _card_id
          AND c.form = _form
          AND c.rarity = _rarity
          AND c.reference_price > 0
        ON CONFLICT (card_id,form) DO NOTHING;
    END IF;

    SELECT reference_price INTO v_reference
    FROM public.market_card_references
    WHERE card_id = _card_id
      AND form = _form
      AND rarity = _rarity;

    IF v_reference IS NULL OR v_reference <= 0 THEN
        RAISE EXCEPTION
            'Prix de reference premium indisponible';
    END IF;

    INSERT INTO public.market_card_prices (
        card_id,form,current_price,previous_price,
        unique_owners,circulating_copies,calculated_at
    )
    SELECT
        r.card_id,r.form,
        r.reference_price,r.reference_price,
        coalesce(o.unique_owners,0),
        coalesce(o.circulating_copies,0),
        clock_timestamp()
    FROM public.market_card_references r
    LEFT JOIN zenkai_private.market_ownership o
        ON o.card_id = r.card_id
       AND o.form = r.form
    WHERE r.card_id = _card_id
      AND r.form = _form
    ON CONFLICT (card_id,form) DO NOTHING;

    RETURN v_reference;
END;
$$;

REVOKE ALL ON FUNCTION
zenkai_private.ensure_premium_market_reference(
    text,text,text
)
FROM PUBLIC, anon, authenticated, service_role;

-- 4. Adaptation des moteurs de transaction existants.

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

            $old$    v_reference bigint;$old$,

            $new$    v_reference bigint;
    v_form text;
    v_rarity public.card_rarity;$new$
        ),

        (
            'zenkai_private.create_market_listing(uuid,bigint,uuid)',

            $old$    IF c.rarity = 'transcendance'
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
    END IF;$old$,

            $new$    v_form :=
        zenkai_private.market_listing_card_form(
            c,v_copy
        );

    IF v_form IS NULL THEN
        RAISE EXCEPTION 'Carte non commercialisable';
    END IF;

    v_rarity := CASE
        WHEN v_form IN ('exclusive','awakened')
        THEN 'transcendance'::public.card_rarity
        ELSE c.rarity
    END;

    IF v_rarity IN ('duo','transcendance') THEN
        v_reference :=
            zenkai_private.ensure_premium_market_reference(
                c.id,v_form,v_rarity::text
            );
    END IF;$new$
        ),

        (
            'zenkai_private.create_market_listing(uuid,bigint,uuid)',

            $old$        premium_reference_price
    )
    VALUES (
        _request_id,u,p.username,
        _copy_id,c.id,c.name,c.rarity,_price,
        v_reference
    )$old$,

            $new$        premium_reference_price,card_form
    )
    VALUES (
        _request_id,u,p.username,
        _copy_id,c.id,c.name,v_rarity,_price,
        v_reference,v_form
    )$new$
        ),

        (
            'zenkai_private.buy_market_listing(uuid,bigint)',

            $old$    IF NOT c.active
       OR lower(c.id) LIKE 'noel-%'
       OR c.rarity <> m.rarity
       OR c.rarity = 'transcendance'
       OR c.is_transcendance
       OR c.is_custom_transcendance
       OR v_copy.transcended THEN$old$,

            $new$    IF zenkai_private.market_listing_card_form(
           c,v_copy
       ) IS DISTINCT FROM m.card_form
       OR (
           CASE
               WHEN m.card_form IN ('exclusive','awakened')
               THEN 'transcendance'::public.card_rarity
               ELSE c.rarity
           END
       ) IS DISTINCT FROM m.rarity THEN$new$
        ),

        (
            'public.place_market_bid(uuid,bigint,uuid)',

            $old$      AND c.active
      AND lower(c.id) NOT LIKE 'noel-%'
      AND c.rarity <> 'transcendance'
      AND c.id = m.card_id
      AND c.rarity = m.rarity
      AND NOT c.is_transcendance
      AND NOT c.is_custom_transcendance
      AND NOT uc.transcended$old$,

            $new$      AND c.id = m.card_id
      AND zenkai_private.market_listing_card_form(
          c,uc
      ) = m.card_form
      AND (
          CASE
              WHEN m.card_form IN ('exclusive','awakened')
              THEN 'transcendance'::public.card_rarity
              ELSE c.rarity
          END
      ) = m.rarity$new$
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

-- 5. Photographie des donnees historiques.

CREATE TEMP TABLE identities_before_027b
ON COMMIT DROP AS
SELECT id,rarity,is_transcendance,is_custom_transcendance
FROM public.cards;

CREATE TEMP TABLE references_before_027b
ON COMMIT DROP AS
SELECT * FROM public.market_card_references;

CREATE TEMP TABLE prices_before_027b
ON COMMIT DROP AS
SELECT * FROM public.market_card_prices;

-- 6. Tests complets des transactions.

SAVEPOINT tests_transcendance_027b;

SET CONSTRAINTS ALL IMMEDIATE;

DO $$
DECLARE
    seller uuid :=
        '00000000-0000-4000-8000-000000000001';
    buyer uuid :=
        '00000000-0000-4000-8000-000000000002';
    rival uuid :=
        '00000000-0000-4000-8000-000000000003';

    v_exclusive text;
    v_base text;
    item record;
    v_mode text;

    v_copy uuid;
    v_listing uuid;
    v_request uuid;

    v_result jsonb;
    v_replay jsonb;
    v_original public.user_cards%ROWTYPE;
    v_final public.user_cards%ROWTYPE;

    v_reference bigint;
    v_amount bigint;
    v_count bigint;
BEGIN
    SELECT id INTO STRICT v_exclusive
    FROM public.cards
    WHERE active
      AND rarity = 'transcendance'
      AND is_custom_transcendance
    ORDER BY id
    LIMIT 1;

    SELECT id INTO STRICT v_base
    FROM public.cards
    WHERE active
      AND rarity NOT IN ('duo','transcendance')
      AND NOT is_transcendance
      AND NOT is_custom_transcendance
      AND lower(id) NOT LIKE 'noel-%'
      AND zenkai_private.market_popularity_score(
          id,name,popularity
      ) IS NOT NULL
    ORDER BY (id = 'al-246') DESC,id
    LIMIT 1;

    INSERT INTO auth.users(id,email)
    VALUES
        (seller,'test027b-seller@example.invalid'),
        (buyer,'test027b-buyer@example.invalid'),
        (rival,'test027b-rival@example.invalid');

    PERFORM set_config(
        'request.jwt.claims','{}',true
    );

    FOR item IN
        SELECT *
        FROM (VALUES
            (v_exclusive,'exclusive',false),
            ('c5-emma-tr','exclusive',false),
            (v_base,'awakened',true),
            (v_base,'base',false),
            ('duo-goku-vegeta','base',false)
        ) AS cases(card_id,form,awakened)
    LOOP
        PERFORM zenkai_private.record_discovery(
            buyer,item.card_id
        );

        FOREACH v_mode IN ARRAY
            ARRAY[
                'fixed','expired','buyout',
                'rival_buyout','own_buyout','cancel'
            ]
        LOOP
            -- Tests de regression classiques et Duo.

            IF item.form = 'base'
               AND v_mode <> 'fixed' THEN
                CONTINUE;
            END IF;

            UPDATE public.profiles
            SET coins = 1000
            WHERE id IN (seller,buyer,rival);

            v_copy := gen_random_uuid();

            INSERT INTO public.user_cards (
                id,user_id,card_id,
                transcended,awaken_attempted
            )
            VALUES (
                v_copy,seller,item.card_id,
                item.awakened,item.awakened
            )
            RETURNING * INTO v_original;

            PERFORM set_config(
                'request.jwt.claim.sub',seller::text,true
            );

            IF v_mode = 'fixed' THEN
                v_result := public.create_market_listing(
                    v_copy,100,gen_random_uuid()
                );
            ELSE
                v_result := public.create_market_auction(
                    v_copy,100,60,
                    CASE
                        WHEN v_mode IN ('expired','cancel')
                        THEN NULL::bigint
                        ELSE 150::bigint
                    END,
                    gen_random_uuid()
                );
            END IF;

            v_listing := (v_result->>'id')::uuid;

            IF v_result->>'card_form'
                IS DISTINCT FROM item.form THEN
                RAISE EXCEPTION 'Forme annonce incorrecte';
            END IF;

            IF item.form <> 'base'
               OR item.card_id = 'duo-goku-vegeta' THEN

                SELECT reference_price INTO STRICT v_reference
                FROM public.market_card_references
                WHERE card_id = item.card_id
                  AND form = item.form;

                IF v_result->>'rarity' IS DISTINCT FROM
                    (CASE
                        WHEN item.form = 'base'
                        THEN 'duo'
                        ELSE 'transcendance'
                    END)
                OR (v_result->>'premium_reference_price')::bigint
                    IS DISTINCT FROM v_reference
                OR NOT EXISTS (
                    SELECT 1
                    FROM public.market_card_prices
                    WHERE card_id = item.card_id
                      AND form = item.form
                ) THEN
                    RAISE EXCEPTION
                        'Reference premium incorrecte';
                END IF;

            ELSE
                IF v_result->>'premium_reference_price'
                    IS NOT NULL THEN
                    RAISE EXCEPTION
                        'Reference premium classique inattendue';
                END IF;
            END IF;

            -- Transactions selon le scenario.

            v_count := 0;

            IF v_mode = 'cancel' THEN
                PERFORM public.cancel_market_auction(
                    v_listing
                );

                v_amount := 0;

            ELSE
                IF v_mode = 'rival_buyout' THEN
                    PERFORM set_config(
                        'request.jwt.claim.sub',
                        rival::text,true
                    );

                    PERFORM public.place_market_bid(
                        v_listing,100,gen_random_uuid()
                    );
                END IF;

                PERFORM set_config(
                    'request.jwt.claim.sub',buyer::text,true
                );

                IF v_mode = 'fixed' THEN
                    PERFORM public.buy_market_listing(
                        v_listing,100
                    );

                    PERFORM public.buy_market_listing(
                        v_listing,100
                    );

                    v_amount := 100;

                ELSIF v_mode = 'expired' THEN
                    PERFORM public.place_market_bid(
                        v_listing,100,gen_random_uuid()
                    );

                    UPDATE public.market_listings
                    SET created_at = statement_timestamp()
                            - interval '2 hours',
                        auction_ends_at = statement_timestamp()
                            - interval '1 hour'
                    WHERE id = v_listing;

                    PERFORM set_config(
                        'request.jwt.claim.sub','',true
                    );

                    v_result :=
                        zenkai_private.run_due_market_auctions(20);

                    IF (v_result->>'sold')::integer
                        IS DISTINCT FROM 1
                    OR (v_result->>'failed')::integer
                        IS DISTINCT FROM 0 THEN
                        RAISE EXCEPTION
                            'Cloture automatique incorrecte';
                    END IF;

                    v_result :=
                        zenkai_private.run_due_market_auctions(20);

                    IF (v_result->>'sold')::integer
                        IS DISTINCT FROM 0
                    OR (v_result->>'failed')::integer
                        IS DISTINCT FROM 0 THEN
                        RAISE EXCEPTION
                            'Double cloture detectee';
                    END IF;

                    v_amount := 100;
                    v_count := 1;

                ELSE
                    IF v_mode = 'own_buyout' THEN
                        PERFORM public.place_market_bid(
                            v_listing,100,gen_random_uuid()
                        );
                    END IF;

                    v_request := gen_random_uuid();

                    v_result :=
                        public.buyout_market_auction(
                            v_listing,150,v_request
                        );

                    v_replay :=
                        public.buyout_market_auction(
                            v_listing,150,v_request
                        );

                    IF v_result IS DISTINCT FROM v_replay
                    OR (v_result->>'debited')::bigint
                       IS DISTINCT FROM
                           (CASE
                               WHEN v_mode = 'own_buyout'
                               THEN 50::bigint
                               ELSE 150::bigint
                           END) THEN
                        RAISE EXCEPTION
                            'Achat immediat non idempotent';
                    END IF;

                    v_amount := 150;

                    v_count := CASE
                        WHEN v_mode = 'buyout' THEN 1
                        ELSE 2
                    END;
                END IF;
            END IF;

            -- Conservation de la copie et de sa forme.

            SELECT * INTO STRICT v_final
            FROM public.user_cards
            WHERE id = v_copy;

            IF v_final.user_id IS DISTINCT FROM
                (CASE
                    WHEN v_mode = 'cancel' THEN seller
                    ELSE buyer
                END)
            OR v_final.card_id
                IS DISTINCT FROM v_original.card_id
            OR v_final.transcended
                IS DISTINCT FROM v_original.transcended
            OR v_final.awaken_attempted
                IS DISTINCT FROM v_original.awaken_attempted
            OR v_final.obtained_at
                IS DISTINCT FROM v_original.obtained_at
            OR zenkai_private.market_copy_locked(v_copy)
            THEN
                RAISE EXCEPTION 'Forme originale alteree';
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM public.market_listings
                WHERE id = v_listing
                  AND card_form = item.form
                  AND status = CASE
                      WHEN v_mode = 'cancel'
                      THEN 'cancelled'
                      ELSE 'sold'
                  END
                  AND auction_bid_count = v_count
            ) THEN
                RAISE EXCEPTION 'Etat final annonce invalide';
            END IF;

            -- Conservation exacte des Zen.

            IF (
                SELECT coins FROM public.profiles
                WHERE id = seller
            ) IS DISTINCT FROM 1000 + v_amount
            OR (
                SELECT coins FROM public.profiles
                WHERE id = buyer
            ) IS DISTINCT FROM 1000 - v_amount
            OR (
                SELECT coins FROM public.profiles
                WHERE id = rival
            ) IS DISTINCT FROM 1000::bigint THEN
                RAISE EXCEPTION 'Paiement incorrect';
            END IF;

            IF v_mode <> 'cancel' AND (
                SELECT count(*)
                FROM zenkai_private.notification_events
                WHERE event_key IN (
                    'sold:' || v_listing::text,
                    'bought:' || v_listing::text
                )
            ) <> 2 THEN
                RAISE EXCEPTION 'Notifications invalides';
            END IF;

            IF v_mode = 'rival_buyout' AND (
                SELECT count(*)
                FROM zenkai_private.notification_events
                WHERE user_id = rival
                  AND event_key =
                    'outbid-buyout:' || v_listing::text
            ) <> 1 THEN
                RAISE EXCEPTION
                    'Notification remboursement absente';
            END IF;

            RAISE NOTICE 'OK - % / % / %',
                item.card_id,item.form,v_mode;
        END LOOP;
    END LOOP;

    -- Protection des cartes evenementielles.

    v_copy := gen_random_uuid();

    INSERT INTO public.user_cards(
        id,user_id,card_id
    )
    VALUES (v_copy,seller,'noel-001');

    PERFORM set_config(
        'request.jwt.claim.sub',seller::text,true
    );

    BEGIN
        PERFORM public.create_market_listing(
            v_copy,100,gen_random_uuid()
        );

        RAISE EXCEPTION 'TEST - Noel autorise';

    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Carte non commercialisable' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK - Cartes Noel protegees';

    PERFORM set_config(
        'request.jwt.claim.sub','',true
    );
END;
$$;

ROLLBACK TO SAVEPOINT tests_transcendance_027b;
RELEASE SAVEPOINT tests_transcendance_027b;

-- 7. Controle des donnees historiques.

DO $$
BEGIN
    IF EXISTS (
        SELECT id,rarity,is_transcendance,is_custom_transcendance
        FROM public.cards
        EXCEPT
        SELECT * FROM identities_before_027b
    ) OR EXISTS (
        SELECT * FROM identities_before_027b
        EXCEPT
        SELECT id,rarity,is_transcendance,is_custom_transcendance
        FROM public.cards
    ) THEN
        RAISE EXCEPTION 'Identites historiques modifiees';
    END IF;

    IF EXISTS (
        SELECT * FROM public.market_card_references
        EXCEPT
        SELECT * FROM references_before_027b
    ) OR EXISTS (
        SELECT * FROM references_before_027b
        EXCEPT
        SELECT * FROM public.market_card_references
    ) THEN
        RAISE EXCEPTION 'References historiques modifiees';
    END IF;

    IF EXISTS (
        SELECT * FROM public.market_card_prices
        EXCEPT
        SELECT * FROM prices_before_027b
    ) OR EXISTS (
        SELECT * FROM prices_before_027b
        EXCEPT
        SELECT * FROM public.market_card_prices
    ) THEN
        RAISE EXCEPTION 'Prix historiques modifies';
    END IF;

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

    RAISE NOTICE 'OK - Identites historiques intactes';
    RAISE NOTICE 'OK - References historiques intactes';
    RAISE NOTICE 'OK - Prix historiques intacts';
    RAISE NOTICE 'OK - Toutes les donnees de test annulees';
END;
$$;

SELECT
    (SELECT count(*) FROM public.cards) AS cartes,
    (SELECT count(*) FROM public.market_card_prices) AS prix,
    (SELECT count(*) FROM public.market_listings) AS annonces;

COMMIT;
