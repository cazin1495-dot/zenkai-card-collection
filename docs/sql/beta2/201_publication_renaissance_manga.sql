-- Phase 201A : catalogue uniquement. Aucun sacrifice, aucune distribution.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';
DO $guard$
BEGIN
 IF (SELECT count(*) FROM zenkai_private.renaissance_execution_config WHERE singleton AND NOT enabled) <> 1
 OR (SELECT count(*) FROM zenkai_private.manga_config_v6 WHERE singleton AND NOT enabled) <> 1
 OR has_function_privilege('authenticated','public.renaissance_execute_v5(uuid,integer,text)','EXECUTE')
 OR has_function_privilege('authenticated','public.open_boosters_manga_ready(text,integer,uuid,text,boolean)','EXECUTE')
 OR EXISTS (SELECT 1 FROM zenkai_private.manga_issues_v6)
 OR EXISTS (SELECT 1 FROM zenkai_private.renaissance_progression)
 OR (SELECT count(*) FROM zenkai_private.manga_references_v6) <> 20
 OR (SELECT sum(supply_limit) FROM zenkai_private.manga_references_v6) <> 1040
 THEN RAISE EXCEPTION 'Etat initial inattendu : abandon'; END IF;
END;
$guard$;
WITH mapping(id,lim,packs) AS (VALUES
 ('manga-01-tengen',100,ARRAY['shonen']::text[]),
 ('manga-02-magna',100,ARRAY['shonen']::text[]),
 ('manga-03-kurama',30,ARRAY['shonen']::text[]),
 ('manga-04-pain',30,ARRAY['shonen','antagoniste']::text[]),
 ('manga-05-kakashi',50,ARRAY['shonen']::text[]),
 ('manga-06-rudo',50,ARRAY['shonen','protagoniste']::text[]),
 ('manga-07-zoro',10,ARRAY['shonen']::text[]),
 ('manga-08-sanji',50,ARRAY['shonen']::text[]),
 ('manga-09-dabi',30,ARRAY['shonen','antagoniste']::text[]),
 ('manga-10-ichigo',30,ARRAY['shonen','protagoniste']::text[]),
 ('manga-11-yuji',50,ARRAY['shonen','protagoniste']::text[]),
 ('manga-12-goku',30,ARRAY['shonen','protagoniste']::text[]),
 ('manga-13-chihiro',50,ARRAY['shonen','protagoniste']::text[]),
 ('manga-14-endeavor',50,ARRAY['shonen']::text[]),
 ('manga-15-senju',100,ARRAY['shonen']::text[]),
 ('manga-16-angry',100,ARRAY['shonen']::text[]),
 ('manga-17-nagi',50,ARRAY['shonen','sport']::text[]),
 ('manga-18-akashi',30,ARRAY['shonen','sport','antagoniste']::text[]),
 ('manga-19-taki-mitsuha',50,ARRAY['shonen','shojo']::text[]),
 ('manga-20-satoru-kayo',50,ARRAY['shonen','seinen']::text[])
)
UPDATE zenkai_private.manga_references_v6 r
SET packs=m.packs, image_path='/manga/ascension/'||r.id||'.webp', published=true
FROM mapping m WHERE r.id=m.id AND r.supply_limit=m.lim;
DO $check$
BEGIN
 IF (SELECT count(*) FROM zenkai_private.manga_references_v6 WHERE published AND 'shonen'=ANY(packs) AND image_path='/manga/ascension/'||id||'.webp') <> 20 THEN RAISE EXCEPTION 'Catalogue incomplet'; END IF;
END;
$check$;
SELECT count(*) AS references_publiees, sum(supply_limit) AS stock_mondial,
 count(*) FILTER (WHERE 'shonen'=ANY(packs)) AS shonen_mix,
 (SELECT enabled FROM zenkai_private.manga_config_v6 WHERE singleton) AS manga_actif,
 (SELECT enabled FROM zenkai_private.renaissance_execution_config WHERE singleton) AS renaissance_active
FROM zenkai_private.manga_references_v6 WHERE published;

