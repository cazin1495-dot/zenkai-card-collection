BEGIN;

-- Verification des scripts precedents.

DO $$
BEGIN
    IF to_regprocedure(
        'public.set_card_favorite(text,boolean)'
    ) IS NULL THEN
        RAISE EXCEPTION 'Script 022 manquant';
    END IF;

    IF to_regprocedure(
        'public.settle_market_auction(uuid)'
    ) IS NULL THEN
        RAISE EXCEPTION 'Script 020 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (SELECT 1 FROM public.market_listings)
       OR EXISTS (
           SELECT 1 FROM zenkai_private.card_favorites
       ) THEN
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

    RAISE NOTICE 'OK 01 - Etat initial conforme';
END;
$$;

-- Categories existantes dans Zenkai.

CREATE TYPE zenkai_private.notification_category AS ENUM (
    'progression',
    'missions',
    'social',
    'echanges',
    'marche',
    'collection',
    'plus',
    'evenements',
    'systeme'
);

-- Journal des evenements serveur.
-- Les evenements deja livres restent memorises
-- pour empecher leur recreation apres suppression.

CREATE TABLE zenkai_private.notification_events (
    event_id bigint GENERATED ALWAYS AS IDENTITY
        PRIMARY KEY,

    user_id uuid NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    event_key text NOT NULL,

    category zenkai_private.notification_category
        NOT NULL,

    message text NOT NULL
        CHECK (char_length(message) BETWEEN 1 AND 2000),

    destination text CHECK (
        destination IN (
            '/eveil',
            '/collection',
            '/friends',
            '/echanges',
            '/market',
            '/market#encheres'
        )
    ),

    created_at timestamptz NOT NULL
        DEFAULT clock_timestamp(),

    delivered_at timestamptz,

    UNIQUE (user_id,event_key)
);

CREATE INDEX notification_events_pending_idx
ON zenkai_private.notification_events(
    user_id,event_id
)
WHERE delivered_at IS NULL;

-- Historique personnel affiche au joueur.

CREATE TABLE zenkai_private.game_notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    event_id bigint NOT NULL UNIQUE,

    user_id uuid NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    category zenkai_private.notification_category
        NOT NULL,

    message text NOT NULL,

    destination text CHECK (
        destination IN (
            '/eveil',
            '/collection',
            '/friends',
            '/echanges',
            '/market',
            '/market#encheres'
        )
    ),

    created_at timestamptz NOT NULL,

    read_at timestamptz
);

CREATE INDEX game_notifications_history_idx
ON zenkai_private.game_notifications(
    user_id,created_at DESC,event_id DESC
);

ALTER TABLE zenkai_private.notification_events
ENABLE ROW LEVEL SECURITY;

ALTER TABLE zenkai_private.game_notifications
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
    zenkai_private.notification_events,
    zenkai_private.game_notifications
FROM PUBLIC,anon,authenticated;

-- Formatage des montants en Zen.

CREATE FUNCTION zenkai_private.notification_zen(
    _amount bigint
)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = ''
AS $$
    SELECT replace(
        to_char(
            _amount,
            'FM9,999,999,999,999,999,999,990'
        ),
        ',',' '
    );
$$;

-- Libelles officiels des raretes.

CREATE FUNCTION zenkai_private.notification_rarity(
    _rarity public.card_rarity
)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = ''
AS $$
    SELECT CASE _rarity::text
        WHEN 'commune' THEN 'Commune'
        WHEN 'non_commune' THEN 'Peu commune'
        WHEN 'rare' THEN 'Rare'
        WHEN 'epique' THEN 'Épique'
        WHEN 'legendaire' THEN 'Légendaire'
        WHEN 'mythique' THEN 'Mythique'
        WHEN 'duo' THEN 'Duo'
        WHEN 'transcendance' THEN 'Transcendance'
    END;
$$;

-- Creation reservee aux operations serveur.
-- Aucun client ne peut choisir un destinataire
-- ni creer une notification arbitraire.

