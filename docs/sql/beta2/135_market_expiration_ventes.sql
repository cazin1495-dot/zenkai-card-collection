BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.market_listings IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
 IF EXISTS (SELECT 1 FROM public.market_listings WHERE kind='fixed' AND status='active') THEN
   RAISE EXCEPTION 'Des ventes actives existent : regularisation a decider avant migration';
 END IF;
 IF EXISTS (SELECT 1 FROM cron.job WHERE jobname='zenkai-expiration-ventes') THEN
   RAISE EXCEPTION 'Cron expiration deja present';
 END IF;
END;
$$;
ALTER TABLE public.market_listings ADD COLUMN expires_at timestamptz;
ALTER TABLE public.market_listings ADD CONSTRAINT market_fixed_expiry_check CHECK (
 (kind='auction' AND expires_at IS NULL) OR
 (kind='fixed' AND ((expires_at IS NULL AND status <> 'active') OR
 (expires_at IS NOT NULL AND expires_at > created_at)))
);
CREATE INDEX market_fixed_expiry_idx ON public.market_listings(expires_at,id)
 WHERE kind='fixed' AND status='active';

CREATE OR REPLACE FUNCTION zenkai_private.create_market_listing(_copy_id uuid, _price bigint, _request_id uuid, _duration_minutes integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    v_copy public.user_cards%ROWTYPE;
    c public.cards%ROWTYPE;
    m public.market_listings%ROWTYPE;
    v_reference bigint;
    v_stamp timestamptz;
    v_form text;
    v_rarity public.card_rarity;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _duration_minutes IS NULL OR _duration_minutes NOT IN (60,360,720,1440,2880) THEN
        RAISE EXCEPTION 'Duree invalide' USING ERRCODE = '22023';
    END IF;

    IF _copy_id IS NULL
       OR _request_id IS NULL
       OR _price IS NULL
       OR _price NOT BETWEEN 1 AND 9007199254740991 THEN
        RAISE EXCEPTION 'Prix ou requete invalide'
            USING ERRCODE = '22023';
    END IF;

    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    SELECT * INTO m
    FROM public.market_listings
    WHERE seller_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF m.copy_id <> _copy_id
           OR m.price <> _price
           OR m.kind <> 'fixed'
           OR (m.expires_at IS NOT NULL AND m.expires_at <> m.created_at + make_interval(mins => _duration_minutes)) THEN
            RAISE EXCEPTION 'Identifiant deja utilise'
                USING ERRCODE = '22023';
        END IF;

        RETURN to_jsonb(m);
    END IF;

    SELECT * INTO v_copy
    FROM public.user_cards
    WHERE id = _copy_id
      AND user_id = u
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Carte indisponible';
    END IF;

    IF zenkai_private.market_copy_locked(_copy_id) THEN
        RAISE EXCEPTION 'Cette carte est deja en vente';
    END IF;

    SELECT * INTO STRICT c
    FROM public.cards
    WHERE id = v_copy.card_id
    FOR SHARE;

    IF NOT c.active
       OR lower(c.id) LIKE 'noel-%' THEN
        RAISE EXCEPTION 'Carte non commercialisable';
    END IF;

    v_form :=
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
    END IF;

    v_stamp := clock_timestamp();
    INSERT INTO public.market_listings (
        request_id,seller_id,seller_name,
        copy_id,card_id,card_name,rarity,price,
        premium_reference_price,card_form,created_at,expires_at
    )
    VALUES (
        _request_id,u,p.username,
        _copy_id,c.id,c.name,v_rarity,_price,
        v_reference,v_form,v_stamp,v_stamp + make_interval(mins => _duration_minutes)
    )
    RETURNING * INTO STRICT m;

    RETURN to_jsonb(m);
END;
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.create_market_listing(_copy_id uuid, _price bigint, _request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 RETURN zenkai_private.create_market_listing(_copy_id,_price,_request_id,1440);
END;
$$;

CREATE OR REPLACE FUNCTION public.create_market_listing(_copy_id uuid, _price bigint, _request_id uuid, _duration_minutes integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    PERFORM 1 FROM public.profiles
    WHERE id = u FOR UPDATE;

    IF EXISTS (
        SELECT 1 FROM public.market_listings
        WHERE seller_id = u
          AND request_id = _request_id
          AND kind <> 'fixed'
    ) THEN
        RAISE EXCEPTION 'Identifiant deja utilise';
    END IF;

    RETURN zenkai_private.create_market_listing(
        _copy_id,_price,_request_id,_duration_minutes
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.list_market_listings(_limit integer DEFAULT 100, _offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    result jsonb;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _limit IS NULL
       OR _limit NOT BETWEEN 1 AND 200
       OR _offset IS NULL
       OR _offset < 0 THEN
        RAISE EXCEPTION 'Pagination invalide';
    END IF;

    SELECT coalesce(
        jsonb_agg(
            (
                to_jsonb(x)
                - 'request_id'
                - 'buyer_id'
            ) || jsonb_build_object(
                'is_highest_bidder',
                coalesce(
                    x.auction_bidder_id = auth.uid(),
                    false
                )
            )
            ORDER BY x.created_at DESC,x.id
        ),
        '[]'::jsonb
    )
    INTO result
    FROM (
        SELECT m.*
        FROM public.market_listings m
        JOIN public.cards c ON c.id = m.card_id
        WHERE m.status = 'active'
          AND c.active
          AND (
              (m.kind = 'fixed' AND m.expires_at > statement_timestamp())
              OR m.auction_ends_at > statement_timestamp()
          )
        ORDER BY m.created_at DESC,m.id
        LIMIT _limit OFFSET _offset
    ) x;

    RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.buy_market_listing(_listing_id uuid, _expected_price bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    m public.market_listings%ROWTYPE;
    v_copy public.user_cards%ROWTYPE;
    c public.cards%ROWTYPE;
    buyer_balance bigint;
    seller_balance bigint;
    discovery_xp bigint;
    v_stamp timestamptz;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _expected_price IS NULL
       OR _expected_price NOT BETWEEN 1 AND 9007199254740991 THEN
        RAISE EXCEPTION 'Prix ou requete invalide'
            USING ERRCODE = '22023';
    END IF;

    SELECT * INTO m
    FROM public.market_listings
    WHERE id = _listing_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Annonce indisponible';
    END IF;

    IF m.seller_id = u THEN
        RAISE EXCEPTION 'Achat de sa propre annonce interdit';
    END IF;

    IF m.status = 'sold'
       AND m.buyer_id = u
       AND m.price = _expected_price THEN
        RETURN to_jsonb(m);
    END IF;

    PERFORM zenkai_private.lock_trade_players(
        u,m.seller_id
    );

    SELECT * INTO STRICT m
    FROM public.market_listings
    WHERE id = _listing_id
    FOR UPDATE;

    IF m.price <> _expected_price THEN
        RAISE EXCEPTION 'Le prix de vente a change';
    END IF;

    IF m.status = 'sold'
       AND m.buyer_id = u THEN
        RETURN to_jsonb(m);
    END IF;

    IF m.status <> 'active' OR m.kind <> 'fixed' OR m.expires_at IS NULL OR m.expires_at <= clock_timestamp() THEN
        RAISE EXCEPTION 'Annonce indisponible';
    END IF;

    SELECT * INTO v_copy
    FROM public.user_cards
    WHERE id = m.copy_id
      AND user_id = m.seller_id
    FOR UPDATE;

    IF NOT FOUND
       OR v_copy.card_id <> m.card_id THEN
        RAISE EXCEPTION 'Carte indisponible';
    END IF;

    SELECT * INTO STRICT c
    FROM public.cards
    WHERE id = m.card_id
    FOR SHARE;

    IF zenkai_private.market_listing_card_form(
           c,v_copy
       ) IS DISTINCT FROM m.card_form
       OR (
           CASE
               WHEN m.card_form IN ('exclusive','awakened')
               THEN 'transcendance'::public.card_rarity
               ELSE c.rarity
           END
       ) IS DISTINCT FROM m.rarity THEN
        RAISE EXCEPTION 'Carte non commercialisable';
    END IF;

    SELECT coins INTO STRICT buyer_balance
    FROM public.profiles WHERE id = u;

    SELECT coins INTO STRICT seller_balance
    FROM public.profiles WHERE id = m.seller_id;

    IF buyer_balance < m.price THEN
        RAISE EXCEPTION 'Solde de Zen insuffisant';
    END IF;

    IF seller_balance > 9007199254740991 - m.price THEN
        RAISE EXCEPTION 'Solde vendeur hors limite';
    END IF;

    UPDATE public.profiles
    SET coins = coins - m.price
    WHERE id = u;

    UPDATE public.profiles
    SET coins = coins + m.price
    WHERE id = m.seller_id;

    v_stamp := clock_timestamp();
    IF m.expires_at <= v_stamp THEN
        RAISE EXCEPTION 'Annonce expiree';
    END IF;

    UPDATE public.market_listings
    SET status = 'sold',
        buyer_id = u,
        resolved_at = v_stamp
    WHERE id = m.id
    RETURNING * INTO STRICT m;

    UPDATE public.user_cards
    SET user_id = u
    WHERE id = m.copy_id
      AND user_id = m.seller_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transfert incomplet';
    END IF;

    discovery_xp := zenkai_private.record_discovery(
        u,m.card_id
    );

    IF discovery_xp > 0 THEN
        PERFORM zenkai_private.award_xp(
            u,discovery_xp
        );
    END IF;

    IF buyer_balance = m.price THEN
        PERFORM zenkai_private.grant_secret(u,'zero');
    END IF;

    RETURN to_jsonb(m);
END;
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.run_market_bots()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 s zenkai_private.market_bot_settings%ROWTYPE;
 m public.market_listings%ROWTYPE;
 c public.cards%ROWTYPE;
 cp public.user_cards%ROWTYPE;
 candidate record;
 bot uuid;
 quote bigint;
 balance bigint;
 credited bigint;

 day_key date;
 stamp timestamptz;
 purchased integer := 0;
BEGIN
 SELECT * INTO STRICT s FROM zenkai_private.market_bot_settings WHERE singleton FOR UPDATE;
 IF NOT s.enabled THEN RETURN 0; END IF;
 stamp := clock_timestamp();
 day_key := (stamp AT TIME ZONE 'Europe/Paris')::date;

 DELETE FROM zenkai_private.market_bot_queue q WHERE NOT EXISTS (SELECT 1 FROM public.market_listings l JOIN public.market_card_prices p ON p.card_id=l.card_id AND p.form=l.card_form JOIN public.cards catalogue ON catalogue.id=l.card_id WHERE l.id=q.listing_id AND l.status='active' AND l.kind='fixed' AND l.expires_at > clock_timestamp() AND l.price > 0 AND catalogue.active AND lower(catalogue.id) NOT LIKE 'noel-%');
 INSERT INTO zenkai_private.market_bot_queue(listing_id,due_at)
 SELECT l.id,stamp + interval '0 seconds'
 FROM public.market_listings l JOIN public.market_card_prices p ON p.card_id=l.card_id AND p.form=l.card_form JOIN public.cards catalogue ON catalogue.id=l.card_id
 WHERE catalogue.active AND l.status='active' AND l.kind='fixed' AND l.expires_at > clock_timestamp() AND l.price > 0 AND lower(l.card_id) NOT LIKE 'noel-%'
 ON CONFLICT(listing_id) DO NOTHING;
 FOR candidate IN SELECT q.listing_id,l.seller_id FROM zenkai_private.market_bot_queue q JOIN public.market_listings l ON l.id=q.listing_id WHERE q.due_at<=stamp AND l.status='active' AND l.kind='fixed' AND l.expires_at > clock_timestamp() ORDER BY q.due_at,q.listing_id LOOP

  -- Same lock order as the human purchase: profile, listing, copy, catalogue.
  SELECT coins INTO balance FROM public.profiles WHERE id=candidate.seller_id FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN CONTINUE; END IF;
  SELECT * INTO m FROM public.market_listings WHERE id=candidate.listing_id FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN CONTINUE; END IF;
  IF m.status<>'active' OR m.kind<>'fixed' OR m.seller_id<>candidate.seller_id OR m.expires_at IS NULL OR m.expires_at <= clock_timestamp() THEN CONTINUE; END IF;
  SELECT * INTO cp FROM public.user_cards WHERE id=m.copy_id AND user_id=m.seller_id FOR UPDATE;
  IF NOT FOUND OR cp.card_id<>m.card_id THEN CONTINUE; END IF;
  SELECT * INTO c FROM public.cards WHERE id=m.card_id FOR SHARE;
  IF NOT FOUND OR NOT c.active OR lower(c.id) LIKE 'noel-%' THEN CONTINUE; END IF;
  IF zenkai_private.market_listing_card_form(c,cp) IS DISTINCT FROM m.card_form OR (CASE WHEN m.card_form IN ('exclusive','awakened') THEN 'transcendance'::public.card_rarity ELSE c.rarity END) IS DISTINCT FROM m.rarity THEN CONTINUE; END IF;
  SELECT p.current_price INTO quote FROM public.market_card_prices p WHERE p.card_id=m.card_id AND p.form=m.card_form FOR SHARE;
  IF NOT FOUND OR quote IS NULL OR m.price <= 0 THEN CONTINUE; END IF;
  SELECT id INTO bot FROM zenkai_private.market_bots WHERE m.rarity=ANY(rarities) AND id<>m.seller_id AND NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=market_bots.id) ORDER BY random() LIMIT 1;
  IF NOT FOUND THEN CONTINUE; END IF;
  stamp := clock_timestamp();
  day_key := (stamp AT TIME ZONE 'Europe/Paris')::date;
  IF m.expires_at <= stamp THEN CONTINUE; END IF;
  INSERT INTO zenkai_private.market_bot_purchases VALUES(m.id,bot,cp.id,m.seller_id,m.price,quote,stamp,day_key,to_jsonb(cp));
  credited := zenkai_private.allocate_reward_zen(m.seller_id,m.price,balance);
  UPDATE public.profiles SET coins=coins+credited WHERE id=m.seller_id;
  UPDATE public.market_listings SET status='sold',buyer_id=bot,resolved_at=stamp WHERE id=m.id;
  DELETE FROM public.user_cards WHERE id=cp.id AND user_id=m.seller_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Retrait incomplet'; END IF;
  DELETE FROM zenkai_private.market_bot_queue WHERE listing_id=m.id;

  purchased := purchased+1;
 END LOOP;
 RETURN purchased;
END;
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.notify_market_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
        IF NOT EXISTS (SELECT 1 FROM zenkai_private.market_bots WHERE id = NEW.buyer_id) THEN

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

    IF NEW.kind = 'fixed' AND NEW.status = 'cancelled'
       AND OLD.expires_at IS NOT NULL AND NEW.resolved_at >= OLD.expires_at THEN
        PERFORM zenkai_private.enqueue_notification(
            NEW.seller_id, 'unsold:' || NEW.id::text, 'marche',
            NEW.card_name || ' : vente expirée. Ta carte est de nouveau disponible.',
            '/market'
        );
    END IF;
    RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION zenkai_private.create_market_listing(uuid,bigint,uuid,integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_market_listing(uuid,bigint,uuid,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_market_listing(uuid,bigint,uuid,integer) TO authenticated;

CREATE FUNCTION zenkai_private.expire_fixed_market_listings()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
 item record;
 n integer := 0;
BEGIN
 IF NOT pg_try_advisory_xact_lock(6756,135) THEN RETURN 0; END IF;
 FOR item IN SELECT id,seller_id FROM public.market_listings
 WHERE kind='fixed' AND status='active' AND expires_at <= clock_timestamp()
 ORDER BY expires_at,id LIMIT 200
 LOOP
   PERFORM 1 FROM public.profiles WHERE id=item.seller_id FOR UPDATE SKIP LOCKED;
   IF NOT FOUND THEN CONTINUE; END IF;
   PERFORM 1 FROM public.market_listings WHERE id=item.id FOR UPDATE SKIP LOCKED;
   IF NOT FOUND THEN CONTINUE; END IF;
   UPDATE public.market_listings SET status='cancelled',resolved_at=clock_timestamp()
   WHERE id=item.id AND kind='fixed' AND status='active' AND expires_at <= clock_timestamp();
   IF FOUND THEN
     n := n+1;
   END IF;
 END LOOP;
 RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION zenkai_private.expire_fixed_market_listings() FROM PUBLIC, anon, authenticated;
SELECT cron.schedule('zenkai-expiration-ventes','* * * * *',
 'SELECT zenkai_private.expire_fixed_market_listings();');
COMMIT;
