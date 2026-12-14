BEGIN;

DO $$
DECLARE
    v_ids CONSTANT text[] := ARRAY[
        'wakfu-yugo', 'wakfu-tristepin', 'wakfu-nox', 'wakfu-qilby',
        'wakfu-adamai', 'wakfu-amalia', 'wakfu-evangelyne', 'wakfu-ruel',
        'al-318488', 'arcane-vi', 'al-200025', 'al-200022',
        'arcane-silco', 'arcane-sevika', 'arcane-viktor', 'arcane-jayce',
        'arcane-vander', 'arcane-isha', 'arcane-mel', 'arcane-heimerdinger'
    ];
    v_before public.cards%ROWTYPE;
    v_after public.cards%ROWTYPE;
    v_count integer := 0;
BEGIN
    IF (
        SELECT count(*) FROM pg_catalog.pg_trigger
        WHERE tgrelid = 'public.cards'::regclass
          AND NOT tgisinternal AND tgenabled = 'A'
          AND tgname IN ('protect_catalogue_rows',
                         'protect_catalogue_truncate',
                         'protect_album_series_047')
    ) <> 3 THEN
        RAISE EXCEPTION 'Protections historiques manquantes';
    END IF;

    FOR v_before IN
        SELECT * FROM public.cards
        WHERE id = ANY(v_ids) ORDER BY id FOR UPDATE
    LOOP
        IF v_before.active IS DISTINCT FROM true
           OR v_before.series NOT IN ('Wakfu', 'Arcane')
           OR v_before.is_transcendance IS DISTINCT FROM false
           OR v_before.is_custom_transcendance IS DISTINCT FROM false
           OR v_before.rarity NOT IN ('rare', 'epique', 'legendaire', 'mythique')
           OR v_before.draw_packs IS DISTINCT FROM
              ARRAY['shonen', v_before.role, 'zenkai']::text[]
        THEN
            RAISE EXCEPTION 'Etat initial inattendu : %', v_before.id;
        END IF;

        UPDATE public.cards
        SET draw_packs = array_append(draw_packs, 'duo')
        WHERE id = v_before.id
        RETURNING * INTO STRICT v_after;

        IF (to_jsonb(v_before) - 'draw_packs') IS DISTINCT FROM
           (to_jsonb(v_after) - 'draw_packs') THEN
            RAISE EXCEPTION 'Modification inattendue : %', v_before.id;
        END IF;

        IF v_after.draw_packs IS DISTINCT FROM
           array_append(v_before.draw_packs, 'duo') THEN
            RAISE EXCEPTION 'Boosters incorrects : %', v_before.id;
        END IF;

        IF NOT (v_after.id = ANY(zenkai_private.pack_candidates(
            'duo', v_after.rarity, ARRAY[]::text[]
        ))) THEN
            RAISE EXCEPTION 'Carte non eligible au Pack Duo : %', v_after.id;
        END IF;

        v_count := v_count + 1;
    END LOOP;

    IF v_count <> 20 THEN
        RAISE EXCEPTION 'Nombre de cartes incorrect : %', v_count;
    END IF;

    RAISE NOTICE '20/20 cartes eligibles au Pack Duo';
END;
$$;

COMMIT;

SELECT series, rarity, count(*) AS cartes,
    count(*) FILTER (WHERE 'duo' = ANY(draw_packs)) AS cartes_pack_duo,
    count(*) FILTER (WHERE id = ANY(zenkai_private.pack_candidates(
        'duo', rarity, ARRAY[]::text[]
    ))) AS tirages_valides
FROM public.cards
WHERE series IN ('Wakfu', 'Arcane')
GROUP BY series, rarity
ORDER BY series, rarity;
