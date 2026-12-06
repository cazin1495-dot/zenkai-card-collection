
BEGIN;

DO $repair$
DECLARE
    avant jsonb;
    apres jsonb;
BEGIN
    SELECT to_jsonb(c) INTO STRICT avant
    FROM public.cards c
    WHERE id = 'pk-adamantin'
    FOR UPDATE;

    IF avant->>'rarity' IS DISTINCT FROM 'mythique' THEN
        RAISE EXCEPTION 'Rarete inattendue';
    END IF;

    IF avant->>'image_url' = 'https://legends.arceus.pokemon.com/assets/story/story_adaman.png' THEN
        RETURN;
    END IF;

    IF avant->>'image_url' IS DISTINCT FROM 'https://archives.bulbagarden.net/media/upload/0/08/Legends_Arceus_Adaman.png' THEN
        RAISE EXCEPTION 'URL actuelle inattendue';
    END IF;

    UPDATE public.cards
    SET image_url = 'https://legends.arceus.pokemon.com/assets/story/story_adaman.png'
    WHERE id = 'pk-adamantin';

    SELECT to_jsonb(c) INTO STRICT apres
    FROM public.cards c
    WHERE id = 'pk-adamantin';

    IF (avant - ARRAY['image_url','updated_at'])
       IS DISTINCT FROM
       (apres - ARRAY['image_url','updated_at']) THEN
        RAISE EXCEPTION 'Modification interdite';
    END IF;
END;
$repair$;

COMMIT;

SELECT id, name, rarity, image_url
FROM public.cards
WHERE id = 'pk-adamantin';
