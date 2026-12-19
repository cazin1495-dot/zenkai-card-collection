BEGIN;

CREATE OR REPLACE FUNCTION zenkai_private.queue_favorite_alerts(_user_id uuid, _listing_id uuid, _card_id text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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

    AND NOT EXISTS (
            SELECT 1
            FROM zenkai_private.notification_events e
            WHERE e.user_id = f.user_id
              AND e.event_key = 'favorite:' || m.id::text
        )

    ON CONFLICT (user_id,event_key)
    DO NOTHING;
END;
$function$
;

COMMIT;
