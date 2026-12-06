BEGIN;

DO $$
BEGIN
    IF to_regprocedure('public.booster_shop_state()') IS NULL THEN
        RAISE EXCEPTION 'Script 016 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

-- Propositions et historique des echanges.
CREATE TABLE public.trade_offers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id uuid NOT NULL,
    sender_id uuid NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    receiver_id uuid NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    offered_copy_ids uuid[] NOT NULL,
    requested_copy_ids uuid[] NOT NULL,
    offered_coins bigint NOT NULL CHECK (offered_coins >= 0),
    requested_coins bigint NOT NULL CHECK (requested_coins >= 0),
    offered_cards jsonb NOT NULL,
    requested_cards jsonb NOT NULL,
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending','accepted','declined','cancelled'
        )),
    created_at timestamptz NOT NULL DEFAULT now(),
    resolved_at timestamptz,
    CHECK (sender_id <> receiver_id),
    CHECK (
        (status = 'pending' AND resolved_at IS NULL)
        OR
        (status <> 'pending' AND resolved_at IS NOT NULL)
    ),
    UNIQUE (sender_id,request_id)
);

CREATE INDEX trade_offers_sender_idx
ON public.trade_offers(sender_id,created_at DESC);

CREATE INDEX trade_offers_receiver_idx
ON public.trade_offers(receiver_id,created_at DESC);

ALTER TABLE public.trade_offers ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.trade_offers
FROM PUBLIC, anon, authenticated;

