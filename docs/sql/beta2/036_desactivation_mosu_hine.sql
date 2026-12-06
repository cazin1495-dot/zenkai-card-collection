BEGIN;

DO $archive$
DECLARE
    avant jsonb;
    apres jsonb;
BEGIN
    SELECT to_jsonb(c) INTO STRICT avant
    FROM public.cards c
    WHERE id = 'al-399972'
    FOR UPDATE;

    IF avant->>'name' IS DISTINCT FROM 'Mosu Hine'
       OR avant->>'rarity' IS DISTINCT FROM 'commune' THEN
        RAISE EXCEPTION 'Identite ou rarete inattendue';
    END IF;

    UPDATE public.cards
    SET active = false
    WHERE id = 'al-399972'
      AND active IS DISTINCT FROM false;

    SELECT to_jsonb(c) INTO STRICT apres
    FROM public.cards c
    WHERE id = 'al-399972';

    IF (avant - ARRAY['active','updated_at'])
       IS DISTINCT FROM
       (apres - ARRAY['active','updated_at']) THEN
        RAISE EXCEPTION 'Modification interdite';
    END IF;

    IF apres->>'active' IS DISTINCT FROM 'false' THEN
        RAISE EXCEPTION 'Desactivation non validee';
    END IF;
END;
$archive$;

SELECT id, name, rarity, active
FROM public.cards
WHERE id = 'al-399972';

SELECT count(*) AS total_catalogue,
       count(*) FILTER (WHERE active) AS cartes_actives,
       count(*) FILTER (WHERE NOT active) AS cartes_inactives
FROM public.cards;

SELECT count(*) AS joueurs_possedant_la_carte
FROM (
    SELECT DISTINCT user_id
    FROM public.user_cards
    WHERE card_id = 'al-399972'
) possessions;

COMMIT;
