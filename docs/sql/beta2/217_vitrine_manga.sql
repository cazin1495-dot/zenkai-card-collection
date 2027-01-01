-- 217 : Manga dans la vitrine (I-IV). Aucune distribution.
BEGIN;
DO $guard$
BEGIN
    IF md5(pg_get_functiondef(to_regprocedure('public.get_friend_profile(uuid)'))) IS DISTINCT FROM 'ca1114173e27d417437c42b035246ab2' THEN
        RAISE EXCEPTION 'Definition inattendue : get_friend_profile';
    END IF;
    IF md5(pg_get_functiondef(to_regprocedure('public.get_friend_profile_v5(uuid)'))) IS DISTINCT FROM '68bb67fab87249a8476d11d426785772' THEN
        RAISE EXCEPTION 'Definition inattendue : get_friend_profile_v5';
    END IF;
    IF md5(pg_get_functiondef(to_regprocedure('public.renaissance_execute_v5(uuid,integer,text)'))) IS DISTINCT FROM '7235cf61412987b1c5f5cd68b4f37611' THEN
        RAISE EXCEPTION 'Definition inattendue : renaissance_execute_v5';
    END IF;
    IF md5(pg_get_functiondef(to_regprocedure('public.save_player_profile_settings(jsonb)'))) IS DISTINCT FROM '7311b867e270daa020e46f108afd877c' THEN
        RAISE EXCEPTION 'Definition inattendue : save_player_profile_settings';
    END IF;
    IF md5(pg_get_functiondef(to_regprocedure('public.save_player_profile_settings_v2(jsonb)'))) IS DISTINCT FROM '80b340aa2b9258898a357e0f5569bd25' THEN
        RAISE EXCEPTION 'Definition inattendue : save_player_profile_settings_v2';
    END IF;
    IF to_regprocedure('zenkai_private.manga_showcase_card_v1(uuid,text)') IS NOT NULL
       OR to_regprocedure('public.get_friend_profile_v6(uuid)') IS NOT NULL THEN
        RAISE EXCEPTION 'Migration deja installee ou conflit';
    END IF;
END;
$guard$;

