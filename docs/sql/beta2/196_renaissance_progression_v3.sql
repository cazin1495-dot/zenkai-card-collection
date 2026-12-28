-- Zenkai Beta 2 / Renaissance V3 : INSTALLATION 196.
-- A executer integralement. Tout echec avant COMMIT annule la transaction.
-- Structure et consultation uniquement : aucune ouverture, aucun sacrifice.
BEGIN;
SET LOCAL lock_timeout = '2s';

DO $guard$
BEGIN
    IF md5(pg_get_functiondef('public.renaissance_state()'::regprocedure))
        IS DISTINCT FROM '549da7ba129071eca3a039cc3ab4a37b' THEN
        RAISE EXCEPTION 'Migration 195 differente : arret';
    END IF;
    IF to_regclass('zenkai_private.renaissance_progression') IS NOT NULL
       OR to_regprocedure('public.renaissance_state_v3()') IS NOT NULL
       OR to_regprocedure('zenkai_private.renaissance_objectifs_v3(integer)') IS NOT NULL
       OR to_regprocedure('zenkai_private.renaissance_calcul_v3(jsonb,integer,bigint)') IS NOT NULL THEN
        RAISE EXCEPTION 'Objets V3 deja presents : arret';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_proc p
        WHERE p.oid = 'zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)'::regprocedure
          AND position('boosters_opened_total = boosters_opened_total + _count' in p.prosrc) > 0
    ) THEN RAISE EXCEPTION 'Compteur historique inattendu'; END IF;
END;
$guard$;

-- Rang zero implicite : aucune ligne a creer pour les joueurs actuels.
-- Seul le futur moteur de sacrifice pourra enregistrer le rang et sa borne.
CREATE TABLE zenkai_private.renaissance_progression (
    user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    rang integer NOT NULL CHECK (rang BETWEEN 1 AND 5),
    boosters_base bigint NOT NULL CHECK (boosters_base >= 0),
    derniere_renaissance timestamptz NOT NULL
);
ALTER TABLE zenkai_private.renaissance_progression ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE zenkai_private.renaissance_progression FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION zenkai_private.renaissance_objectifs_v3(_rang integer)
RETURNS TABLE (rarete text, seuil integer, ordre integer, boosters_requis integer)
LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path TO ''
AS $f$
    SELECT r.rarete, v.seuils[r.ordre], r.ordre, v.boosters
    FROM (VALUES
        (1, 2000, ARRAY[25,20,15,10,5,2]),
        (2, 3000, ARRAY[30,25,20,15,8,4]),
        (3, 4000, ARRAY[40,35,25,20,12,6]),
        (4, 5000, ARRAY[50,45,35,30,18,10]),
        (5, 7500, ARRAY[60,55,45,40,25,15])
    ) AS v(rang,boosters,seuils)
    CROSS JOIN (VALUES ('commune',1),('non_commune',2),('rare',3),
        ('epique',4),('legendaire',5),('mythique',6)) AS r(rarete,ordre)
    WHERE v.rang = _rang
    ORDER BY r.ordre;
$f$;
REVOKE ALL ON FUNCTION zenkai_private.renaissance_objectifs_v3(integer) FROM PUBLIC, anon, authenticated, service_role;

-- Fonction pure : testable sans ecrire dans un compte joueur.
CREATE FUNCTION zenkai_private.renaissance_calcul_v3(_etat jsonb, _rang integer, _base bigint)
RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path TO ''
AS $f$
DECLARE
    historique bigint := (_etat->>'boosters_historiques')::bigint;
    cycle bigint;
    suivant integer;
    requis integer;
    lignes jsonb;
    collection_ok boolean;
    niveau_ok boolean;
    boosters_ok boolean;
    transactions_ok boolean;
