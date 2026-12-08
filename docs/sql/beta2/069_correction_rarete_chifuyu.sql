BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

LOCK TABLE public.cards IN ACCESS EXCLUSIVE MODE;

LOCK TABLE public.market_listings
IN SHARE ROW EXCLUSIVE MODE;

DO $migration$
DECLARE
    v_original text;
    v_temporary text;
    v_before public.cards%ROWTYPE;
    v_after public.cards%ROWTYPE;
    v_metadata jsonb;
BEGIN
    SELECT pg_get_functiondef(
        'zenkai_private.protect_catalogue()'::regprocedure
    )
    INTO STRICT v_original;

    SELECT *
    INTO STRICT v_before
    FROM public.cards
    WHERE id = 'tr-chifuyu';

    IF v_before.name IS DISTINCT FROM 'Chifuyu Matsuno'
       OR v_before.rarity IS DISTINCT FROM 'legendaire'
       OR v_before.active IS DISTINCT FROM true
       OR v_before.is_transcendance IS DISTINCT FROM false
       OR v_before.is_custom_transcendance IS DISTINCT FROM false
       OR v_before.metadata->'source'->>'rarity'
          IS DISTINCT FROM 'legendaire'
       OR v_before.metadata->'source'->>'serverRarity'
          IS DISTINCT FROM 'legendaire'
    THEN
        RAISE EXCEPTION 'Etat initial inattendu';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.market_listings
        WHERE card_id = 'tr-chifuyu'
    ) THEN
        RAISE EXCEPTION 'Annonces marche detectees';
    END IF;

    IF (
        SELECT count(*)
        FROM pg_trigger
        WHERE tgrelid = 'public.cards'::regclass
          AND tgname IN (
              'protect_catalogue_rows',
              'protect_catalogue_truncate'
          )
          AND tgenabled = 'A'
          AND tgfoid =
              'zenkai_private.protect_catalogue()'::regprocedure
    ) <> 2 THEN
        RAISE EXCEPTION 'Protections inattendues';
    END IF;

    v_temporary := replace(
        v_original,
        'IF NEW.rarity IS DISTINCT FROM OLD.rarity THEN',
        $exception$
        IF NEW.rarity IS DISTINCT FROM OLD.rarity
           AND NOT (
               OLD.id = 'tr-chifuyu'
               AND NEW.id = 'tr-chifuyu'
               AND OLD.rarity = 'legendaire'
               AND NEW.rarity = 'mythique'
           )
        THEN
        $exception$
    );

    IF v_temporary = v_original THEN
        RAISE EXCEPTION 'Protection originale non reconnue';
    END IF;

    EXECUTE v_temporary;

    v_metadata := jsonb_set(
        jsonb_set(
            v_before.metadata,
            '{source,rarity}',
            '"mythique"'::jsonb,
            false
        ),
        '{source,serverRarity}',
        '"mythique"'::jsonb,
        false
    );

    UPDATE public.cards
    SET rarity = 'mythique',
        metadata = v_metadata
    WHERE id = 'tr-chifuyu'
    RETURNING * INTO STRICT v_after;

    IF to_jsonb(v_after) IS DISTINCT FROM (
        to_jsonb(v_before) ||
        jsonb_build_object(
            'rarity', 'mythique',
            'metadata', v_metadata
        )
    ) THEN
        RAISE EXCEPTION 'Modification inattendue';
    END IF;

    EXECUTE v_original;

    IF pg_get_functiondef(
        'zenkai_private.protect_catalogue()'::regprocedure
    ) IS DISTINCT FROM v_original THEN
        RAISE EXCEPTION 'Protection non restauree';
    END IF;

    -- Verification du verrouillage apres correction.
    BEGIN
        UPDATE public.cards
        SET rarity = 'legendaire'
        WHERE id = 'tr-chifuyu';

        RAISE EXCEPTION 'TEST DE PROTECTION ECHOUE';

    EXCEPTION
        WHEN raise_exception THEN
            IF SQLERRM <> 'Rarete historique protegee' THEN
                RAISE;
            END IF;
    END;

    RAISE NOTICE 'CHIFUYU MYTHIQUE';
    RAISE NOTICE 'PROTECTION ORIGINALE RESTAUREE';
    RAISE NOTICE 'RETOUR EN LEGENDAIRE BLOQUE';
END;
$migration$;

COMMIT;

SELECT
    c.id,
    c.name,
    c.rarity,
    c.metadata->'source'->>'rarity' AS source_rarity,
    c.metadata->'source'->>'serverRarity' AS server_rarity,
    (
        SELECT count(*)
        FROM public.user_cards u
        WHERE u.card_id = c.id
    ) AS exemplaires_possedes,
    (
        SELECT count(*)
        FROM pg_trigger
        WHERE tgrelid = 'public.cards'::regclass
          AND tgname IN (
              'protect_catalogue_rows',
              'protect_catalogue_truncate'
          )
          AND tgenabled = 'A'
    ) AS protections_actives
FROM public.cards c
WHERE c.id = 'tr-chifuyu';
