-- 192 : activation Duo Secrete Izuku & Katsuki V17.
-- Frontend : 9cf3344 ; Cloudflare 0106945a-d0c7-4b20-a549-ed82757d0274.
-- Simulation 19/19, SHA256 production 11/11 confirms avant execution.
-- Seul le champ active de la nouvelle carte est modifie.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.cards IN SHARE ROW EXCLUSIVE MODE;
DO $activation$
DECLARE
    x record;
    historical constant text[] := ARRAY['sukuna-secret','luffy-secret','izuku-secret','bakugo-secret','vegetto-secret','levi-secret','gohan-secret','light-secret'];
    new_id constant text := 'izuku-katsuki-duo-secret';
    engine_sig constant regprocedure := 'zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure;
    ghost_sig constant regprocedure := 'zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure;
    before_catalog jsonb;
    before_duo jsonb;
    updated_rows integer;
    pack text;
    ghost text[];
BEGIN
    IF current_user <> 'postgres' THEN RAISE EXCEPTION 'Role postgres requis'; END IF;
    FOR x IN SELECT * FROM (VALUES
        ('public.open_boosters(text,integer,uuid,text,boolean)','6fc52b2b1aac316ba06fd900c9124d42'),
        ('public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)','76d76cfc7c03412b43f16a74094d5a7a'),
        ('public.redeem_secret_seal(uuid)','756891f0db09b99fc77f74e8d3ea4821'),
        ('zenkai_private.assert_trade_special_balance(uuid[],uuid[],bigint,bigint)','7a0f01f5d4cc2aa10a529e401fd0c4a5'),
        ('zenkai_private.draw_ghost_pack_cards(text[])','baeee2bab09356314136f33b53f2346b'),
        ('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)','4b6509182d3b09ff10800b71b0ae016c'),
        ('zenkai_private.ghost_pack_roll()','76f002c02766742a1db9d1cbfab24c05'),
        ('zenkai_private.ghost_pack_roll_for_request(uuid,uuid)','78e0581613f5a01691af0dc0e7eea00e'),
        ('zenkai_private.market_listing_card_form(cards,user_cards)','7dac8513f37ad651b1390433b8cc691a'),
        ('zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)','3daf57abf150db12f9626e35643650da'),
        ('zenkai_private.pack_candidates(text,card_rarity,text[])','1c8b7fab4675ba833b4529e1d96e2d62'),
        ('zenkai_private.protect_secret_ownership()','d9c26a3a2e0067d1431dc055989b3032'),
        ('zenkai_private.record_discovery(uuid,text)','461438ea9b52fb9b29a248c170cd7f52'),
        ('zenkai_private.recycle_candidates(uuid)','64c562d5800d14ff9c4a7fd60dd2be80'),
        ('zenkai_private.secret_after_opening()','0d4414215ba24328a2407eee277b1542'),
        ('zenkai_private.trade_copy_allowed(user_cards,cards)','5d28285e3c0586d0840bb610014d64fe'),
        ('zenkai_private.award_xp(uuid,bigint)','837680c116b0cb2fcfc538bb1a088e7d'),
        ('zenkai_private.protect_catalogue()','f910549d72ad81225a0869df217e7c8d'),
        ('zenkai_private.secret_after_acquisition()','6c6c160e8333f6f8afdf0f638aa5bc53')
    ) AS t(sig,expected) LOOP
        IF md5(replace(pg_get_functiondef(to_regprocedure(x.sig)),chr(13),'')) IS DISTINCT FROM x.expected THEN
            RAISE EXCEPTION 'Empreinte changee : %',x.sig;
        END IF;
    END LOOP;
    IF (SELECT count(*) FROM public.cards WHERE rarity='secrete')<>9
       OR (SELECT count(*) FROM public.cards WHERE active AND rarity='secrete')<>8
       OR (SELECT count(*) FROM public.cards WHERE active AND rarity='secrete' AND id=ANY(historical))<>8
       OR (SELECT count(*) FROM public.cards WHERE active AND rarity='duo')<>69
       OR EXISTS (SELECT 1 FROM public.cards WHERE sort_order=1000007 AND id<>new_id)
       OR EXISTS (SELECT 1 FROM public.user_cards WHERE card_id=new_id) THEN
        RAISE EXCEPTION 'Etat initial inattendu';
    END IF;
    IF (SELECT count(*) FROM pg_index i WHERE i.indexrelid IN (
        'public.user_cards_secret_unique_owner'::regclass,
        'public.user_cards_bakugo_unique_owner'::regclass,
        'public.user_cards_vegetto_unique_owner'::regclass,
        'public.user_cards_levi_unique_owner'::regclass,
        'public.user_cards_gohan_unique_owner'::regclass,
        'public.user_cards_light_unique_owner'::regclass,
        'public.user_cards_duo_secret_unique_owner'::regclass)
        AND i.indrelid='public.user_cards'::regclass AND i.indisunique AND i.indisvalid AND i.indisready)<>7 THEN
        RAISE EXCEPTION 'Index secrets invalides';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_index i
       WHERE i.indexrelid='public.user_cards_duo_secret_unique_owner'::regclass
       AND i.indrelid='public.user_cards'::regclass
       AND i.indisunique AND i.indisvalid AND i.indisready
       AND pg_get_indexdef(i.indexrelid) LIKE '%(user_id, card_id)%'
       AND pg_get_expr(i.indpred,i.indrelid) IN ('(card_id = ''izuku-katsuki-duo-secret''::text)','card_id = ''izuku-katsuki-duo-secret''::text')) THEN
        RAISE EXCEPTION 'Index Duo Secrete incorrect';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.user_cards'::regclass
        AND tgname='protect_secret_card_ownership' AND tgenabled IN ('O','A')
        AND tgfoid='zenkai_private.protect_secret_ownership()'::regprocedure) THEN
        RAISE EXCEPTION 'Protection des secretes absente';
    END IF;
    IF EXISTS (SELECT 1 FROM unnest(ARRAY[engine_sig,ghost_sig]) AS f(sig)
        CROSS JOIN unnest(ARRAY['anon','authenticated','service_role']) AS r(role_name)
        WHERE has_function_privilege(r.role_name,f.sig,'EXECUTE')) THEN
        RAISE EXCEPTION 'Moteur prive expose';
    END IF;
    IF NOT has_function_privilege('authenticated','public.redeem_secret_seal(uuid)','EXECUTE') THEN
        RAISE EXCEPTION 'Sceau Secret indisponible';
    END IF;
    SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) INTO before_catalog
        FROM public.cards c WHERE c.rarity IN ('secrete','duo') AND c.id<>new_id;
    SELECT to_jsonb(c) INTO STRICT before_duo FROM public.cards c
        WHERE c.id=new_id AND NOT c.active AND c.rarity='secrete'
          AND c.sort_order=1000007 AND c.name='Izuku & Katsuki'
          AND c.series='My Hero Academia' AND c.title='Duo Secrète'
          AND c.image_url='/secrets/izuku-katsuki-duo/card-static.png'
          AND c.voice_audio_url='/secrets/izuku-katsuki-duo/voice.m4a'
          AND c.metadata->>'secret_kind'='duo'
          AND cardinality(c.pack_ids)=0 AND cardinality(c.draw_packs)=0
          AND NOT c.is_transcendance AND NOT c.is_custom_transcendance;

    UPDATE public.cards SET active=true WHERE id=new_id AND NOT active;
    GET DIAGNOSTICS updated_rows=ROW_COUNT;
    IF updated_rows<>1 THEN RAISE EXCEPTION 'Activation refusee'; END IF;
    IF (SELECT to_jsonb(c) FROM public.cards c WHERE c.id=new_id)
        IS DISTINCT FROM jsonb_set(before_duo,ARRAY['active'],'true'::jsonb,false) THEN
        RAISE EXCEPTION 'Modification inattendue de la Duo Secrete';
    END IF;
    IF (SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM public.cards c
        WHERE c.rarity IN ('secrete','duo') AND c.id<>new_id) IS DISTINCT FROM before_catalog THEN
        RAISE EXCEPTION 'Catalogue historique modifie';
    END IF;
    IF (SELECT count(*) FROM public.cards WHERE rarity='secrete' AND active)<>9
       OR (SELECT count(*) FROM public.cards WHERE rarity='secrete')<>9 THEN
        RAISE EXCEPTION 'Neuf secretes actives attendues';
    END IF;
    FOREACH pack IN ARRAY ARRAY['shonen','zenkai','protagoniste','antagoniste','seinen','shojo','sport','duo'] LOOP
        IF new_id=ANY(zenkai_private.pack_candidates(pack,NULL,ARRAY[]::text[]))
           OR new_id=ANY(zenkai_private.pack_candidates(pack,'secrete',ARRAY[]::text[])) THEN
            RAISE EXCEPTION 'Duo Secrete dans pool normal : %',pack;
        END IF;
    END LOOP;
    -- Les huit classiques sont considerees possedees pour ce controle pur.
    -- Aucune carte n'est attribuee par cet appel.
    ghost:=zenkai_private.draw_ghost_pack_cards(historical);
    IF cardinality(ghost) IS DISTINCT FROM 5 OR new_id=ANY(ghost)
       OR (SELECT count(*) FROM unnest(ghost) AS g(id) JOIN public.cards c ON c.id=g.id WHERE c.rarity='transcendance')<>2 THEN
       RAISE EXCEPTION 'Ghost Pack incorrect apres activation';
    END IF;
    SET CONSTRAINTS ALL IMMEDIATE;