BEGIN
    IF _rang IS NULL OR _rang NOT BETWEEN 0 AND 5 OR _base IS NULL OR _base < 0
       OR historique IS NULL OR historique < _base OR (_rang = 0 AND _base <> 0) THEN
        RAISE EXCEPTION 'Progression Renaissance incoherente';
    END IF;
    IF _etat->>'preview_only' IS DISTINCT FROM 'true'
       OR _etat->>'execution_enabled' IS DISTINCT FROM 'false'
       OR jsonb_typeof(_etat->'collection') IS DISTINCT FROM 'array'
       OR jsonb_array_length(_etat->'collection') IS DISTINCT FROM 6 THEN
        RAISE EXCEPTION 'Etat de consultation incoherent';
    END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(_etat->'collection') AS a(c)
        WHERE (c->>'total')::bigint IS NULL OR (c->>'possedees')::bigint IS NULL
          OR (c->>'total')::bigint < 0
          OR (c->>'possedees')::bigint NOT BETWEEN 0 AND (c->>'total')::bigint
    ) OR (SELECT count(DISTINCT c->>'rarete') FROM jsonb_array_elements(_etat->'collection') AS a(c)) <> 6
       OR EXISTS (
        SELECT 1 FROM jsonb_array_elements(_etat->'collection') AS a(c)
        WHERE c->>'rarete' NOT IN ('commune','non_commune','rare','epique','legendaire','mythique')
    ) THEN RAISE EXCEPTION 'Collection Renaissance incoherente'; END IF;
    cycle := historique - _base;
    suivant := CASE WHEN _rang < 5 THEN _rang + 1 ELSE NULL END;
    SELECT max(o.boosters_requis) INTO requis FROM zenkai_private.renaissance_objectifs_v3(suivant) o;

    SELECT jsonb_agg(
        (c - 'objectif' - 'necessaires' - 'manquantes' - 'condition_validee') || jsonb_build_object(
            'objectif', o.seuil,
            'necessaires', g.necessaires,
            'manquantes', CASE WHEN suivant IS NOT NULL THEN greatest(0, g.necessaires - (c->>'possedees')::bigint) END,
            'condition_validee', CASE WHEN suivant IS NOT NULL THEN (c->>'total')::bigint > 0 AND (c->>'possedees')::bigint >= g.necessaires ELSE false END
        ) ORDER BY a.ordre
    ), coalesce(bool_and(suivant IS NOT NULL AND (c->>'total')::bigint > 0 AND (c->>'possedees')::bigint >= g.necessaires), false)
    INTO lignes, collection_ok
    FROM jsonb_array_elements(_etat->'collection') WITH ORDINALITY AS a(c,ordre)
    LEFT JOIN zenkai_private.renaissance_objectifs_v3(suivant) o ON o.rarete = c->>'rarete'
    CROSS JOIN LATERAL (SELECT ceil((c->>'total')::numeric * o.seuil / 100) AS necessaires) g;

    niveau_ok := suivant IS NOT NULL AND coalesce((_etat->>'niveau')::integer >= 350, false);
    boosters_ok := suivant IS NOT NULL AND coalesce(cycle >= requis, false);
    transactions_ok := coalesce((_etat->>'ventes_actives')::bigint = 0 AND (_etat->>'encheres_engagees')::bigint = 0 AND (_etat->>'echanges_en_cours')::bigint = 0, false);
    RETURN (_etat - 'seuil_historique_atteint') || jsonb_build_object(
        'preview_only', true, 'execution_enabled', false,
        'rang_actuel', _rang, 'rang_simule', suivant, 'rang_suivant', suivant,
        'rang_maximum_atteint', _rang = 5,
        'boosters_cycle', cycle, 'boosters_requis', requis,
        'boosters_valides', boosters_ok,
        'niveau_requis', CASE WHEN suivant IS NOT NULL THEN 350 END,
        'niveau_valide', niveau_ok, 'collection_validee', collection_ok,
        'transactions_valides', transactions_ok,
        'conditions_remplies', niveau_ok AND boosters_ok AND collection_ok AND transactions_ok,
        'collection', lignes
    );
