-- ZENKAI 219 : installation fermee. Tests annules, migration conservee.
-- Les cartes restent inactives avant publication des assets.
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '90s';
SET LOCAL search_path = public, pg_catalog;
LOCK TABLE public.cards IN SHARE ROW EXCLUSIVE MODE;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.cards) <> 7348 OR EXISTS(SELECT 1 FROM public.cards WHERE lower(id) LIKE 'plage-%') OR (SELECT count(*) FROM zenkai_private.christmas_offers)<>24 THEN RAISE EXCEPTION 'Catalogue de depart divergent'; END IF;
END $$;
CREATE TEMP TABLE plage_baseline ON COMMIT DROP AS SELECT * FROM public.cards;
CREATE TEMP TABLE plage_noel_baseline ON COMMIT DROP AS SELECT * FROM zenkai_private.christmas_offers;

DO $$ BEGIN IF md5(pg_get_functiondef('zenkai_private.market_listing_card_form(cards,user_cards)'::regprocedure)) IS DISTINCT FROM 'a4bb17ba98b4d216de0e62c15710520a' THEN RAISE EXCEPTION 'Fonction divergente: %', 'zenkai_private.market_listing_card_form(cards,user_cards)'; END IF; END $$;

DO $$ BEGIN IF md5(pg_get_functiondef('zenkai_private.protect_event_ownership()'::regprocedure)) IS DISTINCT FROM '13d718d755570af18c11ef03012f9d38' THEN RAISE EXCEPTION 'Fonction divergente: %', 'zenkai_private.protect_event_ownership()'; END IF; END $$;

DO $$ BEGIN IF md5(pg_get_functiondef('zenkai_private.recycle_candidates(uuid)'::regprocedure)) IS DISTINCT FROM '55fd4087aaf218c85e357578d263fbeb' THEN RAISE EXCEPTION 'Fonction divergente: %', 'zenkai_private.recycle_candidates(uuid)'; END IF; END $$;

DO $$ BEGIN IF md5(pg_get_functiondef('zenkai_private.renaissance_classification_v4(text,text,boolean,integer,boolean,boolean,boolean)'::regprocedure)) IS DISTINCT FROM '67e5a48af0538b20bad812d1f6d2e6e1' THEN RAISE EXCEPTION 'Fonction divergente: %', 'zenkai_private.renaissance_classification_v4(text,text,boolean,integer,boolean,boolean,boolean)'; END IF; END $$;

DO $$ BEGIN IF md5(pg_get_functiondef('zenkai_private.trade_copy_allowed(user_cards,cards)'::regprocedure)) IS DISTINCT FROM '5681e1194f04b60fc70677ab050d019d' THEN RAISE EXCEPTION 'Fonction divergente: %', 'zenkai_private.trade_copy_allowed(user_cards,cards)'; END IF; END $$;

DO $$ BEGIN IF md5(pg_get_functiondef('zenkai_private.album_progress(uuid,text)'::regprocedure)) IS DISTINCT FROM '3256670e4bd55abf34e5f42f6eba0a36' THEN RAISE EXCEPTION 'Fonction divergente: %', 'zenkai_private.album_progress(uuid,text)'; END IF; END $$;

DO $$ BEGIN IF md5(pg_get_functiondef('public.event_shop_buy_card(text,bigint,uuid)'::regprocedure)) IS DISTINCT FROM '7cce831e60ddb5f207b41acfaded11cf' THEN RAISE EXCEPTION 'Fonction divergente: %', 'public.event_shop_buy_card(text,bigint,uuid)'; END IF; END $$;

DO $$ BEGIN IF md5(pg_get_functiondef('public.event_shop_state()'::regprocedure)) IS DISTINCT FROM '23655d1741764c31286bc972267ac087' THEN RAISE EXCEPTION 'Fonction divergente: %', 'public.event_shop_state()'; END IF; END $$;

DO $$ BEGIN IF md5(pg_get_functiondef('zenkai_private.renaissance_plan_v5()'::regprocedure)) IS DISTINCT FROM 'f9aa65cccc525a2d0abdf3fbc5bf144c' THEN RAISE EXCEPTION 'Fonction divergente: %', 'zenkai_private.renaissance_plan_v5()'; END IF; END $$;

DO $$ BEGIN IF md5(pg_get_functiondef('public.create_market_auction(uuid,bigint,integer,bigint,uuid)'::regprocedure)) IS DISTINCT FROM '033ed61594d399b1914db7d7da27629c' THEN RAISE EXCEPTION 'Fonction divergente: %', 'public.create_market_auction(uuid,bigint,integer,bigint,uuid)'; END IF; END $$;

