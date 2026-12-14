-- Zenkai Beta 2 : correction de l'illustration de Caitlyn Kiramman.
-- Executer uniquement apres verification de l'image sur Cloudflare.
BEGIN;

DO $$
DECLARE
    v_before public.cards%ROWTYPE;
    v_after public.cards%ROWTYPE;
BEGIN
    IF (SELECT count(*) FROM pg_catalog.pg_trigger
        WHERE tgrelid = 'public.cards'::regclass
          AND NOT tgisinternal
          AND tgenabled = 'A'
          AND tgname IN ('protect_catalogue_rows',
                         'protect_catalogue_truncate',
                         'protect_album_series_047')) <> 3 THEN
        RAISE EXCEPTION 'Protections historiques du catalogue manquantes';
    END IF;

    SELECT * INTO STRICT v_before
    FROM public.cards
    WHERE id = 'al-200022'
    FOR UPDATE;

    IF v_before.name IS DISTINCT FROM 'Caitlyn Kiramman'
       OR v_before.series IS DISTINCT FROM 'Arcane'
       OR v_before.rarity IS DISTINCT FROM 'legendaire'
       OR v_before.active IS DISTINCT FROM true
       OR v_before.image_url IS DISTINCT FROM
          'https://s4.anilist.co/file/anilistcdn/character/large/b200022-IroSA35DKvdW.png' THEN
        RAISE EXCEPTION 'Etat initial de Caitlyn inattendu : aucune modification';
    END IF;

    UPDATE public.cards
    SET image_url = '/arcane-caitlyn.webp'
    WHERE id = v_before.id
    RETURNING * INTO STRICT v_after;

    IF v_after.image_url IS DISTINCT FROM '/arcane-caitlyn.webp'
       OR (to_jsonb(v_after) - 'image_url') IS DISTINCT FROM
          (to_jsonb(v_before) - 'image_url') THEN
        RAISE EXCEPTION 'Modification inattendue : transaction annulee';
    END IF;
END;
$$;

COMMIT;

SELECT id, name, series, rarity, image_url, active
FROM public.cards
WHERE id = 'al-200022';