END;
$f$;
REVOKE ALL ON FUNCTION zenkai_private.renaissance_calcul_v3(jsonb,integer,bigint) FROM PUBLIC, anon, authenticated, service_role;

-- Nouvelle RPC : l'ancienne reste intacte pour la V2.
CREATE FUNCTION public.renaissance_state_v3()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $f$
DECLARE
    u uuid := auth.uid();
    v_rang integer;
    v_base bigint;
    etat jsonb;
BEGIN
    IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE = '42501'; END IF;
    SELECT p.rang, p.boosters_base INTO v_rang, v_base
    FROM zenkai_private.renaissance_progression p WHERE p.user_id = u;
    IF NOT FOUND THEN v_rang := 0; v_base := 0; END IF;
    etat := public.renaissance_state();
    RETURN zenkai_private.renaissance_calcul_v3(etat, v_rang, v_base);
END;
$f$;
REVOKE ALL ON FUNCTION public.renaissance_state_v3() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.renaissance_state_v3() TO authenticated;

-- Tests de calcul, permissions et contrats. Aucune insertion dans la table.
DO $tests$
DECLARE
    e jsonb;
    r jsonb;
    i integer;
    v_seuils integer[];
    v_requis integer;
    v_base bigint;
    v_cycle bigint;
    v_attendus integer[][] := ARRAY[[25,20,15,10,5,2],[30,25,20,15,8,4],[40,35,25,20,12,6],[50,45,35,30,18,10],[60,55,45,40,25,15]];
    v_boosters integer[] := ARRAY[2000,3000,4000,5000,7500];
    v_raretes text[] := ARRAY['commune','non_commune','rare','epique','legendaire','mythique'];
    v_role text;