CREATE OR REPLACE FUNCTION zenkai_private.market_listing_card_form(_card cards, _copy user_cards)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
    SELECT CASE
        WHEN _card.id IS DISTINCT FROM _copy.card_id OR NOT _card.active OR (lower(_card.id) LIKE 'noel-%' OR lower(_card.id) LIKE 'plage-%' OR _card.id = 'event-bonne-annee-2027') OR _card.rarity = 'secrete' THEN NULL
        WHEN _card.rarity = 'duo' AND _copy.transcended THEN NULL
        WHEN _card.rarity = 'transcendance' OR _card.is_transcendance OR _card.is_custom_transcendance THEN 'exclusive'
        WHEN _copy.transcended THEN 'awakened'
        ELSE 'base'
    END;
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.protect_event_ownership()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
    IF (lower(OLD.card_id) LIKE 'noel-%' OR lower(OLD.card_id) LIKE 'plage-%' OR OLD.card_id = 'event-bonne-annee-2027') THEN
        IF NEW.user_id IS DISTINCT FROM OLD.user_id
            OR NEW.card_id IS DISTINCT FROM OLD.card_id
            OR NEW.id IS DISTINCT FROM OLD.id
        THEN
            RAISE EXCEPTION
                'Carte evenementielle non transferable';
        END IF;
    ELSIF (lower(NEW.card_id) LIKE 'noel-%' OR lower(NEW.card_id) LIKE 'plage-%' OR NEW.card_id = 'event-bonne-annee-2027') THEN
        RAISE EXCEPTION
            'Conversion evenementielle interdite';
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.recycle_candidates(_user_id uuid)
 RETURNS TABLE(copy_id uuid, card_id text, rarity card_rarity, base_value integer, obtained_at timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
            WITH eligible_cards AS MATERIALIZED (
                SELECT c.id, c.rarity,
                    zenkai_private.card_recycle_value(c.rarity,c.name,c.popularity) AS base_value
                FROM public.cards c
                WHERE c.active AND lower(c.id) NOT LIKE 'noel-%' AND lower(c.id) NOT LIKE 'plage-%' AND c.id <> 'event-bonne-annee-2027'
                  AND c.rarity NOT IN ('duo','transcendance','secrete')
                  AND NOT c.is_transcendance AND NOT c.is_custom_transcendance
            ), ranked AS (
                SELECT uc.id AS copy_id, uc.card_id, c.rarity, c.base_value,
                    uc.obtained_at,
                    row_number() OVER (PARTITION BY uc.card_id ORDER BY uc.obtained_at,uc.id) AS position
                FROM public.user_cards uc
                JOIN eligible_cards c ON c.id = uc.card_id
                WHERE uc.user_id = _user_id AND NOT uc.transcended
                  AND NOT EXISTS (
                      SELECT 1 FROM public.market_listings m
                      WHERE m.copy_id = uc.id AND m.status = 'active'
                  )
            )
            SELECT r.copy_id,r.card_id,r.rarity,r.base_value,r.obtained_at
            FROM ranked r WHERE r.position > 1;
        $function$;

CREATE OR REPLACE FUNCTION zenkai_private.renaissance_classification_v4(_id text, _rarity text, _active boolean, _packs integer, _exclusive boolean, _custom boolean, _awakened boolean)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 SELECT CASE
    WHEN _id IS NULL OR _rarity IS NULL THEN 'invalid'
    WHEN (lower(_id) LIKE 'noel-%' OR lower(_id) LIKE 'plage-%' OR _id = 'event-bonne-annee-2027') THEN 'event'
    WHEN _rarity = 'secrete' THEN 'secret'
    WHEN _rarity NOT IN ('commune','non_commune','rare','epique','legendaire','mythique','duo','transcendance') THEN 'unknown'
    WHEN _active IS NOT TRUE THEN 'inactive'
    WHEN _exclusive IS NULL OR _custom IS NULL OR _awakened IS NULL THEN 'invalid'
    WHEN _rarity = 'transcendance' OR _exclusive OR _custom THEN 'exclusive'
    WHEN _rarity = 'duo' THEN 'duo'
    WHEN _awakened THEN 'awakened'
    WHEN coalesce(_packs,0) <= 0 THEN 'outside_packs'
    ELSE 'classic' END;
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.trade_copy_allowed(_copy user_cards, _card cards)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
    SELECT _card.active AND lower(_card.id) NOT LIKE 'noel-%' AND lower(_card.id) NOT LIKE 'plage-%' AND _card.id <> 'event-bonne-annee-2027' AND _card.rarity <> 'secrete' AND NOT zenkai_private.market_copy_locked(_copy.id);
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.album_progress(_user_id uuid, _series text DEFAULT NULL::text)
 RETURNS TABLE(series text, total_cards integer, owned_cards integer, claimed boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
    WITH owned AS (
        SELECT DISTINCT uc.card_id
        FROM public.user_cards uc
        WHERE uc.user_id = _user_id
    ),
    totals AS (
        SELECT
            btrim(c.series) AS album,
            count(*)::integer AS total_cards,
            count(o.card_id)::integer AS owned_cards
        FROM public.cards c
        LEFT JOIN owned o ON o.card_id = c.id
        WHERE c.active AND c.id <> 'event-bonne-annee-2027' AND lower(c.id) NOT LIKE 'plage-%'
          AND NULLIF(btrim(c.series), '') IS NOT NULL
          AND (
              _series IS NULL
              OR btrim(c.series) = _series
          )
        GROUP BY btrim(c.series)
    ),
    historical_claims AS (
        SELECT ac.series AS album
        FROM zenkai_private.album_claims ac
        WHERE ac.user_id = _user_id
    ),
    claims AS (
        SELECT h.album
        FROM historical_claims h

        UNION

        SELECT CASE h.album
            WHEN 'Naruto Shippuden' THEN 'Naruto'
            WHEN 'Boruto: Two Blue Vortex' THEN 'Boruto'
        END
        FROM historical_claims h
        WHERE h.album IN (
            'Naruto Shippuden',
            'Boruto: Two Blue Vortex'
        )
    )
    SELECT
        COALESCE(t.album, a.album),
        COALESCE(t.total_cards, 0),
        COALESCE(t.owned_cards, 0),
        a.album IS NOT NULL
    FROM totals t
    FULL JOIN claims a ON a.album = t.album
    WHERE _series IS NULL
       OR COALESCE(t.album, a.album) = _series;
$function$;

-- Vues existantes: conserver les colonnes, droits et toutes les autres expressions.
DO $$ DECLARE n text; d text; needle text := $s$lower(c.id) !~~ 'noel-%'::text$s$; BEGIN
 FOREACH n IN ARRAY ARRAY['market_reference_candidates','market_ownership'] LOOP
  d := pg_get_viewdef(('zenkai_private.'||n)::regclass,false);
  IF (length(d)-length(replace(d,needle,'')))/length(needle) <> 1 THEN RAISE EXCEPTION 'Vue divergente: %', n; END IF;
  EXECUTE format('CREATE OR REPLACE VIEW zenkai_private.%I AS %s',n,replace(d,needle,needle||$s$ AND lower(c.id) !~~ 'plage-%'::text$s$));
 END LOOP;
END $$;
ALTER TABLE public.cards ADD CONSTRAINT cards_plage_protection CHECK (lower(id) NOT LIKE 'plage-%' OR (id ~ '^plage-00[1-8]$' AND rarity='mythique' AND cardinality(draw_packs)=0 AND pack_ids IS NOT NULL AND cardinality(pack_ids)=0 AND NOT is_transcendance AND NOT is_custom_transcendance));
ALTER TABLE public.user_cards ADD CONSTRAINT user_cards_plage_original CHECK (lower(card_id) NOT LIKE 'plage-%' OR (transcended IS FALSE AND awaken_attempted IS FALSE));
CREATE UNIQUE INDEX user_cards_plage_unique ON public.user_cards(user_id,card_id) WHERE lower(card_id) LIKE 'plage-%';
CREATE TABLE zenkai_private.beach_shop_settings (singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), enabled boolean NOT NULL DEFAULT false, opens_at timestamptz, closes_at timestamptz, CHECK(NOT enabled OR (opens_at IS NOT NULL AND closes_at IS NOT NULL)), CHECK(opens_at IS NULL OR closes_at IS NULL OR closes_at>opens_at));
INSERT INTO zenkai_private.beach_shop_settings(singleton,enabled) VALUES(true,false);
CREATE TABLE zenkai_private.beach_offers (card_id text PRIMARY KEY REFERENCES public.cards(id) CHECK(card_id ~ '^plage-00[1-8]$'),price_zen bigint NOT NULL CHECK(price_zen BETWEEN 1 AND 9007199254740991),on_sale boolean NOT NULL DEFAULT true,sale_starts_at timestamptz,sale_ends_at timestamptz,CHECK(sale_starts_at IS NULL OR sale_ends_at IS NULL OR sale_ends_at>sale_starts_at));
CREATE TABLE zenkai_private.beach_purchases (user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,card_id text NOT NULL REFERENCES zenkai_private.beach_offers(card_id),request_id uuid NOT NULL,copy_id uuid NOT NULL UNIQUE,price_paid bigint NOT NULL CHECK(price_paid>0),purchased_at timestamptz NOT NULL,PRIMARY KEY(user_id,card_id),UNIQUE(user_id,request_id));
ALTER TABLE zenkai_private.beach_shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE zenkai_private.beach_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE zenkai_private.beach_purchases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON zenkai_private.beach_shop_settings,zenkai_private.beach_offers,zenkai_private.beach_purchases FROM PUBLIC,anon,authenticated;

INSERT INTO public.cards(id,name,title,rarity,description,sort_order,category,series,role,image_url,pack_ids,draw_packs,metadata) VALUES('plage-001','Portgas D. Ace','One Piece · PLAGE-001','mythique','Portgas D. Ace dans une édition exclusive Plage de Zenkai.',120001,'shonen','One Piece','protagoniste','/plage-ace.webp',ARRAY[]::text[],ARRAY[]::text[],'{"source": {"id": "plage-001", "name": "Portgas D. Ace", "title": "One Piece · PLAGE-001", "series": "One Piece", "description": "Portgas D. Ace dans une édition exclusive Plage de Zenkai.", "rarity": "mythique", "category": "shonen", "role": "protagoniste", "sort_order": 120001, "pack_ids": [], "image_url": "/plage-ace.webp"}, "eligibility": {"id": "plage-001", "packs": [], "drawable": false, "transcendance": false}}'::jsonb);
INSERT INTO zenkai_private.beach_offers(card_id,price_zen) VALUES('plage-001',7500);

INSERT INTO public.cards(id,name,title,rarity,description,sort_order,category,series,role,image_url,pack_ids,draw_packs,metadata) VALUES('plage-002','Benimaru Shinmon','Fire Force · PLAGE-002','mythique','Benimaru Shinmon dans une édition exclusive Plage de Zenkai.',120002,'shonen','Fire Force','protagoniste','/plage-benimaru.webp',ARRAY[]::text[],ARRAY[]::text[],'{"source": {"id": "plage-002", "name": "Benimaru Shinmon", "title": "Fire Force · PLAGE-002", "series": "Fire Force", "description": "Benimaru Shinmon dans une édition exclusive Plage de Zenkai.", "rarity": "mythique", "category": "shonen", "role": "protagoniste", "sort_order": 120002, "pack_ids": [], "image_url": "/plage-benimaru.webp"}, "eligibility": {"id": "plage-002", "packs": [], "drawable": false, "transcendance": false}}'::jsonb);
INSERT INTO zenkai_private.beach_offers(card_id,price_zen) VALUES('plage-002',5000);

INSERT INTO public.cards(id,name,title,rarity,description,sort_order,category,series,role,image_url,pack_ids,draw_packs,metadata) VALUES('plage-003','Levi Ackerman','L''Attaque des Titans · PLAGE-003','mythique','Levi Ackerman dans une édition exclusive Plage de Zenkai.',120003,'shonen','L''Attaque des Titans','protagoniste','/plage-levi.webp',ARRAY[]::text[],ARRAY[]::text[],'{"source": {"id": "plage-003", "name": "Levi Ackerman", "title": "L''Attaque des Titans · PLAGE-003", "series": "L''Attaque des Titans", "description": "Levi Ackerman dans une édition exclusive Plage de Zenkai.", "rarity": "mythique", "category": "shonen", "role": "protagoniste", "sort_order": 120003, "pack_ids": [], "image_url": "/plage-levi.webp"}, "eligibility": {"id": "plage-003", "packs": [], "drawable": false, "transcendance": false}}'::jsonb);
INSERT INTO zenkai_private.beach_offers(card_id,price_zen) VALUES('plage-003',7500);

INSERT INTO public.cards(id,name,title,rarity,description,sort_order,category,series,role,image_url,pack_ids,draw_packs,metadata) VALUES('plage-004','Enjin','Gachiakuta · PLAGE-004','mythique','Enjin dans une édition exclusive Plage de Zenkai.',120004,'shonen','Gachiakuta','protagoniste','/plage-enjin.webp',ARRAY[]::text[],ARRAY[]::text[],'{"source": {"id": "plage-004", "name": "Enjin", "title": "Gachiakuta · PLAGE-004", "series": "Gachiakuta", "description": "Enjin dans une édition exclusive Plage de Zenkai.", "rarity": "mythique", "category": "shonen", "role": "protagoniste", "sort_order": 120004, "pack_ids": [], "image_url": "/plage-enjin.webp"}, "eligibility": {"id": "plage-004", "packs": [], "drawable": false, "transcendance": false}}'::jsonb);
INSERT INTO zenkai_private.beach_offers(card_id,price_zen) VALUES('plage-004',5000);

INSERT INTO public.cards(id,name,title,rarity,description,sort_order,category,series,role,image_url,pack_ids,draw_packs,metadata) VALUES('plage-005','C-18','Dragon Ball · PLAGE-005','mythique','C-18 dans une édition exclusive Plage de Zenkai.',120005,'shonen','Dragon Ball','protagoniste','/plage-c18.webp',ARRAY[]::text[],ARRAY[]::text[],'{"source": {"id": "plage-005", "name": "C-18", "title": "Dragon Ball · PLAGE-005", "series": "Dragon Ball", "description": "C-18 dans une édition exclusive Plage de Zenkai.", "rarity": "mythique", "category": "shonen", "role": "protagoniste", "sort_order": 120005, "pack_ids": [], "image_url": "/plage-c18.webp"}, "eligibility": {"id": "plage-005", "packs": [], "drawable": false, "transcendance": false}}'::jsonb);
INSERT INTO zenkai_private.beach_offers(card_id,price_zen) VALUES('plage-005',6500);

INSERT INTO public.cards(id,name,title,rarity,description,sort_order,category,series,role,image_url,pack_ids,draw_packs,metadata) VALUES('plage-006','Erza Scarlet','Fairy Tail · PLAGE-006','mythique','Erza Scarlet dans une édition exclusive Plage de Zenkai.',120006,'shonen','Fairy Tail','protagoniste','/plage-erza.webp',ARRAY[]::text[],ARRAY[]::text[],'{"source": {"id": "plage-006", "name": "Erza Scarlet", "title": "Fairy Tail · PLAGE-006", "series": "Fairy Tail", "description": "Erza Scarlet dans une édition exclusive Plage de Zenkai.", "rarity": "mythique", "category": "shonen", "role": "protagoniste", "sort_order": 120006, "pack_ids": [], "image_url": "/plage-erza.webp"}, "eligibility": {"id": "plage-006", "packs": [], "drawable": false, "transcendance": false}}'::jsonb);
INSERT INTO zenkai_private.beach_offers(card_id,price_zen) VALUES('plage-006',6500);

INSERT INTO public.cards(id,name,title,rarity,description,sort_order,category,series,role,image_url,pack_ids,draw_packs,metadata) VALUES('plage-007','Mitsuri Kanroji','Demon Slayer · PLAGE-007','mythique','Mitsuri Kanroji dans une édition exclusive Plage de Zenkai.',120007,'shonen','Demon Slayer','protagoniste','/plage-mitsuri.webp',ARRAY[]::text[],ARRAY[]::text[],'{"source": {"id": "plage-007", "name": "Mitsuri Kanroji", "title": "Demon Slayer · PLAGE-007", "series": "Demon Slayer", "description": "Mitsuri Kanroji dans une édition exclusive Plage de Zenkai.", "rarity": "mythique", "category": "shonen", "role": "protagoniste", "sort_order": 120007, "pack_ids": [], "image_url": "/plage-mitsuri.webp"}, "eligibility": {"id": "plage-007", "packs": [], "drawable": false, "transcendance": false}}'::jsonb);
INSERT INTO zenkai_private.beach_offers(card_id,price_zen) VALUES('plage-007',6000);

INSERT INTO public.cards(id,name,title,rarity,description,sort_order,category,series,role,image_url,pack_ids,draw_packs,metadata) VALUES('plage-008','Tsunade','Naruto · PLAGE-008','mythique','Tsunade dans une édition exclusive Plage de Zenkai.',120008,'shonen','Naruto','protagoniste','/plage-tsunade.webp',ARRAY[]::text[],ARRAY[]::text[],'{"source": {"id": "plage-008", "name": "Tsunade", "title": "Naruto · PLAGE-008", "series": "Naruto", "description": "Tsunade dans une édition exclusive Plage de Zenkai.", "rarity": "mythique", "category": "shonen", "role": "protagoniste", "sort_order": 120008, "pack_ids": [], "image_url": "/plage-tsunade.webp"}, "eligibility": {"id": "plage-008", "packs": [], "drawable": false, "transcendance": false}}'::jsonb);
INSERT INTO zenkai_private.beach_offers(card_id,price_zen) VALUES('plage-008',6500);

CREATE FUNCTION zenkai_private.beach_is_open(_settings zenkai_private.beach_shop_settings, _now timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
    SELECT coalesce(
        _settings.enabled
        AND _now >= _settings.opens_at
        AND _now < _settings.closes_at,
        false
    );
$function$;
CREATE FUNCTION public.beach_shop_state_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    settings zenkai_private.beach_shop_settings%ROWTYPE;
    v_now timestamptz := statement_timestamp();
    v_open boolean;
    v_balance bigint;
    v_offers jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    SELECT * INTO STRICT settings
    FROM zenkai_private.beach_shop_settings
    WHERE singleton;

    SELECT coins INTO STRICT v_balance
    FROM public.profiles WHERE id = u;

    v_open := zenkai_private.beach_is_open(
        settings,v_now
    );

    SELECT coalesce(
        jsonb_agg(
            jsonb_build_object(
                'card_id',o.card_id,
                'name',c.name,
                'rarity',c.rarity,
                'price_zen',o.price_zen,
                'on_sale',o.on_sale,
                'available',v_open AND o.on_sale AND c.active,
                'owned',EXISTS (
                    SELECT 1 FROM public.user_cards uc
                    WHERE uc.user_id = u
                      AND uc.card_id = o.card_id
                ),
                'already_purchased',EXISTS (
                    SELECT 1
                    FROM zenkai_private.beach_purchases cp
                    WHERE cp.user_id = u
                      AND cp.card_id = o.card_id
                ),
                'affordable',v_balance >= o.price_zen
            )
            ORDER BY o.card_id
        ),
        '[]'::jsonb
    )
    INTO v_offers
    FROM zenkai_private.beach_offers o
    JOIN public.cards c ON c.id = o.card_id WHERE (o.sale_starts_at IS NULL OR v_now >= o.sale_starts_at) AND (o.sale_ends_at IS NULL OR v_now < o.sale_ends_at);

    RETURN jsonb_build_object(
        'event','plage-2027',
        'enabled',settings.enabled,
        'open',v_open,
        'opens_at',settings.opens_at,
        'closes_at',settings.closes_at,
        'server_time',v_now,
        'coins',v_balance,
        'offers',v_offers
    );
END;
$function$;
CREATE FUNCTION public.beach_shop_buy_card_v1(_card_id text, _expected_price bigint, _request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    settings zenkai_private.beach_shop_settings%ROWTYPE;
    offer zenkai_private.beach_offers%ROWTYPE;
    receipt zenkai_private.opening_receipts%ROWTYPE;
    v_now timestamptz;
    v_copy uuid;
    v_xp bigint;
    v_balance bigint;
    v_payload jsonb;
    v_result jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _card_id IS NULL
       OR _card_id !~ '^plage-00[1-8]$'
       OR _request_id IS NULL
       OR _expected_price IS NULL
       OR _expected_price <= 0 THEN
        RAISE EXCEPTION 'Achat invalide'
            USING ERRCODE = '22023';
    END IF;

    v_payload := jsonb_build_object(
        'kind','beach_purchase',
        'card_id',_card_id,
        'expected_price',_expected_price
    );

    -- Verrou economique du joueur.
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    -- Protection contre les doubles debits.
    SELECT * INTO receipt
    FROM zenkai_private.opening_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM v_payload THEN
            RAISE EXCEPTION 'Identifiant deja utilise'
                USING ERRCODE = '22023';
        END IF;

        RETURN receipt.result;
    END IF;

    SELECT * INTO STRICT settings
    FROM zenkai_private.beach_shop_settings
    WHERE singleton
    FOR SHARE;

    SELECT * INTO offer
    FROM zenkai_private.beach_offers
    WHERE card_id = _card_id
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Carte de Plage introuvable';
    END IF;

    PERFORM 1
    FROM public.cards c
    WHERE c.id = _card_id
      AND c.active
      AND c.rarity = 'mythique'
      AND cardinality(c.draw_packs) = 0
      AND NOT c.is_transcendance
      AND NOT c.is_custom_transcendance
    FOR SHARE;

    IF NOT FOUND OR NOT offer.on_sale THEN
        RAISE EXCEPTION 'Carte indisponible';
    END IF;

    v_now := clock_timestamp(); IF (offer.sale_starts_at IS NOT NULL AND v_now < offer.sale_starts_at) OR (offer.sale_ends_at IS NOT NULL AND v_now >= offer.sale_ends_at) THEN RAISE EXCEPTION 'Carte indisponible'; END IF;

    IF NOT zenkai_private.beach_is_open(
        settings,v_now
    ) THEN
        RAISE EXCEPTION 'Boutique de Plage fermee';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.user_cards
        WHERE user_id = u AND card_id = _card_id
    ) OR EXISTS (
        SELECT 1 FROM zenkai_private.beach_purchases
        WHERE user_id = u AND card_id = _card_id
    ) THEN
        RAISE EXCEPTION 'Carte deja achetee ou possedee';
    END IF;

    IF offer.price_zen <> _expected_price THEN
        RAISE EXCEPTION 'Le prix a change';
    END IF;

    IF p.coins < offer.price_zen THEN
        RAISE EXCEPTION 'Solde de Zen insuffisant';
    END IF;

    -- Debit officiel.
    UPDATE public.profiles
    SET coins = coins - offer.price_zen
    WHERE id = u;

    -- Creation d'une copie normale, jamais transcendable.
    INSERT INTO public.user_cards (
        user_id,card_id,obtained_at,
        transcended,awaken_attempted
    )
    VALUES (
        u,_card_id,v_now,false,false
    )
    RETURNING id INTO STRICT v_copy;

    INSERT INTO zenkai_private.beach_purchases (
        user_id,card_id,request_id,copy_id,
        price_paid,purchased_at
    )
    VALUES (
        u,_card_id,_request_id,v_copy,
        offer.price_zen,v_now
    );

    -- XP de premiere decouverte.
    v_xp := zenkai_private.record_discovery(
        u,_card_id
    );

    IF v_xp > 0 THEN
        PERFORM zenkai_private.award_xp(u,v_xp);
    END IF;

    SELECT coins INTO STRICT v_balance
    FROM public.profiles WHERE id = u;

    v_result := jsonb_build_object(
        'request_id',_request_id,
        'card_id',_card_id,
        'user_card_id',v_copy,
        'zen_cost',offer.price_zen,
        'discovery_xp',v_xp,
        'new_discovery',v_xp > 0,
        'coins',v_balance,
        'purchased_at',v_now
    );

    INSERT INTO zenkai_private.opening_receipts (
        user_id,request_id,payload,result
    )
    VALUES (
        u,_request_id,v_payload,v_result
    );

    RETURN v_result;
END;
$function$;
REVOKE ALL ON FUNCTION zenkai_private.beach_is_open(zenkai_private.beach_shop_settings,timestamptz), public.beach_shop_state_v1(),public.beach_shop_buy_card_v1(text,bigint,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.beach_shop_state_v1(),public.beach_shop_buy_card_v1(text,bigint,uuid) TO authenticated;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.cards)<>7356 OR EXISTS(SELECT * FROM plage_baseline EXCEPT SELECT * FROM public.cards) OR EXISTS(SELECT * FROM plage_noel_baseline EXCEPT SELECT * FROM zenkai_private.christmas_offers) THEN RAISE EXCEPTION 'Catalogue historique divergent'; END IF;
 IF (SELECT sum(price_zen) FROM zenkai_private.beach_offers)<>50500 OR (SELECT count(*) FROM zenkai_private.beach_offers)<>8 THEN RAISE EXCEPTION 'Offres incorrectes'; END IF;
 IF EXISTS(SELECT 1 FROM zenkai_private.market_reference_candidates WHERE card_id LIKE 'plage-%') THEN RAISE EXCEPTION 'Bourse non protegee'; END IF;
 IF zenkai_private.renaissance_classification_v4('plage-001','mythique',true,0,false,false,false) <> 'event' THEN RAISE EXCEPTION 'Renaissance non protegee'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(ARRAY['zenkai','shonen','seinen','shojo','sport','protagoniste','antagoniste','duo']) p(pack) CROSS JOIN LATERAL unnest(zenkai_private.pack_candidates(p.pack,'mythique',ARRAY[]::text[])) x(id) WHERE x.id LIKE 'plage-%') THEN RAISE EXCEPTION 'Tirage non protege'; END IF;
 IF has_function_privilege('anon','public.beach_shop_buy_card_v1(text,bigint,uuid)','EXECUTE') OR NOT has_function_privilege('authenticated','public.beach_shop_buy_card_v1(text,bigint,uuid)','EXECUTE') THEN RAISE EXCEPTION 'Droits RPC incorrects'; END IF;
END $$;
-- Test achat sur compte synthetique uniquement, dans la transaction annulee.
DO $plage_test$ DECLARE
 u uuid; r jsonb; r2 jsonb; req uuid:=gen_random_uuid(); balance bigint;
 test_ok boolean:=false;
BEGIN
 IF EXISTS(SELECT 1 FROM auth.users WHERE id='00000000-0000-4000-8000-000000000219') OR EXISTS(SELECT 1 FROM public.profiles WHERE id='00000000-0000-4000-8000-000000000219') THEN RAISE EXCEPTION 'Identite de test deja utilisee'; END IF;
 BEGIN
INSERT INTO auth.users(id,email) VALUES('00000000-0000-4000-8000-000000000219','plage-test-219@example.invalid');
UPDATE public.profiles SET coins=50500 WHERE id='00000000-0000-4000-8000-000000000219';
PERFORM set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000219',true);
PERFORM set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000219","role":"authenticated"}',true);
 u:=auth.uid();
 IF u IS DISTINCT FROM '00000000-0000-4000-8000-000000000219'::uuid OR (SELECT coins FROM public.profiles WHERE id=u) IS DISTINCT FROM 50500::bigint THEN RAISE EXCEPTION 'Profil test absent'; END IF;
 IF public.beach_shop_state_v1()->>'open' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'Boutique ouverte prematurement'; END IF;
 BEGIN PERFORM public.beach_shop_buy_card_v1('plage-001',7500,req); RAISE EXCEPTION 'TEST: achat ferme accepte'; EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Boutique de Plage fermee' THEN RAISE; END IF; END;
 UPDATE zenkai_private.beach_shop_settings SET enabled=true,opens_at=clock_timestamp()-interval '1 minute',closes_at=clock_timestamp()+interval '1 hour' WHERE singleton;
 BEGIN PERFORM public.beach_shop_buy_card_v1('plage-001',1,req); RAISE EXCEPTION 'TEST: faux prix accepte'; EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Le prix a change' THEN RAISE; END IF; END;
 r:=public.beach_shop_buy_card_v1('plage-001',7500,req);
 SELECT coins INTO balance FROM public.profiles WHERE id=u;
 r2:=public.beach_shop_buy_card_v1('plage-001',7500,req);
 IF r IS DISTINCT FROM r2 OR (r->>'discovery_xp')::integer IS DISTINCT FROM 800 OR (r->>'zen_cost')::integer IS DISTINCT FROM 7500 OR (SELECT coins FROM public.profiles WHERE id=u) IS DISTINCT FROM balance OR (SELECT count(*) FROM public.user_cards WHERE user_id=u AND card_id='plage-001')<>1 THEN RAISE EXCEPTION 'Achat ou idempotence incorrecte'; END IF;
 BEGIN PERFORM public.beach_shop_buy_card_v1('plage-001',7500,gen_random_uuid()); RAISE EXCEPTION 'TEST: double achat accepte'; EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Carte deja achetee ou possedee' THEN RAISE; END IF; END;
 IF EXISTS(SELECT 1 FROM zenkai_private.market_ownership WHERE card_id='plage-001') OR NOT EXISTS(SELECT 1 FROM zenkai_private.renaissance_plan_v5() WHERE card_id='plage-001' AND category='event' AND unit_value=0) THEN RAISE EXCEPTION 'Protection possession incorrecte'; END IF;
 IF EXISTS(SELECT 1 FROM public.user_cards uc JOIN public.cards c ON c.id=uc.card_id WHERE uc.user_id=u AND uc.card_id='plage-001' AND (zenkai_private.trade_copy_allowed(uc,c) IS DISTINCT FROM false OR zenkai_private.market_listing_card_form(c,uc) IS NOT NULL)) THEN RAISE EXCEPTION 'Protection marche ou echange incorrecte'; END IF;
 IF (SELECT total_cards FROM zenkai_private.album_progress(u,'One Piece')) IS DISTINCT FROM (SELECT count(*)::integer FROM plage_baseline WHERE active AND btrim(series)='One Piece' AND id<>'event-bonne-annee-2027') THEN RAISE EXCEPTION 'Album historique modifie'; END IF;
 UPDATE public.profiles SET coins=0 WHERE id=u;
 BEGIN PERFORM public.beach_shop_buy_card_v1('plage-002',5000,gen_random_uuid()); RAISE EXCEPTION 'TEST: solde insuffisant accepte'; EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Solde de Zen insuffisant' THEN RAISE; END IF; END;
 BEGIN UPDATE public.user_cards SET transcended=true WHERE user_id=u AND card_id='plage-001'; RAISE EXCEPTION 'TEST: transformation acceptee'; EXCEPTION WHEN check_violation THEN NULL; END;
 test_ok:=true;
 RAISE SQLSTATE 'ZP219' USING MESSAGE='ANNULATION VOLONTAIRE DES TESTS PLAGE 219';
 EXCEPTION WHEN SQLSTATE 'ZP219' THEN
   IF NOT test_ok OR SQLERRM <> 'ANNULATION VOLONTAIRE DES TESTS PLAGE 219' THEN RAISE; END IF;
 END;
 IF NOT test_ok THEN RAISE EXCEPTION 'Tests non valides'; END IF;
 IF EXISTS(SELECT 1 FROM auth.users WHERE id='00000000-0000-4000-8000-000000000219') OR EXISTS(SELECT 1 FROM public.profiles WHERE id='00000000-0000-4000-8000-000000000219') OR EXISTS(SELECT 1 FROM zenkai_private.beach_purchases) OR EXISTS(SELECT 1 FROM public.user_cards WHERE lower(card_id) LIKE 'plage-%') THEN RAISE EXCEPTION 'Annulation des tests incomplete'; END IF;
END $plage_test$;
-- Ne pas exposer les cartes avant publication des illustrations.
UPDATE public.cards SET active=false WHERE id LIKE 'plage-%';
DO $$ BEGIN
 IF (SELECT count(*) FROM public.cards)<>7356 OR (SELECT count(*) FROM public.cards WHERE id LIKE 'plage-%' AND NOT active)<>8 OR EXISTS(SELECT * FROM plage_baseline EXCEPT SELECT * FROM public.cards) OR EXISTS(SELECT * FROM plage_noel_baseline EXCEPT SELECT * FROM zenkai_private.christmas_offers) THEN RAISE EXCEPTION 'Validation finale catalogue incorrecte'; END IF;
 IF (SELECT count(*) FROM zenkai_private.beach_shop_settings WHERE singleton AND NOT enabled AND opens_at IS NULL AND closes_at IS NULL)<>1 OR (SELECT count(*) FROM zenkai_private.beach_offers)<>8 OR (SELECT sum(price_zen) FROM zenkai_private.beach_offers)<>50500 OR EXISTS(SELECT 1 FROM zenkai_private.beach_purchases) THEN RAISE EXCEPTION 'Validation finale boutique incorrecte'; END IF;
 IF md5(pg_get_functiondef('public.event_shop_buy_card(text,bigint,uuid)'::regprocedure)) IS DISTINCT FROM '7cce831e60ddb5f207b41acfaded11cf' OR md5(pg_get_functiondef('public.event_shop_state()'::regprocedure)) IS DISTINCT FROM '23655d1741764c31286bc972267ac087' THEN RAISE EXCEPTION 'RPC Noel modifiee'; END IF;
END $$;
SET CONSTRAINTS ALL IMMEDIATE;
COMMIT;
SELECT 'INSTALLATION PLAGE 219 FERMEE OK' AS statut,
 (SELECT count(*) FROM public.cards) AS catalogue,
 (SELECT count(*) FROM public.cards WHERE id LIKE 'plage-%') AS plage,
 (SELECT count(*) FROM public.cards WHERE id LIKE 'plage-%' AND active) AS plage_actives,
 (SELECT count(*) FROM zenkai_private.christmas_offers) AS offres_noel,
 (SELECT count(*) FROM zenkai_private.beach_offers) AS offres_plage,
 (SELECT sum(price_zen) FROM zenkai_private.beach_offers) AS prix_total,
 (SELECT enabled FROM zenkai_private.beach_shop_settings WHERE singleton) AS achats_actifs,
 (SELECT count(*) FROM zenkai_private.beach_purchases) AS achats,
 (SELECT count(*) FROM public.user_cards WHERE card_id LIKE 'plage-%') AS exemplaires,
 to_regprocedure('public.beach_shop_state_v1()') IS NOT NULL AND to_regprocedure('public.beach_shop_buy_card_v1(text,bigint,uuid)') IS NOT NULL AS rpc_installees;
