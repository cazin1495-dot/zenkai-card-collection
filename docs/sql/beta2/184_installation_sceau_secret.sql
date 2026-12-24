-- Zenkai Beta 2 : installation du moteur Sceau Secret.
-- Fonction identique a la simulation 184 validee le 24/12/2026.
-- Aucune attribution de sceau, aucune ouverture, aucun changement des profils.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
DO $guard$
DECLARE
    v_pool_count integer;
BEGIN
    IF to_regprocedure('public.redeem_secret_seal(uuid)') IS NOT NULL THEN
        RAISE EXCEPTION 'RPC Sceau Secret deja presente';
    END IF;
    IF md5(pg_get_functiondef('public.redeem_reward_seal(text,uuid)'::regprocedure)) IS DISTINCT FROM '3f2dc496fd67a97bb9ad5379b9a24e95'
       OR md5(pg_get_functiondef('zenkai_private.record_discovery(uuid,text)'::regprocedure)) IS DISTINCT FROM 'f16c74f8f9786a1c87570d1911093b27'
       OR md5(pg_get_functiondef('zenkai_private.award_xp(uuid,bigint)'::regprocedure)) IS DISTINCT FROM '837680c116b0cb2fcfc538bb1a088e7d' THEN
        RAISE EXCEPTION 'Definition de production modifiee depuis le diagnostic';
    END IF;
    SELECT count(*) INTO v_pool_count FROM public.cards c
    WHERE c.active AND c.rarity = 'secrete' AND NOT c.is_transcendance AND NOT c.is_custom_transcendance;
    IF v_pool_count <> 5 THEN RAISE EXCEPTION 'Catalogue secret modifie : %', v_pool_count; END IF;

    IF EXISTS (SELECT 1 FROM public.profiles WHERE reward_packs ? 'sceau_secret'
       AND reward_packs->'sceau_secret' IS DISTINCT FROM '0'::jsonb) THEN
        RAISE EXCEPTION 'Stock Sceau Secret preexistant : audit requis avant installation';
    END IF;
END;
$guard$;

