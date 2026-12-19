BEGIN;

SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.cards
        WHERE id = 'sukuna-secret'
          AND rarity = 'secrete'
          AND active = false
          AND cardinality(draw_packs) = 0
    ) THEN
        RAISE EXCEPTION 'Etat de Sukuna inattendu';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'zenkai_private'
          AND p.proname = 'draw_pack_cards_with_secret'
          AND strpos(p.prosrc, 'IF random() < 0.00001 THEN') > 0
    ) THEN
        RAISE EXCEPTION 'Probabilite du tirage incorrecte';
    END IF;

    UPDATE public.cards
    SET active = true
    WHERE id = 'sukuna-secret'
      AND active = false;
END;
$$;

COMMIT;

SELECT id, name, rarity, active
FROM public.cards
WHERE id = 'sukuna-secret';
