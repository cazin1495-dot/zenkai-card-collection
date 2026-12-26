-- Zenkai Beta 2 : nouveaux seuils Renaissance (consultation uniquement).
-- Ne modifie aucune table ni aucune donnee joueur.
-- Numero 195 a verifier avant archivage dans le depot.
BEGIN;

DO $migration$
DECLARE
    ancienne_definition text;
    nouvelle_definition text;
    ancien_bloc constant text := $ancien$            ('commune', 60, 1),
            ('non_commune', 55, 2),
            ('rare', 50, 3),
            ('epique', 40, 4),
            ('legendaire', 20, 5),
            ('mythique', 10, 6)$ancien$;
    nouveau_bloc constant text := $nouveau$            ('commune', 25, 1),
            ('non_commune', 20, 2),
            ('rare', 15, 3),
            ('epique', 10, 4),
            ('legendaire', 5, 5),
            ('mythique', 2, 6)$nouveau$;
BEGIN
    ancienne_definition := pg_get_functiondef('public.renaissance_state()'::regprocedure);
    IF md5(ancienne_definition) IS DISTINCT FROM 'b022d1e8afcd829ce8df6a8682243926' THEN
        RAISE EXCEPTION 'Empreinte de la migration 194 inattendue : %', md5(ancienne_definition);
    END IF;
    IF (length(ancienne_definition) - length(replace(ancienne_definition, ancien_bloc, ''))) <> length(ancien_bloc) THEN
        RAISE EXCEPTION 'Bloc des anciens seuils absent ou multiple';
    END IF;
    nouvelle_definition := replace(ancienne_definition, ancien_bloc, nouveau_bloc);
    EXECUTE nouvelle_definition;
    IF pg_get_functiondef('public.renaissance_state()'::regprocedure) IS DISTINCT FROM nouvelle_definition THEN
        RAISE EXCEPTION 'Definition installee differente de la modification attendue';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_proc p
        WHERE p.oid = 'public.renaissance_state()'::regprocedure
          AND p.prosecdef AND p.provolatile = 's' AND p.pronargs = 0
          AND p.prorettype = 'jsonb'::regtype
          AND 'search_path=""' = ANY(p.proconfig)
          AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
          AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
          AND NOT has_function_privilege('service_role', p.oid, 'EXECUTE')
    ) THEN
        RAISE EXCEPTION 'Configuration ou permissions inattendues';
    END IF;
END;
$migration$;

-- Tester la fonction en tant que joueur, sans mutation de son compte.
DO $identity$
DECLARE v_user uuid;
BEGIN
    SELECT id INTO STRICT v_user FROM public.profiles WHERE lower(username) = 'dai';
    PERFORM set_config('request.jwt.claim.sub', v_user::text, true);
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
END;
$identity$;

SET LOCAL ROLE authenticated;

DO $tests$
DECLARE r jsonb;
BEGIN
    r := public.renaissance_state();
    IF r->>'preview_only' IS DISTINCT FROM 'true'
       OR r->>'execution_enabled' IS DISTINCT FROM 'false'
       OR r->>'rang_actuel' IS NOT NULL
       OR r->>'boosters_cycle' IS NOT NULL
       OR r->>'rang_simule' IS DISTINCT FROM '1'
       OR r->>'niveau_requis' IS DISTINCT FROM '350'
       OR r->>'boosters_requis' IS DISTINCT FROM '2000'
       OR jsonb_array_length(r->'collection') IS DISTINCT FROM 6 THEN
        RAISE EXCEPTION 'Contrat de consultation invalide';
    END IF;
    IF EXISTS (
        SELECT 1
        FROM (VALUES ('commune',25), ('non_commune',20), ('rare',15),
                     ('epique',10), ('legendaire',5), ('mythique',2)) AS o(rarete,seuil)
        LEFT JOIN LATERAL (
            SELECT count(*) AS n, min((c->>'objectif')::integer) AS objectif,
                   bool_and(
                       (c->>'total')::bigint >= 0
                       AND (c->>'possedees')::bigint BETWEEN 0 AND (c->>'total')::bigint
                       AND (c->>'necessaires')::bigint = ceil((c->>'total')::numeric * o.seuil / 100)
                       AND (c->>'manquantes')::bigint = greatest(0, (c->>'necessaires')::bigint - (c->>'possedees')::bigint)
                       AND (c->>'condition_validee')::boolean = ((c->>'total')::bigint > 0 AND (c->>'possedees')::bigint >= (c->>'necessaires')::bigint)
                   ) AS coherent
            FROM jsonb_array_elements(r->'collection') AS a(c)
            WHERE c->>'rarete' = o.rarete
        ) g ON true
        WHERE g.n <> 1 OR g.objectif IS DISTINCT FROM o.seuil OR g.coherent IS DISTINCT FROM true
    ) THEN
        RAISE EXCEPTION 'Seuils ou progression incoherents';
    END IF;
END;
$tests$;

SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '{}', true);
DO $auth$
BEGIN
    IF auth.uid() IS NOT NULL THEN RAISE EXCEPTION 'Identite non effacee'; END IF;
    BEGIN
        PERFORM public.renaissance_state();
        RAISE EXCEPTION 'Acces sans identite autorise';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM <> 'Authentification requise' THEN RAISE; END IF;
    END;
END;
$auth$;
RESET ROLE;

COMMIT;

SELECT
    true AS migration_validee,
    true AS six_nouveaux_seuils_valides,
    true AS progression_coherente,
    true AS protection_auth_validee,
    p.provolatile = 's' AS fonction_stable,
    p.prosecdef AS security_definer,
    NOT has_function_privilege('anon',p.oid,'EXECUTE') AS acces_anonyme_interdit,
    has_function_privilege('authenticated',p.oid,'EXECUTE') AS acces_authentifie_autorise,
    md5(pg_get_functiondef(p.oid)) AS hash_fonction
FROM pg_catalog.pg_proc p
WHERE p.oid = 'public.renaissance_state()'::regprocedure;