CREATE FUNCTION public.redeem_secret_seal(_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    receipt zenkai_private.opening_receipts%ROWTYPE;
    v_payload jsonb := jsonb_build_object('kind','sceau_secret');
    v_result jsonb;
    v_cards jsonb := '[]'::jsonb;
    v_discoveries jsonb := '{}'::jsonb;
    v_rarity public.card_rarity;
    v_pool text[];
    v_secret_pool text[];
    v_cache jsonb := '{}'::jsonb;
    v_used text[] := ARRAY[]::text[];
    v_card text;
    v_copy uuid;
    v_available bigint;
    v_xp integer;
    v_expected_xp integer;
    v_total_xp integer := 0;
    v_new_collection boolean;
BEGIN
    IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
    IF _request_id IS NULL THEN RAISE EXCEPTION 'Requete invalide' USING ERRCODE='22023'; END IF;
    SELECT * INTO STRICT p FROM public.profiles WHERE id=u FOR UPDATE;
    SELECT * INTO receipt FROM zenkai_private.opening_receipts WHERE user_id=u AND request_id=_request_id;
    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM v_payload THEN RAISE EXCEPTION 'Identifiant de requete deja utilise' USING ERRCODE='22023'; END IF;
        RETURN receipt.result;
    END IF;
    IF jsonb_typeof(p.reward_packs) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Inventaire invalide'; END IF;
    IF p.reward_packs ? 'sceau_secret' AND (jsonb_typeof(p.reward_packs->'sceau_secret') IS DISTINCT FROM 'number'
        OR p.reward_packs->>'sceau_secret' !~ '^[0-9]+$') THEN RAISE EXCEPTION 'Stock de sceaux invalide'; END IF;
    v_available := COALESCE((p.reward_packs->>'sceau_secret')::bigint,0);
    IF v_available < 1 THEN RAISE EXCEPTION 'Aucun sceau disponible'; END IF;
    IF v_available > 9007199254740991 THEN RAISE EXCEPTION 'Stock de sceaux invalide'; END IF;

    SELECT array_agg(c.id ORDER BY c.id) INTO v_secret_pool FROM public.cards c
    WHERE c.active AND c.rarity='secrete' AND NOT c.is_transcendance AND NOT c.is_custom_transcendance
      AND NOT EXISTS (SELECT 1 FROM public.user_cards uc WHERE uc.user_id=u AND uc.card_id=c.id);
    IF COALESCE(cardinality(v_secret_pool),0)=0 THEN RAISE EXCEPTION 'Toutes les cartes secretes disponibles sont deja possedees'; END IF;
    FOREACH v_rarity IN ARRAY ARRAY['commune','non_commune','rare','epique']::public.card_rarity[] LOOP
        v_pool := zenkai_private.pack_candidates('shonen',v_rarity,ARRAY[]::text[]);
        IF COALESCE(cardinality(v_pool),0)=0 THEN RAISE EXCEPTION 'Catalogue insuffisant : %',v_rarity; END IF;
        v_cache := jsonb_set(v_cache,ARRAY[v_rarity::text],to_jsonb(v_pool),true);
    END LOOP;
    v_cache := jsonb_set(v_cache,ARRAY['secrete'],to_jsonb(v_secret_pool),true);

    UPDATE public.profiles SET reward_packs=jsonb_set(reward_packs,ARRAY['sceau_secret'],to_jsonb(v_available-1),true) WHERE id=u;
    FOREACH v_rarity IN ARRAY ARRAY['commune','non_commune','rare','epique','secrete']::public.card_rarity[] LOOP
        SELECT ARRAY(SELECT x.id FROM jsonb_array_elements_text(v_cache->v_rarity::text) WITH ORDINALITY AS x(id,ord)
            WHERE NOT (x.id=ANY(v_used)) ORDER BY x.ord) INTO v_pool;
        IF cardinality(v_pool)=0 THEN RAISE EXCEPTION 'Aucune carte disponible : %',v_rarity; END IF;
        v_card := v_pool[1+floor(random()*cardinality(v_pool))::integer];
        IF NOT EXISTS (SELECT 1 FROM public.cards c WHERE c.id=v_card AND c.active AND c.rarity=v_rarity
            AND NOT c.is_transcendance AND NOT c.is_custom_transcendance) THEN RAISE EXCEPTION 'Carte hors catalogue'; END IF;
        SELECT NOT EXISTS (SELECT 1 FROM public.user_cards WHERE user_id=u AND card_id=v_card) INTO v_new_collection;
        IF v_rarity='secrete' AND NOT v_new_collection THEN RAISE EXCEPTION 'Doublon secret interdit'; END IF;
        INSERT INTO public.user_cards(user_id,card_id,transcended,awaken_attempted)
        VALUES(u,v_card,false,false) RETURNING id INTO v_copy;
        v_xp := zenkai_private.record_discovery(u,v_card);
        v_expected_xp := CASE v_rarity WHEN 'commune' THEN 40 WHEN 'non_commune' THEN 60 WHEN 'rare' THEN 100 WHEN 'epique' THEN 200 WHEN 'secrete' THEN 10000 END;
        IF v_xp NOT IN (0,v_expected_xp) THEN RAISE EXCEPTION 'XP de decouverte incoherente'; END IF;
        v_total_xp := v_total_xp+v_xp;
        IF v_xp>0 THEN v_discoveries:=jsonb_set(v_discoveries,ARRAY[v_rarity::text],'1'::jsonb,true); END IF;
        v_used:=array_append(v_used,v_card);
        v_cards:=v_cards||jsonb_build_array(jsonb_build_object('user_card_id',v_copy,'card_id',v_card,
            'custom_transcendance',false,'new_discovery',v_xp>0,'new_to_collection',v_new_collection));
    END LOOP;
    IF v_total_xp>0 THEN PERFORM zenkai_private.award_xp(u,v_total_xp::bigint); END IF;
    v_result:=jsonb_build_object('request_id',_request_id,'consumed_reward','sceau_secret','opened',1,
        'zen_cost',0,'stock_used',0,'bonus_used',0,'booster_xp',0,'discovery_xp',v_total_xp,'discoveries',v_discoveries,'cards',v_cards);
    INSERT INTO zenkai_private.opening_receipts(user_id,request_id,payload,result) VALUES(u,_request_id,v_payload,v_result);
    RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.redeem_secret_seal(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.redeem_secret_seal(uuid) TO authenticated;

DO $verify$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_proc p
        WHERE p.oid = 'public.redeem_secret_seal(uuid)'::regprocedure
          AND p.prosecdef
          AND p.proowner = 'postgres'::regrole
          AND p.proconfig = ARRAY['search_path=""']::text[]
    ) THEN
        RAISE EXCEPTION 'Configuration de securite incorrecte';
    END IF;
    IF has_function_privilege('anon','public.redeem_secret_seal(uuid)','EXECUTE')
       OR has_function_privilege('service_role','public.redeem_secret_seal(uuid)','EXECUTE')
       OR NOT has_function_privilege('authenticated','public.redeem_secret_seal(uuid)','EXECUTE')
       OR EXISTS (SELECT 1 FROM pg_proc p, LATERAL aclexplode(p.proacl) a
                  WHERE p.oid = 'public.redeem_secret_seal(uuid)'::regprocedure
                    AND a.grantee = 0 AND a.privilege_type = 'EXECUTE') THEN
        RAISE EXCEPTION 'Permissions incorrectes';
    END IF;
    IF md5(pg_get_functiondef('public.redeem_reward_seal(text,uuid)'::regprocedure)) IS DISTINCT FROM '3f2dc496fd67a97bb9ad5379b9a24e95' THEN
        RAISE EXCEPTION 'Ancien moteur modifie';
    END IF;
END;
$verify$;
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT jsonb_build_object(
    'rpc_installee', to_regprocedure('public.redeem_secret_seal(uuid)') IS NOT NULL,
    'empreinte_rpc', md5(pg_get_functiondef('public.redeem_secret_seal(uuid)'::regprocedure)),
    'secretes_actives', (SELECT count(*) FROM public.cards c WHERE c.active AND c.rarity = 'secrete' AND NOT c.is_transcendance AND NOT c.is_custom_transcendance),
    'anciens_sceaux_inchanges', md5(pg_get_functiondef('public.redeem_reward_seal(text,uuid)'::regprocedure)) = '3f2dc496fd67a97bb9ad5379b9a24e95',
    'permissions_verifiees', has_function_privilege('authenticated','public.redeem_secret_seal(uuid)','EXECUTE') AND NOT has_function_privilege('anon','public.redeem_secret_seal(uuid)','EXECUTE') AND NOT has_function_privilege('service_role','public.redeem_secret_seal(uuid)','EXECUTE'),
    'joueurs_avec_sceau_secret', (SELECT count(*) FROM public.profiles WHERE reward_packs ? 'sceau_secret' AND reward_packs->'sceau_secret' IS DISTINCT FROM '0'::jsonb),
    'recus_sceau_secret', (SELECT count(*) FROM zenkai_private.opening_receipts WHERE payload->>'kind' = 'sceau_secret')
) AS installation_sceau_secret;