BEGIN
    SELECT jsonb_build_object('preview_only',true,'execution_enabled',false,'niveau',350,
        'boosters_historiques',17209,'ventes_actives',0,'encheres_engagees',0,'echanges_en_cours',0,
        'collection',jsonb_agg(jsonb_build_object('rarete',a.rarete,'total',101,'possedees',101) ORDER BY a.ordre))
    INTO e FROM unnest(v_raretes) WITH ORDINALITY a(rarete,ordre);
    FOR i IN 0..4 LOOP
        v_base := CASE WHEN i = 0 THEN 0 ELSE 17209 - v_boosters[i+1] END;
        v_cycle := 17209 - v_base;
        r := zenkai_private.renaissance_calcul_v3(e,i,v_base);
        IF (r->>'rang_actuel')::integer IS DISTINCT FROM i
           OR (r->>'rang_suivant')::integer IS DISTINCT FROM i+1
           OR (r->>'boosters_cycle')::bigint IS DISTINCT FROM v_cycle
           OR (r->>'boosters_requis')::integer IS DISTINCT FROM v_boosters[i+1]
           OR r->>'conditions_remplies' IS DISTINCT FROM 'true'
           OR r->>'execution_enabled' IS DISTINCT FROM 'false' THEN
            RAISE EXCEPTION 'Cycle ou rang % invalide',i;
        END IF;
        SELECT array_agg((c->>'objectif')::integer ORDER BY a.ordre) INTO v_seuils
        FROM jsonb_array_elements(r->'collection') WITH ORDINALITY a(c,ordre);
        IF EXISTS (SELECT 1 FROM generate_series(1,6) j WHERE v_seuils[j] IS DISTINCT FROM v_attendus[i+1][j])
           OR EXISTS (SELECT 1 FROM jsonb_array_elements(r->'collection') a(c)
                      WHERE (c->>'necessaires')::integer IS DISTINCT FROM ceil(101::numeric * (c->>'objectif')::integer / 100)::integer) THEN
            RAISE EXCEPTION 'Seuils ou arrondis invalides pour le rang %',i+1;
        END IF;
    END LOOP;
    r := zenkai_private.renaissance_calcul_v3(e,1,17209);
    IF r->>'boosters_cycle' IS DISTINCT FROM '0' OR r->>'boosters_valides' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'Reset du cycle invalide'; END IF;
    r := zenkai_private.renaissance_calcul_v3(jsonb_set(e,'{boosters_historiques}','20208'),1,17209);
    IF r->>'boosters_cycle' IS DISTINCT FROM '2999' OR r->>'conditions_remplies' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'Seuil boosters moins un invalide'; END IF;
    r := zenkai_private.renaissance_calcul_v3(jsonb_set(e,'{boosters_historiques}','20209'),1,17209);
    IF r->>'boosters_cycle' IS DISTINCT FROM '3000' OR r->>'conditions_remplies' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Seuil boosters exact invalide'; END IF;
    r := zenkai_private.renaissance_calcul_v3(jsonb_set(e,'{collection,0,possedees}','25'),0,0);
    IF r#>>'{collection,0,necessaires}' IS DISTINCT FROM '26' OR r#>>'{collection,0,manquantes}' IS DISTINCT FROM '1' OR r->>'collection_validee' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'Seuil collection moins un invalide'; END IF;
    r := zenkai_private.renaissance_calcul_v3(jsonb_set(e,'{collection,0,possedees}','26'),0,0);
    IF r->>'conditions_remplies' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Seuil collection exact invalide'; END IF;
    r := zenkai_private.renaissance_calcul_v3(jsonb_set(e,'{collection,0}', '{"rarete":"commune","total":0,"possedees":0}'),0,0);
    IF r->>'collection_validee' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'Catalogue vide accepte'; END IF;
    r := zenkai_private.renaissance_calcul_v3(jsonb_set(e,'{niveau}','349'),0,0);
    IF r->>'conditions_remplies' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'Niveau 349 accepte'; END IF;
    FOREACH v_role IN ARRAY ARRAY['ventes_actives','encheres_engagees','echanges_en_cours'] LOOP
        r := zenkai_private.renaissance_calcul_v3(jsonb_set(e,ARRAY[v_role],'1'),0,0);
        IF r->>'conditions_remplies' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'Transaction active acceptee : %',v_role; END IF;
    END LOOP;
    r := zenkai_private.renaissance_calcul_v3(e,5,17209);
    IF r->>'rang_maximum_atteint' IS DISTINCT FROM 'true' OR r->>'rang_suivant' IS NOT NULL
       OR r->>'boosters_requis' IS NOT NULL OR r->>'conditions_remplies' IS DISTINCT FROM 'false'
       OR EXISTS (SELECT 1 FROM jsonb_array_elements(r->'collection') a(c) WHERE c->>'objectif' IS NOT NULL OR c->>'condition_validee' IS DISTINCT FROM 'false') THEN
        RAISE EXCEPTION 'Rang final invalide';
    END IF;
    BEGIN
        PERFORM zenkai_private.renaissance_calcul_v3(e,1,17210);
        RAISE EXCEPTION 'Base superieure a historique acceptee' USING ERRCODE = '22000';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Progression Renaissance incoherente' THEN RAISE; END IF;
    END;
    IF EXISTS (SELECT 1 FROM zenkai_private.renaissance_progression) THEN RAISE EXCEPTION 'Table non vide'; END IF;
    IF NOT (SELECT relrowsecurity FROM pg_catalog.pg_class WHERE oid = 'zenkai_private.renaissance_progression'::regclass) THEN RAISE EXCEPTION 'RLS absente'; END IF;
    FOREACH v_role IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
        IF has_table_privilege(v_role,'zenkai_private.renaissance_progression','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
           OR has_function_privilege(v_role,'zenkai_private.renaissance_calcul_v3(jsonb,integer,bigint)','EXECUTE')
           OR has_function_privilege(v_role,'zenkai_private.renaissance_objectifs_v3(integer)','EXECUTE') THEN
            RAISE EXCEPTION 'Acces prive accorde a %',v_role;
        END IF;
    END LOOP;
    IF NOT has_function_privilege('authenticated','public.renaissance_state_v3()','EXECUTE')
       OR has_function_privilege('anon','public.renaissance_state_v3()','EXECUTE')
       OR has_function_privilege('service_role','public.renaissance_state_v3()','EXECUTE')
       OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc p WHERE p.oid='public.renaissance_state_v3()'::regprocedure AND p.prosecdef AND p.provolatile='s' AND p.pronargs=0 AND 'search_path=""'=ANY(p.proconfig)) THEN
        RAISE EXCEPTION 'Permissions ou contrat RPC invalides';
    END IF;
