BEGIN;

SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
    IF (
        SELECT md5(prosrc)
        FROM pg_proc
        WHERE oid = to_regprocedure(
            'zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'
        )
    ) IS DISTINCT FROM 'f2f5952a80ffc796d70b05094d2efa00' THEN
        RAISE EXCEPTION 'Moteur de tirage inattendu';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.cards
        WHERE id = 'sukuna-secret'
        AND active
        AND rarity = 'secrete'
    ) THEN
        RAISE EXCEPTION 'Protection Sukuna';
    END IF;

    UPDATE public.cards
    SET active = true
    WHERE id = 'luffy-secret'
    AND rarity = 'secrete'
    AND NOT active
    AND cardinality(draw_packs) = 0
    AND NOT is_transcendance
    AND NOT is_custom_transcendance;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Luffy absent, deja actif ou invalide';
    END IF;

    RAISE NOTICE 'LUFFY GEAR 5 OFFICIELLEMENT ACTIVE';
END;
$$;

SELECT id, name, rarity, active
FROM public.cards
WHERE id IN ('sukuna-secret', 'luffy-secret')
ORDER BY id;

COMMIT;