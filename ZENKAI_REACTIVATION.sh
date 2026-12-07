#!/usr/bin/env bash
(
set -euo pipefail
umask 077
: "${ZENKAI_BETA2_DB_PASSWORD:?Connexion Supabase Beta2 manquante}"
[ -f src/components/Beta2Preview.tsx ] && [ -x node_modules/.bin/vitest ]
WORK=$(mktemp -d "$HOME/zenkai-reactivation-XXXXXXXX")
TEST=src/lib/__zenkai_live_contract.test.ts
[ ! -e "$TEST" ] || { echo "Fichier de test deja present"; exit 1; }
trap 'rm -f "$TEST"' EXIT
export ZENKAI_FIXTURE="$WORK/fixture.json"
export ZENKAI_WORK="$WORK"
export PGPASSWORD="$ZENKAI_BETA2_DB_PASSWORD"
DB='host=aws-0-eu-west-1.pooler.supabase.com port=5432 dbname=postgres user=postgres.bhrmgwfwvnlhzztyihbl sslmode=verify-full'
DB="$DB sslrootcert=$HOME/.postgresql/zenkai-beta2.crt connect_timeout=15"
# Verification et extraction de contrats, sans lire les comptes des joueurs.
echo '===== 1/4 - CONTROLES SUPABASE (ROLLBACK OBLIGATOIRE) ====='
psql -X -w -qAt -v ON_ERROR_STOP=1 "$DB" > "$ZENKAI_FIXTURE" 2> "$WORK/sql-errors.txt" <<'SQL' || { cat "$WORK/sql-errors.txt"; echo "ECHEC SQL - aucune publication. Journaux : $WORK"; exit 1; }
BEGIN;
SET LOCAL statement_timeout = '45s';
SET LOCAL lock_timeout = '3s';
SELECT gen_random_uuid() AS a, gen_random_uuid() AS b \gset
INSERT INTO auth.users(id,email) VALUES (:'a', :'a'||'@zenkai-smoke.invalid'), (:'b', :'b'||'@zenkai-smoke.invalid');
INSERT INTO public.player_usernames(user_id,username,locked)
VALUES (:'a','Test'||substr(replace(:'a','-',''),1,12),true), (:'b','Test'||substr(replace(:'b','-',''),1,12),true)
ON CONFLICT (user_id) DO NOTHING;
UPDATE public.profiles SET coins=100000,reward_packs='{"classique":1}'::jsonb WHERE id IN (:'a',:'b');
SELECT id AS card FROM public.cards WHERE active AND rarity='commune' AND NOT is_transcendance AND NOT is_custom_transcendance AND id NOT LIKE 'noel-%' ORDER BY id LIMIT 1 \gset
INSERT INTO public.user_cards(user_id,card_id) VALUES (:'a',:'card') RETURNING id AS ca \gset
INSERT INTO public.user_cards(user_id,card_id) VALUES (:'a',:'card') RETURNING id AS ca2 \gset
INSERT INTO public.user_cards(user_id,card_id) VALUES (:'a',:'card') RETURNING id AS ca3 \gset
INSERT INTO public.user_cards(user_id,card_id) VALUES (:'b',:'card') RETURNING id AS cb \gset
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',:'a',true) AS jwt_sub,set_config('request.jwt.claims',jsonb_build_object('sub',:'a','role','authenticated')::text,true) AS jwt_claims \gset
-- Test de lecture et achats de boosters, sur un compte temporaire.
\warn BOOSTERS
SELECT public.game_state()::jsonb AS game \gset
SELECT public.open_boosters(_pack=>'shonen',_count=>5,_request_id=>gen_random_uuid(),_use_bonus=>false)::jsonb AS opened \gset
SELECT 1 / CASE WHEN jsonb_array_length(:'opened'::jsonb->'cards')=25 THEN 1 ELSE 0 END AS ok \gset
SELECT public.open_boosters(_pack=>'duo',_count=>1,_request_id=>gen_random_uuid(),_use_bonus=>false)::jsonb AS duo \gset
SELECT public.open_boosters(_pack=>'zenkai',_count=>1,_request_id=>gen_random_uuid(),_use_bonus=>false)::jsonb AS premium \gset
SELECT public.open_boosters(_pack=>'shonen',_count=>1,_request_id=>gen_random_uuid(),_reward=>'classique',_use_bonus=>false)::jsonb AS reward \gset
SELECT 1 / CASE WHEN jsonb_array_length(:'duo'::jsonb->'cards')=5 AND jsonb_array_length(:'premium'::jsonb->'cards')=5 AND jsonb_array_length(:'reward'::jsonb->'cards')=5 THEN 1 ELSE 0 END AS ok \gset
-- Missions et bonus de connexion.
\warn MISSIONS
SELECT public.achievement_state()::jsonb AS achievements \gset
SELECT public.claim_all_missions()::jsonb AS claims \gset
SELECT public.claim_daily_login()::jsonb AS login \gset
SELECT public.game_state()::jsonb AS after_claim \gset
SELECT 1 / CASE WHEN (:'after_claim'::jsonb->'daily_login'->>'claimed')::boolean THEN 1 ELSE 0 END AS ok \gset
-- Amis et echange.
\warn AMIS ET ECHANGES
INSERT INTO public.friendships(requester_id,addressee_id) VALUES (:'a',:'b') RETURNING id AS friendship \gset
SELECT set_config('request.jwt.claim.sub',:'b',true) AS jwt_sub,set_config('request.jwt.claims',jsonb_build_object('sub',:'b','role','authenticated')::text,true) AS jwt_claims \gset
UPDATE public.friendships SET status='accepted' WHERE id=:'friendship';
SELECT set_config('request.jwt.claim.sub',:'a',true) AS jwt_sub,set_config('request.jwt.claims',jsonb_build_object('sub',:'a','role','authenticated')::text,true) AS jwt_claims \gset
SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') AS friends FROM public.list_friendships() t \gset
SELECT 1 / CASE WHEN jsonb_array_length(:'friends'::jsonb)=1 AND (:'friends'::jsonb->0->>'status')='accepted' THEN 1 ELSE 0 END AS ok \gset
SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') AS copies FROM public.list_friend_user_cards(_friend_id=>:'b') t \gset
SELECT public.create_trade_offer(_receiver_id=>:'b',_offered_copy_ids=>ARRAY[:'ca'::uuid],_requested_copy_ids=>ARRAY[:'cb'::uuid],_offered_coins=>1,_requested_coins=>0,_request_id=>gen_random_uuid())::jsonb AS offer \gset
SELECT public.list_trade_offers()::jsonb AS offers \gset
SELECT t->>'id' AS offer_id FROM jsonb_array_elements(:'offers'::jsonb) t WHERE t->>'sender_id'=:'a' AND t->>'receiver_id'=:'b' \gset
SELECT set_config('request.jwt.claim.sub',:'b',true) AS jwt_sub,set_config('request.jwt.claims',jsonb_build_object('sub',:'b','role','authenticated')::text,true) AS jwt_claims \gset
SELECT public.accept_trade_offer(:'offer_id')::jsonb AS accepted \gset
SELECT 1 / CASE WHEN EXISTS(SELECT 1 FROM public.user_cards WHERE id=:'ca' AND user_id=:'b') THEN 1 ELSE 0 END AS ok \gset
-- Vente directe et enchere, lecture du format reel et annulation.
\warn MARCHE
SELECT set_config('request.jwt.claim.sub',:'a',true) AS jwt_sub,set_config('request.jwt.claims',jsonb_build_object('sub',:'a','role','authenticated')::text,true) AS jwt_claims \gset
SELECT public.create_market_listing(_copy_id=>:'ca2',_price=>100,_request_id=>gen_random_uuid())::jsonb AS listing \gset
SELECT (:'listing'::jsonb->>'id') AS lid \gset
SELECT coalesce(jsonb_agg(t),'[]') AS market_active FROM jsonb_array_elements(public.list_market_listings(_limit=>50,_offset=>0)::jsonb) t WHERE t->>'id'=:'lid' \gset
SELECT public.cancel_market_listing(:'lid')::jsonb AS cancelled \gset
SELECT public.list_my_market_transactions(_limit=>50,_offset=>0)::jsonb AS market_history \gset
SELECT :'market_active'::jsonb AS market \gset
SELECT 1 / CASE WHEN (:'cancelled'::jsonb->>'status')='cancelled' THEN 1 ELSE 0 END AS ok \gset
SELECT public.create_market_auction(_copy_id=>:'ca2',_start_price=>100,_duration_minutes=>60,_buyout_price=>200,_request_id=>gen_random_uuid())::jsonb AS auction \gset
SELECT (:'auction'::jsonb->>'id') AS aid \gset
SELECT public.cancel_market_auction(:'aid')::jsonb AS cancelled_auction \gset
SELECT public.create_market_listing(_copy_id=>:'ca2',_price=>100,_request_id=>gen_random_uuid())::jsonb AS listing2 \gset
SELECT (:'listing2'::jsonb->>'id') AS lid2 \gset
SELECT set_config('request.jwt.claim.sub',:'b',true) AS jwt_sub,set_config('request.jwt.claims',jsonb_build_object('sub',:'b','role','authenticated')::text,true) AS jwt_claims \gset
SELECT public.buy_market_listing(_listing_id=>:'lid2',_expected_price=>100)::jsonb AS purchased \gset
SELECT 1 / CASE WHEN EXISTS(SELECT 1 FROM public.user_cards WHERE id=:'ca2' AND user_id=:'b') THEN 1 ELSE 0 END AS ok \gset
-- Devis et recyclage du doublon, sans toucher a une carte de joueur reel.
\warn RECYCLAGE
SELECT set_config('request.jwt.claim.sub',:'a',true) AS jwt_sub,set_config('request.jwt.claims',jsonb_build_object('sub',:'a','role','authenticated')::text,true) AS jwt_claims \gset
SELECT public.recycle_quote()::jsonb AS recycle \gset
SELECT c->>'copy_id' AS recycle_id,(c->>'base_value')::bigint AS recycle_value FROM jsonb_array_elements(:'recycle'::jsonb->'groups') g CROSS JOIN LATERAL jsonb_array_elements(g->'copies') c LIMIT 1 \gset
SELECT public.recycle_copies(_copy_ids=>ARRAY[:'recycle_id'::uuid],_expected_total=>:'recycle_value'::bigint)::jsonb AS recycled \gset
SELECT 1 / CASE WHEN NOT EXISTS(SELECT 1 FROM public.user_cards WHERE id=:'recycle_id') THEN 1 ELSE 0 END AS ok \gset
SELECT public.album_state()::jsonb AS albums \gset
SELECT public.set_card_favorite(_card_id=>:'card',_favorite=>true) AS fav \gset
SELECT public.list_card_favorites()::jsonb AS favorites \gset
SELECT public.list_game_notifications(_category=>'marche')::jsonb AS notifications \gset
SELECT jsonb_build_object('user',:'a','game',:'game'::jsonb,'achievements',:'achievements'::jsonb,'market',:'market'::jsonb,'market_history',:'market_history'::jsonb,'recycle',:'recycle'::jsonb,'offers',:'offers'::jsonb,'copies',:'copies'::jsonb,'albums',:'albums'::jsonb,'favorites',:'favorites'::jsonb,'notifications',:'notifications'::jsonb);
ROLLBACK;
SQL
cat "$WORK/sql-errors.txt"
unset PGPASSWORD
python3 -B - <<'PY'
import json,os
from pathlib import Path
p=Path(os.environ['ZENKAI_FIXTURE'])
data=json.loads(p.read_text())
assert isinstance(data,dict) and 'game' in data
print('OK - Transactions de test annulees, aucune donnee de joueur modifiee')
PY
# Verifier les vrais adaptateurs, pas une copie de leurs schemas.
echo '===== 2/4 - COMPATIBILITE DU JEU AVEC LES REPONSES SUPABASE ====='
cat > "$TEST" <<'TS'
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
const { fixture, client } = vi.hoisted(() => ({ fixture: { current: {} as Record<string, any> }, client: { rpc: vi.fn(), auth: { getSession: vi.fn() } } }));
vi.mock("@/integrations/supabase/client.beta2", () => ({ getBeta2Client: () => client }));
import { parseOnlineGameState } from "./game";
import { parseBeta2Market } from "./market.beta2";
import { parseBeta2RecycleQuote } from "./recycling.beta2";
import { readBeta2Missions } from "./missions.beta2";
import { readBeta2TradeOffers, readBeta2FriendCopies } from "./trades.beta2";
import { readBeta2Notifications } from "./notifications.beta2";
fixture.current = JSON.parse(readFileSync(process.env.ZENKAI_FIXTURE!, "utf8"));
const f = fixture.current;
client.auth.getSession.mockResolvedValue({data:{session:{user:{id:f.user}}},error:null});
const results: Record<string,unknown> = {game_state:f.game,achievement_state:f.achievements,list_trade_offers:f.offers,list_friend_user_cards:f.copies,list_game_notifications:f.notifications};
client.rpc.mockImplementation(async (name:string) => ({data:results[name],error:null}));
describe("Contrats Supabase Beta2 reels", () => {
 it("compte", () => expect(parseOnlineGameState(f.game).coins).toBeGreaterThan(0));
 it("marche", () => {expect(f.market.length).toBeGreaterThan(0); expect(parseBeta2Market(f.market)).toHaveLength(f.market.length);expect(parseBeta2Market(f.market_history)).toHaveLength(f.market_history.length)});
 it("recyclage", () => expect(parseBeta2RecycleQuote(f.recycle).count).toBeGreaterThan(0));
 it("missions", async () => expect((await readBeta2Missions()).missions.length).toBeGreaterThan(0));
 it("echanges", async () => expect(await readBeta2TradeOffers()).toHaveLength(f.offers.length));
 it("collection ami", async () => expect(await readBeta2FriendCopies("test")).toHaveLength(f.copies.length));
 it("notifications", async () => expect(await readBeta2Notifications(f.user)).toHaveLength(f.notifications.length));
 it("albums", () => {expect(Array.isArray(f.albums)).toBe(true); for(const a of f.albums){expect(typeof a.series).toBe("string");expect(typeof a.total_cards).toBe("number");expect(typeof a.owned_cards).toBe("number");expect(typeof a.completed).toBe("boolean");expect(typeof a.claimed).toBe("boolean")}});
});
TS
./node_modules/.bin/vitest run "$TEST" --maxWorkers=1 --reporter=verbose 2>&1 | tee "$WORK/contrats.txt"
rm -f "$TEST"
# Le rapport ne contient que les contrats des RPC et les fichiers necessaires au lot suivant.
echo '===== 3/4 - SAUVEGARDE ET REACTIVATION DES FONCTIONS VALIDEES ====='
python3 -B - <<'PY'
from pathlib import Path
import os,shutil
backup=Path(os.environ['ZENKAI_WORK'])/'sources'
changes={}
def edit(path,old,new):
 p=Path(path);s=changes.get(p,p.read_text());assert s.count(old)==1,(path,old[:100],s.count(old));changes[p]=s.replace(old,new,1)
p='src/components/Beta2Preview.tsx'
edit(p,'''        {!import.meta.env.DEV && (
          <p className="p-3 text-center text-xs text-amber-300">
            Beta2 ouverte · Boosters gratuits et collection disponibles.
            Autres transactions progressivement activées.
          </p>
        )}
        {!import.meta.env.DEV && pathname !== "/" && pathname !== "/collection" ? (''','''        {!import.meta.env.DEV && pathname === "/boutique" ? (''')
p='src/routes/-collection-page.tsx'
edit(p,'\n  const limited = beta2 && !import.meta.env.DEV;','')
edit(p,'const recycleAvailable = limited ? false : beta2','const recycleAvailable = beta2')
edit(p,'{!limited && !!count && !isEventExclusiveCardId(card.id)','{!!count && !isEventExclusiveCardId(card.id)')
edit(p,'{!limited && detail.count > 0 && !isEventExclusiveCardId(detail.card.id)','{detail.count > 0 && !isEventExclusiveCardId(detail.card.id)')
edit(p,'{!limited && catalogueReady && saleCopyId &&','{catalogueReady && saleCopyId &&')
edit('src/components/AnimeAlbum.tsx','disabled={(beta2 && !import.meta.env.DEV) || busy || (beta2 ?','disabled={busy || (beta2 ?')
p='src/routes/-index-page.tsx'
edit(p,'''      if (!import.meta.env.DEV && (reward || boosterZenPrice(selectedPack.id) > 0)) {
        toast.info("Ce booster sera activé prochainement.");
        return;
      }

''','')
edit(p,'''      const reward = category.startsWith("local-reward:")
        ? category.slice("local-reward:".length)
        : null;''','''      const reward = category.startsWith("local-reward:")
        ? category.slice("local-reward:".length)
        : category.startsWith("reward:") ? category.slice("reward:".length) : null;
      if (reward === "sceau_mythique") {
        toast.info("Sceau Mythique prochainement disponible.");
        return;
      }''')
edit(p,'{pack === "zenkai" && <p','{!beta2 && pack === "zenkai" && <p')
# Ne pas afficher un solde local en Beta2.
edit(p,'${localZen.toLocaleString("fr-FR")} Zen disponibles (local)','${localZen.toLocaleString("fr-FR")} Zen disponibles${beta2 ? "" : " (local)"}')
for p,s in changes.items():
 dest=backup/p;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
for p,s in changes.items(): p.write_text(s);print('OK -',p)
PY
if ! ./node_modules/.bin/tsc --noEmit || ! git diff --check; then
  cp -a "$WORK/sources/." .
  echo "Modifications restaurees. Version publique intacte. $WORK"; exit 1
fi
echo '===== 4/4 - COMPILATION LOCALE ====='
node --input-type=module <<'JS'
import {loadEnv} from 'vite';
import {spawnSync} from 'node:child_process';
const c=loadEnv('beta2',process.cwd(),'');
const id='bhrmgwfwvnlhzztyihbl',url=`https://${id}.supabase.co`,key=c.VITE_SUPABASE_PUBLISHABLE_KEY;
if(c.VITE_SUPABASE_URL!==url||!key) throw Error('Configuration Beta2 incorrecte');
const env=Object.fromEntries(Object.entries(process.env).filter(([n])=>!/PASSWORD|SECRET|TOKEN|SERVICE_ROLE|PRIVATE_KEY|DATABASE_URL|DIRECT_URL|POSTGRES|SUPABASE.*KEY/i.test(n)));
Object.assign(env,{NODE_ENV:'production',SUPABASE_PROJECT_ID:id,SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,VITE_SUPABASE_PROJECT_ID:id,VITE_SUPABASE_URL:url,VITE_SUPABASE_PUBLISHABLE_KEY:key,VITE_BOURSE_SUPABASE_URL:url,VITE_BOURSE_SUPABASE_KEY:key,VITE_BETA2_PRIVATE_PREVIEW:'0',VITE_BETA2_PUBLIC_RELEASE:'1'});
const r=spawnSync('npm',['run','build','--','--mode','beta2'],{env,stdio:'inherit'});if(r.error) throw r.error;process.exit(r.status??1);
JS
echo '===== LOT PRET - VERSION PUBLIQUE NON MODIFIEE ====='
echo "Sauvegarde et resultats : $WORK"
echo 'Marche, amis, echanges, missions, recyclage, boosters premium et recompenses prepares.'
echo 'Boutique et Sceau Mythique encore bloques; tests visuels et publication restants.'
)