CREATE FUNCTION zenkai_private.enqueue_notification(
    _user_id uuid,
    _event_key text,
    _category zenkai_private.notification_category,
    _message text,
    _destination text
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    INSERT INTO zenkai_private.notification_events (
        user_id,event_key,category,
        message,destination
    )
    VALUES (
        _user_id,_event_key,_category,
        _message,_destination
    )
    ON CONFLICT (user_id,event_key)
    DO NOTHING;
END;
$$;

-- Alertes concernant les cartes favorites.
-- Une annonce distincte = une alerte distincte.

CREATE FUNCTION zenkai_private.queue_favorite_alerts(
    _user_id uuid,
    _listing_id uuid,
    _card_id text
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF _user_id IS NULL
       AND _listing_id IS NULL THEN
        RAISE EXCEPTION 'Filtre notification obligatoire';
    END IF;

    INSERT INTO zenkai_private.notification_events (
        user_id,event_key,category,
        message,destination
    )
    SELECT
        f.user_id,

        'favorite:' || m.id::text,

        'marche'::zenkai_private.notification_category,

        '⭐ Favori disponible : '
        || m.card_name
        || ' — '
        || zenkai_private.notification_rarity(
            m.rarity
        )
        || ' — '
        || CASE
            WHEN m.kind = 'auction'
            THEN 'Enchère actuelle : '
            ELSE 'Prix : '
        END
        || zenkai_private.notification_zen(
            coalesce(m.auction_bid,m.price)
        )
        || ' Zen.',

        CASE
            WHEN m.kind = 'auction'
            THEN '/market#encheres'
            ELSE '/market'
        END

    FROM public.market_listings m

    JOIN zenkai_private.card_favorites f
        ON f.card_id = m.card_id

    JOIN public.cards c
        ON c.id = m.card_id

    WHERE m.status = 'active'
      AND c.active
      AND f.user_id <> m.seller_id
      AND (
          m.kind = 'fixed'
          OR m.auction_ends_at > clock_timestamp()
      )
      AND (
          _user_id IS NULL
          OR f.user_id = _user_id
      )
      AND (
          _listing_id IS NULL
          OR m.id = _listing_id
      )
      AND (
          _card_id IS NULL
          OR m.card_id = _card_id
      )

    ON CONFLICT (user_id,event_key)
    DO NOTHING;
END;
$$;

-- Publication d'une annonce.
-- Le declencheur est differe jusqu'a la fin
-- de la transaction pour distinguer correctement
-- une annonce fixe d'une enchere.

CREATE FUNCTION zenkai_private.notify_market_publication()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM zenkai_private.queue_favorite_alerts(
        NULL,NEW.id,NULL
    );

    RETURN NEW;
END;
$$;

CREATE CONSTRAINT TRIGGER market_notification_publish
AFTER INSERT ON public.market_listings
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION
    zenkai_private.notify_market_publication();

-- Ajout d'un favori alors qu'une annonce
-- est deja disponible sur le marche.

CREATE FUNCTION zenkai_private.notify_new_favorite()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM zenkai_private.queue_favorite_alerts(
        NEW.user_id,NULL,NEW.card_id
    );

    RETURN NEW;
END;
$$;

CREATE TRIGGER notification_new_favorite
AFTER INSERT
ON zenkai_private.card_favorites
FOR EACH ROW
EXECUTE FUNCTION
    zenkai_private.notify_new_favorite();

-- Notifications liees aux transactions du marche.

CREATE FUNCTION zenkai_private.notify_market_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_amount bigint;
    v_destination text;
BEGIN
    IF OLD.status <> 'active' THEN
        RETURN NEW;
    END IF;

    v_destination := CASE
        WHEN NEW.kind = 'auction'
        THEN '/market#encheres'
        ELSE '/market'
    END;

    -- Surenchere et remboursement.

    IF NEW.kind = 'auction'
       AND NEW.status = 'active'
       AND OLD.auction_bidder_id IS NOT NULL
       AND NEW.auction_bidder_id IS NOT NULL
       AND NEW.auction_bidder_id
           IS DISTINCT FROM OLD.auction_bidder_id THEN

        PERFORM zenkai_private.enqueue_notification(
            OLD.auction_bidder_id,

            'outbid:'
            || NEW.id::text
            || ':'
            || NEW.auction_bid_count::text,

            'marche',

            'Une nouvelle offre dépasse ton enchère sur '
            || NEW.card_name
            || '. '
            || zenkai_private.notification_zen(
                OLD.auction_bid
            )
            || ' Zen remboursés.',

            '/market#encheres'
        );

    END IF;

    -- Vente finalisee : prix fixe ou enchere.

    IF NEW.status = 'sold' THEN

        v_amount := CASE
            WHEN NEW.kind = 'auction'
            THEN NEW.auction_final_price
            ELSE NEW.price
        END;

        -- Achat immediat par un autre joueur.

        IF NEW.kind = 'auction'
           AND OLD.auction_bidder_id IS NOT NULL
           AND OLD.auction_bidder_id
               IS DISTINCT FROM NEW.buyer_id THEN

            PERFORM zenkai_private.enqueue_notification(
                OLD.auction_bidder_id,

                'outbid-buyout:' || NEW.id::text,

                'marche',

                NEW.card_name
                || ' a été acheté immédiatement. '
                || zenkai_private.notification_zen(
                    OLD.auction_bid
                )
                || ' Zen remboursés.',

                '/market#encheres'
            );

        END IF;

        -- Notification vendeur.

        PERFORM zenkai_private.enqueue_notification(
            NEW.seller_id,

            'sold:' || NEW.id::text,

            'marche',

            NEW.card_name
            || ' : carte vendue pour '
            || zenkai_private.notification_zen(
                v_amount
            )
            || ' Zen.',

            v_destination
        );

        -- Notification acheteur.

        PERFORM zenkai_private.enqueue_notification(
            NEW.buyer_id,

            'bought:' || NEW.id::text,

            'marche',

            CASE
                WHEN NEW.kind = 'auction'
                THEN 'Enchère remportée ou achat immédiat : '
                ELSE 'Carte achetée : '
            END
            || NEW.card_name
            || ' pour '
            || zenkai_private.notification_zen(
                v_amount
            )
            || ' Zen.',

            v_destination
        );

    END IF;

    -- Enchere expiree sans offre.
    -- Une annulation volontaire n'est pas
    -- confondue avec une expiration.

    IF NEW.kind = 'auction'
       AND NEW.status = 'cancelled'
       AND OLD.auction_bid IS NULL
       AND NEW.resolved_at >= OLD.auction_ends_at THEN

        PERFORM zenkai_private.enqueue_notification(
            NEW.seller_id,

            'unsold:' || NEW.id::text,

            'marche',

            NEW.card_name
            || ' : enchère terminée sans offre. '
            || 'Ta carte est de nouveau disponible.',

            '/market#encheres'
        );

    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER notification_market_change
AFTER UPDATE ON public.market_listings
FOR EACH ROW
EXECUTE FUNCTION
    zenkai_private.notify_market_change();

-- Synchronisation des evenements vers
-- l'historique personnel.
-- Maximum : 100 notifications visibles.
-- Le journal anti-doublon reste independant.

CREATE FUNCTION zenkai_private.sync_game_notifications(
    _user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    -- Serialisation des operations du compte.

    PERFORM 1
    FROM public.profiles
    WHERE id = _user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil introuvable';
    END IF;

    -- Rattrapage des annonces actives.

    PERFORM zenkai_private.queue_favorite_alerts(
        _user_id,NULL,NULL
    );

    -- Livraison unique des evenements en attente.

    WITH pending AS (
        UPDATE zenkai_private.notification_events
        SET delivered_at = clock_timestamp()
        WHERE user_id = _user_id
          AND delivered_at IS NULL
        RETURNING
            event_id,user_id,category,
            message,destination,created_at
    )
    INSERT INTO zenkai_private.game_notifications (
        event_id,user_id,category,
        message,destination,created_at
    )
    SELECT
        event_id,user_id,category,
        message,destination,created_at
    FROM pending
    ON CONFLICT (event_id)
    DO NOTHING;

    -- Conservation des 100 plus recentes.

    DELETE FROM zenkai_private.game_notifications n
    WHERE n.user_id = _user_id
      AND n.id IN (
          SELECT x.id
          FROM zenkai_private.game_notifications x
          WHERE x.user_id = _user_id
          ORDER BY x.created_at DESC,x.event_id DESC
          OFFSET 100
      );
END;
$$;

-- Lecture de l'historique du compte connecte.
-- Format compatible avec GameNotification.

CREATE FUNCTION public.list_game_notifications(
    _category text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    v_category zenkai_private.notification_category;
    result jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _category IS NOT NULL THEN
        v_category :=
            _category::zenkai_private.notification_category;
    END IF;

    PERFORM zenkai_private.sync_game_notifications(u);

    SELECT coalesce(
        jsonb_agg(
            jsonb_strip_nulls(
                jsonb_build_object(
                    'id',n.id,
                    'category',n.category,
                    'message',n.message,
                    'createdAt',
                    floor(
                        extract(epoch FROM n.created_at)
                        * 1000
                    )::bigint,
                    'read',n.read_at IS NOT NULL,
                    'destination',n.destination
                )
            )
            ORDER BY n.created_at DESC,n.event_id DESC
        ),
        '[]'::jsonb
    )
    INTO result

    FROM zenkai_private.game_notifications n

    WHERE n.user_id = u
      AND (
          v_category IS NULL
          OR n.category = v_category
      );

    RETURN result;
END;
$$;

-- Marquer une notification comme lue.

CREATE FUNCTION public.mark_game_notification_read(
    _notification_id uuid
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

    PERFORM zenkai_private.sync_game_notifications(u);

    UPDATE zenkai_private.game_notifications
    SET read_at = coalesce(
        read_at,clock_timestamp()
    )
    WHERE id = _notification_id
      AND user_id = u;

    RETURN FOUND;
END;
$$;

-- Tout marquer comme lu.
-- Filtre facultatif par categorie.

CREATE FUNCTION public.mark_all_game_notifications_read(
    _category text DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    v_category zenkai_private.notification_category;
    v_count bigint;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _category IS NOT NULL THEN
        v_category :=
            _category::zenkai_private.notification_category;
    END IF;

    PERFORM zenkai_private.sync_game_notifications(u);

    UPDATE zenkai_private.game_notifications
    SET read_at = clock_timestamp()
    WHERE user_id = u
      AND read_at IS NULL
      AND (
          v_category IS NULL
          OR category = v_category
      );

    GET DIAGNOSTICS v_count = ROW_COUNT;

    RETURN v_count;
END;
$$;

-- Suppression individuelle.

CREATE FUNCTION public.remove_game_notification(
    _notification_id uuid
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

    PERFORM zenkai_private.sync_game_notifications(u);

    DELETE FROM zenkai_private.game_notifications
    WHERE id = _notification_id
      AND user_id = u;

    RETURN FOUND;
END;
$$;

-- Effacement personnel avec filtre facultatif.

CREATE FUNCTION public.clear_game_notifications(
    _category text DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    v_category zenkai_private.notification_category;
    v_count bigint;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _category IS NOT NULL THEN
        v_category :=
            _category::zenkai_private.notification_category;
    END IF;

    PERFORM zenkai_private.sync_game_notifications(u);

    DELETE FROM zenkai_private.game_notifications
    WHERE user_id = u
      AND (
          v_category IS NULL
          OR category = v_category
      );

    GET DIAGNOSTICS v_count = ROW_COUNT;

    RETURN v_count;
END;
$$;

-- Permissions.

REVOKE ALL ON FUNCTION
    zenkai_private.notification_zen(bigint),
    zenkai_private.notification_rarity(public.card_rarity),
    zenkai_private.enqueue_notification(
        uuid,text,
        zenkai_private.notification_category,
        text,text
    ),
    zenkai_private.queue_favorite_alerts(uuid,uuid,text),
    zenkai_private.notify_market_publication(),
    zenkai_private.notify_new_favorite(),
    zenkai_private.notify_market_change(),
    zenkai_private.sync_game_notifications(uuid)
FROM PUBLIC,anon,authenticated;

REVOKE ALL ON FUNCTION
    public.list_game_notifications(text),
    public.mark_game_notification_read(uuid),
    public.mark_all_game_notifications_read(text),
    public.remove_game_notification(uuid),
    public.clear_game_notifications(text)
FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION
    public.list_game_notifications(text),
    public.mark_game_notification_read(uuid),
    public.mark_all_game_notifications_read(text),
    public.remove_game_notification(uuid),
    public.clear_game_notifications(text)
TO authenticated;

-- TESTS TEMPORAIRES.

SAVEPOINT tests_notifications;

CREATE FUNCTION pg_temp.notification_assert(
    _condition boolean,
    _message text
)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    IF _condition IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Test echoue : %',_message;
    END IF;

    RAISE NOTICE 'OK - %',_message;
END;
$$;

CREATE FUNCTION pg_temp.notification_actor(
    _id uuid
)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub',
        coalesce(_id::text,''),
        true
    );

    PERFORM set_config(
        'request.jwt.claims',
        CASE
            WHEN _id IS NULL THEN '{}'
            ELSE jsonb_build_object(
                'sub',_id,
                'role','authenticated'
            )::text
        END,
        true
    );
END;
$$;

CREATE TEMP TABLE notification_test_listings (
    kind text PRIMARY KEY,
    listing_id uuid NOT NULL
) ON COMMIT DROP;

-- Preparation de trois comptes temporaires
-- et de quatre annonces.

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';
    d uuid := '00000000-0000-4000-8000-000000000003';

    v_card text;
    v_copy uuid;
    v_listing uuid;
    i integer;
BEGIN
    SELECT id INTO STRICT v_card
    FROM public.cards
    WHERE active
      AND rarity = 'commune'
      AND NOT is_transcendance
      AND NOT is_custom_transcendance
    ORDER BY id
    LIMIT 1;

    INSERT INTO auth.users(id,email)
    VALUES
        (a,'notifications-a@example.invalid'),
        (b,'notifications-b@example.invalid'),
        (d,'notifications-d@example.invalid');

    PERFORM pg_temp.notification_actor(NULL);

    BEGIN
        PERFORM public.list_game_notifications();

        RAISE EXCEPTION
            'Lecture sans authentification autorisee';

    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM <> 'Authentification requise' THEN
            RAISE;
        END IF;
    END;

    PERFORM pg_temp.notification_assert(
        true,'02 - Authentification obligatoire'
    );

    PERFORM pg_temp.notification_actor(b);

    PERFORM pg_temp.notification_assert(
        public.list_game_notifications() = '[]'::jsonb,
        '03 - Nouveau compte sans notification'
    );

    PERFORM public.set_card_favorite(
        v_card,true
    );

    PERFORM pg_temp.notification_actor(a);

    PERFORM public.set_card_favorite(
        v_card,true
    );

    FOR i IN 1..4 LOOP

        INSERT INTO public.user_cards(
            user_id,card_id
        )
        VALUES (a,v_card)
        RETURNING id INTO v_copy;

        IF i = 1 THEN

            v_listing := (
                public.create_market_listing(
                    v_copy,50,gen_random_uuid()
                )->>'id'
            )::uuid;

            INSERT INTO pg_temp.notification_test_listings
            VALUES ('fixed',v_listing);

        ELSE

            v_listing := (
                public.create_market_auction(
                    v_copy,
                    100,
                    60,
                    CASE
                        WHEN i = 4 THEN 200::bigint
                        ELSE NULL
                    END,
                    gen_random_uuid()
                )->>'id'
            )::uuid;

            INSERT INTO pg_temp.notification_test_listings
            VALUES (
                CASE i
                    WHEN 2 THEN 'auction'
                    WHEN 3 THEN 'unsold'
                    ELSE 'buyout'
                END,
                v_listing
            );

        END IF;
    END LOOP;

    -- Eviter que les tests de notification
    -- soient affectes par des gains de premiere
    -- decouverte.

    PERFORM zenkai_private.record_discovery(
        b,v_card
    );

    PERFORM zenkai_private.record_discovery(
        d,v_card
    );

    UPDATE public.profiles
    SET coins = 5000
    WHERE id IN (a,b,d);
END;
$$;

-- Execution des publications differees.
-- Les annonces ont maintenant leur forme finale.

SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';
    d uuid := '00000000-0000-4000-8000-000000000003';

    v_card text;

    v_fixed uuid;
    v_auction uuid;
    v_unsold uuid;
    v_buyout uuid;

    v_result jsonb;
    v_notification uuid;
    v_balance bigint;
    v_count bigint;
    i integer;
BEGIN
    SELECT listing_id INTO STRICT v_fixed
    FROM pg_temp.notification_test_listings
    WHERE kind = 'fixed';

    SELECT listing_id INTO STRICT v_auction
    FROM pg_temp.notification_test_listings
    WHERE kind = 'auction';

    SELECT listing_id INTO STRICT v_unsold
    FROM pg_temp.notification_test_listings
    WHERE kind = 'unsold';

    SELECT listing_id INTO STRICT v_buyout
    FROM pg_temp.notification_test_listings
    WHERE kind = 'buyout';

    SELECT card_id INTO STRICT v_card
    FROM public.market_listings
    WHERE id = v_fixed;

    -- Alertes enregistrees meme sans consultation.

    PERFORM pg_temp.notification_assert(
        (
            SELECT count(*)
            FROM zenkai_private.notification_events
            WHERE user_id = b
              AND delivered_at IS NULL
        ) = 4,
        '04 - Alertes enregistrees hors connexion'
    );

    PERFORM pg_temp.notification_assert(
        NOT EXISTS (
            SELECT 1
            FROM zenkai_private.notification_events
            WHERE user_id = a
        ),
        '05 - Aucune alerte pour ses propres annonces'
    );

    PERFORM pg_temp.notification_actor(b);

    v_result := public.list_game_notifications(
        'marche'
    );

    PERFORM pg_temp.notification_assert(
        jsonb_array_length(v_result) = 4
        AND (
            SELECT count(*)
            FROM jsonb_array_elements(v_result) x
            WHERE x->>'destination' = '/market#encheres'
        ) = 3
        AND (
            SELECT count(*)
            FROM jsonb_array_elements(v_result) x
            WHERE x->>'destination' = '/market'
              AND x->>'message' LIKE '%Prix : 50 Zen.%'
        ) = 1,
        '06 - Prix et destinations conformes'
    );

    PERFORM pg_temp.notification_assert(
        NOT EXISTS (
            SELECT 1
            FROM jsonb_array_elements(v_result) x
            WHERE (x->>'read')::boolean
        ),
        '07 - Notifications initialement non lues'
    );

    PERFORM pg_temp.notification_assert(
        public.list_game_notifications('marche')
        = v_result,
        '08 - Livraison unique sans doublon'
    );

    v_notification :=
        (v_result->0->>'id')::uuid;

    PERFORM pg_temp.notification_assert(
        public.mark_game_notification_read(
            v_notification
        ),
        '09 - Lecture individuelle'
    );

    PERFORM pg_temp.notification_assert(
        (
            SELECT count(*)
            FROM jsonb_array_elements(
                public.list_game_notifications('marche')
            ) x
            WHERE (x->>'read')::boolean
        ) = 1,
        '10 - Etat de lecture conserve'
    );

    -- Verification de l'isolation.

    PERFORM pg_temp.notification_actor(d);

    PERFORM pg_temp.notification_assert(
        public.list_game_notifications() = '[]'::jsonb
        AND NOT public.mark_game_notification_read(
            v_notification
        )
        AND NOT public.remove_game_notification(
            v_notification
        ),
        '11 - Notifications des autres comptes inaccessibles'
    );

    -- Favori ajoute apres publication.

    PERFORM public.set_card_favorite(
        v_card,true
    );

    PERFORM pg_temp.notification_assert(
        jsonb_array_length(
            public.list_game_notifications('marche')
        ) = 4,
        '12 - Favoris ajoutes apres publication'
    );

    PERFORM public.clear_game_notifications(
        'marche'
    );

    PERFORM pg_temp.notification_actor(b);

    PERFORM pg_temp.notification_assert(
        public.remove_game_notification(
            v_notification
        )
        AND jsonb_array_length(
            public.list_game_notifications('marche')
        ) = 3,
        '13 - Suppression individuelle permanente'
    );

    PERFORM public.clear_game_notifications(
        'marche'
    );

    PERFORM public.set_card_favorite(
        v_card,false
    );

    PERFORM public.set_card_favorite(
        v_card,true
    );

    PERFORM pg_temp.notification_assert(
        public.list_game_notifications('marche')
        = '[]'::jsonb,
        '14 - Alerte effacee jamais recreee'
    );

    -- Achat a prix fixe.

    PERFORM public.buy_market_listing(
        v_fixed,50
    );

    PERFORM pg_temp.notification_assert(
        EXISTS (
            SELECT 1
            FROM zenkai_private.notification_events
            WHERE user_id = a
              AND event_key = 'sold:' || v_fixed::text
        )
        AND EXISTS (
            SELECT 1
            FROM zenkai_private.notification_events
            WHERE user_id = b
              AND event_key = 'bought:' || v_fixed::text
        ),
        '15 - Notifications vendeur et acheteur'
    );

    -- Premiere offre.

    SELECT coins INTO STRICT v_balance
    FROM public.profiles
    WHERE id = b;

    PERFORM public.place_market_bid(
        v_auction,100,gen_random_uuid()
    );

    -- Surenchere adverse.

    PERFORM pg_temp.notification_actor(d);

    PERFORM public.place_market_bid(
        v_auction,150,gen_random_uuid()
    );

    PERFORM pg_temp.notification_assert(
        (
            SELECT coins
            FROM public.profiles
            WHERE id = b
        ) = v_balance
        AND EXISTS (
            SELECT 1
            FROM zenkai_private.notification_events
            WHERE user_id = b
              AND event_key =
                  'outbid:' || v_auction::text || ':2'
              AND message LIKE '%100 Zen remboursés.%'
        ),
        '16 - Surenchere et remboursement reel notifies'
    );

    -- Cloture avec gagnant.

    UPDATE public.market_listings
    SET auction_ends_at =
        clock_timestamp() - interval '1 second'
    WHERE id = v_auction;

    PERFORM public.settle_market_auction(
        v_auction
    );

    PERFORM pg_temp.notification_assert(
        EXISTS (
            SELECT 1
            FROM zenkai_private.notification_events
            WHERE user_id = d
              AND event_key =
                  'bought:' || v_auction::text
        )
        AND EXISTS (
            SELECT 1
            FROM zenkai_private.notification_events
            WHERE user_id = a
              AND event_key =
                  'sold:' || v_auction::text
        ),
        '17 - Enchere remportee et vendeur notifies'
    );

    -- Nouvelle tentative de cloture.

    PERFORM public.settle_market_auction(
        v_auction
    );

    PERFORM pg_temp.notification_assert(
        (
            SELECT count(*)
            FROM zenkai_private.notification_events
            WHERE event_key =
                'sold:' || v_auction::text
        ) = 1,
        '18 - Cloture repetee sans double notification'
    );

    -- Enchere sans offre.

    UPDATE public.market_listings
    SET auction_ends_at =
        clock_timestamp() - interval '1 second'
    WHERE id = v_unsold;

    PERFORM public.settle_market_auction(
        v_unsold
    );

    PERFORM pg_temp.notification_assert(
        EXISTS (
            SELECT 1
            FROM zenkai_private.notification_events
            WHERE user_id = a
              AND event_key =
                  'unsold:' || v_unsold::text
        ),
        '19 - Restitution de carte invendue notifiee'
    );

    -- Achat immediat par un autre joueur.

    PERFORM public.place_market_bid(
        v_buyout,100,gen_random_uuid()
    );

    PERFORM pg_temp.notification_actor(b);

    PERFORM public.buyout_market_auction(
        v_buyout,200,gen_random_uuid()
    );

    PERFORM pg_temp.notification_assert(
        EXISTS (
            SELECT 1
            FROM zenkai_private.notification_events
            WHERE user_id = d
              AND event_key =
                  'outbid-buyout:' || v_buyout::text
              AND message LIKE '%100 Zen remboursés.%'
        ),
        '20 - Achat immediat et remboursement notifies'
    );

    -- Test des neuf categories et du filtrage.

    PERFORM zenkai_private.enqueue_notification(
        b,'test-mission','missions',
        'Mission de test','/eveil'
    );

    PERFORM public.mark_all_game_notifications_read(
        'marche'
    );

    v_result := public.list_game_notifications();

    PERFORM pg_temp.notification_assert(
        NOT EXISTS (
            SELECT 1
            FROM jsonb_array_elements(v_result) x
            WHERE x->>'category' = 'marche'
              AND NOT (x->>'read')::boolean
        )
        AND EXISTS (
            SELECT 1
            FROM jsonb_array_elements(v_result) x
            WHERE x->>'category' = 'missions'
              AND NOT (x->>'read')::boolean
        ),
        '21 - Lecture globale limitee a la categorie'
    );

    PERFORM public.clear_game_notifications(
        'marche'
    );

    v_result := public.list_game_notifications();

    PERFORM pg_temp.notification_assert(
        jsonb_array_length(v_result) = 1
        AND v_result->0->>'category' = 'missions',
        '22 - Effacement par categorie sans perte annexe'
    );

    -- Verification du plafond historique.

    FOR i IN 1..105 LOOP

        PERFORM zenkai_private.enqueue_notification(
            b,
            'test-system:' || i::text,
            'systeme',
            'Notification test ' || i::text,
            NULL
        );

    END LOOP;

    v_result := public.list_game_notifications();

    PERFORM pg_temp.notification_assert(
        jsonb_array_length(v_result) = 100
        AND v_result->0->>'message'
            = 'Notification test 105'
        AND (
            SELECT count(*)
            FROM zenkai_private.game_notifications
            WHERE user_id = b
        ) = 100,
        '23 - Maximum de 100 notifications recentes'
    );

    PERFORM public.clear_game_notifications();

    PERFORM pg_temp.notification_assert(
        public.list_game_notifications() = '[]'::jsonb,
        '24 - Historique efface sans resurrection'
    );

    -- Tentative de transaction annulee.

    SELECT count(*) INTO v_count
    FROM zenkai_private.notification_events;

    BEGIN
        PERFORM zenkai_private.enqueue_notification(
            b,
            'test-rollback',
            'systeme',
            'Notification annulee',
            NULL
        );

        RAISE EXCEPTION 'Annulation volontaire du test';

    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Annulation volontaire du test' THEN
            RAISE;
        END IF;
    END;

    PERFORM pg_temp.notification_assert(
        (
            SELECT count(*)
            FROM zenkai_private.notification_events
        ) = v_count,
        '25 - Evenements annules avec leur transaction'
    );

    PERFORM pg_temp.notification_actor(a);
END;
$$;

-- Verification sous le role authentifie.

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    result jsonb;
BEGIN
    result := public.list_game_notifications(
        'marche'
    );

    IF jsonb_array_length(result) <> 4 THEN
        RAISE EXCEPTION
            'Historique vendeur incorrect';
    END IF;

    IF public.mark_all_game_notifications_read(
        'marche'
    ) <> 4 THEN
        RAISE EXCEPTION
            'Lecture authentifiee incorrecte';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(
            public.list_game_notifications('marche')
        ) x
        WHERE NOT (x->>'read')::boolean
    ) THEN
        RAISE EXCEPTION
            'Notifications encore non lues';
    END IF;

    RAISE NOTICE 'OK - 26 - RPC authenticated';
END;
$$;

RESET ROLE;

-- Verification des permissions.

DO $$
BEGIN
    IF has_table_privilege(
        'authenticated',
        'zenkai_private.notification_events',
        'SELECT,INSERT,UPDATE,DELETE'
    ) OR has_table_privilege(
        'authenticated',
        'zenkai_private.game_notifications',
        'SELECT,INSERT,UPDATE,DELETE'
    ) OR has_table_privilege(
        'anon',
        'zenkai_private.notification_events',
        'SELECT,INSERT,UPDATE,DELETE'
    ) OR has_table_privilege(
        'anon',
        'zenkai_private.game_notifications',
        'SELECT,INSERT,UPDATE,DELETE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.enqueue_notification(uuid,text,zenkai_private.notification_category,text,text)',
        'EXECUTE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.sync_game_notifications(uuid)',
        'EXECUTE'
    ) OR has_function_privilege(
        'anon',
        'public.list_game_notifications(text)',
        'EXECUTE'
    ) OR NOT has_function_privilege(
        'authenticated',
        'public.list_game_notifications(text)',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Permissions dangereuses';
    END IF;

    RAISE NOTICE 'OK - 27 - Permissions securisees';
END;
$$;

-- Annulation de toutes les donnees temporaires.

ROLLBACK TO SAVEPOINT tests_notifications;
RELEASE SAVEPOINT tests_notifications;

-- VERIFICATION FINALE.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (SELECT 1 FROM public.market_listings)
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.card_favorites
       )
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.notification_events
       )
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.game_notifications
       ) THEN
        RAISE EXCEPTION 'Donnees de test residuelles';
    END IF;

    RAISE NOTICE 'OK - 28 - Aucune donnee de test conservee';

    IF (SELECT count(*) FROM public.cards) <> 6756
       OR (SELECT count(*) FROM public.cards
           WHERE rarity = 'commune') <> 2362
       OR (SELECT count(*) FROM public.cards
           WHERE rarity = 'non_commune') <> 1403
       OR (SELECT count(*) FROM public.cards
           WHERE rarity = 'rare') <> 1132
       OR (SELECT count(*) FROM public.cards
           WHERE rarity = 'epique') <> 756
       OR (SELECT count(*) FROM public.cards
           WHERE rarity = 'legendaire') <> 617
       OR (SELECT count(*) FROM public.cards
           WHERE rarity = 'mythique') <> 433
       OR (SELECT count(*) FROM public.cards
           WHERE rarity = 'transcendance') <> 30
       OR (SELECT count(*) FROM public.cards
           WHERE rarity = 'duo') <> 23 THEN
        RAISE EXCEPTION 'Catalogue modifie';
    END IF;

    RAISE NOTICE 'OK - 29 - Catalogue et raretes preserves';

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

    RAISE NOTICE 'OK - 30 - Bourse complete et intacte';

    IF (
        SELECT enabled
        FROM zenkai_private.christmas_shop_settings
        WHERE singleton
    ) IS DISTINCT FROM false THEN
        RAISE EXCEPTION 'Boutique Noel modifiee';
    END IF;

    RAISE NOTICE 'OK - 31 - Boutique Noel toujours fermee';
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
    (SELECT count(*) FROM public.market_listings)
        AS annonces,
    (SELECT count(*)
     FROM zenkai_private.card_favorites)
        AS favoris,
    (SELECT count(*)
     FROM zenkai_private.game_notifications)
        AS notifications,
    (SELECT count(*)
     FROM zenkai_private.notification_events)
        AS evenements,
    (SELECT count(*)
     FROM public.market_card_references)
        AS references_bourse,
    (SELECT count(*)
     FROM public.market_card_prices)
        AS cotations,
    (SELECT count(*)
     FROM zenkai_private.market_missing_references)
        AS references_manquantes;

SELECT rarity,count(*) AS cartes
FROM public.cards
GROUP BY rarity
ORDER BY rarity;