CREATE FUNCTION zenkai_private.manga_showcase_card_v1(_owner uuid, _card_id text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO ''
AS $function$
    SELECT jsonb_build_object('card_id', m.card_id, 'transcended', false,
        'manga', jsonb_build_object('serial',m.serial,'supply_limit',m.supply_limit))
    FROM (
    SELECT i.card_id, i.serial, i.supply_limit
    FROM zenkai_private.manga_issues_v6 i
    JOIN zenkai_private.manga_references_v6 r ON r.id = i.card_id AND r.supply_limit = i.supply_limit
    WHERE i.user_id = _owner AND i.card_id = _card_id AND r.published IS TRUE
    UNION ALL
    SELECT i.card_id, i.serial, i.supply_limit
    FROM zenkai_private.manga_eveil_issues_v1 i
    JOIN zenkai_private.manga_eveil_references_v1 r ON r.id = i.card_id AND r.supply_limit = i.supply_limit
    WHERE i.user_id = _owner AND i.card_id = _card_id AND r.published IS TRUE
    UNION ALL
    SELECT i.card_id, i.serial, i.supply_limit
    FROM zenkai_private.manga_apotheose_issues_v1 i
    JOIN zenkai_private.manga_apotheose_references_v1 r ON r.id = i.card_id AND r.supply_limit = i.supply_limit
    WHERE i.user_id = _owner AND i.card_id = _card_id AND r.published IS TRUE
    UNION ALL
    SELECT i.card_id, i.serial, i.supply_limit
    FROM zenkai_private.manga_eternite_issues_v1 i
    JOIN zenkai_private.manga_eternite_references_v1 r ON r.id = i.card_id AND r.supply_limit = i.supply_limit
    WHERE i.user_id = _owner AND i.card_id = _card_id AND r.published IS TRUE
    ) m
$function$;
REVOKE ALL ON FUNCTION zenkai_private.manga_showcase_card_v1(uuid,text)
FROM PUBLIC, anon, authenticated, service_role;

-- Definitions originales, modifications limitees a la possession dans la vitrine.
CREATE OR REPLACE FUNCTION public.save_player_profile_settings(_settings jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    v_level integer;
    v_capacity integer;
    v_avatar text;
    v_frame text;
    v_card text;
    v_category text;
    v_cosmetic text;
    v_banner jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    SELECT p.level INTO v_level
    FROM public.profiles p
    WHERE p.id = u
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil indisponible'
            USING ERRCODE = '42501';
    END IF;

    v_level := zenkai_private.renaissance_effective_level(u,v_level);

    IF jsonb_typeof(_settings)
        IS DISTINCT FROM 'object'
    THEN
        RAISE EXCEPTION 'Profil invalide'
            USING ERRCODE = '22023';
    END IF;

    IF NOT (_settings ?& ARRAY[
        'bio',
        'avatarCardId',
        'avatarFrame',
        'showcaseCardIds',
        'equippedCosmetics',
        'customBanner'
    ])
    OR (
        _settings - ARRAY[
            'bio',
            'avatarCardId',
            'avatarFrame',
            'showcaseCardIds',
            'equippedCosmetics',
            'customBanner'
        ]
    ) <> '{}'::jsonb
    THEN
        RAISE EXCEPTION 'Champs de profil invalides'
            USING ERRCODE = '22023';
    END IF;

    IF jsonb_typeof(_settings->'bio')
        IS DISTINCT FROM 'string'
        OR length(_settings->>'bio') > 160
    THEN
        RAISE EXCEPTION 'Biographie invalide'
            USING ERRCODE = '22023';
    END IF;

    IF jsonb_typeof(_settings->'avatarCardId')
        NOT IN ('string','null')
    THEN
        RAISE EXCEPTION 'Avatar invalide'
            USING ERRCODE = '22023';
    END IF;

    v_avatar := _settings->>'avatarCardId';

    IF v_avatar IS NOT NULL AND NOT EXISTS (
        SELECT 1
        FROM public.cards c
        WHERE c.id = v_avatar
        AND c.active
        AND (
            c.rarity::text = 'legendaire'
            OR EXISTS (
                SELECT 1
                FROM public.user_cards uc
                WHERE uc.user_id = u
                AND uc.card_id = c.id
            )
        )
    ) THEN
        RAISE EXCEPTION 'Avatar non disponible'
            USING ERRCODE = '22023';
    END IF;

    IF jsonb_typeof(_settings->'avatarFrame')
        IS DISTINCT FROM 'string'
    THEN
        RAISE EXCEPTION 'Cadre invalide'
            USING ERRCODE = '22023';
    END IF;

    v_frame := _settings->>'avatarFrame';

    IF v_frame NOT IN (
        'steel','solar','imperial','rainbow'
    )
    OR (v_frame = 'solar' AND v_level < 2)
    OR (v_frame = 'imperial' AND v_level < 4)
    OR (
        v_frame = 'rainbow'
        AND NOT EXISTS (
            SELECT 1
            FROM public.user_cards uc
            JOIN public.cards c
                ON c.id = uc.card_id
            WHERE uc.user_id = u
            AND (
                uc.transcended
                OR c.is_transcendance
                OR c.rarity::text = 'transcendance'
            )
        )
    ) THEN
        RAISE EXCEPTION 'Cadre non debloque'
            USING ERRCODE = '22023';
    END IF;

    v_capacity := 8
        + CASE WHEN v_level >= 45 THEN 1 ELSE 0 END
        + CASE WHEN v_level >= 90 THEN 1 ELSE 0 END
        + CASE WHEN v_level >= 210 THEN 1 ELSE 0 END
        + CASE WHEN v_level >= 315 THEN 1 ELSE 0 END;

    IF jsonb_typeof(_settings->'showcaseCardIds')
        IS DISTINCT FROM 'array'
    THEN
        RAISE EXCEPTION 'Vitrine invalide'
            USING ERRCODE = '22023';
    END IF;

    IF jsonb_array_length(_settings->'showcaseCardIds')
        NOT BETWEEN 8 AND v_capacity
    THEN
        RAISE EXCEPTION 'Capacite de vitrine depassee'
            USING ERRCODE = '22023';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(
            _settings->'showcaseCardIds'
        ) a(value)
        WHERE jsonb_typeof(a.value)
            NOT IN ('string','null')
    ) THEN
        RAISE EXCEPTION 'Carte de vitrine invalide'
            USING ERRCODE = '22023';
    END IF;

    FOR v_card IN
        SELECT jsonb_array_elements_text(
            _settings->'showcaseCardIds'
        )
    LOOP
        IF v_card IS NOT NULL AND NOT EXISTS (
            SELECT 1
            FROM public.user_cards uc
            WHERE uc.user_id = u
            AND uc.card_id = v_card
        ) AND zenkai_private.manga_showcase_card_v1(u, v_card) IS NULL THEN
            RAISE EXCEPTION 'Carte non possedee'
                USING ERRCODE = '22023';
        END IF;
    END LOOP;

    IF jsonb_typeof(_settings->'equippedCosmetics')
        IS DISTINCT FROM 'object'
    THEN
        RAISE EXCEPTION 'Cosmetiques invalides'
            USING ERRCODE = '22023';
    END IF;

    FOR v_category, v_cosmetic IN
        SELECT key, value
        FROM jsonb_each_text(
            _settings->'equippedCosmetics'
        )
    LOOP
        IF NOT EXISTS (
            SELECT 1
            FROM (VALUES
                ('frame','cadre_argent',30),
                ('frame','cadre_or',75),
                ('frame','cadre_celeste',180),
                ('frame','cadre_cosmique',285),
                ('frame','cadre_ultime',345),

                ('aura','aura_profil',120),
                ('aura','aura_cosmique',150),
                ('aura','aura_astrale',240),
                ('aura','aura_divine',315),
                ('aura','aura_ultime',350),

                ('crown','couronne',150),
                ('crown','couronne_celeste',300),
                ('crown','couronne_ultime',350),

                ('banner','banniere_personnalisable',105),
                ('banner','banniere_divinite',150),
                ('banner','banniere_animee_exclusive',270),
                ('banner','banniere_omnipotence',345),
                ('banner','banniere_zenkai_ultime',350)
            ) c(category, id, required_level)
            WHERE c.category = v_category
            AND c.id = v_cosmetic
            AND v_level >= c.required_level
        ) AND NOT zenkai_private.advent_2026_has_cosmetic(u,v_category,v_cosmetic)
          AND NOT zenkai_private.dai_has_banner(u,v_category,v_cosmetic) THEN
            RAISE EXCEPTION 'Cosmetique non debloque'
                USING ERRCODE = '22023';
        END IF;
    END LOOP;

    v_banner := _settings->'customBanner';

    IF v_banner <> 'null'::jsonb THEN
        IF v_level < 105
        OR jsonb_typeof(v_banner)
            IS DISTINCT FROM 'object'
        THEN
            RAISE EXCEPTION 'Banniere non debloquee'
                USING ERRCODE = '22023';
        END IF;

        IF NOT (
            v_banner ?& ARRAY[
                'primary','secondary','angle','pattern'
            ]
        )
        OR (
            v_banner - ARRAY[
                'primary','secondary','angle','pattern'
            ]
        ) <> '{}'::jsonb
        OR jsonb_typeof(v_banner->'primary')
            IS DISTINCT FROM 'string'
        OR jsonb_typeof(v_banner->'secondary')
            IS DISTINCT FROM 'string'
        OR jsonb_typeof(v_banner->'pattern')
            IS DISTINCT FROM 'string'
        OR v_banner->'angle' NOT IN (
            '90'::jsonb,'135'::jsonb,'180'::jsonb
        )
        OR v_banner->>'primary' NOT IN (
            '#581c87','#0f172a','#1e40af',
            '#9f1239','#854d0e','#065f46',
            '#475569','#155e75','#111111','#86198f'
        )
        OR v_banner->>'secondary' NOT IN (
            '#581c87','#0f172a','#1e40af',
            '#9f1239','#854d0e','#065f46',
            '#475569','#155e75','#111111','#86198f'
        )
        OR v_banner->>'pattern' NOT IN (
            'none','stars','energy','geometry'
        )
        THEN
            RAISE EXCEPTION 'Banniere invalide'
                USING ERRCODE = '22023';
        END IF;
    END IF;

    INSERT INTO public.player_profile_settings (
        user_id, settings, updated_at
    )
    VALUES (u, _settings, now())
    ON CONFLICT (user_id)
    DO UPDATE SET
        settings = EXCLUDED.settings,
        updated_at = EXCLUDED.updated_at;

    RETURN _settings;
END;
$function$;
CREATE OR REPLACE FUNCTION public.renaissance_execute_v5(_request_id uuid, _rang integer, _quote_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 u uuid := auth.uid(); enabled boolean; p public.profiles%ROWTYPE;
 q jsonb; receipt zenkai_private.renaissance_execution_receipts%ROWTYPE;
 ids uuid[]; deleted_count bigint; credited bigint; result jsonb;
 current_rank integer; historical bigint; settings jsonb; slots jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 IF _request_id IS NULL OR _rang IS NULL OR _rang NOT BETWEEN 1 AND 5 OR _quote_token IS NULL OR _quote_token !~ '^[0-9a-f]{64}$' THEN
   RAISE EXCEPTION 'Confirmation Renaissance invalide' USING ERRCODE='22023'; END IF;
 SELECT c.enabled INTO STRICT enabled FROM zenkai_private.renaissance_execution_config c WHERE c.singleton FOR SHARE;
 IF enabled IS DISTINCT FROM true THEN RAISE EXCEPTION 'Execution Renaissance desactivee' USING ERRCODE='55000'; END IF;
 -- Simulation uniquement : aucun compte existant ne peut atteindre les mutations.

 IF current_setting('transaction_isolation') <> 'read committed' THEN RAISE EXCEPTION 'Isolation inattendue'; END IF;
 SELECT * INTO p FROM public.profiles WHERE id=u FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Profil synthetique absent' USING ERRCODE='55000'; END IF;
 SELECT * INTO receipt FROM zenkai_private.renaissance_execution_receipts WHERE user_id=u AND request_id=_request_id;
 IF FOUND THEN
   IF receipt.rang IS DISTINCT FROM _rang OR receipt.quote_token IS DISTINCT FROM _quote_token THEN RAISE EXCEPTION 'Requete deja utilisee'; END IF;
   RETURN receipt.result;
 END IF;
 -- Verrous conservateurs de simulation : stabilisent les references, y compris les insertions.
 LOCK TABLE public.cards, public.market_card_references IN SHARE MODE;
 PERFORM uc.id FROM public.user_cards uc WHERE uc.user_id=u ORDER BY uc.id FOR UPDATE;
 q := public.renaissance_quote_v5();
 IF q->>'execution_enabled' IS DISTINCT FROM 'true' OR q->>'conditions_remplies' IS DISTINCT FROM 'true'
    OR (q->>'rang_suivant')::integer IS DISTINCT FROM _rang OR q->>'quote_token' IS DISTINCT FROM _quote_token THEN
    RAISE EXCEPTION 'Devis Renaissance obsolete ou non eligible' USING ERRCODE='ZK001'; END IF;
 SELECT coalesce(array_agg(copy_id ORDER BY copy_id),'{}'::uuid[]) INTO ids
 FROM zenkai_private.renaissance_plan_v5() WHERE category IN ('classic','duo','exclusive','awakened') AND NOT locked AND unit_value>0;
 IF cardinality(ids) IS DISTINCT FROM (q->>'copies_sacrifiables')::integer OR cardinality(ids)=0 THEN RAISE EXCEPTION 'Plan de suppression incoherent'; END IF;
 -- Identite synthetique imposee plus haut. Aucun compte reel autorise.
 DELETE FROM public.user_cards WHERE user_id=u AND id=ANY(ids);
 GET DIAGNOSTICS deleted_count=ROW_COUNT;
 IF deleted_count<>cardinality(ids) THEN RAISE EXCEPTION 'Suppression incomplete'; END IF;
 credited := zenkai_private.allocate_reward_zen(u,(q->>'zen_total_v5')::bigint,p.coins);
 IF credited IS DISTINCT FROM (q->>'zen_creditable_v5')::bigint THEN RAISE EXCEPTION 'Allocation divergente'; END IF;
 UPDATE public.profiles SET coins=coins+credited,bonus_boosters=bonus_boosters+(q->>'bonus_boosters')::integer,level=1,xp=0 WHERE id=u;
 INSERT INTO zenkai_private.renaissance_progression(user_id,rang,boosters_base,derniere_renaissance)
 VALUES(u,_rang,p.boosters_opened_total,clock_timestamp())
 ON CONFLICT(user_id) DO UPDATE SET rang=EXCLUDED.rang,boosters_base=EXCLUDED.boosters_base,derniere_renaissance=EXCLUDED.derniere_renaissance
 WHERE zenkai_private.renaissance_progression.rang=EXCLUDED.rang-1;
 IF NOT FOUND THEN RAISE EXCEPTION 'Progression divergente'; END IF;
 SELECT ps.settings INTO settings FROM public.player_profile_settings ps WHERE ps.user_id=u FOR UPDATE;
 IF FOUND THEN
   IF jsonb_typeof(settings->'showcaseCardIds') IS DISTINCT FROM 'array' OR jsonb_array_length(settings->'showcaseCardIds') NOT BETWEEN 8 AND 12 THEN RAISE EXCEPTION 'Vitrine incoherente'; END IF;
   SELECT jsonb_agg(CASE WHEN EXISTS (SELECT 1 FROM public.user_cards uc WHERE uc.user_id=u AND uc.card_id=a.value#>>'{}') OR zenkai_private.manga_showcase_card_v1(u, a.value#>>'{}') IS NOT NULL THEN a.value ELSE 'null'::jsonb END ORDER BY a.ord) INTO slots FROM jsonb_array_elements(settings->'showcaseCardIds') WITH ORDINALITY a(value,ord);
   WHILE jsonb_array_length(slots)<12 LOOP slots:=slots||'[null]'::jsonb; END LOOP;
   settings:=jsonb_set(settings,'{showcaseCardIds}',slots);
   IF settings->>'avatarCardId' IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.cards c WHERE c.id=settings->>'avatarCardId' AND c.active AND (c.rarity::text='legendaire' OR EXISTS(SELECT 1 FROM public.user_cards uc WHERE uc.user_id=u AND uc.card_id=c.id))) THEN settings:=jsonb_set(settings,'{avatarCardId}','null'::jsonb); END IF;
   IF settings->>'avatarFrame'='rainbow' AND NOT EXISTS (SELECT 1 FROM public.user_cards uc JOIN public.cards c ON c.id=uc.card_id WHERE uc.user_id=u AND (uc.transcended OR c.is_transcendance OR c.rarity::text='transcendance')) THEN settings:=jsonb_set(settings,'{avatarFrame}','"steel"'::jsonb); END IF;
   PERFORM public.save_player_profile_settings(settings);
 END IF;

 result := jsonb_build_object('rang',_rang,'copies_sacrifiees',deleted_count,'zen_credites',credited,'zen_differes',(q->>'zen_differe_v5')::bigint,'bonus_boosters',(q->>'bonus_boosters')::integer);
 INSERT INTO zenkai_private.renaissance_execution_receipts(user_id,request_id,rang,quote_token,result) VALUES(u,_request_id,_rang,_quote_token,result);
 RETURN result;
END;
$function$;

-- API versionnee : les anciens clients continuent a utiliser V5 sans champ nouveau.
CREATE FUNCTION public.get_friend_profile_v6(_friend_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
    v_profile jsonb;
    v_settings jsonb;
    v_showcase jsonb;
BEGIN
    -- V5 appelle V1, qui verifie l'authentification et l'amitie acceptee.
    v_profile := public.get_friend_profile_v5(_friend_id);
    SELECT settings INTO v_settings FROM public.player_profile_settings WHERE user_id = _friend_id;

    SELECT coalesce(jsonb_agg(
        coalesce(nullif(v_profile->'showcase'->((s.pos - 1)::integer), 'null'::jsonb),
            zenkai_private.manga_showcase_card_v1(_friend_id,s.card_id),
            'null'::jsonb)
        ORDER BY s.pos), '[]'::jsonb)
    INTO v_showcase
    FROM jsonb_array_elements_text(
        CASE WHEN jsonb_typeof(v_settings->'showcaseCardIds') = 'array'
             THEN v_settings->'showcaseCardIds'
             ELSE '[null,null,null,null,null,null,null,null]'::jsonb END
    ) WITH ORDINALITY AS s(card_id,pos)
    WHERE s.pos <= 12;
    RETURN jsonb_set(v_profile, '{showcase}', v_showcase);
END;
$function$;
REVOKE ALL ON FUNCTION public.get_friend_profile_v6(uuid)
FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_friend_profile_v6(uuid) TO authenticated;

DO $check$
BEGIN
    IF has_function_privilege('authenticated','zenkai_private.manga_showcase_card_v1(uuid,text)','EXECUTE')
    OR has_function_privilege('anon','public.get_friend_profile_v6(uuid)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.get_friend_profile_v6(uuid)','EXECUTE')
    OR zenkai_private.manga_showcase_card_v1(NULL,NULL) IS NOT NULL THEN
        RAISE EXCEPTION 'Protection vitrine Manga incorrecte';
    END IF;
END;
$check$;
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT 'VITRINE MANGA SQL 217 INSTALLEE' AS statut,
    has_function_privilege('authenticated','public.get_friend_profile_v6(uuid)','EXECUTE') AS rpc_v6_autorisee,
    NOT has_function_privilege('authenticated','zenkai_private.manga_showcase_card_v1(uuid,text)','EXECUTE') AS helper_prive;
