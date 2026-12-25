-- Migration 190 : activation de Light Yagami V8 apres verification du frontend.
-- Ne pas reexecuter apres activation. Aucun cadeau ni tirage force.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
LOCK TABLE public.cards IN SHARE ROW EXCLUSIVE MODE;
DO $activation$
DECLARE
    previous_ids constant text[] := ARRAY['sukuna-secret','luffy-secret','izuku-secret','bakugo-secret','vegetto-secret','levi-secret','gohan-secret'];
    previous_catalog jsonb;
    light_before jsonb;
    updated_rows integer;
BEGIN
    IF current_user <> 'postgres' THEN RAISE EXCEPTION 'Role postgres requis'; END IF;
    IF md5(replace(pg_get_functiondef('public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM '6fc52b2b1aac316ba06fd900c9124d42' THEN RAISE EXCEPTION 'Moteur modifie : open_boosters'; END IF;
    IF md5(replace(pg_get_functiondef('public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM '76d76cfc7c03412b43f16a74094d5a7a' THEN RAISE EXCEPTION 'Moteur modifie : open_boosters_ghost_ready'; END IF;
    IF md5(replace(pg_get_functiondef('public.redeem_secret_seal(uuid)'::regprocedure),chr(13),'')) IS DISTINCT FROM '756891f0db09b99fc77f74e8d3ea4821' THEN RAISE EXCEPTION 'Moteur modifie : redeem_secret_seal'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.assert_trade_special_balance(uuid[],uuid[],bigint,bigint)'::regprocedure),chr(13),'')) IS DISTINCT FROM '7a0f01f5d4cc2aa10a529e401fd0c4a5' THEN RAISE EXCEPTION 'Moteur modifie : assert_trade_special_balance'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure),chr(13),'')) IS DISTINCT FROM 'de41ffed2c7ef7773b166a0f71121f70' THEN RAISE EXCEPTION 'Moteur modifie : draw_ghost_pack_cards'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM '510ab33fbabc4fb4579a3fd440038a15' THEN RAISE EXCEPTION 'Moteur modifie : draw_pack_cards_with_secret'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.ghost_pack_roll()'::regprocedure),chr(13),'')) IS DISTINCT FROM '76f002c02766742a1db9d1cbfab24c05' THEN RAISE EXCEPTION 'Moteur modifie : ghost_pack_roll'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.ghost_pack_roll_for_request(uuid,uuid)'::regprocedure),chr(13),'')) IS DISTINCT FROM '78e0581613f5a01691af0dc0e7eea00e' THEN RAISE EXCEPTION 'Moteur modifie : ghost_pack_roll_for_request'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.market_listing_card_form(cards,user_cards)'::regprocedure),chr(13),'')) IS DISTINCT FROM '7dac8513f37ad651b1390433b8cc691a' THEN RAISE EXCEPTION 'Moteur modifie : market_listing_card_form'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM '3daf57abf150db12f9626e35643650da' THEN RAISE EXCEPTION 'Moteur modifie : open_boosters_core'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.pack_candidates(text,card_rarity,text[])'::regprocedure),chr(13),'')) IS DISTINCT FROM '1c8b7fab4675ba833b4529e1d96e2d62' THEN RAISE EXCEPTION 'Moteur modifie : pack_candidates'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.protect_secret_ownership()'::regprocedure),chr(13),'')) IS DISTINCT FROM 'd9c26a3a2e0067d1431dc055989b3032' THEN RAISE EXCEPTION 'Moteur modifie : protect_secret_ownership'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.record_discovery(uuid,text)'::regprocedure),chr(13),'')) IS DISTINCT FROM '461438ea9b52fb9b29a248c170cd7f52' THEN RAISE EXCEPTION 'Moteur modifie : record_discovery'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.recycle_candidates(uuid)'::regprocedure),chr(13),'')) IS DISTINCT FROM '64c562d5800d14ff9c4a7fd60dd2be80' THEN RAISE EXCEPTION 'Moteur modifie : recycle_candidates'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.secret_after_opening()'::regprocedure),chr(13),'')) IS DISTINCT FROM '0d4414215ba24328a2407eee277b1542' THEN RAISE EXCEPTION 'Moteur modifie : secret_after_opening'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.trade_copy_allowed(user_cards,cards)'::regprocedure),chr(13),'')) IS DISTINCT FROM '5d28285e3c0586d0840bb610014d64fe' THEN RAISE EXCEPTION 'Moteur modifie : trade_copy_allowed'; END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.award_xp(uuid,bigint)'::regprocedure),chr(13),'')) IS DISTINCT FROM '837680c116b0cb2fcfc538bb1a088e7d' THEN RAISE EXCEPTION 'Moteur XP modifie'; END IF;
    IF (SELECT count(*) FROM public.cards WHERE rarity='secrete')<>8
       OR (SELECT count(*) FROM public.cards WHERE id=ANY(previous_ids) AND active AND rarity='secrete')<>7 THEN
        RAISE EXCEPTION 'Catalogue initial inattendu';
    END IF;
    IF (SELECT count(*) FROM pg_index i WHERE i.indexrelid IN (
        'public.user_cards_secret_unique_owner'::regclass,
        'public.user_cards_bakugo_unique_owner'::regclass,
        'public.user_cards_vegetto_unique_owner'::regclass,
        'public.user_cards_levi_unique_owner'::regclass,
        'public.user_cards_gohan_unique_owner'::regclass,
        'public.user_cards_light_unique_owner'::regclass)
        AND i.indrelid='public.user_cards'::regclass AND i.indisunique AND i.indisvalid AND i.indisready)<>6 THEN
        RAISE EXCEPTION 'Index secrets invalides';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_index i
       WHERE i.indexrelid='public.user_cards_light_unique_owner'::regclass
       AND i.indrelid='public.user_cards'::regclass
       AND pg_get_indexdef(i.indexrelid) LIKE '%(user_id, card_id)%'
       AND pg_get_expr(i.indpred,i.indrelid) IN ('(card_id = ''light-secret''::text)','card_id = ''light-secret''::text')) THEN
        RAISE EXCEPTION 'Index Light incorrect';
    END IF;
    IF has_function_privilege('authenticated','zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)','EXECUTE')
       OR has_function_privilege('anon','zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)','EXECUTE')
       OR has_function_privilege('service_role','zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)','EXECUTE') THEN
        RAISE EXCEPTION 'Moteur prive expose';
    END IF;
    IF EXISTS (SELECT 1 FROM public.user_cards WHERE card_id='light-secret') THEN
        RAISE EXCEPTION 'Light deja attribue';
    END IF;
    SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) INTO previous_catalog
    FROM public.cards c WHERE c.id=ANY(previous_ids);
    SELECT to_jsonb(c) INTO STRICT light_before FROM public.cards c
    WHERE c.id='light-secret' AND NOT c.active AND c.rarity='secrete'
      AND c.sort_order=1000006 AND c.name='Light Yagami' AND c.series='Death Note' AND c.title='Kira'
      AND c.image_url='/secrets/light/card-static.png'
      AND c.voice_audio_url='/secrets/light/voice.m4a'
      AND cardinality(c.pack_ids)=0 AND cardinality(c.draw_packs)=0
      AND NOT c.is_transcendance AND NOT c.is_custom_transcendance;

    UPDATE public.cards SET active=true WHERE id='light-secret' AND NOT active;
    GET DIAGNOSTICS updated_rows=ROW_COUNT;
    IF updated_rows<>1 THEN RAISE EXCEPTION 'Activation refusee'; END IF;
    IF (SELECT to_jsonb(c) FROM public.cards c WHERE c.id='light-secret')
        IS DISTINCT FROM jsonb_set(light_before,ARRAY['active'],'true'::jsonb,false) THEN
        RAISE EXCEPTION 'Modification inattendue de Light';
    END IF;
    IF (SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM public.cards c WHERE c.id=ANY(previous_ids))
        IS DISTINCT FROM previous_catalog THEN
        RAISE EXCEPTION 'Anciennes secretes modifiees';
    END IF;
    IF (SELECT count(*) FROM public.cards WHERE rarity='secrete' AND active)<>8 THEN
        RAISE EXCEPTION 'Huit secretes actives attendues';
    END IF;
    SET CONSTRAINTS ALL IMMEDIATE;
END;
$activation$;
COMMIT;
SELECT jsonb_pretty(jsonb_build_object(
    'activation_ok',c.active AND c.rarity='secrete' AND (SELECT count(*) FROM public.cards WHERE active AND rarity='secrete')=8 AND (SELECT count(*) FROM public.cards WHERE rarity='secrete')=8,
    'light_id',c.id,'light_actif',c.active,'rarete',c.rarity,
    'secretes_totales',(SELECT count(*) FROM public.cards WHERE rarity='secrete'),
    'secretes_actives',(SELECT count(*) FROM public.cards WHERE active AND rarity='secrete'),
    'hash_moteur',md5(replace(pg_get_functiondef('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure),chr(13),'')),
    'hash_sceau_secret',md5(replace(pg_get_functiondef('public.redeem_secret_seal(uuid)'::regprocedure),chr(13),'')),
    'hash_ghost_roll',md5(replace(pg_get_functiondef('zenkai_private.ghost_pack_roll()'::regprocedure),chr(13),'')),
    'hash_ghost_selecteur',md5(replace(pg_get_functiondef('zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure),chr(13),''))
)) AS activation_light_v8 FROM public.cards c WHERE c.id='light-secret';
