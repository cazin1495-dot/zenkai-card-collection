-- 191 V2 : Duo Secrete Izuku & Katsuki V17, installation INACTIVE.
-- Correction de normalisation CRLF du fragment moteur injecte.
-- Toutes les empreintes attendues et protections restent identiques.
-- La carte reste techniquement secrete. Aucun changement de compte, stock ou XP.
-- Proposition : 0,0005 % par essai, 5 essais max, 10 000 XP de decouverte.
-- Ne pas activer avant simulation reelle et validation frontend.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
LOCK TABLE public.cards IN SHARE ROW EXCLUSIVE MODE;
DO $install$
DECLARE
    x record;
    engine_sig constant regprocedure := 'zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure;
    ghost_sig constant regprocedure := 'zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure;
    historical constant text[] := ARRAY['sukuna-secret','luffy-secret','izuku-secret','bakugo-secret','vegetto-secret','levi-secret','gohan-secret','light-secret'];
    new_id constant text := 'izuku-katsuki-duo-secret';
    before_catalog jsonb;
    before_acl jsonb;
    after_acl jsonb;
    engine_def text;
    ghost_def text;
    ghost_expected text;
    ghost_anchor constant text := '      AND c.rarity = ''secrete''' || chr(10) || '      AND NOT (c.id = ANY(_owned_secrets))';
    ghost_replacement constant text := '      AND c.rarity = ''secrete''' || chr(10) || '      AND c.id <> ''izuku-katsuki-duo-secret''' || chr(10) || '      AND NOT (c.id = ANY(_owned_secrets))';
    pack text;
    ghost text[];