END;
$tests$;

-- Une seule lecture du catalogue avec un vrai compte (aucune mutation).
DO $identity$
DECLARE u uuid;
BEGIN
    SELECT id INTO STRICT u FROM public.profiles WHERE lower(username)='dai';
    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u::text,'role','authenticated')::text,true);
END;
$identity$;
SET LOCAL ROLE authenticated;
DO $real$
DECLARE r jsonb; h bigint; n integer;
BEGIN
    SELECT boosters_opened_total,level,public.renaissance_state_v3()
    INTO STRICT h,n,r FROM public.profiles WHERE id=auth.uid();
    IF r->>'rang_actuel' IS DISTINCT FROM '0' OR r->>'rang_suivant' IS DISTINCT FROM '1'
       OR (r->>'boosters_historiques')::bigint IS DISTINCT FROM h
       OR (r->>'boosters_cycle')::bigint IS DISTINCT FROM h
       OR (r->>'niveau')::integer IS DISTINCT FROM n
       OR r->>'boosters_requis' IS DISTINCT FROM '2000'
       OR r->>'execution_enabled' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'Compte reel incoherent'; END IF;
END;
$real$;
SELECT set_config('request.jwt.claim.sub','',true);
SELECT set_config('request.jwt.claims','{}',true);
DO $auth$
BEGIN
    IF auth.uid() IS NOT NULL THEN RAISE EXCEPTION 'Identite non effacee'; END IF;
    BEGIN
        PERFORM public.renaissance_state_v3();
        RAISE EXCEPTION 'Acces sans identite autorise';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM <> 'Authentification requise' THEN RAISE; END IF;
    END;
END;
$auth$;
RESET ROLE;
-- Derniere verification avant validation definitive.
DO $final_guard$
BEGIN
    IF md5(pg_get_functiondef('public.renaissance_state()'::regprocedure))
       IS DISTINCT FROM '549da7ba129071eca3a039cc3ab4a37b'
       OR EXISTS (SELECT 1 FROM zenkai_private.renaissance_progression) THEN
        RAISE EXCEPTION 'V2 modifiee ou progression non vide';
    END IF;
END;
$final_guard$;
COMMIT;
SELECT
    to_regclass('zenkai_private.renaissance_progression') IS NOT NULL
      AND to_regprocedure('public.renaissance_state_v3()') IS NOT NULL
      AND to_regprocedure('zenkai_private.renaissance_objectifs_v3(integer)') IS NOT NULL
      AND to_regprocedure('zenkai_private.renaissance_calcul_v3(jsonb,integer,bigint)') IS NOT NULL AS migration_installee,
    md5(pg_get_functiondef('public.renaissance_state()'::regprocedure)) = '549da7ba129071eca3a039cc3ab4a37b' AS v2_intacte,
    (SELECT count(*) FROM zenkai_private.renaissance_progression) AS lignes_progression,
    has_function_privilege('authenticated','public.renaissance_state_v3()','EXECUTE') AS acces_authentifie,
    NOT has_function_privilege('anon','public.renaissance_state_v3()','EXECUTE') AS acces_anonyme_interdit,
    md5(pg_get_functiondef('public.renaissance_state_v3()'::regprocedure)) AS hash_rpc_v3;