-- Verrouiller les deux profils dans un ordre fixe.
CREATE FUNCTION zenkai_private.lock_trade_players(
    _a uuid,
    _b uuid
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF _a IS NULL OR _b IS NULL OR _a = _b THEN
        RAISE EXCEPTION 'Joueurs invalides'
            USING ERRCODE = '22023';
    END IF;

    PERFORM 1
    FROM public.profiles
    WHERE id IN (_a,_b)
    ORDER BY id
    FOR UPDATE;

    IF (
        SELECT count(*) FROM public.profiles
        WHERE id IN (_a,_b)
    ) <> 2 THEN
        RAISE EXCEPTION 'Profil introuvable';
    END IF;
END;
$$;

-- Verifier et verrouiller la relation d'amitie.
CREATE FUNCTION zenkai_private.assert_trade_friendship(
    _a uuid,
    _b uuid
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    PERFORM 1
    FROM public.friendships f
    WHERE f.status = 'accepted'
      AND (
          (f.requester_id = _a AND f.addressee_id = _b)
          OR
          (f.requester_id = _b AND f.addressee_id = _a)
      )
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Amitie non valide';
    END IF;
END;
$$;

-- Politique officielle des cartes echangeables.
CREATE FUNCTION zenkai_private.trade_copy_allowed(
    _copy public.user_cards,
    _card public.cards
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT
        _card.active
        AND lower(_card.id) NOT LIKE 'noel-%'
        AND _card.rarity <> 'transcendance'
        AND NOT _card.is_transcendance
        AND NOT _card.is_custom_transcendance
        AND NOT _copy.transcended;
$$;

-- Verification des cartes et photographie de l'offre.
CREATE FUNCTION zenkai_private.trade_snapshot(
    _owner uuid,
    _ids uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_count bigint;
    v_cards jsonb;
BEGIN
    IF _ids IS NULL
       OR cardinality(_ids) > 100
       OR (
           cardinality(_ids) > 0
           AND array_ndims(_ids) IS DISTINCT FROM 1
       )
       OR array_position(_ids,NULL) IS NOT NULL
       OR (
           SELECT count(DISTINCT id)
           FROM unnest(_ids) t(id)
       ) <> cardinality(_ids) THEN
        RAISE EXCEPTION 'Selection de cartes invalide'
            USING ERRCODE = '22023';
    END IF;

    SELECT
        count(*),
        coalesce(
            jsonb_agg(
                jsonb_build_object(
                    'id',uc.id,
                    'card_id',uc.card_id,
                    'name',c.name,
                    'rarity',c.rarity
                )
                ORDER BY uc.id
            ),
            '[]'::jsonb
        )
    INTO v_count,v_cards
    FROM public.user_cards uc
    JOIN public.cards c ON c.id = uc.card_id
    WHERE uc.user_id = _owner
      AND uc.id = ANY(_ids)
      AND zenkai_private.trade_copy_allowed(uc,c);

    IF v_count <> cardinality(_ids) THEN
        RAISE EXCEPTION 'Carte non echangeable ou indisponible';
    END IF;

    RETURN v_cards;
END;
$$;

-- Consulter les cartes echangeables d'un ami.
CREATE FUNCTION public.list_friend_user_cards(
    _friend_id uuid,
    _after uuid DEFAULT NULL,
    _limit integer DEFAULT 500
)
RETURNS TABLE (
    id uuid,
    card_id text,
    transcended boolean,
    custom_transcendence boolean
)
LANGUAGE plpgsql
STABLE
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

    IF _limit IS NULL OR _limit NOT BETWEEN 1 AND 1000 THEN
        RAISE EXCEPTION 'Limite invalide'
            USING ERRCODE = '22023';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.friendships f
        WHERE f.status = 'accepted'
          AND (
              (f.requester_id = u
               AND f.addressee_id = _friend_id)
              OR
              (f.requester_id = _friend_id
               AND f.addressee_id = u)
          )
    ) THEN
        RAISE EXCEPTION 'Amitie non valide';
    END IF;

    RETURN QUERY
    SELECT
        uc.id,
        uc.card_id,
        uc.transcended,
        c.is_custom_transcendance
    FROM public.user_cards uc
    JOIN public.cards c ON c.id = uc.card_id
    WHERE uc.user_id = _friend_id
      AND (_after IS NULL OR uc.id > _after)
      AND zenkai_private.trade_copy_allowed(uc,c)
    ORDER BY uc.id
    LIMIT _limit;
END;
$$;

-- Envoyer une proposition sans transferer les biens.
CREATE FUNCTION public.create_trade_offer(
    _receiver_id uuid,
    _offered_copy_ids uuid[],
    _requested_copy_ids uuid[],
    _offered_coins bigint,
    _requested_coins bigint,
    _request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    o public.trade_offers%ROWTYPE;
    offered uuid[];
    requested uuid[];
    offered_snapshot jsonb;
    requested_snapshot jsonb;
    sender_balance bigint;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _request_id IS NULL
       OR _receiver_id IS NULL
       OR _receiver_id = u
       OR _offered_coins IS NULL
       OR _requested_coins IS NULL
       OR _offered_coins NOT BETWEEN 0 AND 9007199254740991
       OR _requested_coins NOT BETWEEN 0 AND 9007199254740991
       OR _offered_copy_ids IS NULL
       OR _requested_copy_ids IS NULL
       OR cardinality(_offered_copy_ids) > 100
       OR cardinality(_requested_copy_ids) > 100
       OR coalesce(array_ndims(_offered_copy_ids),1) <> 1
       OR coalesce(array_ndims(_requested_copy_ids),1) <> 1
       OR array_position(_offered_copy_ids,NULL) IS NOT NULL
       OR array_position(_requested_copy_ids,NULL) IS NOT NULL
       OR (
           cardinality(_offered_copy_ids)
           + cardinality(_requested_copy_ids) = 0
           AND _offered_coins = 0
           AND _requested_coins = 0
       ) THEN
        RAISE EXCEPTION 'Proposition invalide'
            USING ERRCODE = '22023';
    END IF;

    SELECT coalesce(
        array_agg(id ORDER BY id),'{}'::uuid[]
    )
    INTO offered
    FROM unnest(_offered_copy_ids) t(id);

    SELECT coalesce(
        array_agg(id ORDER BY id),'{}'::uuid[]
    )
    INTO requested
    FROM unnest(_requested_copy_ids) t(id);

    PERFORM zenkai_private.lock_trade_players(
        u,_receiver_id
    );

    SELECT * INTO o
    FROM public.trade_offers
    WHERE sender_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF o.receiver_id <> _receiver_id
           OR o.offered_copy_ids IS DISTINCT FROM offered
           OR o.requested_copy_ids IS DISTINCT FROM requested
           OR o.offered_coins <> _offered_coins
           OR o.requested_coins <> _requested_coins THEN
            RAISE EXCEPTION 'Identifiant deja utilise'
                USING ERRCODE = '22023';
        END IF;

        RETURN to_jsonb(o);
    END IF;

    PERFORM zenkai_private.assert_trade_friendship(
        u,_receiver_id
    );

    SELECT coins INTO STRICT sender_balance
    FROM public.profiles WHERE id = u;

    IF sender_balance < _offered_coins THEN
        RAISE EXCEPTION 'Solde de Zen insuffisant';
    END IF;

    offered_snapshot := zenkai_private.trade_snapshot(
        u,offered
    );

    requested_snapshot := zenkai_private.trade_snapshot(
        _receiver_id,requested
    );

    INSERT INTO public.trade_offers (
        request_id,sender_id,receiver_id,
        offered_copy_ids,requested_copy_ids,
        offered_coins,requested_coins,
        offered_cards,requested_cards
    )
    VALUES (
        _request_id,u,_receiver_id,
        offered,requested,
        _offered_coins,_requested_coins,
        offered_snapshot,requested_snapshot
    )
    RETURNING * INTO STRICT o;

    RETURN to_jsonb(o);
END;
$$;

-- Accepter une proposition.
CREATE FUNCTION public.accept_trade_offer(
    _offer_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    o public.trade_offers%ROWTYPE;
    sender_balance bigint;
    receiver_balance bigint;
    v_count bigint;
    item record;
    sender_xp bigint := 0;
    receiver_xp bigint := 0;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    SELECT * INTO o
    FROM public.trade_offers
    WHERE id = _offer_id
      AND receiver_id = u;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Proposition indisponible';
    END IF;

    -- Profils avant proposition, toujours dans le meme ordre.
    PERFORM zenkai_private.lock_trade_players(
        o.sender_id,o.receiver_id
    );

    SELECT * INTO STRICT o
    FROM public.trade_offers
    WHERE id = _offer_id
    FOR UPDATE;

    -- Une nouvelle tentative ne transfere rien.
    IF o.status = 'accepted' THEN
        RETURN to_jsonb(o);
    END IF;

    IF o.status <> 'pending' THEN
        RAISE EXCEPTION 'Proposition non disponible';
    END IF;

    PERFORM zenkai_private.assert_trade_friendship(
        o.sender_id,o.receiver_id
    );

    -- Verifier a nouveau les cartes au moment du transfert.
    PERFORM zenkai_private.trade_snapshot(
        o.sender_id,o.offered_copy_ids
    );

    PERFORM zenkai_private.trade_snapshot(
        o.receiver_id,o.requested_copy_ids
    );

    SELECT coins INTO STRICT sender_balance
    FROM public.profiles WHERE id = o.sender_id;

    SELECT coins INTO STRICT receiver_balance
    FROM public.profiles WHERE id = o.receiver_id;

    IF sender_balance < o.offered_coins
       OR receiver_balance < o.requested_coins THEN
        RAISE EXCEPTION 'Solde de Zen insuffisant';
    END IF;

    -- Transfert des Zen.
    UPDATE public.profiles
    SET coins = CASE
        WHEN id = o.sender_id THEN
            coins - o.offered_coins + o.requested_coins
        ELSE
            coins - o.requested_coins + o.offered_coins
    END
    WHERE id IN (o.sender_id,o.receiver_id);

    -- Transfert simultane des cartes.
    -- Les identifiants des copies restent inchanges.
    UPDATE public.user_cards uc
    SET user_id = CASE
        WHEN uc.user_id = o.sender_id THEN o.receiver_id
        ELSE o.sender_id
    END
    WHERE (
        uc.user_id = o.sender_id
        AND uc.id = ANY(o.offered_copy_ids)
    ) OR (
        uc.user_id = o.receiver_id
        AND uc.id = ANY(o.requested_copy_ids)
    );

    GET DIAGNOSTICS v_count = ROW_COUNT;

    IF v_count <>
        cardinality(o.offered_copy_ids)
        + cardinality(o.requested_copy_ids) THEN
        RAISE EXCEPTION 'Transfert incomplet';
    END IF;

    -- XP de premiere decouverte uniquement.
    FOR item IN
        SELECT DISTINCT uc.user_id,uc.card_id
        FROM public.user_cards uc
        WHERE uc.id = ANY(
            o.offered_copy_ids || o.requested_copy_ids
        )
    LOOP
        IF item.user_id = o.sender_id THEN
            sender_xp := sender_xp +
                zenkai_private.record_discovery(
                    item.user_id,item.card_id
                );
        ELSE
            receiver_xp := receiver_xp +
                zenkai_private.record_discovery(
                    item.user_id,item.card_id
                );
        END IF;
    END LOOP;

    IF sender_xp > 0 THEN
        PERFORM zenkai_private.award_xp(
            o.sender_id,sender_xp
        );
    END IF;

    IF receiver_xp > 0 THEN
        PERFORM zenkai_private.award_xp(
            o.receiver_id,receiver_xp
        );
    END IF;

    UPDATE public.trade_offers
    SET status = 'accepted',
        resolved_at = clock_timestamp()
    WHERE id = o.id
    RETURNING * INTO STRICT o;

    RETURN to_jsonb(o);
END;
$$;

-- Refus par le destinataire ou annulation par l'expediteur.
CREATE FUNCTION public.decline_or_cancel_trade_offer(
    _offer_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    o public.trade_offers%ROWTYPE;
    new_status text;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    SELECT * INTO o
    FROM public.trade_offers
    WHERE id = _offer_id
      AND u IN (sender_id,receiver_id)
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Proposition indisponible';
    END IF;

    new_status := CASE
        WHEN o.sender_id = u THEN 'cancelled'
        ELSE 'declined'
    END;

    IF o.status = new_status THEN
        RETURN to_jsonb(o);
    END IF;

    IF o.status <> 'pending' THEN
        RAISE EXCEPTION 'Proposition non disponible';
    END IF;

    UPDATE public.trade_offers
    SET status = new_status,
        resolved_at = clock_timestamp()
    WHERE id = o.id
    RETURNING * INTO STRICT o;

    RETURN to_jsonb(o);
END;
$$;

-- Historique personnel, sans divulguer les autres comptes.
CREATE FUNCTION public.list_trade_offers()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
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

    RETURN (
        SELECT coalesce(
            jsonb_agg(t.data ORDER BY t.pending DESC,
                t.created_at DESC,t.id),
            '[]'::jsonb
        )
        FROM (
            SELECT
                o.id,
                o.created_at,
                o.status = 'pending' AS pending,
                to_jsonb(o) || jsonb_build_object(
                    'sender_username',s.username,
                    'receiver_username',r.username
                ) AS data
            FROM public.trade_offers o
            JOIN public.profiles s ON s.id = o.sender_id
            JOIN public.profiles r ON r.id = o.receiver_id
            WHERE u IN (o.sender_id,o.receiver_id)
            ORDER BY
                (o.status = 'pending') DESC,
                o.created_at DESC,o.id
            LIMIT 100
        ) t
    );
END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.lock_trade_players(uuid,uuid),
    zenkai_private.assert_trade_friendship(uuid,uuid),
    zenkai_private.trade_copy_allowed(
        public.user_cards,public.cards
    ),
    zenkai_private.trade_snapshot(uuid,uuid[]),
    public.list_friend_user_cards(uuid,uuid,integer),
    public.create_trade_offer(
        uuid,uuid[],uuid[],bigint,bigint,uuid
    ),
    public.accept_trade_offer(uuid),
    public.decline_or_cancel_trade_offer(uuid),
    public.list_trade_offers()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.list_friend_user_cards(uuid,uuid,integer),
    public.create_trade_offer(
        uuid,uuid[],uuid[],bigint,bigint,uuid
    ),
    public.accept_trade_offer(uuid),
    public.decline_or_cancel_trade_offer(uuid),
    public.list_trade_offers()
TO authenticated;

-- TESTS TEMPORAIRES.
SAVEPOINT tests_trades;

INSERT INTO auth.users (id,email)
VALUES
('00000000-0000-4000-8000-000000000001',
 'trade-a@example.invalid'),
('00000000-0000-4000-8000-000000000002',
 'trade-b@example.invalid'),
('00000000-0000-4000-8000-000000000003',
 'trade-c@example.invalid');

INSERT INTO public.player_usernames (
    user_id,username,locked
)
VALUES
('00000000-0000-4000-8000-000000000001','Test Alpha',true),
('00000000-0000-4000-8000-000000000002','Test Beta',true),
('00000000-0000-4000-8000-000000000003','Test Gamma',true);

INSERT INTO public.friendships (
    requester_id,addressee_id,status
)
VALUES (
    '00000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000002',
    'accepted'
);

INSERT INTO public.cards (
    id,name,title,rarity,active
)
VALUES
('test-beta2-trade-a','Test A','Test','commune',true),
('test-beta2-trade-b','Test B','Test','rare',true);

INSERT INTO public.user_cards (id,user_id,card_id)
VALUES
(
    '00000000-0000-4000-9000-000000000001',
    '00000000-0000-4000-8000-000000000001',
    'test-beta2-trade-a'
),
(
    '00000000-0000-4000-9000-000000000002',
    '00000000-0000-4000-8000-000000000002',
    'test-beta2-trade-b'
);

-- Simuler les cartes deja decouvertes par leurs
-- proprietaires d'origine.
SELECT zenkai_private.record_discovery(
    user_id,card_id
)
FROM public.user_cards;

-- Tester les cartes speciales reelles.
INSERT INTO public.user_cards (id,user_id,card_id)
SELECT
    '00000000-0000-4000-9000-000000000003',
    '00000000-0000-4000-8000-000000000001',
    id
FROM public.cards
WHERE lower(id) = 'noel-001';

INSERT INTO public.user_cards (id,user_id,card_id)
SELECT
    '00000000-0000-4000-9000-000000000004',
    '00000000-0000-4000-8000-000000000001',
    id
FROM public.cards
WHERE is_custom_transcendance
ORDER BY id LIMIT 1;

INSERT INTO public.user_cards (id,user_id,card_id)
SELECT
    '00000000-0000-4000-9000-000000000005',
    '00000000-0000-4000-8000-000000000001',
    id
FROM public.cards
WHERE rarity = 'duo'
ORDER BY id LIMIT 1;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';
    c uuid := '00000000-0000-4000-8000-000000000003';

    ca uuid := '00000000-0000-4000-9000-000000000001';
    cb uuid := '00000000-0000-4000-9000-000000000002';
    noel uuid := '00000000-0000-4000-9000-000000000003';
    tr uuid := '00000000-0000-4000-9000-000000000004';
    duo uuid := '00000000-0000-4000-9000-000000000005';

    req uuid := gen_random_uuid();
    offer_id uuid;
    stale_offer uuid;
    other_offer uuid;
    blocked uuid;
    r jsonb;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    IF (
        SELECT array_agg(id ORDER BY id)
        FROM public.list_friend_user_cards(a)
    ) IS DISTINCT FROM ARRAY[ca,duo] THEN
        RAISE EXCEPTION 'Filtrage des cartes incorrect';
    END IF;

    RAISE NOTICE 'OK 01 - Duo autorise, Noel et TR exclus';

    PERFORM set_config(
        'request.jwt.claim.sub',c::text,true
    );

    BEGIN
        PERFORM public.list_friend_user_cards(a);
        RAISE EXCEPTION 'Collection privee accessible';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Amitie non valide' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 02 - Collections des non-amis protegees';

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    FOREACH blocked IN ARRAY ARRAY[noel,tr,cb]
    LOOP
        BEGIN
            PERFORM public.create_trade_offer(
                b,ARRAY[blocked],'{}'::uuid[],
                0,0,gen_random_uuid()
            );
            RAISE EXCEPTION 'Carte interdite acceptee';
        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM <>
                'Carte non echangeable ou indisponible'
            THEN
                RAISE;
            END IF;
        END;
    END LOOP;

    RAISE NOTICE 'OK 03 - Cartes protegees et tierces refusees';

    BEGIN
        PERFORM public.create_trade_offer(
            b,ARRAY[ca,ca],'{}'::uuid[],
            0,0,gen_random_uuid()
        );
        RAISE EXCEPTION 'Doublon de requete accepte';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    BEGIN
        PERFORM public.create_trade_offer(
            b,ARRAY[ca],ARRAY[cb],
            501,0,gen_random_uuid()
        );
        RAISE EXCEPTION 'Offre sans fonds acceptee';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Solde de Zen insuffisant' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 04 - Selection et solde verifies';

    r := public.create_trade_offer(
        b,ARRAY[ca],ARRAY[cb],120,40,req
    );

    offer_id := (r ->> 'id')::uuid;

    IF r ->> 'status' <> 'pending'
       OR (SELECT coins FROM public.profiles
           WHERE id = a) <> 500
       OR NOT EXISTS (
           SELECT 1 FROM public.user_cards
           WHERE id = ca AND user_id = a
       ) THEN
        RAISE EXCEPTION 'Transfert premature';
    END IF;

    RAISE NOTICE 'OK 05 - Aucun transfert avant acceptation';

    r := public.create_trade_offer(
        b,ARRAY[ca],ARRAY[cb],120,40,req
    );

    IF (r ->> 'id')::uuid <> offer_id
       OR jsonb_array_length(public.list_trade_offers()) <> 1
    THEN
        RAISE EXCEPTION 'Proposition dupliquee';
    END IF;

    RAISE NOTICE 'OK 06 - Creation idempotente';

    BEGIN
        PERFORM public.accept_trade_offer(offer_id);
        RAISE EXCEPTION 'Expediteur autorise a accepter';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Proposition indisponible' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 07 - Acceptation reservee au destinataire';

    -- Une deuxieme proposition utilisant les memes cartes.
    r := public.create_trade_offer(
        b,ARRAY[ca],ARRAY[cb],0,0,gen_random_uuid()
    );

    stale_offer := (r ->> 'id')::uuid;

    PERFORM set_config(
        'request.jwt.claim.sub',c::text,true
    );

    IF jsonb_array_length(public.list_trade_offers()) <> 0 THEN
        RAISE EXCEPTION 'Historique prive visible';
    END IF;

    BEGIN
        PERFORM public.accept_trade_offer(offer_id);
        RAISE EXCEPTION 'Tiers autorise a accepter';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Proposition indisponible' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 08 - Comptes et propositions isoles';

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    r := public.accept_trade_offer(offer_id);

    IF r ->> 'status' <> 'accepted'
       OR (SELECT coins FROM public.profiles
           WHERE id = b) <> 580
       OR NOT EXISTS (
           SELECT 1 FROM public.user_cards
           WHERE id = ca AND user_id = b
       )
       OR (SELECT xp FROM public.profiles
           WHERE id = b) <> 40 THEN
        RAISE EXCEPTION 'Reception joueur B incorrecte';
    END IF;

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    IF (SELECT coins FROM public.profiles
        WHERE id = a) <> 420
       OR NOT EXISTS (
           SELECT 1 FROM public.user_cards
           WHERE id = cb AND user_id = a
       )
       OR (SELECT xp FROM public.profiles
           WHERE id = a) <> 100 THEN
        RAISE EXCEPTION 'Reception joueur A incorrecte';
    END IF;

    RAISE NOTICE 'OK 09 - Cartes, Zen et XP transferes';

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    r := public.accept_trade_offer(offer_id);

    IF (SELECT coins FROM public.profiles
        WHERE id = b) <> 580
       OR (SELECT xp FROM public.profiles
           WHERE id = b) <> 40 THEN
        RAISE EXCEPTION 'Double transfert';
    END IF;

    RAISE NOTICE 'OK 10 - Double acceptation sans effet';

    BEGIN
        PERFORM public.accept_trade_offer(stale_offer);
        RAISE EXCEPTION 'Cartes deja transferees acceptees';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <>
            'Carte non echangeable ou indisponible'
        THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 11 - Proposition obsolete bloquee';

    -- Retour des cartes aux proprietaires d'origine.
    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    r := public.create_trade_offer(
        b,ARRAY[cb],ARRAY[ca],0,0,gen_random_uuid()
    );

    other_offer := (r ->> 'id')::uuid;

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    PERFORM public.accept_trade_offer(other_offer);

    IF (SELECT xp FROM public.profiles
        WHERE id = b) <> 40 THEN
        RAISE EXCEPTION 'XP de decouverte repetee';
    END IF;

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    IF (SELECT xp FROM public.profiles
        WHERE id = a) <> 100 THEN
        RAISE EXCEPTION 'XP de decouverte repetee';
    END IF;

    RAISE NOTICE 'OK 12 - Aucun farming XP par aller-retour';

    -- Annulation par l'expediteur.
    r := public.create_trade_offer(
        b,ARRAY[duo],'{}'::uuid[],0,0,gen_random_uuid()
    );

    other_offer := (r ->> 'id')::uuid;

    r := public.decline_or_cancel_trade_offer(
        other_offer
    );

    IF r ->> 'status' <> 'cancelled' THEN
        RAISE EXCEPTION 'Annulation incorrecte';
    END IF;

    -- Refus par le destinataire.
    r := public.create_trade_offer(
        b,ARRAY[ca],'{}'::uuid[],0,0,gen_random_uuid()
    );

    other_offer := (r ->> 'id')::uuid;

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    r := public.decline_or_cancel_trade_offer(
        other_offer
    );

    IF r ->> 'status' <> 'declined' THEN
        RAISE EXCEPTION 'Refus incorrect';
    END IF;

    BEGIN
        PERFORM public.accept_trade_offer(other_offer);
        RAISE EXCEPTION 'Offre refusee acceptee';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Proposition non disponible' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 13 - Annulation et refus definitifs';

    -- Solde insuffisant du destinataire.
    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    r := public.create_trade_offer(
        b,'{}'::uuid[],'{}'::uuid[],
        0,1000,gen_random_uuid()
    );

    other_offer := (r ->> 'id')::uuid;

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    BEGIN
        PERFORM public.accept_trade_offer(other_offer);
        RAISE EXCEPTION 'Solde insuffisant accepte';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Solde de Zen insuffisant' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 14 - Soldes verifies a acceptation';

    -- Suppression de l'amitie avant acceptation.
    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    r := public.create_trade_offer(
        b,'{}'::uuid[],'{}'::uuid[],
        10,0,gen_random_uuid()
    );

    other_offer := (r ->> 'id')::uuid;

    DELETE FROM public.friendships
    WHERE requester_id = a AND addressee_id = b;

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    BEGIN
        PERFORM public.accept_trade_offer(other_offer);
        RAISE EXCEPTION 'Ancienne amitie acceptee';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Amitie non valide' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 15 - Amitie reverifiee au transfert';
END;
$$;

RESET ROLE;

DO $$
BEGIN
    IF (SELECT sum(coins)
        FROM public.profiles) <> 1500
       OR (SELECT count(*) FROM public.user_cards) <> 5
       OR (SELECT sum(xp) FROM public.profiles) <> 140
       OR (SELECT count(*) FROM public.trade_offers
           WHERE status = 'accepted') <> 2 THEN
        RAISE EXCEPTION 'Conservation des ressources incorrecte';
    END IF;

    RAISE NOTICE 'OK 16 - Aucune perte ni duplication';

    IF has_table_privilege(
        'authenticated','public.trade_offers','INSERT'
    ) OR has_table_privilege(
        'authenticated','public.trade_offers','UPDATE'
    ) OR has_table_privilege(
        'authenticated','public.trade_offers','DELETE'
    ) OR has_table_privilege(
        'authenticated','public.trade_offers','SELECT'
    ) OR has_function_privilege(
        'anon','public.accept_trade_offer(uuid)','EXECUTE'
    ) OR has_function_privilege(
        'anon',
        'public.create_trade_offer(uuid,uuid[],uuid[],bigint,bigint,uuid)',
        'EXECUTE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.trade_snapshot(uuid,uuid[])',
        'EXECUTE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.lock_trade_players(uuid,uuid)',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Permissions dangereuses';
    END IF;

    RAISE NOTICE 'OK 17 - Permissions securisees';
END;
$$;

ROLLBACK TO SAVEPOINT tests_trades;

DO $$
BEGIN
    IF (SELECT count(*) FROM public.cards) <> 6756
       OR EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (SELECT 1 FROM public.trade_offers)
       OR EXISTS (
           SELECT 1 FROM zenkai_private.card_discoveries
       ) THEN
        RAISE EXCEPTION 'Donnees de test residuelles';
    END IF;
END;
$$;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.user_cards) AS collections,
    (SELECT count(*) FROM public.cards) AS cartes,
    (SELECT count(*) FROM public.trade_offers) AS echanges,
    (SELECT count(*) FROM zenkai_private.card_discoveries)
        AS decouvertes;
