BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE TABLE IF NOT EXISTS
zenkai_private.community_gift_campaigns (
    campaign_key text PRIMARY KEY,
    distributed_at timestamptz NOT NULL DEFAULT now(),
    recipient_count bigint NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS
zenkai_private.community_gift_recipients (
    campaign_key text NOT NULL
        REFERENCES zenkai_private.community_gift_campaigns(
            campaign_key
        ),
    user_id uuid NOT NULL
        REFERENCES public.profiles(id)
        ON DELETE CASCADE,
    granted_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (campaign_key,user_id)
);

ALTER TABLE zenkai_private.community_gift_campaigns
ENABLE ROW LEVEL SECURITY;

ALTER TABLE zenkai_private.community_gift_recipients
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
zenkai_private.community_gift_campaigns,
zenkai_private.community_gift_recipients
FROM PUBLIC, anon, authenticated;

-- DEBUT DISTRIBUTION
DO $$
DECLARE
    campaign CONSTANT text :=
        'communaute-beta2-2026-12-06';
    r record;
    n bigint;
    distributed bigint := 0;
    stock bigint;
BEGIN
    -- Une campagne ne peut etre executee qu'une fois.

    INSERT INTO zenkai_private.community_gift_campaigns (
        campaign_key
    )
    VALUES (campaign)
    ON CONFLICT (campaign_key) DO NOTHING;

    IF NOT FOUND THEN
        RAISE NOTICE 'Cadeau deja distribue : aucune modification';
        RETURN;
    END IF;

    -- Liste definitive des comptes beneficiaires.
    -- Un compte sans profil provoquera une annulation.

    INSERT INTO zenkai_private.community_gift_recipients (
        campaign_key,user_id
    )
    SELECT campaign,u.id
    FROM auth.users u;

    GET DIAGNOSTICS n = ROW_COUNT;

    IF n = 0 THEN
        RAISE EXCEPTION 'Aucun joueur beneficiaire';
    END IF;

    FOR r IN
        SELECT p.id,p.reward_packs
        FROM public.profiles p
        JOIN zenkai_private.community_gift_recipients g
          ON g.user_id = p.id
        WHERE g.campaign_key = campaign
        ORDER BY p.id
        FOR UPDATE OF p
    LOOP
        IF jsonb_typeof(r.reward_packs)
            IS DISTINCT FROM 'object'
        THEN
            RAISE EXCEPTION 'Inventaire invalide';
        END IF;

        IF r.reward_packs ? 'sceau_mythique' THEN
            IF jsonb_typeof(
                r.reward_packs->'sceau_mythique'
            ) IS DISTINCT FROM 'number'
            OR (r.reward_packs->>'sceau_mythique')
                !~ '^[0-9]+$'
            THEN
                RAISE EXCEPTION 'Stock de sceaux invalide';
            END IF;
        END IF;

        stock := COALESCE(
            (r.reward_packs->>'sceau_mythique')::bigint,
            0
        );

        IF stock < 0 OR stock >= 9007199254740991 THEN
            RAISE EXCEPTION 'Stock de sceaux hors limites';
        END IF;

        -- Ajout du cadeau sans toucher aux autres recompenses.

        UPDATE public.profiles
        SET reward_packs = jsonb_set(
            reward_packs,
            '{sceau_mythique}',
            to_jsonb(stock + 1),
            true
        )
        WHERE id = r.id;

        PERFORM zenkai_private.enqueue_notification(
            r.id,
            campaign,
            'social'::zenkai_private.notification_category,
            '🎁 Merci pour ton soutien et ta participation à Zenkai Beta 2 ! L’équipe Zenkai t’offre 1 Sceau Mythique. Retrouve-le dans tes boosters de récompense. Bonne chance pour ton tirage !',
            NULL
        );

        distributed := distributed + 1;
    END LOOP;

    IF distributed <> n THEN
        RAISE EXCEPTION 'Distribution incomplete';
    END IF;

    UPDATE zenkai_private.community_gift_campaigns
    SET recipient_count = distributed
    WHERE campaign_key = campaign;

    RAISE NOTICE 'Distribution : % sceaux pour % joueurs',
        distributed,n;
END;
$$;
-- FIN DISTRIBUTION

COMMIT;
