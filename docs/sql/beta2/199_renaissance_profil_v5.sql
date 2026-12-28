-- Zenkai 199 : compatibilite du profil public + lectures d'apparence V5.
-- Installation definitive apres simulation validee. Aucun changement de compte, aucun sacrifice.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

DO $install$
DECLARE
    v_original text;
    v_restored text;
    v_acl aclitem[];
    v_owner oid;
    r record;
BEGIN
    IF to_regprocedure('public.get_friend_profile_v5(uuid)') IS NOT NULL
       OR to_regprocedure('public.renaissance_profile_level_v5()') IS NOT NULL THEN
        RAISE EXCEPTION 'Une RPC 199 existe deja';
    END IF;
    IF to_regprocedure('zenkai_private.renaissance_effective_level(uuid,integer)') IS NULL
       OR (SELECT count(*) FROM zenkai_private.renaissance_execution_config WHERE singleton AND NOT enabled) <> 1
       OR has_function_privilege('authenticated','public.renaissance_execute_v5(uuid,integer,text)','EXECUTE')
       OR EXISTS (SELECT 1 FROM zenkai_private.renaissance_execution_receipts)
       OR EXISTS (SELECT 1 FROM zenkai_private.renaissance_progression) THEN
        RAISE EXCEPTION 'Moteur 198 non verrouille ou etat inattendu';
    END IF;
    FOR r IN SELECT * FROM (VALUES
        ('public.renaissance_state_v3()', 'a5516b285314c73359984a951a31e7ce'),
        ('public.renaissance_quote_v4()', 'acb1e2202027b71de06d1a9ccd3313d4')
    ) v(signature, expected) LOOP
        IF md5(pg_get_functiondef(r.signature::regprocedure)) IS DISTINCT FROM r.expected THEN
            RAISE EXCEPTION 'Dependance modifiee : %', r.signature;
        END IF;
    END LOOP;

    -- SQL 198 a ajoute un seul champ au JSON public historique.
    -- Le parseur du frontend deja publie est strict : retablir le contrat exact.
    SELECT pg_get_functiondef(p.oid), p.proacl, p.proowner
      INTO STRICT v_original, v_acl, v_owner
      FROM pg_catalog.pg_proc p
      WHERE p.oid = 'public.get_friend_profile(uuid)'::regprocedure;
    IF md5(v_original) IS DISTINCT FROM '8031eb317aa4aa5bed6bc69ad2582d5b'
       OR md5(replace(v_original,chr(13),'')) IS DISTINCT FROM 'be4d808720d0f699bcde79c0a4e96d18' THEN
        RAISE EXCEPTION 'get_friend_profile ne correspond pas a SQL 198';
    END IF;
    v_restored := replace(replace(v_original,chr(13),''),
        '        ''effective_level'', zenkai_private.renaissance_effective_level(_friend_id,v_level),' || chr(10), '');
    IF md5(v_restored) IS DISTINCT FROM 'ca1114173e27d417437c42b035246ab2' THEN
        RAISE EXCEPTION 'Le contrat historique ne serait pas restaure exactement';
    END IF;
    EXECUTE v_restored;
    IF md5(pg_get_functiondef('public.get_friend_profile(uuid)'::regprocedure))
       IS DISTINCT FROM 'ca1114173e27d417437c42b035246ab2'
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_proc p
                  WHERE p.oid = 'public.get_friend_profile(uuid)'::regprocedure
                    AND (p.proacl IS DISTINCT FROM v_acl OR p.proowner IS DISTINCT FROM v_owner)) THEN
        RAISE EXCEPTION 'Restauration historique non conforme';
    END IF;
END;
$install$;

