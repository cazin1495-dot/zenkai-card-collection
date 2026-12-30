-- ZENKAI MANGA II / INSTALLATION DESACTIVEE V4.4
-- Source : simulation V3 validee. Tests internes annules. Aucun taux Ascension modifie.
-- Ne pas activer avant validation du frontend et des illustrations.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $foundation$
DECLARE
    t text;
    r text;
    fixture_user uuid;
    fixture_req uuid := gen_random_uuid();
    fixture_card constant text := 'manga-eveil-14-eren';
    test_ok boolean := false;
BEGIN
    PERFORM set_config('lock_timeout','5s',true);
    FOREACH t IN ARRAY ARRAY['zenkai_private.manga_eveil_config_v1','zenkai_private.manga_eveil_references_v1','zenkai_private.manga_eveil_issues_v1','zenkai_private.manga_eveil_opening_receipts_v1'] LOOP
        IF to_regclass(t) IS NOT NULL THEN
            RAISE EXCEPTION 'Table Eveil deja existante : %', t;
        END IF;
    END LOOP;

    IF md5(replace(pg_get_functiondef('public.manga_catalogue_v6()'::regprocedure),chr(13),'')) IS DISTINCT FROM 'd219c134835babf740ec7a8f89635f4f' THEN
        RAISE EXCEPTION 'Fonction Ascension modifiee : public.manga_catalogue_v6()';
    END IF;
    IF md5(replace(pg_get_functiondef('public.open_boosters_manga_ready(text,integer,uuid,text,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM 'd6b8835dcb47ae8f8a0b670105ca56ba' THEN
        RAISE EXCEPTION 'Fonction Ascension modifiee : public.open_boosters_manga_ready(text,integer,uuid,text,boolean)';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.manga_attach_v6(uuid,double precision[],double precision[])'::regprocedure),chr(13),'')) IS DISTINCT FROM 'e3d17f0d51e1ca59ab85462a30c58b51' THEN
        RAISE EXCEPTION 'Fonction Ascension modifiee : zenkai_private.manga_attach_v6(uuid,double precision[],double precision[])';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.manga_chance_v6(integer,text,text,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM 'c19a9548ecbed00a41352c751b3cb01c' THEN
        RAISE EXCEPTION 'Fonction Ascension modifiee : zenkai_private.manga_chance_v6(integer,text,text,boolean)';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.manga_protect_issues_v6()'::regprocedure),chr(13),'')) IS DISTINCT FROM '9082c473bbf59f763444b0ed96098d70' THEN
        RAISE EXCEPTION 'Fonction Ascension modifiee : zenkai_private.manga_protect_issues_v6()';
    END IF;

    IF (SELECT count(*) FROM zenkai_private.manga_references_v6) <> 20
       OR (SELECT sum(supply_limit) FROM zenkai_private.manga_references_v6) <> 1040
    THEN RAISE EXCEPTION 'Catalogue Ascension inattendu'; END IF;

    BEGIN
        CREATE TABLE zenkai_private.manga_eveil_config_v1 (
         singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
         enabled boolean NOT NULL DEFAULT false
        );
        INSERT INTO zenkai_private.manga_eveil_config_v1 DEFAULT VALUES;

        CREATE TABLE zenkai_private.manga_eveil_references_v1 (
         id text PRIMARY KEY CHECK(id ~ '^manga-eveil-[0-9]{2}-[a-z0-9-]+$'),
         position integer NOT NULL UNIQUE CHECK(position BETWEEN 1 AND 20),
         name text NOT NULL,
         series text NOT NULL,
         subtitle text NOT NULL,
         supply_limit integer NOT NULL CHECK(supply_limit IN (10,30,50,100)),
         packs text[] NOT NULL DEFAULT '{}' CHECK(
           array_position(packs,NULL) IS NULL AND
           packs <@ ARRAY['shonen','seinen','shojo','sport','protagoniste','antagoniste']::text[]
         ),
         image_path text,
         published boolean NOT NULL DEFAULT false,
         UNIQUE(id,supply_limit),
         CHECK(NOT published OR (cardinality(packs)>0 AND image_path IS NOT NULL AND image_path = '/manga/eveil/'||id||'.webp'))
        );
        CREATE TABLE zenkai_private.manga_eveil_issues_v1 (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         card_id text NOT NULL,
         supply_limit integer NOT NULL,
         serial integer NOT NULL CHECK(serial>=1 AND serial<=supply_limit),
         user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
         request_id uuid NOT NULL,
         booster_index integer NOT NULL CHECK(booster_index BETWEEN 1 AND 10),
         issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
         FOREIGN KEY(card_id,supply_limit) REFERENCES zenkai_private.manga_eveil_references_v1(id,supply_limit),
         UNIQUE(card_id,serial),
         UNIQUE(user_id,card_id),
         UNIQUE(user_id,request_id,booster_index)
        );
        CREATE TABLE zenkai_private.manga_eveil_opening_receipts_v1 (
         user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
         request_id uuid NOT NULL,
         result jsonb NOT NULL CHECK(jsonb_typeof(result)='object'),
         PRIMARY KEY(user_id,request_id)
        );
        ALTER TABLE zenkai_private.manga_eveil_config_v1 ENABLE ROW LEVEL SECURITY;
        ALTER TABLE zenkai_private.manga_eveil_references_v1 ENABLE ROW LEVEL SECURITY;
        ALTER TABLE zenkai_private.manga_eveil_issues_v1 ENABLE ROW LEVEL SECURITY;
        ALTER TABLE zenkai_private.manga_eveil_opening_receipts_v1 ENABLE ROW LEVEL SECURITY;
        REVOKE ALL ON zenkai_private.manga_eveil_config_v1,zenkai_private.manga_eveil_references_v1,zenkai_private.manga_eveil_issues_v1,zenkai_private.manga_eveil_opening_receipts_v1 FROM PUBLIC,anon,authenticated,service_role;


        CREATE TRIGGER manga_eveil_protect_issues_v1
        BEFORE UPDATE OR DELETE ON zenkai_private.manga_eveil_issues_v1
        FOR EACH ROW EXECUTE FUNCTION zenkai_private.manga_protect_issues_v6();

        INSERT INTO zenkai_private.manga_eveil_references_v1
        (id,position,name,series,subtitle,supply_limit,packs,image_path,published)
        VALUES
    ('manga-eveil-01-jiji', 1, 'Jiji — Evil Eye', 'Dandadan', 'L’Éveil de l’œil maléfique', 50, ARRAY['shonen']::text[], '/manga/eveil/manga-eveil-01-jiji.webp', false),
    ('manga-eveil-02-okarun', 2, 'Okarun', 'Dandadan', 'La Malédiction de Turbo Granny', 50, ARRAY['shonen','protagoniste']::text[], '/manga/eveil/manga-eveil-02-okarun.webp', false),
    ('manga-eveil-03-guts', 3, 'Guts', 'Berserk', 'L’Armure du Berserker', 30, ARRAY['seinen','protagoniste']::text[], '/manga/eveil/manga-eveil-03-guts.webp', false),
    ('manga-eveil-04-thorfinn', 4, 'Thorfinn', 'Vinland Saga', 'La Véritable Force', 30, ARRAY['seinen','protagoniste']::text[], '/manga/eveil/manga-eveil-04-thorfinn.webp', false),
    ('manga-eveil-05-kurapika', 5, 'Kurapika', 'Hunter x Hunter', 'L’Empereur du Temps', 50, ARRAY['shonen']::text[], '/manga/eveil/manga-eveil-05-kurapika.webp', false),
    ('manga-eveil-06-kirua', 6, 'Kirua Zoldyck', 'Hunter x Hunter', 'La Vitesse Divine', 30, ARRAY['shonen']::text[], '/manga/eveil/manga-eveil-06-kirua.webp', false),
    ('manga-eveil-07-sakamoto-equipe', 7, 'Sakamoto et son équipe', 'Sakamoto Days', 'La Chute des Assassins', 100, ARRAY['shonen','protagoniste']::text[], '/manga/eveil/manga-eveil-07-sakamoto-equipe.webp', false),
    ('manga-eveil-08-juvia', 8, 'Juvia Lockser', 'Fairy Tail', 'La Fureur de la Pluie', 100, ARRAY['shonen']::text[], '/manga/eveil/manga-eveil-08-juvia.webp', false),
    ('manga-eveil-09-erza', 9, 'Erza Scarlet', 'Fairy Tail', 'La Victoire de Titania', 50, ARRAY['shonen']::text[], '/manga/eveil/manga-eveil-09-erza.webp', false),
    ('manga-eveil-10-natsu', 10, 'Natsu Dragneel', 'Fairy Tail', 'Le Rugissement du Dragon', 50, ARRAY['shonen','protagoniste']::text[], '/manga/eveil/manga-eveil-10-natsu.webp', false),
    ('manga-eveil-11-hikaru-yoshiki', 11, 'Hikaru & Yoshiki', 'The Summer Hikaru Died', 'Entre la Vie et la Mort', 100, ARRAY['seinen']::text[], '/manga/eveil/manga-eveil-11-hikaru-yoshiki.webp', false),
    ('manga-eveil-12-nishinoya', 12, 'Yū Nishinoya', 'Haikyuu!!', 'Le Gardien de Karasuno', 50, ARRAY['shonen','sport']::text[], '/manga/eveil/manga-eveil-12-nishinoya.webp', false),
    ('manga-eveil-13-mafuyu', 13, 'Mafuyu Satō', 'Given', 'Les Échos de l’Hiver', 100, ARRAY['shojo']::text[], '/manga/eveil/manga-eveil-13-mafuyu.webp', false),
    ('manga-eveil-14-eren', 14, 'Eren Jäger', 'L''Attaque des Titans', 'La Liberté Absolue', 10, ARRAY['shonen','protagoniste','antagoniste']::text[], '/manga/eveil/manga-eveil-14-eren.webp', false),
    ('manga-eveil-15-kokushibo', 15, 'Kokushibo', 'Demon Slayer', 'Le Souffle de la Lune', 30, ARRAY['shonen','antagoniste']::text[], '/manga/eveil/manga-eveil-15-kokushibo.webp', false),
    ('manga-eveil-16-arthur', 16, 'Arthur Boyle', 'Fire Force', 'L’Épée Sacrée du Tueur de Dragons', 50, ARRAY['shonen']::text[], '/manga/eveil/manga-eveil-16-arthur.webp', false),
    ('manga-eveil-17-shinra', 17, 'Shinra Banshōman', 'Fire Force', 'Le Triomphe de l’Espoir', 50, ARRAY['shonen','protagoniste']::text[], '/manga/eveil/manga-eveil-17-shinra.webp', false),
    ('manga-eveil-18-dio', 18, 'Dio Brando', 'JoJo''s Bizarre Adventure', 'Le Temps Suspendu', 30, ARRAY['shonen','antagoniste']::text[], '/manga/eveil/manga-eveil-18-dio.webp', false),
    ('manga-eveil-19-jolyne', 19, 'Jolyne Cujoh', 'JoJo''s Bizarre Adventure', 'Défier le Destin', 50, ARRAY['shonen','protagoniste']::text[], '/manga/eveil/manga-eveil-19-jolyne.webp', false),
    ('manga-eveil-20-kaneki', 20, 'Ken Kaneki', 'Tokyo Ghoul', 'Le Mille-pattes', 30, ARRAY['seinen','protagoniste']::text[], '/manga/eveil/manga-eveil-20-kaneki.webp', false);

        IF (SELECT count(*) FROM zenkai_private.manga_eveil_references_v1) <> 20
           OR (SELECT sum(supply_limit) FROM zenkai_private.manga_eveil_references_v1) <> 1040
           OR EXISTS (SELECT 1 FROM zenkai_private.manga_eveil_references_v1 WHERE published)
           OR (SELECT count(*) FROM zenkai_private.manga_eveil_config_v1 WHERE singleton AND NOT enabled) <> 1
        THEN RAISE EXCEPTION 'Fondation Eveil invalide'; END IF;

        IF (SELECT count(*) FROM zenkai_private.manga_eveil_references_v1 WHERE supply_limit=10) <> 1
           OR (SELECT count(*) FROM zenkai_private.manga_eveil_references_v1 WHERE supply_limit=30) <> 6
           OR (SELECT count(*) FROM zenkai_private.manga_eveil_references_v1 WHERE supply_limit=50) <> 9
           OR (SELECT count(*) FROM zenkai_private.manga_eveil_references_v1 WHERE supply_limit=100) <> 4
        THEN RAISE EXCEPTION 'Repartition Eveil invalide'; END IF;

        FOREACH t IN ARRAY ARRAY['zenkai_private.manga_eveil_config_v1','zenkai_private.manga_eveil_references_v1','zenkai_private.manga_eveil_issues_v1','zenkai_private.manga_eveil_opening_receipts_v1'] LOOP
            IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass(t) AND relrowsecurity) THEN
                RAISE EXCEPTION 'RLS absente : %',t;
            END IF;
            FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
                IF has_table_privilege(r,t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN
                    RAISE EXCEPTION 'Permission directe inattendue : % / %',r,t;
                END IF;
            END LOOP;
        END LOOP;

        -- Moteur independant, provisoire : rang 2 = taux Ascension rang 1.
        -- Le futur RPC sera seul responsable de lire le rang et les recus reels.
        CREATE FUNCTION zenkai_private.manga_eveil_chance_v1(
            _rank integer, _pack text, _reward text, _bonus boolean
        ) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path = ''
        AS $chance$
            SELECT CASE WHEN _rank BETWEEN 2 AND 5 THEN
                zenkai_private.manga_chance_v6(_rank-1,_pack,_reward,_bonus)
                ELSE 0::numeric END
        $chance$;

        -- Noyau prive uniquement : les aleas sont injectables pour les tests.
        -- Aucun RPC public, aucune attribution XP, aucune modification Ascension.
        CREATE FUNCTION zenkai_private.manga_eveil_draw_v1(
            _user uuid, _request uuid, _rank integer, _pack text,
            _reward text, _bonus boolean, _count integer,
            _rolls double precision[], _picks double precision[]
        ) RETURNS jsonb LANGUAGE plpgsql SET search_path = ''
        AS $draw$
        DECLARE
            chance numeric; cfg boolean; b integer; selected record;
            next_serial integer; issue_id uuid; cards jsonb := '[]'::jsonb;
        BEGIN
            IF _user IS NULL OR _request IS NULL OR _count IS NULL
               OR _count NOT IN (1,5,10) OR _bonus IS NULL
               OR array_ndims(_rolls) IS DISTINCT FROM 1
               OR array_ndims(_picks) IS DISTINCT FROM 1
               OR array_lower(_rolls,1) IS DISTINCT FROM 1
               OR array_lower(_picks,1) IS DISTINCT FROM 1
               OR cardinality(_rolls) IS DISTINCT FROM _count
               OR cardinality(_picks) IS DISTINCT FROM _count
               OR EXISTS (SELECT 1 FROM unnest(_rolls||_picks) AS t(v)
                          WHERE v IS NULL OR NOT (v>=0 AND v<1))
            THEN RAISE EXCEPTION 'Parametres Eveil invalides' USING ERRCODE='22023'; END IF;
            chance := zenkai_private.manga_eveil_chance_v1(_rank,_pack,_reward,_bonus);
            SELECT enabled INTO STRICT cfg FROM zenkai_private.manga_eveil_config_v1 WHERE singleton;
            IF NOT cfg OR chance<=0 OR NOT EXISTS (
                SELECT 1 FROM unnest(_rolls) t(v) WHERE v<chance
            ) THEN RETURN cards; END IF;
            IF current_setting('transaction_isolation') <> 'read committed' THEN
                RAISE EXCEPTION 'Isolation Eveil inattendue';
            END IF;
            PERFORM 1 FROM public.profiles WHERE id=_user FOR UPDATE;
            IF NOT FOUND THEN RAISE EXCEPTION 'Profil Eveil absent'; END IF;
            SELECT enabled INTO STRICT cfg FROM zenkai_private.manga_eveil_config_v1
            WHERE singleton FOR UPDATE;
            IF NOT cfg THEN RETURN cards; END IF;
            FOR b IN 1.._count LOOP
                IF _rolls[b]>=chance THEN CONTINUE; END IF;
                WITH eligible AS (
                    SELECT r.id,r.supply_limit,r.supply_limit/10 AS weight,
                        coalesce((SELECT max(i.serial) FROM zenkai_private.manga_eveil_issues_v1 i WHERE i.card_id=r.id),0) AS issued
                    FROM zenkai_private.manga_eveil_references_v1 r
                    WHERE r.published AND (_pack='zenkai' OR _pack=ANY(r.packs))
                    AND NOT EXISTS (SELECT 1 FROM zenkai_private.manga_eveil_issues_v1 i WHERE i.user_id=_user AND i.card_id=r.id)
                ), available AS (
                    SELECT *,sum(weight) OVER(ORDER BY id) AS cumulative,sum(weight) OVER() AS total
                    FROM eligible WHERE issued<supply_limit
                )
                SELECT id,supply_limit,issued INTO selected FROM available
                WHERE cumulative>_picks[b]*total ORDER BY cumulative LIMIT 1;
                IF NOT FOUND THEN CONTINUE; END IF;
                next_serial := selected.issued+1;
                INSERT INTO zenkai_private.manga_eveil_issues_v1(card_id,supply_limit,serial,user_id,request_id,booster_index)
                VALUES(selected.id,selected.supply_limit,next_serial,_user,_request,b) RETURNING id INTO issue_id;
                cards := cards || jsonb_build_array(jsonb_build_object('issue_id',issue_id,'card_id',selected.id,
                    'serial',next_serial,'supply_limit',selected.supply_limit,'booster_index',b));
            END LOOP;
            RETURN cards;
        END;
        $draw$;
        REVOKE ALL ON FUNCTION zenkai_private.manga_eveil_chance_v1(integer,text,text,boolean),
            zenkai_private.manga_eveil_draw_v1(uuid,uuid,integer,text,text,boolean,integer,double precision[],double precision[])
        FROM PUBLIC,anon,authenticated,service_role;
        FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
            IF has_function_privilege(r,'zenkai_private.manga_eveil_chance_v1(integer,text,text,boolean)','EXECUTE') OR
                has_function_privilege(r,'zenkai_private.manga_eveil_draw_v1(uuid,uuid,integer,text,text,boolean,integer,double precision[],double precision[])','EXECUTE')
            THEN RAISE EXCEPTION 'Permission moteur Eveil inattendue : %',r; END IF;
        END LOOP;

        -- Test deterministe du noyau, dans une sous-transaction annulee.
        -- Le rang fourni au noyau est fictif : aucun rang reel n'est modifie.
        DECLARE
            a uuid; b_user uuid; q uuid; got jsonb; k integer; done boolean:=false;
            zeroes double precision[] := array_fill(0::double precision,ARRAY[10]);
        BEGIN
            SELECT id INTO STRICT a FROM public.profiles ORDER BY id LIMIT 1;
            SELECT id INTO STRICT b_user FROM public.profiles WHERE id<>a ORDER BY id LIMIT 1;
            FOR k IN 0..5 LOOP
                IF zenkai_private.manga_eveil_chance_v1(k,'zenkai',NULL,false) IS DISTINCT FROM greatest(k-1,0)*0.0002::numeric OR
                   zenkai_private.manga_eveil_chance_v1(k,'shonen',NULL,false) IS DISTINCT FROM greatest(k-1,0)*0.0001::numeric
                THEN RAISE EXCEPTION 'TEST taux Eveil rang %',k; END IF;
            END LOOP;
            IF zenkai_private.manga_eveil_chance_v1(2,'zenkai',NULL,true)<>0 OR
               zenkai_private.manga_eveil_chance_v1(2,'shonen','sceau_mythique',false)<>0 OR
               zenkai_private.manga_eveil_chance_v1(2,'duo',NULL,false)<>0 OR
               zenkai_private.manga_eveil_chance_v1(2,'shonen','classique',false)<>0.0001 OR
               zenkai_private.manga_eveil_chance_v1(2,'shonen',NULL,true)<>0.0001
            THEN RAISE EXCEPTION 'TEST eligibilite Eveil'; END IF;
            got:=zenkai_private.manga_eveil_draw_v1(a,gen_random_uuid(),2,'zenkai',NULL,false,10,zeroes,zeroes);
            IF got IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'TEST moteur desactive'; END IF;
            UPDATE zenkai_private.manga_eveil_config_v1 SET enabled=true WHERE singleton;
            UPDATE zenkai_private.manga_eveil_references_v1 SET published=true;
            got:=zenkai_private.manga_eveil_draw_v1(a,gen_random_uuid(),1,'zenkai',NULL,false,10,zeroes,zeroes);
            IF got IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'TEST rang 1 interdit'; END IF;
            got:=zenkai_private.manga_eveil_draw_v1(a,gen_random_uuid(),2,'zenkai',NULL,false,1,ARRAY[0.0002::double precision],ARRAY[0::double precision]);
            IF got IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'TEST seuil exclusif'; END IF;
            got:=zenkai_private.manga_eveil_draw_v1(a,gen_random_uuid(),2,'zenkai',NULL,false,10,zeroes,zeroes);
            IF jsonb_array_length(got)<>10 OR (SELECT count(DISTINCT x->>'card_id') FROM jsonb_array_elements(got) x)<>10 OR
                EXISTS (SELECT 1 FROM jsonb_array_elements(got) WITH ORDINALITY AS t(x,i) WHERE (x->>'booster_index')::integer<>i OR (x->>'serial')::integer<>1)
            THEN RAISE EXCEPTION 'TEST x10 positions et unicite'; END IF;
            got:=zenkai_private.manga_eveil_draw_v1(a,gen_random_uuid(),2,'zenkai',NULL,false,5,zeroes[1:5],zeroes[1:5]);
            IF jsonb_array_length(got)<>5 OR (SELECT count(*) FROM zenkai_private.manga_eveil_issues_v1 WHERE user_id=a)<>15
            THEN RAISE EXCEPTION 'TEST x5 / aucun doublon entre ouvertures'; END IF;
            -- Ne laisser qu'Eren eligibile, puis verifier stock et doublon.
            UPDATE zenkai_private.manga_eveil_references_v1 SET published=(id=fixture_card);
            got:=zenkai_private.manga_eveil_draw_v1(b_user,gen_random_uuid(),2,'sport',NULL,false,1,zeroes[1:1],zeroes[1:1]);
            IF got IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'TEST pack incompatible'; END IF;
            got:=zenkai_private.manga_eveil_draw_v1(b_user,gen_random_uuid(),2,'zenkai',NULL,false,1,zeroes[1:1],zeroes[1:1]);
            IF jsonb_array_length(got)<>1 OR got->0->>'card_id' IS DISTINCT FROM fixture_card OR (got->0->>'serial')::integer<>2
            THEN RAISE EXCEPTION 'TEST Eren x1 / numero 2'; END IF;
            got:=zenkai_private.manga_eveil_draw_v1(b_user,gen_random_uuid(),2,'zenkai',NULL,false,1,zeroes[1:1],zeroes[1:1]);
            IF got IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'TEST Eren deja possede'; END IF;
            INSERT INTO zenkai_private.manga_eveil_issues_v1(card_id,supply_limit,serial,user_id,request_id,booster_index)
            SELECT fixture_card,10,s,NULL,gen_random_uuid(),1 FROM generate_series(3,10) s;
            -- Eren deja possede par a : utiliser un troisieme profil pour tester le stock epuise.
            SELECT id INTO STRICT q FROM public.profiles WHERE id NOT IN (a,b_user) ORDER BY id LIMIT 1;
            got:=zenkai_private.manga_eveil_draw_v1(q,gen_random_uuid(),2,'zenkai',NULL,false,1,zeroes[1:1],zeroes[1:1]);
            IF got IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'TEST stock epuise'; END IF;
            BEGIN
                PERFORM zenkai_private.manga_eveil_draw_v1(a,gen_random_uuid(),2,'zenkai',NULL,false,1,ARRAY[1::double precision],zeroes[1:1]);
                RAISE EXCEPTION 'TEST aleas invalides acceptes';
            EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
            SET CONSTRAINTS ALL IMMEDIATE;
            done:=true;
            RAISE EXCEPTION USING ERRCODE='ZX002',MESSAGE='ANNULATION TESTS NOYAU';
        EXCEPTION WHEN SQLSTATE 'ZX002' THEN
            IF NOT done THEN RAISE; END IF;
        END;
        IF EXISTS(SELECT 1 FROM zenkai_private.manga_eveil_issues_v1) OR
            EXISTS(SELECT 1 FROM zenkai_private.manga_eveil_references_v1 WHERE published) OR
            EXISTS(SELECT 1 FROM zenkai_private.manga_eveil_config_v1 WHERE enabled)
        THEN RAISE EXCEPTION 'Tests noyau non annules'; END IF;

        -- V3: contrat additif. Les champs Ascension et le RPC historique restent intacts.
        CREATE FUNCTION zenkai_private.manga_eveil_attach_v1(_request_id uuid)
        RETURNS jsonb LANGUAGE plpgsql SET search_path = ''
        AS $attach$
        DECLARE
            u uuid := auth.uid(); base zenkai_private.opening_receipts%ROWTYPE;
            previous jsonb; rk integer; n integer; pack text; reward text; bonus boolean;
            expected_cards integer; rolls double precision[]; picks double precision[];
            cards jsonb := '[]'::jsonb; answer jsonb; xp integer; cfg boolean;
        BEGIN
            IF u IS NULL OR _request_id IS NULL THEN RAISE EXCEPTION 'Authentification Eveil requise' USING ERRCODE='42501'; END IF;
            PERFORM 1 FROM public.profiles WHERE id=u FOR UPDATE;
            IF NOT FOUND THEN RAISE EXCEPTION 'Profil Eveil absent'; END IF;
            SELECT result INTO previous FROM zenkai_private.manga_eveil_opening_receipts_v1
            WHERE user_id=u AND request_id=_request_id;
            IF FOUND THEN RETURN previous; END IF;
            SELECT * INTO STRICT base FROM zenkai_private.opening_receipts WHERE user_id=u AND request_id=_request_id;
            IF NOT EXISTS (SELECT 1 FROM zenkai_private.manga_opening_receipts_v6 WHERE user_id=u AND request_id=_request_id) THEN
                RAISE EXCEPTION 'Recu Ascension absent';
            END IF;
            pack:=base.payload->>'pack'; reward:=base.payload->>'reward';
            bonus:=(base.payload->>'use_bonus')::boolean; n:=(base.payload->>'count')::integer;
            expected_cards:=n*5+CASE WHEN base.result->>'ghost_pack'='true' THEN 5 ELSE 0 END;
            IF pack IS NULL OR bonus IS NULL OR n IS NULL OR n NOT IN (1,5,10)
                OR base.result->>'request_id' IS DISTINCT FROM _request_id::text
                OR base.result->>'pack' IS DISTINCT FROM pack
                OR (base.result->>'opened')::integer IS DISTINCT FROM n
                OR jsonb_typeof(base.result->'cards') IS DISTINCT FROM 'array'
                OR jsonb_array_length(base.result->'cards') IS DISTINCT FROM expected_cards
            THEN RAISE EXCEPTION 'Recu officiel Eveil invalide'; END IF;
            SELECT coalesce((SELECT rang FROM zenkai_private.renaissance_progression WHERE user_id=u),0) INTO rk;
            SELECT enabled INTO STRICT cfg FROM zenkai_private.manga_eveil_config_v1 WHERE singleton;
            IF cfg AND zenkai_private.manga_eveil_chance_v1(rk,pack,reward,bonus)>0 THEN
                SELECT array_agg(random() ORDER BY i) INTO rolls FROM generate_series(1,n) i;
                SELECT array_agg(random() ORDER BY i) INTO picks FROM generate_series(1,n) i;
                cards:=zenkai_private.manga_eveil_draw_v1(u,_request_id,rk,pack,reward,bonus,n,rolls,picks);
            END IF;
            xp:=15000*jsonb_array_length(cards);
            IF xp>0 THEN PERFORM zenkai_private.award_xp(u,xp); END IF;
            answer:=jsonb_build_object('manga_eveil_cards',cards,'manga_eveil_discovery_xp',xp);
            INSERT INTO zenkai_private.manga_eveil_opening_receipts_v1(user_id,request_id,result)
            VALUES(u,_request_id,answer);
            RETURN answer;
        END;
        $attach$;
        REVOKE ALL ON FUNCTION zenkai_private.manga_eveil_attach_v1(uuid) FROM PUBLIC,anon,authenticated,service_role;

        CREATE FUNCTION public.open_boosters_manga_chapters_v1(_pack text,_count integer,_request_id uuid,_reward text DEFAULT NULL,_use_bonus boolean DEFAULT false)
        RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
        AS $rpc$
        DECLARE u uuid:=auth.uid(); existed boolean; base jsonb; sidecar jsonb;
        BEGIN
            IF u IS NULL OR _request_id IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
            PERFORM 1 FROM public.profiles WHERE id=u FOR UPDATE;
            IF NOT FOUND THEN RAISE EXCEPTION 'Profil indisponible'; END IF;
            SELECT EXISTS(SELECT 1 FROM zenkai_private.opening_receipts WHERE user_id=u AND request_id=_request_id) INTO existed;
            -- Le RPC actuel effectue le debit, le tirage classique, Ascension et ses garanties.
            -- Il valide aussi les parametres lors d'un rejeu.
            base:=public.open_boosters_manga_ready(_pack,_count,_request_id,_reward,_use_bonus);
            IF existed THEN
                SELECT result INTO sidecar FROM zenkai_private.manga_eveil_opening_receipts_v1 WHERE user_id=u AND request_id=_request_id;
            ELSE
                sidecar:=zenkai_private.manga_eveil_attach_v1(_request_id);
            END IF;
            RETURN base||coalesce(sidecar,'{"manga_eveil_cards":[],"manga_eveil_discovery_xp":0}'::jsonb);
        END;
        $rpc$;
        REVOKE ALL ON FUNCTION public.open_boosters_manga_chapters_v1(text,integer,uuid,text,boolean) FROM PUBLIC,anon,authenticated,service_role;
        GRANT EXECUTE ON FUNCTION public.open_boosters_manga_chapters_v1(text,integer,uuid,text,boolean) TO authenticated;

        CREATE FUNCTION public.manga_catalogue_chapters_v1()
        RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
        AS $catalogue$
        DECLARE u uuid:=auth.uid(); base jsonb; eveil jsonb;
        BEGIN
            IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
            base:=public.manga_catalogue_v6();
            SELECT jsonb_build_object(
                'enabled',(SELECT enabled FROM zenkai_private.manga_eveil_config_v1 WHERE singleton),
                'rank',(base->>'rank')::integer,
                'cards',coalesce((SELECT jsonb_agg(jsonb_build_object(
                    'card_id',r.id,'position',r.position,'name',r.name,'series',r.series,
                    'subtitle',r.subtitle,'supply_limit',r.supply_limit,'image_path',r.image_path,'packs',r.packs,
                    'issued',(SELECT count(*) FROM zenkai_private.manga_eveil_issues_v1 i WHERE i.card_id=r.id),
                    'serial',(SELECT serial FROM zenkai_private.manga_eveil_issues_v1 i WHERE i.card_id=r.id AND i.user_id=u)
                ) ORDER BY r.position) FROM zenkai_private.manga_eveil_references_v1 r WHERE r.published),'[]'::jsonb)) INTO eveil;
            RETURN base||jsonb_build_object('eveil',eveil);
        END;
        $catalogue$;
        REVOKE ALL ON FUNCTION public.manga_catalogue_chapters_v1() FROM PUBLIC,anon,authenticated,service_role;
        GRANT EXECUTE ON FUNCTION public.manga_catalogue_chapters_v1() TO authenticated;
        FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
            IF has_function_privilege(r,'zenkai_private.manga_eveil_attach_v1(uuid)','EXECUTE')
            OR has_function_privilege(r,'public.open_boosters_manga_chapters_v1(text,integer,uuid,text,boolean)','EXECUTE') IS DISTINCT FROM (r='authenticated')
            OR has_function_privilege(r,'public.manga_catalogue_chapters_v1()','EXECUTE') IS DISTINCT FROM (r='authenticated')
            THEN RAISE EXCEPTION 'ACL RPC chapitres incorrecte : %',r; END IF;
        END LOOP;

        -- Test integral du RPC reel sur un compte fictif, jamais sur un joueur.
        -- Sous-transaction : le compte, les ouvertures, les XP et la garantie sont tous annules.
        DECLARE
            u_test uuid:=gen_random_uuid(); old_req uuid:=gen_random_uuid();
            rank1_req uuid:=gen_random_uuid(); dual_req uuid:=gen_random_uuid();
            disabled_req uuid:=gen_random_uuid(); rank0_req uuid:=gen_random_uuid();
            old_result jsonb; got jsonb; replay jsonb; old_side jsonb; state jsonb;
            profile_before jsonb; profile_after jsonb; xp_before bigint;
            original_chance text; test_done boolean:=false;
            opening_count bigint; classic_count bigint;
        BEGIN
            original_chance:=pg_get_functiondef('zenkai_private.manga_eveil_chance_v1(integer,text,text,boolean)'::regprocedure);
            BEGIN
            INSERT INTO auth.users(id,email) VALUES(u_test,u_test::text||'@eveil-v3-test.invalid');
            IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=u_test) THEN RAISE EXCEPTION 'Profil fixture non cree'; END IF;
            UPDATE public.profiles SET coins=100000 WHERE id=u_test;
            PERFORM set_config('request.jwt.claim.sub',u_test::text,true);
            PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u_test::text,'role','authenticated')::text,true);
            IF auth.uid() IS DISTINCT FROM u_test THEN RAISE EXCEPTION 'Identite fixture incorrecte'; END IF;
            UPDATE zenkai_private.manga_eveil_references_v1 SET published=true;
            UPDATE zenkai_private.manga_eveil_config_v1 SET enabled=true WHERE singleton;
            -- Taux force UNIQUEMENT sur le nouveau moteur dans la sous-transaction de test.
            -- Aucun changement Ascension, aucun parametre client permettant de forcer les aleas.
            CREATE OR REPLACE FUNCTION zenkai_private.manga_eveil_chance_v1(_rank integer,_pack text,_reward text,_bonus boolean)
            RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path = '' AS $forced$
                SELECT CASE WHEN _rank BETWEEN 2 AND 5 AND zenkai_private.manga_chance_v6(_rank-1,_pack,_reward,_bonus)>0 THEN 1::numeric ELSE 0::numeric END
            $forced$;
            got:=public.open_boosters_manga_chapters_v1('zenkai',1,rank0_req,NULL,false);
            IF got->'manga_eveil_cards' IS DISTINCT FROM '[]'::jsonb OR got->>'manga_eveil_discovery_xp' IS DISTINCT FROM '0' THEN RAISE EXCEPTION 'TEST rang 0'; END IF;
            INSERT INTO zenkai_private.renaissance_progression(user_id,rang,boosters_base,derniere_renaissance)
            VALUES(u_test,1,0,now());
            old_result:=public.open_boosters_manga_ready('zenkai',1,old_req,NULL,false);
            got:=public.open_boosters_manga_chapters_v1('zenkai',1,rank1_req,NULL,false);
            IF got->'manga_eveil_cards' IS DISTINCT FROM '[]'::jsonb OR got->>'manga_eveil_discovery_xp' IS DISTINCT FROM '0' THEN RAISE EXCEPTION 'TEST rang 1'; END IF;
            UPDATE zenkai_private.renaissance_progression SET rang=2 WHERE user_id=u_test;
            -- Un recu anterieur a Eveil reste ancien meme apres passage au rang 2.
            SELECT to_jsonb(p) INTO profile_before FROM public.profiles p WHERE id=u_test;
            replay:=public.open_boosters_manga_chapters_v1('zenkai',1,old_req,NULL,false);
            IF replay IS DISTINCT FROM old_result||'{"manga_eveil_cards":[],"manga_eveil_discovery_xp":0}'::jsonb
                OR EXISTS(SELECT 1 FROM zenkai_private.manga_eveil_opening_receipts_v1 WHERE user_id=u_test AND request_id=old_req)
                OR (SELECT to_jsonb(p) FROM public.profiles p WHERE id=u_test) IS DISTINCT FROM profile_before
            THEN RAISE EXCEPTION 'TEST ancien recu / aucun nouveau tirage'; END IF;
            UPDATE zenkai_private.manga_eveil_config_v1 SET enabled=false WHERE singleton;
            got:=public.open_boosters_manga_chapters_v1('zenkai',1,disabled_req,NULL,false);
            IF got->'manga_eveil_cards' IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'TEST desactivation'; END IF;
            UPDATE zenkai_private.manga_eveil_config_v1 SET enabled=true WHERE singleton;
            -- Rejeu du recu desactive apres activation : jamais de nouvelle chance.
            replay:=public.open_boosters_manga_chapters_v1('zenkai',1,disabled_req,NULL,false);
            IF replay IS DISTINCT FROM got THEN RAISE EXCEPTION 'TEST rejeu avant activation'; END IF;
            -- La garantie Ascension historique force au moins un Manga du chapitre I.
            -- Les dix jets Eveil forces permettent de tester la coexistence sur un meme booster.
            INSERT INTO zenkai_private.manga_one_shot_v6(user_id) VALUES(u_test);
            SELECT xp INTO xp_before FROM public.profiles WHERE id=u_test;
            got:=public.open_boosters_manga_chapters_v1('zenkai',10,dual_req,NULL,false);
            IF jsonb_array_length(got->'manga_cards')<1
                OR jsonb_array_length(got->'manga_eveil_cards') IS DISTINCT FROM 10
                OR got->>'manga_eveil_discovery_xp' IS DISTINCT FROM '150000'
                OR (got->>'manga_discovery_xp')::integer IS DISTINCT FROM 15000*jsonb_array_length(got->'manga_cards')
                OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(got->'manga_cards') a JOIN jsonb_array_elements(got->'manga_eveil_cards') b ON a->>'booster_index'=b->>'booster_index')
                OR NOT EXISTS(SELECT 1 FROM zenkai_private.manga_one_shot_v6 WHERE user_id=u_test AND consumed_request_id=dual_req AND consumed_at IS NOT NULL)
                OR (SELECT count(*) FROM zenkai_private.manga_eveil_issues_v1 WHERE user_id=u_test AND request_id=dual_req)<>10
                OR (got->>'zen_cost')::bigint IS DISTINCT FROM 5000::bigint
            THEN RAISE EXCEPTION 'TEST x10 double chapitre'; END IF;
            -- Verification du recu Ascension et de son contrat historique.
            old_side:=public.open_boosters_manga_ready('zenkai',10,dual_req,NULL,false);
            IF old_side IS DISTINCT FROM (got-'manga_eveil_cards'-'manga_eveil_discovery_xp') THEN RAISE EXCEPTION 'TEST compatibilite ancien RPC'; END IF;
            IF (SELECT xp FROM public.profiles WHERE id=u_test) < xp_before+150000+(got->>'manga_discovery_xp')::bigint THEN
                RAISE EXCEPTION 'TEST XP Manga non creditee'; END IF;
            SELECT to_jsonb(p) INTO profile_after FROM public.profiles p WHERE id=u_test;
            SELECT count(*) INTO opening_count FROM zenkai_private.opening_receipts WHERE user_id=u_test;
            SELECT count(*) INTO classic_count FROM public.user_cards WHERE user_id=u_test;
            replay:=public.open_boosters_manga_chapters_v1('zenkai',10,dual_req,NULL,false);
            IF replay IS DISTINCT FROM got
                OR (SELECT to_jsonb(p) FROM public.profiles p WHERE id=u_test) IS DISTINCT FROM profile_after
                OR (SELECT count(*) FROM zenkai_private.opening_receipts WHERE user_id=u_test)<>opening_count
                OR (SELECT count(*) FROM public.user_cards WHERE user_id=u_test)<>classic_count
                OR (SELECT count(*) FROM zenkai_private.manga_eveil_issues_v1 WHERE user_id=u_test)<>10
            THEN RAISE EXCEPTION 'TEST rejeu x10 : effet double'; END IF;
            BEGIN
                PERFORM public.open_boosters_manga_chapters_v1('zenkai',5,dual_req,NULL,false);
                RAISE EXCEPTION 'TEST changement de parametres accepte';
            EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
            state:=public.manga_catalogue_chapters_v1();
            IF (state-'eveil') IS DISTINCT FROM public.manga_catalogue_v6()
                OR jsonb_array_length(state->'eveil'->'cards') IS DISTINCT FROM 20
                OR state->'eveil'->>'rank' IS DISTINCT FROM '2'
                OR (SELECT count(*) FROM jsonb_array_elements(state->'eveil'->'cards') x WHERE x->>'serial' IS NOT NULL)<>10
            THEN RAISE EXCEPTION 'TEST catalogue double chapitre'; END IF;
            SET CONSTRAINTS ALL IMMEDIATE;
            test_done:=true;
            RAISE EXCEPTION USING ERRCODE='ZX003',MESSAGE='ANNULATION COMPTE ET OUVERTURES TEST V3';
        EXCEPTION WHEN SQLSTATE 'ZX003' THEN
            IF NOT test_done THEN RAISE; END IF;
        END;
        IF NOT test_done OR EXISTS(SELECT 1 FROM auth.users WHERE id=u_test)
            OR EXISTS(SELECT 1 FROM public.profiles WHERE id=u_test)
            OR EXISTS(SELECT 1 FROM public.user_cards WHERE user_id=u_test)
            OR EXISTS(SELECT 1 FROM zenkai_private.opening_receipts WHERE user_id=u_test)
            OR EXISTS(SELECT 1 FROM zenkai_private.manga_opening_receipts_v6 WHERE user_id=u_test)
            OR EXISTS(SELECT 1 FROM zenkai_private.manga_issues_v6 WHERE user_id=u_test)
            OR EXISTS(SELECT 1 FROM zenkai_private.manga_one_shot_v6 WHERE user_id=u_test)
            OR EXISTS(SELECT 1 FROM zenkai_private.manga_eveil_opening_receipts_v1)
            OR EXISTS(SELECT 1 FROM zenkai_private.manga_eveil_issues_v1)
            OR EXISTS(SELECT 1 FROM zenkai_private.manga_eveil_config_v1 WHERE enabled)
            OR EXISTS(SELECT 1 FROM zenkai_private.manga_eveil_references_v1 WHERE published)
            OR pg_get_functiondef('zenkai_private.manga_eveil_chance_v1(integer,text,text,boolean)'::regprocedure) IS DISTINCT FROM original_chance
        THEN RAISE EXCEPTION 'TEST V3 non annule'; END IF;
        RAISE NOTICE 'V3 : compte fictif, debits, XP, cartes et recus annules';
        END;

        BEGIN
        -- Suite des tests de fondation V2 : les operations ci-dessous ne touchent que les nouvelles tables.
        -- Le profil existant est uniquement reference par FK : aucune XP, aucun Zen, aucun booster.
        SELECT id INTO STRICT fixture_user FROM public.profiles ORDER BY id LIMIT 1;

        INSERT INTO zenkai_private.manga_eveil_issues_v1
        (card_id,supply_limit,serial,user_id,request_id,booster_index)
        VALUES(fixture_card,10,1,fixture_user,fixture_req,1);

        BEGIN
            INSERT INTO zenkai_private.manga_eveil_issues_v1
            (card_id,supply_limit,serial,user_id,request_id,booster_index)
            VALUES(fixture_card,10,11,NULL,gen_random_uuid(),1);
            RAISE EXCEPTION 'TEST - stock depasse accepte';
        EXCEPTION WHEN check_violation THEN NULL;
        END;

        BEGIN
            INSERT INTO zenkai_private.manga_eveil_issues_v1
            (card_id,supply_limit,serial,user_id,request_id,booster_index)
            VALUES(fixture_card,10,1,NULL,gen_random_uuid(),1);
            RAISE EXCEPTION 'TEST - numero duplique accepte';
        EXCEPTION WHEN unique_violation THEN NULL;
        END;

        BEGIN
            INSERT INTO zenkai_private.manga_eveil_issues_v1
            (card_id,supply_limit,serial,user_id,request_id,booster_index)
            VALUES(fixture_card,10,2,fixture_user,gen_random_uuid(),1);
            RAISE EXCEPTION 'TEST - doublon joueur accepte';
        EXCEPTION WHEN unique_violation THEN NULL;
        END;

        BEGIN
            INSERT INTO zenkai_private.manga_eveil_issues_v1
            (card_id,supply_limit,serial,user_id,request_id,booster_index)
            VALUES('manga-eveil-01-jiji',50,1,fixture_user,fixture_req,1);
            RAISE EXCEPTION 'TEST - deux Eveil dans le meme booster acceptees';
        EXCEPTION WHEN unique_violation THEN NULL;
        END;

        BEGIN
            UPDATE zenkai_private.manga_eveil_issues_v1
            SET serial=2 WHERE card_id=fixture_card;
            RAISE EXCEPTION 'TEST - modification numero acceptee';
        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM <> 'Transfert ou modification Manga interdit' THEN RAISE; END IF;
        END;

        BEGIN
            DELETE FROM zenkai_private.manga_eveil_issues_v1 WHERE card_id=fixture_card;
            RAISE EXCEPTION 'TEST - suppression numero acceptee';
        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM <> 'Numero Manga permanent' THEN RAISE; END IF;
        END;

        -- L'anonymisation conserve le numero et libere seulement le lien utilisateur.
        UPDATE zenkai_private.manga_eveil_issues_v1
        SET user_id=NULL WHERE card_id=fixture_card;
        IF NOT EXISTS (SELECT 1 FROM zenkai_private.manga_eveil_issues_v1
                       WHERE card_id=fixture_card AND serial=1 AND user_id IS NULL) THEN
            RAISE EXCEPTION 'TEST - anonymisation incorrecte';
        END IF;

        SET CONSTRAINTS ALL IMMEDIATE;
        test_ok := true;
        RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='ANNULATION TEST FONDATION EVEIL';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN
        IF NOT test_ok THEN RAISE; END IF;
    END;

    END;

    IF NOT test_ok THEN RAISE EXCEPTION 'Tests fondation non executes'; END IF;
    IF (SELECT count(*) FROM zenkai_private.manga_eveil_references_v1) <> 20
       OR (SELECT sum(supply_limit) FROM zenkai_private.manga_eveil_references_v1) <> 1040
       OR EXISTS (SELECT 1 FROM zenkai_private.manga_eveil_references_v1 WHERE published)
       OR (SELECT count(*) FROM zenkai_private.manga_eveil_config_v1 WHERE singleton AND NOT enabled) <> 1
       OR EXISTS (SELECT 1 FROM zenkai_private.manga_eveil_issues_v1)
       OR EXISTS (SELECT 1 FROM zenkai_private.manga_eveil_opening_receipts_v1)
    THEN RAISE EXCEPTION 'Installation desactivee non conforme'; END IF;
    IF (SELECT count(*) FROM zenkai_private.manga_references_v6) <> 20
       OR (SELECT sum(supply_limit) FROM zenkai_private.manga_references_v6) <> 1040
    THEN RAISE EXCEPTION 'Catalogue Ascension modifie'; END IF;
    IF md5(replace(pg_get_functiondef('public.manga_catalogue_v6()'::regprocedure),chr(13),'')) IS DISTINCT FROM 'd219c134835babf740ec7a8f89635f4f' THEN
        RAISE EXCEPTION 'Fonction Ascension modifiee : public.manga_catalogue_v6()';
    END IF;
    IF md5(replace(pg_get_functiondef('public.open_boosters_manga_ready(text,integer,uuid,text,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM 'd6b8835dcb47ae8f8a0b670105ca56ba' THEN
        RAISE EXCEPTION 'Fonction Ascension modifiee : public.open_boosters_manga_ready(text,integer,uuid,text,boolean)';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.manga_attach_v6(uuid,double precision[],double precision[])'::regprocedure),chr(13),'')) IS DISTINCT FROM 'e3d17f0d51e1ca59ab85462a30c58b51' THEN
        RAISE EXCEPTION 'Fonction Ascension modifiee : zenkai_private.manga_attach_v6(uuid,double precision[],double precision[])';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.manga_chance_v6(integer,text,text,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM 'c19a9548ecbed00a41352c751b3cb01c' THEN
        RAISE EXCEPTION 'Fonction Ascension modifiee : zenkai_private.manga_chance_v6(integer,text,text,boolean)';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.manga_protect_issues_v6()'::regprocedure),chr(13),'')) IS DISTINCT FROM '9082c473bbf59f763444b0ed96098d70' THEN
        RAISE EXCEPTION 'Fonction Ascension modifiee : zenkai_private.manga_protect_issues_v6()';
    END IF;

    SET CONSTRAINTS ALL IMMEDIATE;
    RAISE NOTICE 'EVEIL INSTALLE MAIS DESACTIVE - TESTS ANNULES';
END;
$foundation$;

NOTIFY pgrst, 'reload schema';

SELECT 'EVEIL INSTALLE - NON PUBLIE - DESACTIVE' AS resultat,
    (SELECT count(*) FROM zenkai_private.manga_eveil_references_v1) AS references_eveil,
    (SELECT sum(supply_limit) FROM zenkai_private.manga_eveil_references_v1) AS stock_eveil,
    (SELECT enabled FROM zenkai_private.manga_eveil_config_v1 WHERE singleton) AS eveil_actif,
    (SELECT count(*) FROM zenkai_private.manga_eveil_references_v1 WHERE published) AS references_publiees,
    (SELECT count(*) FROM zenkai_private.manga_eveil_issues_v1) AS exemplaires_eveil,
    (SELECT count(*) FROM zenkai_private.manga_eveil_opening_receipts_v1) AS recus_eveil,
    (SELECT count(*) FROM zenkai_private.manga_references_v6) AS references_ascension,
    (SELECT count(*) FROM zenkai_private.manga_issues_v6) AS exemplaires_ascension,
    (SELECT count(*) FROM zenkai_private.manga_opening_receipts_v6) AS recus_ascension;

COMMIT;
