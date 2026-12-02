-- Protection definitive des pseudos joueurs.

BEGIN;

ALTER TABLE public.player_usernames
DROP CONSTRAINT IF EXISTS player_usernames_length_check;

ALTER TABLE public.player_usernames
ADD CONSTRAINT player_usernames_length_check
CHECK (length(btrim(username)) BETWEEN 2 AND 24);

ALTER TABLE public.player_usernames
DROP CONSTRAINT IF EXISTS player_usernames_locked_check;

ALTER TABLE public.player_usernames
ADD CONSTRAINT player_usernames_locked_check
CHECK (locked IS TRUE);

DROP POLICY IF EXISTS "Insertion unique du pseudo definitif"
ON public.player_usernames;

DROP POLICY IF EXISTS "Créer son pseudo définitif une seule fois"
ON public.player_usernames;

CREATE POLICY "Créer son pseudo définitif une seule fois"
ON public.player_usernames
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = user_id
    AND locked IS TRUE
    AND length(btrim(username)) BETWEEN 2 AND 24
);

COMMIT;
