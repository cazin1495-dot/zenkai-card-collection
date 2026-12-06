BEGIN;

DO $repair$
DECLARE
    avant jsonb;
    apres jsonb;
BEGIN
    SELECT to_jsonb(c) INTO STRICT avant
    FROM public.cards c
    WHERE id = 'c5-elizabeth'
    FOR UPDATE;

    IF avant->>'image_url' = 'https://s4.anilist.co/file/anilistcdn/character/large/b2946-Wr6RcgisCsbi.jpg' THEN
        RETURN;
    END IF;

    IF avant->>'image_url' IS DISTINCT FROM 'https://s4.anilist.co/file/anilistcdn/character/large/2946-Wr6RcgisCsbi.jpg' THEN
        RAISE EXCEPTION 'URL inattendue : c5-elizabeth';
    END IF;

    UPDATE public.cards
    SET image_url = 'https://s4.anilist.co/file/anilistcdn/character/large/b2946-Wr6RcgisCsbi.jpg'
    WHERE id = 'c5-elizabeth';

    SELECT to_jsonb(c) INTO STRICT apres
    FROM public.cards c
    WHERE id = 'c5-elizabeth';

    IF (avant - ARRAY['image_url','updated_at'])
       IS DISTINCT FROM
       (apres - ARRAY['image_url','updated_at']) THEN
        RAISE EXCEPTION 'Modification interdite : c5-elizabeth';
    END IF;
END;
$repair$;


DO $repair$
DECLARE
    avant jsonb;
    apres jsonb;
BEGIN
    SELECT to_jsonb(c) INTO STRICT avant
    FROM public.cards c
    WHERE id = 'c5-sakamoto'
    FOR UPDATE;

    IF avant->>'image_url' = 'https://s4.anilist.co/file/anilistcdn/character/large/b2945-HS6t9u16Tdce.jpg' THEN
        RETURN;
    END IF;

    IF avant->>'image_url' IS DISTINCT FROM 'https://s4.anilist.co/file/anilistcdn/character/large/2945-HS6t9u16Tdce.jpg' THEN
        RAISE EXCEPTION 'URL inattendue : c5-sakamoto';
    END IF;

    UPDATE public.cards
    SET image_url = 'https://s4.anilist.co/file/anilistcdn/character/large/b2945-HS6t9u16Tdce.jpg'
    WHERE id = 'c5-sakamoto';

    SELECT to_jsonb(c) INTO STRICT apres
    FROM public.cards c
    WHERE id = 'c5-sakamoto';

    IF (avant - ARRAY['image_url','updated_at'])
       IS DISTINCT FROM
       (apres - ARRAY['image_url','updated_at']) THEN
        RAISE EXCEPTION 'Modification interdite : c5-sakamoto';
    END IF;
END;
$repair$;


DO $repair$
DECLARE
    avant jsonb;
    apres jsonb;
BEGIN
    SELECT to_jsonb(c) INTO STRICT avant
    FROM public.cards c
    WHERE id = 'pc-yuzuriha'
    FOR UPDATE;

    IF avant->>'image_url' = 'https://s4.anilist.co/file/anilistcdn/character/large/124147-y3uE9rBepdad.jpg' THEN
        RETURN;
    END IF;

    IF avant->>'image_url' IS DISTINCT FROM 'https://s4.anilist.co/file/anilistcdn/character/large/b124147-y3uE9rBepdad.jpg' THEN
        RAISE EXCEPTION 'URL inattendue : pc-yuzuriha';
    END IF;

    UPDATE public.cards
    SET image_url = 'https://s4.anilist.co/file/anilistcdn/character/large/124147-y3uE9rBepdad.jpg'
    WHERE id = 'pc-yuzuriha';

    SELECT to_jsonb(c) INTO STRICT apres
    FROM public.cards c
    WHERE id = 'pc-yuzuriha';

    IF (avant - ARRAY['image_url','updated_at'])
       IS DISTINCT FROM
       (apres - ARRAY['image_url','updated_at']) THEN
        RAISE EXCEPTION 'Modification interdite : pc-yuzuriha';
    END IF;
END;
$repair$;


DO $repair$
DECLARE
    avant jsonb;
    apres jsonb;
BEGIN
    SELECT to_jsonb(c) INTO STRICT avant
    FROM public.cards c
    WHERE id = 'yz-mutsumi'
    FOR UPDATE;

    IF avant->>'image_url' = 'https://s4.anilist.co/file/anilistcdn/character/large/b162724-MOaS8OsRvdyW.jpg' THEN
        RETURN;
    END IF;

    IF avant->>'image_url' IS DISTINCT FROM 'https://cdn.myanimelist.net/images/characters/13/531035.jpg' THEN
        RAISE EXCEPTION 'URL inattendue : yz-mutsumi';
    END IF;

    UPDATE public.cards
    SET image_url = 'https://s4.anilist.co/file/anilistcdn/character/large/b162724-MOaS8OsRvdyW.jpg'
    WHERE id = 'yz-mutsumi';

    SELECT to_jsonb(c) INTO STRICT apres
    FROM public.cards c
    WHERE id = 'yz-mutsumi';

    IF (avant - ARRAY['image_url','updated_at'])
       IS DISTINCT FROM
       (apres - ARRAY['image_url','updated_at']) THEN
        RAISE EXCEPTION 'Modification interdite : yz-mutsumi';
    END IF;
END;
$repair$;


DO $repair$
DECLARE
    avant jsonb;
    apres jsonb;
BEGIN
    SELECT to_jsonb(c) INTO STRICT avant
    FROM public.cards c
    WHERE id = 'yz-ban'
    FOR UPDATE;

    IF avant->>'image_url' = 'https://s4.anilist.co/file/anilistcdn/character/large/b169997-FxobpFzn9Ooa.png' THEN
        RETURN;
    END IF;

    IF avant->>'image_url' IS DISTINCT FROM 'https://cdn.myanimelist.net/images/characters/10/544348.jpg' THEN
        RAISE EXCEPTION 'URL inattendue : yz-ban';
    END IF;

    UPDATE public.cards
    SET image_url = 'https://s4.anilist.co/file/anilistcdn/character/large/b169997-FxobpFzn9Ooa.png'
    WHERE id = 'yz-ban';

    SELECT to_jsonb(c) INTO STRICT apres
    FROM public.cards c
    WHERE id = 'yz-ban';

    IF (avant - ARRAY['image_url','updated_at'])
       IS DISTINCT FROM
       (apres - ARRAY['image_url','updated_at']) THEN
        RAISE EXCEPTION 'Modification interdite : yz-ban';
    END IF;
END;
$repair$;

COMMIT;
