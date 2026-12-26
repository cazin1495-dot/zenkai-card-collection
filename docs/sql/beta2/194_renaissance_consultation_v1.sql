-- Zenkai Beta 2 : Renaissance, consultation V1 uniquement.
-- Numero de migration a verifier dans le depot avant archivage.
-- Aucun changement des donnees joueurs ou fonctions existantes.
BEGIN;

CREATE FUNCTION public.renaissance_state()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    resultat jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    WITH objectifs(rarete, seuil, ordre) AS (
        VALUES
            ('commune', 60, 1),
            ('non_commune', 55, 2),
            ('rare', 50, 3),
            ('epique', 40, 4),
            ('legendaire', 20, 5),
            ('mythique', 10, 6)
    ),
    catalogue AS (
        SELECT id, rarity::text AS rarete
        FROM public.cards
        WHERE active
          AND cardinality(draw_packs) > 0
          AND lower(id) NOT LIKE 'noel-%'
          AND NOT is_transcendance
          AND NOT is_custom_transcendance
    ),
    possession AS MATERIALIZED (
        SELECT DISTINCT card_id
        FROM public.user_cards
        WHERE user_id = u
    ),
    progression AS (
        SELECT
            o.rarete,
            o.seuil,
            o.ordre,
            count(c.id) AS total,
            count(p.card_id) AS possedees,
            ceil(count(c.id) * o.seuil / 100.0)
                AS necessaires
        FROM objectifs o
        LEFT JOIN catalogue c
            ON c.rarete = o.rarete
        LEFT JOIN possession p
            ON p.card_id = c.id
        GROUP BY o.rarete, o.seuil, o.ordre
    )
    SELECT jsonb_build_object(
        'preview_only', true,
        'execution_enabled', false,
        'rang_actuel', NULL,
        'rang_simule', 1,
        'niveau', p.level,
        'niveau_requis', 350,
        'niveau_valide', p.level >= 350,
        'boosters_historiques',
            p.boosters_opened_total,
        'boosters_cycle', NULL,
        'boosters_requis', 2000,
        'seuil_historique_atteint',
            p.boosters_opened_total >= 2000,
        'ventes_actives', (
            SELECT count(*)
            FROM public.market_listings m
            WHERE m.seller_id = u
              AND m.status = 'active'
        ),
        'encheres_engagees', (
            SELECT count(*)
            FROM public.market_listings m
            WHERE m.auction_bidder_id = u
              AND m.status = 'active'
        ),
        'echanges_en_cours', (
            SELECT count(*)
            FROM public.trade_offers t
            WHERE t.status = 'pending'
              AND (
                  t.sender_id = u
                  OR t.receiver_id = u
              )
        ),
        'collection', (
            SELECT jsonb_agg(
                jsonb_build_object(
                    'rarete', g.rarete,
                    'total', g.total,
                    'possedees', g.possedees,
                    'objectif', g.seuil,
                    'necessaires', g.necessaires,
                    'manquantes',
                        greatest(
                            0,
                            g.necessaires - g.possedees
                        ),
                    'pourcentage',
                        round(
                            100.0 * g.possedees
                            / nullif(g.total, 0), 2
                        ),
                    'condition_validee',
                        g.total > 0
                        AND g.possedees >= g.necessaires
                ) ORDER BY g.ordre
            )
            FROM progression g
        )
    )
    INTO STRICT resultat
    FROM public.profiles p
    WHERE p.id = u;

    RETURN resultat;
END;
$function$;

REVOKE ALL ON FUNCTION public.renaissance_state()
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.renaissance_state()
TO authenticated;

DO $$
BEGIN
    IF has_function_privilege(
        'anon', 'public.renaissance_state()', 'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Acces anonyme interdit';
    END IF;
    IF NOT has_function_privilege(
        'authenticated', 'public.renaissance_state()', 'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Permission manquante';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_proc p
        WHERE p.oid = 'public.renaissance_state()'::regprocedure
          AND p.prosecdef
          AND p.provolatile = 's'
          AND p.pronargs = 0
          AND p.prorettype = 'jsonb'::regtype
          AND 'search_path=""' = ANY(p.proconfig)
    ) THEN
        RAISE EXCEPTION 'Configuration de securite incorrecte';
    END IF;
END;
$$;

COMMIT;

SELECT
    true AS installation_validee,
    p.provolatile = 's' AS fonction_stable,
    p.prosecdef AS security_definer,
    NOT has_function_privilege(
        'anon', p.oid, 'EXECUTE'
    ) AS acces_anonyme_interdit,
    has_function_privilege(
        'authenticated', p.oid, 'EXECUTE'
    ) AS acces_authentifie_autorise,
    md5(pg_get_functiondef(p.oid)) AS hash_fonction
FROM pg_catalog.pg_proc p
WHERE p.oid = 'public.renaissance_state()'::regprocedure;
