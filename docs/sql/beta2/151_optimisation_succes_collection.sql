BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
CREATE OR REPLACE FUNCTION zenkai_private.observe_collection_achievements()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    c public.cards%ROWTYPE;
    p public.profiles%ROWTYPE;
    unique_count integer;
BEGIN
    SELECT * INTO STRICT p FROM public.profiles WHERE id = NEW.user_id FOR UPDATE;
    IF p.achievement_unique_peak >= 25 AND p.achievement_mythic AND p.achievement_transcendance THEN
        RETURN NEW;
    END IF;
    unique_count := p.achievement_unique_peak;
    IF unique_count < 25 THEN
        SELECT count(DISTINCT uc.card_id) INTO unique_count FROM public.user_cards uc WHERE uc.user_id = NEW.user_id;
    END IF;
    SELECT * INTO STRICT c FROM public.cards WHERE id = NEW.card_id;
    UPDATE public.profiles
    SET achievement_unique_peak = greatest(achievement_unique_peak, unique_count),
        achievement_mythic = achievement_mythic OR (c.rarity = 'mythique' AND NOT c.is_transcendance AND NOT c.is_custom_transcendance),
        achievement_transcendance = achievement_transcendance OR NEW.transcended OR c.is_transcendance OR c.is_custom_transcendance OR c.rarity = 'transcendance'
    WHERE id = NEW.user_id
      AND (achievement_unique_peak IS DISTINCT FROM greatest(achievement_unique_peak, unique_count)
        OR achievement_mythic IS DISTINCT FROM (achievement_mythic OR (c.rarity = 'mythique' AND NOT c.is_transcendance AND NOT c.is_custom_transcendance))
        OR achievement_transcendance IS DISTINCT FROM (achievement_transcendance OR NEW.transcended OR c.is_transcendance OR c.is_custom_transcendance OR c.rarity = 'transcendance'));
    RETURN NEW;
END;
$function$;
COMMIT;
