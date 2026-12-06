BEGIN;

DO $$
BEGIN
    IF to_regprocedure(
        'zenkai_private.protect_catalogue()'
    ) IS NULL THEN
        RAISE EXCEPTION 'Mauvaise base de donnees';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

-- Pseudos uniques et definitifs.
CREATE TABLE public.player_usernames (
    user_id uuid PRIMARY KEY
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    username text NOT NULL,
    locked boolean NOT NULL DEFAULT true
        CHECK (locked),
    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT username_valid CHECK (
        char_length(username) BETWEEN 1 AND 30
        AND username = btrim(username)
        AND username !~ '[[:cntrl:]]'
    )
);

CREATE UNIQUE INDEX player_usernames_unique
    ON public.player_usernames (lower(username));

ALTER TABLE public.player_usernames
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.player_usernames
    FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.player_usernames
    TO authenticated;

GRANT INSERT (user_id, username, locked)
    ON public.player_usernames TO authenticated;

CREATE POLICY username_read_own
    ON public.player_usernames
    FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY username_claim_own
    ON public.player_usernames
    FOR INSERT TO authenticated
    WITH CHECK (
        (SELECT auth.uid()) = user_id
        AND locked
    );

-- Synchronisation du pseudo definitif avec le profil.
CREATE FUNCTION zenkai_private.sync_player_username()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    UPDATE public.profiles
    SET username = NEW.username
    WHERE id = NEW.user_id;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.sync_player_username()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER sync_player_username
    AFTER INSERT ON public.player_usernames
    FOR EACH ROW
    EXECUTE FUNCTION
        zenkai_private.sync_player_username();

-- Relations entre joueurs ayant choisi leur pseudo.
CREATE TABLE public.friendships (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    requester_id uuid NOT NULL
        REFERENCES public.player_usernames(user_id)
        ON DELETE CASCADE,

    addressee_id uuid NOT NULL
        REFERENCES public.player_usernames(user_id)
        ON DELETE CASCADE,

    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted')),

    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT friendship_no_self
        CHECK (requester_id <> addressee_id)
);

CREATE UNIQUE INDEX friendships_unique_pair
    ON public.friendships (
        LEAST(requester_id, addressee_id),
        GREATEST(requester_id, addressee_id)
    );

CREATE INDEX friendships_requester_idx
    ON public.friendships (requester_id);

CREATE INDEX friendships_addressee_idx
    ON public.friendships (addressee_id);

ALTER TABLE public.friendships
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.friendships
    FROM PUBLIC, anon, authenticated;

GRANT SELECT, DELETE
    ON public.friendships TO authenticated;

GRANT INSERT (requester_id, addressee_id, status)
    ON public.friendships TO authenticated;

GRANT UPDATE (status)
    ON public.friendships TO authenticated;

CREATE POLICY friendships_read_participants
    ON public.friendships
    FOR SELECT TO authenticated
    USING (
        (SELECT auth.uid()) IN (
            requester_id, addressee_id
        )
    );

CREATE POLICY friendships_send_own
    ON public.friendships
    FOR INSERT TO authenticated
    WITH CHECK (
        requester_id = (SELECT auth.uid())
        AND status = 'pending'
    );

CREATE POLICY friendships_accept_received
    ON public.friendships
    FOR UPDATE TO authenticated
    USING (
        addressee_id = (SELECT auth.uid())
        AND status = 'pending'
    )
    WITH CHECK (
        addressee_id = (SELECT auth.uid())
        AND status = 'accepted'
    );

CREATE POLICY friendships_remove_participants
    ON public.friendships
    FOR DELETE TO authenticated
    USING (
        (SELECT auth.uid()) IN (
            requester_id, addressee_id
        )
    );

-- Recherche exacte par pseudo, sans email.
CREATE FUNCTION public.find_friend_player(
    _username text
)
RETURNS TABLE (
    id uuid,
    username text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT p.user_id, p.username
    FROM public.player_usernames p
    WHERE auth.uid() IS NOT NULL
      AND char_length(btrim(_username))
          BETWEEN 1 AND 30
      AND lower(p.username) =
          lower(btrim(_username));
$$;

-- Liste privee des demandes et des amis.
CREATE FUNCTION public.list_friendships()
RETURNS TABLE (
    id uuid,
    requester_id uuid,
    addressee_id uuid,
    status text,
    created_at timestamptz,
    requester_username text,
    addressee_username text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT
        f.id,
        f.requester_id,
        f.addressee_id,
        f.status,
        f.created_at,
        r.username,
        a.username
    FROM public.friendships f
    JOIN public.player_usernames r
        ON r.user_id = f.requester_id
    JOIN public.player_usernames a
        ON a.user_id = f.addressee_id
    WHERE auth.uid() IN (
        f.requester_id, f.addressee_id
    )
    ORDER BY f.created_at DESC;
$$;

REVOKE ALL ON FUNCTION
    public.find_friend_player(text)
    FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
    public.list_friendships()
    FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.find_friend_player(text)
    TO authenticated;

GRANT EXECUTE ON FUNCTION
    public.list_friendships()
    TO authenticated;

COMMIT;