BEGIN
    IF current_user <> 'postgres' THEN RAISE EXCEPTION 'Role postgres requis'; END IF;
    FOR x IN SELECT * FROM (VALUES
        ('public.open_boosters(text,integer,uuid,text,boolean)','6fc52b2b1aac316ba06fd900c9124d42'),
        ('public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)','76d76cfc7c03412b43f16a74094d5a7a'),
        ('public.redeem_secret_seal(uuid)','756891f0db09b99fc77f74e8d3ea4821'),
        ('zenkai_private.assert_trade_special_balance(uuid[],uuid[],bigint,bigint)','7a0f01f5d4cc2aa10a529e401fd0c4a5'),
        ('zenkai_private.draw_ghost_pack_cards(text[])','de41ffed2c7ef7773b166a0f71121f70'),
        ('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)','510ab33fbabc4fb4579a3fd440038a15'),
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
        ('zenkai_private.award_xp(uuid,bigint)','837680c116b0cb2fcfc538bb1a088e7d')
    ) AS t(sig,expected) LOOP
        IF md5(replace(pg_get_functiondef(to_regprocedure(x.sig)),chr(13),'')) IS DISTINCT FROM x.expected THEN
            RAISE EXCEPTION 'Empreinte changee : %',x.sig;
        END IF;
    END LOOP;
    IF EXISTS (SELECT 1 FROM public.cards WHERE id=new_id OR sort_order=1000007)
       OR to_regclass('public.user_cards_duo_secret_unique_owner') IS NOT NULL
       OR (SELECT count(*) FROM public.cards WHERE rarity='secrete')<>8
       OR (SELECT count(*) FROM public.cards WHERE active AND rarity='secrete' AND id=ANY(historical))<>8
       OR (SELECT count(*) FROM public.cards WHERE active AND rarity='duo')<>69 THEN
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
        RAISE EXCEPTION 'Index historiques invalides';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.user_cards'::regclass
        AND tgname='protect_secret_card_ownership' AND tgenabled IN ('O','A')
        AND tgfoid='zenkai_private.protect_secret_ownership()'::regprocedure) THEN
        RAISE EXCEPTION 'Protection des secretes absente';
    END IF;
    IF EXISTS (SELECT 1 FROM public.user_cards uc JOIN public.cards c ON c.id=uc.card_id
        WHERE c.rarity='secrete' GROUP BY uc.user_id,uc.card_id HAVING count(*)>1) THEN
        RAISE EXCEPTION 'Doublons historiques';
    END IF;
    SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) INTO before_catalog FROM public.cards c WHERE c.rarity IN ('secrete','duo');
    SELECT jsonb_agg(jsonb_build_object('oid',oid,'owner',proowner,'acl',proacl,'security_definer',prosecdef,'config',proconfig,'volatility',provolatile) ORDER BY oid)
        INTO before_acl FROM pg_proc WHERE oid IN (engine_sig,ghost_sig);
    IF EXISTS (SELECT 1 FROM unnest(ARRAY[engine_sig,ghost_sig]) AS f(sig)
        CROSS JOIN unnest(ARRAY['anon','authenticated','service_role']) AS r(role_name)
        WHERE has_function_privilege(r.role_name,f.sig,'EXECUTE')) THEN
        RAISE EXCEPTION 'Moteur prive expose';
    END IF;

    INSERT INTO public.cards(id,name,title,rarity,description,sort_order,series,image_url,voice_audio_url,subtitle_text,active,popularity,pack_ids,draw_packs,is_transcendance,is_custom_transcendance,metadata)
    VALUES (new_id,'Izuku & Katsuki','Duo Secrète','secrete','Duo secrète de My Hero Academia.',1000007,'My Hero Academia','/secrets/izuku-katsuki-duo/card-static.png','/secrets/izuku-katsuki-duo/voice.m4a',NULL,false,0,ARRAY[]::text[],ARRAY[]::text[],false,false,'{"secret_kind":"duo"}'::jsonb);
    CREATE UNIQUE INDEX user_cards_duo_secret_unique_owner ON public.user_cards(user_id,card_id) WHERE card_id='izuku-katsuki-duo-secret';

    -- Modification unique du moteur historique, apres les garanties de rarete.
    engine_def := replace(pg_get_functiondef(engine_sig),chr(13),'');
    IF (length(engine_def)-length(replace(engine_def,$anchor$        -- Emit the final five cards in original slot order.$anchor$,'')))<>length($anchor$        -- Emit the final five cards in original slot order.$anchor$) THEN
        RAISE EXCEPTION 'Ancre moteur inattendue';
    END IF;
    engine_def := replace(engine_def,$anchor$        -- Emit the final five cards in original slot order.$anchor$,$branch$        -- Duo Secrete : independent des huit Secretes historiques.
        -- 5 essais maximum, probabilite 0.000005 par essai (0,0005 %).
        IF _allow_secret IS TRUE AND _pack = 'duo'
           AND _divine IS NULL AND _guaranteed IS NULL AND _rolls IS NULL
           AND auth.uid() IS NOT NULL
           AND NOT ('izuku-katsuki-duo-secret' = ANY(v_batch_used))
           AND EXISTS (
               SELECT 1 FROM public.cards c
               WHERE c.id = 'izuku-katsuki-duo-secret'
                 AND c.active AND c.rarity = 'secrete'
                 AND NOT c.is_transcendance AND NOT c.is_custom_transcendance
                 AND NOT EXISTS (
                     SELECT 1 FROM public.user_cards uc
                     WHERE uc.user_id = auth.uid() AND uc.card_id = c.id
                 )
           ) THEN
            SELECT ARRAY(
                SELECT j FROM generate_series(1,5) AS g(j)
                JOIN public.cards c ON c.id = v_pack_used[j]
                WHERE c.rarity IN ('commune','non_commune','rare')
                  AND NOT c.is_custom_transcendance AND NOT c.is_transcendance
                ORDER BY j
            ) INTO v_secret_candidates;
            IF cardinality(v_secret_candidates) > 0 THEN
                FOR v_secret_roll IN 1..5 LOOP
                    IF random() < 0.000005::double precision THEN
                        v_secret_slot := v_secret_candidates[
                            1 + floor(random()*cardinality(v_secret_candidates))::integer
                        ];
                        v_pack_used[v_secret_slot] := 'izuku-katsuki-duo-secret';
                        v_batch_used[(b-1)*5+v_secret_slot] := 'izuku-katsuki-duo-secret';
                        EXIT;
                    END IF;
                END LOOP;
            END IF;
        END IF;

        -- Emit the final five cards in original slot order.$branch$);
    -- Le bloc injecte peut etre transmis en CRLF par l'editeur SQL.
    -- Normaliser APRES l'injection, sans modifier les espaces historiques.
    engine_def := replace(engine_def,chr(13),'');
    IF md5(engine_def) IS DISTINCT FROM '4b6509182d3b09ff10800b71b0ae016c' THEN
        RAISE EXCEPTION 'Empreinte moteur reconstruite invalide : % (attendue 4b6509182d3b09ff10800b71b0ae016c)',md5(engine_def);
    END IF;
    EXECUTE engine_def;

    -- Le Ghost Pack conserve exclusivement ses huit Secretes classiques.
    ghost_def := replace(pg_get_functiondef(ghost_sig),chr(13),'');
    IF length(ghost_def)-length(replace(ghost_def,ghost_anchor,''))<>length(ghost_anchor) THEN
        RAISE EXCEPTION 'Ancre Ghost Pack inattendue';
    END IF;
    ghost_expected := replace(ghost_def,ghost_anchor,ghost_replacement);
    EXECUTE ghost_expected;

    IF md5(replace(pg_get_functiondef(engine_sig),chr(13),'')) IS DISTINCT FROM '4b6509182d3b09ff10800b71b0ae016c'
        OR replace(pg_get_functiondef(ghost_sig),chr(13),'') IS DISTINCT FROM ghost_expected THEN
        RAISE EXCEPTION 'Empreintes des nouveaux moteurs invalides';
    END IF;
    SELECT jsonb_agg(jsonb_build_object('oid',oid,'owner',proowner,'acl',proacl,'security_definer',prosecdef,'config',proconfig,'volatility',provolatile) ORDER BY oid)
        INTO after_acl FROM pg_proc WHERE oid IN (engine_sig,ghost_sig);
    IF before_acl IS DISTINCT FROM after_acl THEN RAISE EXCEPTION 'Permissions modifiees'; END IF;
    FOR x IN SELECT * FROM (VALUES
        ('public.open_boosters(text,integer,uuid,text,boolean)','6fc52b2b1aac316ba06fd900c9124d42'),
        ('public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)','76d76cfc7c03412b43f16a74094d5a7a'),
        ('public.redeem_secret_seal(uuid)','756891f0db09b99fc77f74e8d3ea4821'),
        ('zenkai_private.assert_trade_special_balance(uuid[],uuid[],bigint,bigint)','7a0f01f5d4cc2aa10a529e401fd0c4a5'),
        ('zenkai_private.draw_ghost_pack_cards(text[])','de41ffed2c7ef7773b166a0f71121f70'),
        ('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)','510ab33fbabc4fb4579a3fd440038a15'),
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
        ('zenkai_private.award_xp(uuid,bigint)','837680c116b0cb2fcfc538bb1a088e7d')
    ) AS t(sig,expected) LOOP
        IF to_regprocedure(x.sig) IN (engine_sig,ghost_sig) THEN CONTINUE; END IF;
        IF md5(replace(pg_get_functiondef(to_regprocedure(x.sig)),chr(13),'')) IS DISTINCT FROM x.expected THEN
            RAISE EXCEPTION 'Fonction historique modifiee : %',x.sig;
        END IF;
    END LOOP;
    IF (SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM public.cards c WHERE c.rarity IN ('secrete','duo') AND c.id<>new_id) IS DISTINCT FROM before_catalog THEN
        RAISE EXCEPTION 'Catalogue historique modifie';
    END IF;
    IF (SELECT count(*) FROM public.cards WHERE rarity='secrete')<>9
       OR (SELECT count(*) FROM public.cards WHERE rarity='secrete' AND active)<>8
       OR NOT EXISTS (SELECT 1 FROM public.cards WHERE id=new_id AND NOT active AND rarity='secrete' AND sort_order=1000007
          AND cardinality(pack_ids)=0 AND cardinality(draw_packs)=0 AND NOT is_transcendance AND NOT is_custom_transcendance)
       OR EXISTS (SELECT 1 FROM public.user_cards WHERE card_id=new_id) THEN RAISE EXCEPTION 'Etat Duo Secrete incorrect'; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid='public.user_cards_duo_secret_unique_owner'::regclass AND i.indisunique AND i.indisvalid AND i.indisready) THEN RAISE EXCEPTION 'Index invalide'; END IF;
    FOREACH pack IN ARRAY ARRAY['shonen','zenkai','protagoniste','antagoniste','seinen','shojo','sport','duo'] LOOP
        IF new_id=ANY(zenkai_private.pack_candidates(pack,NULL,ARRAY[]::text[])) OR new_id=ANY(zenkai_private.pack_candidates(pack,'secrete',ARRAY[]::text[])) THEN
            RAISE EXCEPTION 'Duo Secrete dans pool normal : %',pack;
        END IF;
    END LOOP;
    ghost:=zenkai_private.draw_ghost_pack_cards(historical);
    IF cardinality(ghost) IS DISTINCT FROM 5 OR new_id=ANY(ghost)
       OR (SELECT count(*) FROM unnest(ghost) AS g(id) JOIN public.cards c ON c.id=g.id WHERE c.rarity='transcendance')<>2 THEN
       RAISE EXCEPTION 'Ghost Pack incorrect'; END IF;
    SET CONSTRAINTS ALL IMMEDIATE;
