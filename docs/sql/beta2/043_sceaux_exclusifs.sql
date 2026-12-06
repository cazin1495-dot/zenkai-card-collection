BEGIN;

CREATE OR REPLACE FUNCTION public.redeem_reward_seal(
    _seal text,
    _request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    receipt zenkai_private.opening_receipts%ROWTYPE;

    v_payload jsonb;
    v_result jsonb;
    v_cards jsonb := '[]'::jsonb;
    v_discoveries jsonb := '{}'::jsonb;

    v_rarity public.card_rarity;
    v_last public.card_rarity;
    v_pool text[];
    v_used text[] := ARRAY[]::text[];

    v_card text;
    v_copy uuid;
    v_available bigint;
    v_xp integer;
    v_expected_xp integer;
    v_total_xp integer := 0;
    v_new_collection boolean;

BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _request_id IS NULL
       OR _seal IS NULL
       OR _seal NOT IN (
           'sceau_mythique',
           'sceau_transcendance'
       ) THEN
        RAISE EXCEPTION 'Sceau ou requete invalide'
            USING ERRCODE = '22023';
    END IF;

    v_payload := jsonb_build_object('kind', _seal);

    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    -- Reprise des ouvertures deja enregistrees,
    -- y compris les anciens Sceaux Mythiques.

    SELECT * INTO receipt
    FROM zenkai_private.opening_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM v_payload THEN
            RAISE EXCEPTION
                'Identifiant de requete deja utilise'
                USING ERRCODE = '22023';
        END IF;

        RETURN receipt.result;
    END IF;

    v_available := COALESCE(
        (p.reward_packs ->> _seal)::bigint,
        0
    );

    IF v_available < 1 THEN
        RAISE EXCEPTION 'Aucun sceau disponible';
    END IF;

    v_last := CASE _seal
        WHEN 'sceau_mythique'
            THEN 'mythique'::public.card_rarity
        ELSE 'transcendance'::public.card_rarity
    END;

    -- Verification de toutes les raretes avant consommation.

    FOREACH v_rarity IN ARRAY ARRAY[
        'commune'::public.card_rarity,
        'non_commune'::public.card_rarity,
        'rare'::public.card_rarity,
        'epique'::public.card_rarity,
        v_last
    ]
    LOOP
        IF cardinality(
            zenkai_private.pack_candidates(
                'shonen',
                v_rarity,
                ARRAY[]::text[]
            )
        ) = 0 THEN
            RAISE EXCEPTION
                'Catalogue insuffisant pour le sceau : %',
                v_rarity;
        END IF;
    END LOOP;

    -- Consommation d'un seul sceau.

    UPDATE public.profiles
    SET reward_packs = jsonb_set(
        reward_packs,
        ARRAY[_seal],
        to_jsonb(v_available - 1),
        true
    )
    WHERE id = u;

    -- Tirage des cinq raretes garanties.

    FOREACH v_rarity IN ARRAY ARRAY[
        'commune'::public.card_rarity,
        'non_commune'::public.card_rarity,
        'rare'::public.card_rarity,
        'epique'::public.card_rarity,
        v_last
    ]
    LOOP
        v_pool := zenkai_private.pack_candidates(
            'shonen',
            v_rarity,
            v_used
        );

        IF cardinality(v_pool) = 0 THEN
            RAISE EXCEPTION
                'Aucune carte disponible : %',
                v_rarity;
        END IF;

        v_card := v_pool[
            1 + floor(
                random() * cardinality(v_pool)
            )::integer
        ];

        SELECT NOT EXISTS (
            SELECT 1
            FROM public.user_cards
            WHERE user_id = u
              AND card_id = v_card
        )
        INTO v_new_collection;

        INSERT INTO public.user_cards (
            user_id,
            card_id,
            transcended,
            awaken_attempted
        )
        VALUES (
            u,
            v_card,
            false,
            false
        )
        RETURNING id INTO v_copy;

        v_xp := zenkai_private.record_discovery(
            u,
            v_card
        );

        v_expected_xp := CASE v_rarity
            WHEN 'commune' THEN 40
            WHEN 'non_commune' THEN 60
            WHEN 'rare' THEN 100
            WHEN 'epique' THEN 200
            WHEN 'mythique' THEN 800
            WHEN 'transcendance' THEN 2500
        END;

        IF v_xp NOT IN (0, v_expected_xp) THEN
            RAISE EXCEPTION
                'XP de decouverte incoherente';
        END IF;

        v_total_xp := v_total_xp + v_xp;

        IF v_xp > 0 THEN
            v_discoveries := jsonb_set(
                v_discoveries,
                ARRAY[v_rarity::text],
                '1'::jsonb,
                true
            );
        END IF;

        v_used := array_append(v_used, v_card);

        v_cards := v_cards || jsonb_build_array(
            jsonb_build_object(
                'user_card_id', v_copy,
                'card_id', v_card,
                'custom_transcendance',
                    v_rarity = 'transcendance',
                'new_discovery', v_xp > 0,
                'new_to_collection', v_new_collection
            )
        );
    END LOOP;

    IF v_total_xp > 0 THEN
        PERFORM zenkai_private.award_xp(
            u,
            v_total_xp
        );
    END IF;

    v_result := jsonb_build_object(
        'request_id', _request_id,
        'consumed_reward', _seal,
        'opened', 1,
        'zen_cost', 0,
        'stock_used', 0,
        'bonus_used', 0,
        'booster_xp', 0,
        'discovery_xp', v_total_xp,
        'discoveries', v_discoveries,
        'cards', v_cards
    );

    INSERT INTO zenkai_private.opening_receipts (
        user_id,
        request_id,
        payload,
        result
    )
    VALUES (
        u,
        _request_id,
        v_payload,
        v_result
    );

    RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION
    public.redeem_reward_seal(text, uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.redeem_reward_seal(text, uuid)
TO authenticated;

-- Ancienne fonction conservee pour reprendre
-- les ouvertures historiques d'une seule carte.
-- Les nouvelles activations exigent le nouveau client.

CREATE OR REPLACE FUNCTION public.redeem_mythic_seal(
    _request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    u uuid := auth.uid();
    receipt zenkai_private.opening_receipts%ROWTYPE;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _request_id IS NULL THEN
        RAISE EXCEPTION 'Requete invalide'
            USING ERRCODE = '22023';
    END IF;

    PERFORM id
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    SELECT * INTO receipt
    FROM zenkai_private.opening_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM
            '{"kind":"sceau_mythique"}'::jsonb THEN
            RAISE EXCEPTION
                'Identifiant de requete deja utilise'
                USING ERRCODE = '22023';
        END IF;

        IF jsonb_array_length(
            receipt.result->'cards'
        ) = 1 THEN
            RETURN receipt.result;
        END IF;

        RAISE EXCEPTION
            'Actualise Zenkai pour reprendre ton sceau'
            USING ERRCODE = '55000';
    END IF;

    RAISE EXCEPTION
        'Actualise Zenkai pour activer ton sceau';
END;
$function$;

REVOKE ALL ON FUNCTION
    public.redeem_mythic_seal(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.redeem_mythic_seal(uuid)
TO authenticated;

COMMIT;