-- Definitions exactes exportees de production (CRLF internes preserves).
CREATE OR REPLACE FUNCTION public.manga_catalogue_v6()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT jsonb_build_object(
   'enabled',(SELECT enabled FROM zenkai_private.manga_config_v6 WHERE singleton),
   'rank',coalesce((SELECT rang FROM zenkai_private.renaissance_progression WHERE user_id=auth.uid()),0),
   'cards',coalesce((
     SELECT jsonb_agg(jsonb_build_object('card_id',r.id,'position',r.position,'name',r.name,'series',r.series,
       'subtitle',r.subtitle,'supply_limit',r.supply_limit,'image_path',r.image_path,'packs',r.packs,
       'issued',(SELECT count(*) FROM zenkai_private.manga_issues_v6 i WHERE i.card_id=r.id),
       'serial',(SELECT serial FROM zenkai_private.manga_issues_v6 i WHERE i.card_id=r.id AND i.user_id=auth.uid())
     ) ORDER BY r.position)
     FROM zenkai_private.manga_references_v6 r WHERE r.published
   ),'[]'::jsonb)
 )
$function$;

CREATE OR REPLACE FUNCTION public.open_boosters_manga_ready(_pack text, _count integer, _request_id uuid, _reward text DEFAULT NULL::text, _use_bonus boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u uuid:=auth.uid(); existed boolean; base jsonb; sidecar jsonb;
BEGIN
 IF u IS NULL OR _request_id IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 -- Meme verrou profil que le moteur d'ouverture. Aucune reexecution sur un ancien recu.
 PERFORM 1 FROM public.profiles WHERE id=u FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Profil indisponible'; END IF;
 SELECT EXISTS(SELECT 1 FROM zenkai_private.opening_receipts WHERE user_id=u AND request_id=_request_id) INTO existed;
 -- Appel du moteur officiel, sans en modifier aucun octet.
 base:=zenkai_private.open_boosters_core(_pack,_count,_request_id,_reward,_use_bonus,true);
 IF existed THEN
   SELECT result INTO sidecar FROM zenkai_private.manga_opening_receipts_v6 WHERE user_id=u AND request_id=_request_id;
   -- Un ancien recu anterieur a Manga ne peut jamais devenir une nouvelle chance.
 ELSE
   sidecar:=zenkai_private.manga_attach_v6(_request_id);
 END IF;
 RETURN base||coalesce(sidecar,'{"manga_cards":[],"manga_discovery_xp":0}'::jsonb);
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
   SELECT jsonb_agg(CASE WHEN EXISTS (SELECT 1 FROM public.user_cards uc WHERE uc.user_id=u AND uc.card_id=a.value#>>'{}') THEN a.value ELSE 'null'::jsonb END ORDER BY a.ord) INTO slots FROM jsonb_array_elements(settings->'showcaseCardIds') WITH ORDINALITY a(value,ord);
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

CREATE OR REPLACE FUNCTION public.renaissance_quote_v5()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 u uuid := auth.uid();
 q jsonb; e jsonb; plan jsonb; summary jsonb; payload jsonb;
 rank_next integer; prestige bigint := 0; bonus integer := 0;
 balance bigint; stock integer; commitments numeric; total numeric; credited numeric;
 enabled boolean; eligible boolean;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 SELECT coins,bonus_boosters INTO STRICT balance,stock FROM public.profiles WHERE id=u;
 SELECT c.enabled INTO STRICT enabled FROM zenkai_private.renaissance_execution_config c WHERE singleton;
 IF enabled IS NULL THEN RAISE EXCEPTION 'Configuration invalide'; END IF;
 q := public.renaissance_quote_v4();
 e := public.renaissance_state_v3();
 rank_next := (e->>'rang_suivant')::integer;
 IF rank_next IS DISTINCT FROM (q->>'rang_suivant')::integer THEN RAISE EXCEPTION 'Rang incoherent'; END IF;
 IF rank_next IS NOT NULL THEN SELECT r.zen,r.bonus_boosters INTO STRICT prestige,bonus FROM zenkai_private.renaissance_reward_v5(rank_next) r; END IF;
 WITH p AS MATERIALIZED (SELECT * FROM zenkai_private.renaissance_plan_v5()),
 g AS (SELECT category,rarity,count(*) AS copies,count(*) FILTER (WHERE locked) AS locked_copies,
 count(*) FILTER (WHERE category IN ('classic','duo','exclusive','awakened') AND (unit_value IS NULL OR unit_value<=0)) AS invalid_prices,
 sum(CASE WHEN category IN ('classic','duo','exclusive','awakened') THEN unit_value ELSE 0 END) AS zen FROM p GROUP BY category,rarity)
 SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY copy_id),'[]'::jsonb),
 jsonb_build_object('copies_total',count(*),'copies_sacrifiables',count(*) FILTER (WHERE category IN ('classic','duo','exclusive','awakened')),
 'copies_protegees',count(*) FILTER (WHERE category NOT IN ('classic','duo','exclusive','awakened')),
 'copies_verrouillees',count(*) FILTER (WHERE locked),'copies_invalides',count(*) FILTER (WHERE category IN ('invalid','unknown') OR (category IN ('classic','duo','exclusive','awakened') AND (unit_value IS NULL OR unit_value<=0))),
 'zen_total',coalesce(sum(unit_value),0),'groupes',coalesce((SELECT jsonb_agg(to_jsonb(g) ORDER BY g.category,g.rarity) FROM g),'[]'::jsonb))
 INTO plan,summary FROM p HAVING count(*)=count(DISTINCT copy_id);
 IF summary IS NULL OR summary->>'copies_invalides' IS DISTINCT FROM '0' OR summary IS DISTINCT FROM (SELECT jsonb_object_agg(k,q->k) FROM jsonb_object_keys(summary) a(k)) THEN RAISE EXCEPTION 'Divergence plan V5 / devis V4'; END IF;
 commitments := zenkai_private.zen_commitments(u);
 total := (q->>'zen_total')::numeric + prestige;
 IF total<0 OR total>9007199254740991 OR commitments IS NULL OR commitments<0 OR balance<0 OR balance::numeric+commitments>9007199254740991 THEN RAISE EXCEPTION 'Capacite Zen incoherente'; END IF;
 credited := least(total,greatest(0::numeric,9007199254740991::numeric-balance-commitments));
 eligible := rank_next IS NOT NULL AND coalesce((q->>'conditions_remplies')::boolean,false) AND stock::bigint+bonus<=2147483647;
 payload := jsonb_build_object('user_id',u,'etat',e,'devis',q,'copies',plan,'balance',balance,'commitments',commitments,'stock',stock,'zen_prestige',prestige,'bonus_boosters',bonus,'zen_creditable_v5',credited,'zen_differe_v5',total-credited);
 RETURN q || jsonb_build_object('rang_actuel',e->'rang_actuel','zen_prestige',prestige,'bonus_boosters',bonus,'zen_total_v5',total,'zen_creditable_v5',credited,'zen_differe_v5',total-credited,'conditions_remplies',eligible,'execution_enabled',enabled,'quote_token',CASE WHEN eligible THEN encode(pg_catalog.sha256(convert_to(payload::text,'UTF8')),'hex') END);
END;
$function$;

CREATE OR REPLACE FUNCTION zenkai_private.manga_attach_v6(_request_id uuid, _test_rolls double precision[] DEFAULT NULL::double precision[], _test_picks double precision[] DEFAULT NULL::double precision[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
 u uuid:=auth.uid();
 fixture constant uuid:='00000000-0000-4000-8000-000000000001';
 base zenkai_private.opening_receipts%ROWTYPE;
 previous jsonb;
 cfg boolean; rk integer; pack text; reward text; bonus boolean; n integer; expected_cards integer;
 chance numeric; rolls double precision[]; picks double precision[];
 b integer; selected record; serial_no integer; issue_id uuid;
 cards jsonb:='[]'::jsonb; answer jsonb; xp integer:=0;
BEGIN
 IF u IS NULL OR _request_id IS NULL THEN RAISE EXCEPTION 'Requete Manga invalide' USING ERRCODE='42501'; END IF;
 IF (_test_rolls IS NOT NULL OR _test_picks IS NOT NULL) THEN RAISE EXCEPTION 'Tirages de test interdits' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.profiles WHERE id=u FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Profil indisponible'; END IF;
 SELECT * INTO STRICT base FROM zenkai_private.opening_receipts WHERE user_id=u AND request_id=_request_id;
 SELECT result INTO previous FROM zenkai_private.manga_opening_receipts_v6 WHERE user_id=u AND request_id=_request_id;
 IF FOUND THEN RETURN previous; END IF;
 pack:=base.payload->>'pack'; reward:=base.payload->>'reward';
 bonus:=(base.payload->>'use_bonus')::boolean;
 n:=(base.payload->>'count')::integer;
 expected_cards:=n*5;
 IF base.result->>'ghost_pack'='true' THEN expected_cards:=expected_cards+5; END IF;
 IF pack IS NULL OR bonus IS NULL OR n IS NULL OR n NOT IN (1,5,10)
 OR base.result->>'request_id' IS DISTINCT FROM _request_id::text
 OR base.result->>'pack' IS DISTINCT FROM pack
 OR (base.result->>'opened')::integer IS DISTINCT FROM n
 OR jsonb_typeof(base.result->'cards') IS DISTINCT FROM 'array'
 OR jsonb_array_length(base.result->'cards') IS DISTINCT FROM expected_cards
 THEN RAISE EXCEPTION 'Recu officiel Manga invalide'; END IF;
 SELECT enabled INTO STRICT cfg FROM zenkai_private.manga_config_v6 WHERE singleton;
 SELECT coalesce((SELECT rang FROM zenkai_private.renaissance_progression WHERE user_id=u),0) INTO rk;
 chance:=zenkai_private.manga_chance_v6(rk,pack,reward,bonus);
 IF cfg AND chance>0 THEN
   -- Garde de simulation: aucun compte reel ne peut recevoir des Manga en SQL 200.
   
   IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'Isolation inattendue'; END IF;
   rolls:=_test_rolls; picks:=_test_picks;
   IF rolls IS NULL THEN SELECT array_agg(random() ORDER BY i) INTO rolls FROM generate_series(1,n) i; END IF;
   IF picks IS NULL THEN SELECT array_agg(random() ORDER BY i) INTO picks FROM generate_series(1,n) i; END IF;
   IF array_ndims(rolls) IS DISTINCT FROM 1 OR array_lower(rolls,1) IS DISTINCT FROM 1 OR cardinality(rolls)<>n
   OR array_ndims(picks) IS DISTINCT FROM 1 OR array_lower(picks,1) IS DISTINCT FROM 1 OR cardinality(picks)<>n
   OR EXISTS(SELECT 1 FROM unnest(rolls||picks) AS t(v) WHERE v IS NULL OR NOT(v>=0 AND v<1)) THEN RAISE EXCEPTION 'Aleas invalides'; END IF;
   IF EXISTS(SELECT 1 FROM unnest(rolls) AS t(v) WHERE v<chance) THEN
     -- Un seul verrou global, uniquement en cas de reussite du jet. Le profil est deja verrouille.
     SELECT enabled INTO STRICT cfg FROM zenkai_private.manga_config_v6 WHERE singleton FOR UPDATE;
     IF cfg THEN
       FOR b IN 1..n LOOP
         IF rolls[b]>=chance THEN CONTINUE; END IF;
         -- Les poids 1/3/5/10 suivent les limites initiales 10/30/50/100.
         -- Le registre append-only conserve chaque numero, meme apres suppression du compte.
         WITH eligible AS (
           SELECT r.id,r.supply_limit, r.supply_limit/10 AS weight,
                coalesce((SELECT max(i.serial) FROM zenkai_private.manga_issues_v6 i WHERE i.card_id=r.id),0) AS issued
           FROM zenkai_private.manga_references_v6 r
           WHERE r.published AND (pack='zenkai' OR pack=ANY(r.packs))
           AND NOT EXISTS(SELECT 1 FROM zenkai_private.manga_issues_v6 i WHERE i.user_id=u AND i.card_id=r.id)
         ), available AS (
           SELECT *,sum(weight) OVER(ORDER BY id) AS cumulative,sum(weight) OVER() AS total
           FROM eligible WHERE issued<supply_limit
         )
         SELECT id,supply_limit,issued INTO selected FROM available
         WHERE cumulative>picks[b]*total ORDER BY cumulative LIMIT 1;
         IF NOT FOUND THEN CONTINUE; END IF;
         serial_no:=selected.issued+1;
         INSERT INTO zenkai_private.manga_issues_v6(card_id,supply_limit,serial,user_id,request_id,booster_index)
         VALUES(selected.id,selected.supply_limit,serial_no,u,_request_id,b)
         RETURNING id INTO issue_id;
         cards:=cards||jsonb_build_array(jsonb_build_object('issue_id',issue_id,'card_id',selected.id,'serial',serial_no,'supply_limit',selected.supply_limit,'booster_index',b));
       END LOOP;
     END IF;
   END IF;
 END IF;
 xp:=15000*jsonb_array_length(cards);
 IF xp>0 THEN PERFORM zenkai_private.award_xp(u,xp); END IF;
 answer:=jsonb_build_object('manga_cards',cards,'manga_discovery_xp',xp);
 INSERT INTO zenkai_private.manga_opening_receipts_v6(user_id,request_id,result) VALUES(u,_request_id,answer);
 RETURN answer;
END;
$function$;

DO $verify$
BEGIN
 IF md5(pg_get_functiondef('public.manga_catalogue_v6()'::regprocedure)) IS DISTINCT FROM '9217fb18cc0fd0a904faacd3520587b0' THEN RAISE EXCEPTION 'Empreinte incorrecte : manga_catalogue_v6'; END IF;
 IF md5(pg_get_functiondef('public.open_boosters_manga_ready(text,integer,uuid,text,boolean)'::regprocedure)) IS DISTINCT FROM 'd06d14a9938888ef23c4e414c5dec72b' THEN RAISE EXCEPTION 'Empreinte incorrecte : open_boosters_manga_ready'; END IF;
 IF md5(pg_get_functiondef('public.renaissance_execute_v5(uuid,integer,text)'::regprocedure)) IS DISTINCT FROM '7235cf61412987b1c5f5cd68b4f37611' THEN RAISE EXCEPTION 'Empreinte incorrecte : renaissance_execute_v5'; END IF;
 IF md5(pg_get_functiondef('public.renaissance_quote_v5()'::regprocedure)) IS DISTINCT FROM 'd6d74fd1f5a43824d57437fd5b95670c' THEN RAISE EXCEPTION 'Empreinte incorrecte : renaissance_quote_v5'; END IF;
 IF md5(pg_get_functiondef('zenkai_private.manga_attach_v6(uuid,double precision[],double precision[])'::regprocedure)) IS DISTINCT FROM 'a00b6530f92c14408134770851ba17f5' THEN RAISE EXCEPTION 'Empreinte incorrecte : manga_attach_v6'; END IF;
 IF md5(pg_get_functiondef('zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)'::regprocedure)) IS DISTINCT FROM '1bbb5c0f05e757a3e0954bbd4bd79649' THEN RAISE EXCEPTION 'Moteur historique incorrect'; END IF;
END;
$verify$;
REVOKE ALL ON FUNCTION public.renaissance_execute_v5(uuid,integer,text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.renaissance_execute_v5(uuid,integer,text) TO authenticated;
REVOKE ALL ON FUNCTION public.renaissance_quote_v5() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.renaissance_quote_v5() TO authenticated;
REVOKE ALL ON FUNCTION public.manga_catalogue_v6() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.manga_catalogue_v6() TO authenticated;
REVOKE ALL ON FUNCTION public.open_boosters_manga_ready(text,integer,uuid,text,boolean) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.open_boosters_manga_ready(text,integer,uuid,text,boolean) TO authenticated;
REVOKE ALL ON FUNCTION zenkai_private.manga_attach_v6(uuid,double precision[],double precision[]) FROM PUBLIC, anon, authenticated, service_role;
UPDATE zenkai_private.renaissance_execution_config SET enabled=true WHERE singleton;
UPDATE zenkai_private.manga_config_v6 SET enabled=true WHERE singleton;
COMMIT;