END;
$install$;
COMMIT;
SELECT jsonb_pretty(jsonb_build_object(
    'installation_ok', NOT c.active AND c.rarity='secrete',
    'id',c.id,'active',c.active,'rarete',c.rarity,'sort_order',c.sort_order,
    'secretes_totales',(SELECT count(*) FROM public.cards WHERE rarity='secrete'),
    'secretes_actives',(SELECT count(*) FROM public.cards WHERE rarity='secrete' AND active),
    'duos_classiques',(SELECT count(*) FROM public.cards WHERE rarity='duo' AND active),
    'exemplaires_duo_secret',(SELECT count(*) FROM public.user_cards WHERE card_id=c.id),
    'index_anti_doublon',EXISTS(SELECT 1 FROM pg_index i WHERE i.indexrelid=to_regclass('public.user_cards_duo_secret_unique_owner') AND i.indisunique AND i.indisvalid AND i.indisready),
    'hash_moteur',md5(replace(pg_get_functiondef('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure),chr(13),'')),
    'hash_ghost_selecteur',md5(replace(pg_get_functiondef('zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure),chr(13),'')),
    'hash_sceau_secret',md5(replace(pg_get_functiondef('public.redeem_secret_seal(uuid)'::regprocedure),chr(13),'')),
    'hash_ghost_roll',md5(replace(pg_get_functiondef('zenkai_private.ghost_pack_roll()'::regprocedure),chr(13),'')),
    'core_definition',pg_get_functiondef('zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)'::regprocedure)
)) AS installation_duo_secrete FROM public.cards c WHERE c.id='izuku-katsuki-duo-secret';
