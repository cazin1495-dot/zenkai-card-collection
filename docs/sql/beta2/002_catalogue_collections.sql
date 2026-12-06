BEGIN;

DO $$
BEGIN
    IF to_regprocedure(
        'zenkai_private.handle_new_user()'
    ) IS NULL THEN
        RAISE EXCEPTION 'Fondation Beta 2 absente';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'La base doit encore etre vierge de joueurs';
    END IF;
END;
$$;

CREATE TYPE public.card_rarity AS ENUM (
    'commune',
    'non_commune',
    'rare',
    'epique',
    'legendaire',
    'mythique',
    'transcendance',
    'duo'
);

CREATE TABLE public.cards (
    id text PRIMARY KEY CHECK (length(trim(id)) > 0),
    name text NOT NULL,
    title text NOT NULL,
    rarity public.card_rarity NOT NULL,
    description text NOT NULL DEFAULT '',
    sort_order integer NOT NULL DEFAULT 0,
    category text,
    series text,
    role text,
    image_url text,
    image_position text,
    image_scale double precision,
    quote text,
    anilist_id integer,
    popularity integer NOT NULL DEFAULT 0
        CHECK (popularity >= 0),
    voice_audio_url text,
    subtitle_text text,
    transcendance_series_number text,
    is_transcendance boolean NOT NULL DEFAULT false,
    is_custom_transcendance boolean NOT NULL DEFAULT false,
    active boolean NOT NULL DEFAULT true,
    pack_ids text[],
    draw_packs text[] NOT NULL DEFAULT '{}',
    metadata jsonb NOT NULL DEFAULT '{}',

    CONSTRAINT cards_valid_draw_packs CHECK (
        draw_packs <@ ARRAY[
            'shonen', 'seinen', 'shojo', 'sport',
            'protagoniste', 'antagoniste',
            'zenkai', 'duo'
        ]::text[]
        AND array_position(draw_packs, NULL) IS NULL
    ),

    CONSTRAINT cards_event_protection CHECK (
        lower(id) NOT LIKE 'noel-%'
        OR (
            rarity = 'mythique'
            AND cardinality(draw_packs) = 0
            AND NOT is_transcendance
            AND NOT is_custom_transcendance
        )
    ),

    CONSTRAINT cards_duo_protection CHECK (
        rarity <> 'duo'
        OR (
            draw_packs <@ ARRAY['duo']::text[]
            AND NOT is_transcendance
        )
    ),

    CONSTRAINT cards_transcendance_protection CHECK (
        NOT is_transcendance
        OR NOT ('duo' = ANY(draw_packs))
    ),

    CONSTRAINT cards_custom_transcendance CHECK (
        NOT is_custom_transcendance
        OR (
            is_transcendance
            AND rarity = 'transcendance'
        )
    )
);

CREATE INDEX cards_rarity_idx
    ON public.cards (rarity);

CREATE INDEX cards_draw_packs_idx
    ON public.cards USING gin (draw_packs);

CREATE TABLE public.user_cards (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    card_id text NOT NULL
        REFERENCES public.cards(id),
    obtained_at timestamptz NOT NULL DEFAULT now(),
    awaken_attempted boolean NOT NULL DEFAULT false,
    transcended boolean NOT NULL DEFAULT false,

    CONSTRAINT user_cards_event_original_form CHECK (
        lower(card_id) NOT LIKE 'noel-%'
        OR (
            NOT transcended
            AND NOT awaken_attempted
        )
    )
);

CREATE INDEX user_cards_user_id_idx
    ON public.user_cards (user_id);

CREATE INDEX user_cards_card_id_idx
    ON public.user_cards (card_id);

CREATE UNIQUE INDEX user_cards_event_unique_owner
    ON public.user_cards (user_id, lower(card_id))
    WHERE lower(card_id) LIKE 'noel-%';

ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_cards ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.cards, public.user_cards
    FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.cards TO anon, authenticated;
GRANT SELECT ON public.user_cards TO authenticated;

CREATE POLICY cards_read_catalogue
    ON public.cards
    FOR SELECT TO anon, authenticated
    USING (true);

CREATE POLICY user_cards_read_own
    ON public.user_cards
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- Verrouillage permanent des identifiants et raretes.
CREATE FUNCTION zenkai_private.protect_catalogue()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF TG_OP IN ('DELETE', 'TRUNCATE') THEN
        RAISE EXCEPTION
            'Suppression du catalogue interdite';
    END IF;

    IF NEW.id IS DISTINCT FROM OLD.id THEN
        RAISE EXCEPTION
            'Identifiant historique protege';
    END IF;

    IF NEW.rarity IS DISTINCT FROM OLD.rarity THEN
        RAISE EXCEPTION
            'Rarete historique protegee';
    END IF;

    IF NEW.is_transcendance
        IS DISTINCT FROM OLD.is_transcendance
        OR NEW.is_custom_transcendance
        IS DISTINCT FROM OLD.is_custom_transcendance
    THEN
        RAISE EXCEPTION
            'Identite Transcendance protegee';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER protect_catalogue_rows
    BEFORE UPDATE OR DELETE ON public.cards
    FOR EACH ROW
    EXECUTE FUNCTION zenkai_private.protect_catalogue();

CREATE TRIGGER protect_catalogue_truncate
    BEFORE TRUNCATE ON public.cards
    FOR EACH STATEMENT
    EXECUTE FUNCTION zenkai_private.protect_catalogue();

-- Protection de la propriete des cartes evenementielles.
CREATE FUNCTION zenkai_private.protect_event_ownership()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF lower(OLD.card_id) LIKE 'noel-%' THEN
        IF NEW.user_id IS DISTINCT FROM OLD.user_id
            OR NEW.card_id IS DISTINCT FROM OLD.card_id
            OR NEW.id IS DISTINCT FROM OLD.id
        THEN
            RAISE EXCEPTION
                'Carte evenementielle non transferable';
        END IF;
    ELSIF lower(NEW.card_id) LIKE 'noel-%' THEN
        RAISE EXCEPTION
            'Conversion evenementielle interdite';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER protect_event_card_ownership
    BEFORE UPDATE ON public.user_cards
    FOR EACH ROW
    EXECUTE FUNCTION zenkai_private.protect_event_ownership();

REVOKE ALL ON FUNCTION
    zenkai_private.protect_catalogue()
    FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
    zenkai_private.protect_event_ownership()
    FROM PUBLIC, anon, authenticated;

COMMIT;