-- La nouvelle RPC appelle l'ancienne : aucun contournement du lien d'amitie.
CREATE FUNCTION public.get_friend_profile_v5(_friend_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO ''
AS $f$
DECLARE
    v_profile jsonb;
    v_level integer;
BEGIN
    v_profile := public.get_friend_profile(_friend_id);
    IF v_profile IS NULL OR v_profile->>'user_id' IS DISTINCT FROM _friend_id::text THEN
        RAISE EXCEPTION 'Profil indisponible' USING ERRCODE='42501';
    END IF;
    v_level := (v_profile->>'level')::integer;
    IF v_level IS NULL OR v_level NOT BETWEEN 1 AND 350 THEN
        RAISE EXCEPTION 'Niveau invalide';
    END IF;
    RETURN v_profile || jsonb_build_object(
        'effective_level', zenkai_private.renaissance_effective_level(_friend_id,v_level)
    );
END;
$f$;
REVOKE ALL ON FUNCTION public.get_friend_profile_v5(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_friend_profile_v5(uuid) TO authenticated;

-- Lecture legere du profil propre. Aucun scan de catalogue ni calcul de devis.
CREATE FUNCTION public.renaissance_profile_level_v5()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO ''
AS $f$
DECLARE
    u uuid := auth.uid();
    v_level integer;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Profil indisponible' USING ERRCODE='42501';
    END IF;
    SELECT p.level INTO v_level FROM public.profiles p WHERE p.id=u;
    IF NOT FOUND OR v_level IS NULL OR v_level NOT BETWEEN 1 AND 350 THEN
        RAISE EXCEPTION 'Profil indisponible' USING ERRCODE='42501';
    END IF;
    RETURN jsonb_build_object('level',v_level,'effective_level',
        zenkai_private.renaissance_effective_level(u,v_level));
END;
$f$;
REVOKE ALL ON FUNCTION public.renaissance_profile_level_v5() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.renaissance_profile_level_v5() TO authenticated;

DO $check$
DECLARE
    r record;
    u uuid;
    own_level integer;
    result jsonb;
BEGIN
    FOR r IN SELECT unnest(ARRAY['public.get_friend_profile_v5(uuid)','public.renaissance_profile_level_v5()']) AS signature LOOP
        IF NOT has_function_privilege('authenticated',r.signature,'EXECUTE')
           OR has_function_privilege('anon',r.signature,'EXECUTE')
           OR has_function_privilege('service_role',r.signature,'EXECUTE')
           OR EXISTS (SELECT 1 FROM pg_catalog.pg_proc p
               WHERE p.oid=r.signature::regprocedure
               AND (NOT p.prosecdef OR p.provolatile <> 's'
                    OR EXISTS (SELECT 1 FROM pg_catalog.aclexplode(coalesce(p.proacl,pg_catalog.acldefault('f',p.proowner))) a
                               WHERE a.grantee=0 AND a.privilege_type='EXECUTE'))) THEN
            RAISE EXCEPTION 'Permissions ou volatilite incorrectes : %',r.signature;
        END IF;
    END LOOP;

    -- Identite locale a cette transaction uniquement, sans acces a un compte.
    PERFORM set_config('request.jwt.claim.sub','',true);
    PERFORM set_config('request.jwt.claims','{}',true);
    IF auth.uid() IS NOT NULL THEN RAISE EXCEPTION 'Simulation sans session impossible'; END IF;
    BEGIN
        PERFORM public.renaissance_profile_level_v5();
        RAISE EXCEPTION 'Lecture personnelle anonyme acceptee';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.get_friend_profile_v5('00000000-0000-4000-8000-000000000001'::uuid);
        RAISE EXCEPTION 'Lecture amie anonyme acceptee';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    -- Verification de lecture uniquement sur un profil existant de rang zero.
    -- L'identifiant et le niveau ne sont pas exposes dans le resultat SQL.
    SELECT p.id,p.level INTO u,own_level FROM public.profiles p ORDER BY p.id LIMIT 1;
    IF u IS NOT NULL THEN
        PERFORM set_config('request.jwt.claim.sub',u::text,true);
        PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
        IF auth.uid() IS DISTINCT FROM u THEN RAISE EXCEPTION 'Identite locale incorrecte'; END IF;
        result := public.renaissance_profile_level_v5();
        IF result IS DISTINCT FROM jsonb_build_object('level',own_level,'effective_level',own_level) THEN
            RAISE EXCEPTION 'Lecture de niveau rang zero incorrecte';
        END IF;
        BEGIN
            PERFORM public.get_friend_profile_v5(u);
            RAISE EXCEPTION 'Autoprofil via RPC amie accepte';
        EXCEPTION WHEN insufficient_privilege THEN NULL;
        END;
    END IF;
    PERFORM set_config('request.jwt.claim.sub','',true);
    PERFORM set_config('request.jwt.claims','{}',true);

    IF (SELECT count(*) FROM zenkai_private.renaissance_execution_config WHERE singleton AND NOT enabled) <> 1
       OR EXISTS (SELECT 1 FROM zenkai_private.renaissance_execution_receipts)
       OR EXISTS (SELECT 1 FROM zenkai_private.renaissance_progression)
       OR has_function_privilege('authenticated','public.renaissance_execute_v5(uuid,integer,text)','EXECUTE') THEN
        RAISE EXCEPTION 'Le moteur ne doit jamais etre active par 199';
    END IF;
END;
$check$;

COMMIT;
SELECT 'INSTALLATION 199 OK' AS resultat,
       md5(pg_get_functiondef('public.get_friend_profile(uuid)'::regprocedure)) = 'ca1114173e27d417437c42b035246ab2' AS contrat_historique_restaure,
       has_function_privilege('authenticated','public.get_friend_profile_v5(uuid)','EXECUTE') AS profil_ami_v5,
       has_function_privilege('authenticated','public.renaissance_profile_level_v5()','EXECUTE') AS niveau_apparence_v5,
       NOT enabled AS execution_desactivee,
       NOT has_function_privilege('authenticated','public.renaissance_execute_v5(uuid,integer,text)','EXECUTE') AS execution_interdite,
       (SELECT count(*) FROM zenkai_private.renaissance_execution_receipts) AS recus,
       (SELECT count(*) FROM zenkai_private.renaissance_progression) AS renaissances
FROM zenkai_private.renaissance_execution_config WHERE singleton;