END;
$activation$;
COMMIT;
SELECT jsonb_pretty(jsonb_build_object(
    'activation_ok',c.active AND c.rarity='secrete' AND (SELECT count(*) FROM public.cards WHERE active AND rarity='secrete')=9 AND (SELECT count(*) FROM public.cards WHERE rarity='secrete')=9,
    'id',c.id,'active',c.active,'rarete',c.rarity,'sort_order',c.sort_order,
    'secretes_totales',(SELECT count(*) FROM public.cards WHERE rarity='secrete'),
    'secretes_actives',(SELECT count(*) FROM public.cards WHERE rarity='secrete' AND active),
    'duos_classiques',(SELECT count(*) FROM public.cards WHERE rarity='duo' AND active),
    'index_anti_doublon',EXISTS(SELECT 1 FROM pg_index i WHERE i.indexrelid=to_regclass('public.user_cards_duo_secret_unique_owner') AND i.indisunique AND i.indisvalid AND i.indisready),
    'hash_moteur',md5(replace(pg_get_functiondef('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure),chr(13),'')),
    'hash_ghost_selecteur',md5(replace(pg_get_functiondef('zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure),chr(13),'')),
    'hash_sceau_secret',md5(replace(pg_get_functiondef('public.redeem_secret_seal(uuid)'::regprocedure),chr(13),'')),
    'hash_ghost_roll',md5(replace(pg_get_functiondef('zenkai_private.ghost_pack_roll()'::regprocedure),chr(13),''))
)) AS activation_duo_secrete_v17 FROM public.cards c WHERE c.id='izuku-katsuki-duo-secret';
