-- Renforcement des permissions SQL.
-- Conservation des regles RLS existantes.

BEGIN;

REVOKE TRUNCATE, TRIGGER, REFERENCES
ON TABLE
    public.cards,
    public.card_rarity_overrides,
    public.player_usernames
FROM PUBLIC, anon, authenticated;

REVOKE INSERT, UPDATE, DELETE
ON public.cards
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.cards
TO anon, authenticated;

REVOKE INSERT, UPDATE, DELETE
ON public.card_rarity_overrides
FROM PUBLIC, anon;

GRANT SELECT ON public.card_rarity_overrides
TO anon, authenticated;

GRANT INSERT, UPDATE, DELETE
ON public.card_rarity_overrides
TO authenticated;

REVOKE SELECT, INSERT
ON public.player_usernames
FROM PUBLIC, anon;

REVOKE UPDATE, DELETE
ON public.player_usernames
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT
ON public.player_usernames
TO authenticated;

COMMIT;
