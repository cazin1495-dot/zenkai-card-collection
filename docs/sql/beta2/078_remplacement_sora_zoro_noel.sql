-- Migration appliquee en production le 10 decembre 2026.
-- Archive : ne pas reexecuter sur la production.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
LOCK TABLE public.cards, public.user_cards, public.market_listings,
    zenkai_private.christmas_offers, zenkai_private.christmas_purchases,
    zenkai_private.card_favorites, zenkai_private.card_discoveries
IN SHARE ROW EXCLUSIVE MODE;
DO $$
DECLARE
    v_description CONSTANT text := 'Le sabreur aux trois lames célèbre Noël dans un village enneigé, enveloppé d’une écharpe rouge et de son aura légendaire.';
    v_updated integer;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.cards WHERE id = 'noel-007'
        AND name = 'Sora' AND series = 'Kingdom Hearts' AND rarity = 'mythique'
        AND popularity = 25000 AND active = true AND metadata->'source'->>'name' = 'Sora') THEN
        RAISE EXCEPTION 'Carte Sora non conforme';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM zenkai_private.christmas_offers WHERE card_id = 'noel-007' AND price_zen = 6000 AND on_sale = true) THEN
        RAISE EXCEPTION 'Offre Noel non conforme';
    END IF;
    IF EXISTS (SELECT 1 FROM public.user_cards WHERE card_id = 'noel-007')
        OR EXISTS (SELECT 1 FROM public.market_listings WHERE card_id = 'noel-007')
        OR EXISTS (SELECT 1 FROM zenkai_private.christmas_purchases WHERE card_id = 'noel-007')
        OR EXISTS (SELECT 1 FROM zenkai_private.card_favorites WHERE card_id = 'noel-007')
        OR EXISTS (SELECT 1 FROM zenkai_private.card_discoveries WHERE card_id = 'noel-007') THEN
        RAISE EXCEPTION 'Sora possede ou utilise : remplacement annule';
    END IF;
    UPDATE public.cards SET name = 'Roronoa Zoro', title = 'One Piece · NOËL-007',
        series = 'One Piece', description = v_description,
        metadata = jsonb_set(metadata, '{source}', (metadata->'source') || jsonb_build_object(
            'name', 'Roronoa Zoro', 'title', 'One Piece · NOËL-007',
            'series', 'One Piece', 'description', v_description))
    WHERE id = 'noel-007';
    GET DIAGNOSTICS v_updated = ROW_COUNT;
    IF v_updated <> 1 THEN RAISE EXCEPTION 'Nombre de cartes modifiees incorrect'; END IF;
    RAISE NOTICE 'Remplacement Sora par Zoro valide';
END;
$$;
COMMIT;
SELECT c.id, c.name, c.title, c.series, c.rarity, c.popularity, c.image_url,
    c.metadata->'source' AS metadata_source, o.price_zen, o.on_sale
FROM public.cards c JOIN zenkai_private.christmas_offers o ON o.card_id = c.id
WHERE c.id = 'noel-007';
