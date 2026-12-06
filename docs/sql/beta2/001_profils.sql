BEGIN;

-- Protection contre une installation sur une base existante.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
    ) OR EXISTS (
        SELECT 1 FROM auth.users
    ) THEN
        RAISE EXCEPTION 'Installation reservee a une base vierge';
    END IF;
END;
$$;

CREATE TABLE public.profiles (
    id uuid PRIMARY KEY
        REFERENCES auth.users(id) ON DELETE CASCADE,
    username text NOT NULL,
    last_booster_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    boosters_stored integer NOT NULL DEFAULT 15
        CHECK (boosters_stored >= 0),
    stock_updated_at timestamptz NOT NULL DEFAULT now(),
    coins bigint NOT NULL DEFAULT 500
        CHECK (coins >= 0),
    xp bigint NOT NULL DEFAULT 0
        CHECK (xp >= 0),
    level integer NOT NULL DEFAULT 1
        CHECK (level BETWEEN 1 AND 150),
    bonus_boosters integer NOT NULL DEFAULT 0
        CHECK (bonus_boosters >= 0),
    reward_packs jsonb NOT NULL DEFAULT '{}',
    cosmetics jsonb NOT NULL DEFAULT '{}',
    mission_started_at timestamptz NOT NULL DEFAULT now(),
    mission_opened integer NOT NULL DEFAULT 0
        CHECK (mission_opened >= 0),
    mission_recycled integer NOT NULL DEFAULT 0
        CHECK (mission_recycled >= 0),
    mission_claims text[] NOT NULL DEFAULT '{}'
);

CREATE TABLE public.booster_pity (
    user_id uuid PRIMARY KEY
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    counter integer NOT NULL DEFAULT 0
        CHECK (counter BETWEEN 0 AND 199)
);

ALTER TABLE public.profiles
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.booster_pity
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.profiles, public.booster_pity
    FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.profiles, public.booster_pity
    TO authenticated;

CREATE POLICY profiles_read_own
    ON public.profiles
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = id);

CREATE POLICY pity_read_own
    ON public.booster_pity
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

CREATE SCHEMA zenkai_private;

REVOKE ALL ON SCHEMA zenkai_private
    FROM PUBLIC, anon, authenticated;

CREATE FUNCTION zenkai_private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.profiles (id, username)
    VALUES (
        NEW.id,
        'Joueur #' || left(NEW.id::text, 12)
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.booster_pity (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION zenkai_private.handle_new_user()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION zenkai_private.handle_new_user();

COMMIT;
