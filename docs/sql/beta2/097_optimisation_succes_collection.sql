-- Zenkai Beta 2 : optimisation des succes, prototype non installe.
CREATE OR REPLACE FUNCTION zenkai_private.observe_collection_achievements()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    c public.cards%ROWTYPE;
    unique_count integer;
BEGIN
    SELECT * INTO STRICT c
    FROM public.cards
    WHERE id = NEW.card_id;

    PERFORM 1
    FROM public.profiles
    WHERE id = NEW.user_id
    FOR UPDATE;

    SELECT count(DISTINCT uc.card_id)
    INTO unique_count
    FROM public.user_cards uc
    WHERE uc.user_id = NEW.user_id;

    UPDATE public.profiles
    SET achievement_unique_peak = greatest(
            achievement_unique_peak, unique_count
        ),
        achievement_mythic = achievement_mythic OR (
            c.rarity = 'mythique'
            AND NOT c.is_transcendance
            AND NOT c.is_custom_transcendance
        ),
        achievement_transcendance =
            achievement_transcendance
            OR NEW.transcended
            OR c.is_transcendance
            OR c.is_custom_transcendance
            OR c.rarity = 'transcendance'
    WHERE id = NEW.user_id
      AND (
          achievement_unique_peak IS DISTINCT FROM greatest(achievement_unique_peak, unique_count)
          OR achievement_mythic IS DISTINCT FROM (achievement_mythic OR (c.rarity = 'mythique' AND NOT c.is_transcendance AND NOT c.is_custom_transcendance))
          OR achievement_transcendance IS DISTINCT FROM (achievement_transcendance OR NEW.transcended OR c.is_transcendance OR c.is_custom_transcendance OR c.rarity = 'transcendance')
      );

    RETURN NEW;
END;
$$;
