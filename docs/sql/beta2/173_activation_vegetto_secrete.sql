-- ZENKAI BETA 2 : activation definitive de Vegetto apres deploiement frontend.
-- Migration historique apres execution : ne pas reexecuter.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $activation$
DECLARE
    v_updated integer;
BEGIN
    IF md5(replace(pg_get_functiondef('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM 'f54efc1476db6e53283a83e3c9025ed7' THEN
        RAISE EXCEPTION 'Moteur different de la migration 172';
    END IF;
    IF md5(replace(pg_get_functiondef('public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM '9bfd204c0fd7fc205c146347aa5d6112' THEN
        RAISE EXCEPTION 'RPC boosters different de la migration 172';
    END IF;
    IF (SELECT count(*) FROM public.cards WHERE rarity='secrete') <> 5 OR (SELECT count(*) FROM public.cards WHERE id IN ('sukuna-secret','luffy-secret','izuku-secret','bakugo-secret') AND active AND rarity='secrete') <> 4 THEN
        RAISE EXCEPTION 'Etat des quatre secretes historiques inattendu';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid=to_regclass('public.user_cards_secret_unique_owner') AND i.indisunique AND i.indisvalid AND i.indisready AND pg_get_indexdef(i.indexrelid) LIKE '%sukuna-secret%luffy-secret%izuku-secret%') THEN
        RAISE EXCEPTION 'Index historique non conforme';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid=to_regclass('public.user_cards_bakugo_unique_owner') AND i.indisunique AND i.indisvalid AND i.indisready AND pg_get_indexdef(i.indexrelid) LIKE '%(user_id, card_id)%' AND pg_get_expr(i.indpred,i.indrelid) LIKE '%bakugo-secret%') THEN
        RAISE EXCEPTION 'Index Bakugo non conforme';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid=to_regclass('public.user_cards_vegetto_unique_owner') AND i.indrelid='public.user_cards'::regclass AND i.indisunique AND i.indisvalid AND i.indisready AND pg_get_indexdef(i.indexrelid) LIKE '%(user_id, card_id)%' AND pg_get_expr(i.indpred,i.indrelid) IN ('(card_id = ''vegetto-secret''::text)', 'card_id = ''vegetto-secret''::text')) THEN
        RAISE EXCEPTION 'Index Vegetto non conforme';
    END IF;
    IF has_function_privilege('authenticated','zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)','EXECUTE') OR has_function_privilege('anon','zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)','EXECUTE') THEN
        RAISE EXCEPTION 'Permissions du moteur prive non conformes';
    END IF;
    IF EXISTS (SELECT 1 FROM public.user_cards WHERE card_id='vegetto-secret') THEN
        RAISE EXCEPTION 'Vegetto deja attribue avant activation';
    END IF;

    UPDATE public.cards
    SET active=true
    WHERE id='vegetto-secret' AND sort_order=1000003 AND NOT active AND rarity='secrete'
      AND cardinality(pack_ids)=0 AND cardinality(draw_packs)=0
      AND NOT is_transcendance AND NOT is_custom_transcendance;
    GET DIAGNOSTICS v_updated = ROW_COUNT;
    IF v_updated <> 1 THEN
        RAISE EXCEPTION 'Activation refusee : carte inactive non conforme ou deja active';
    END IF;
    IF (SELECT count(*) FROM public.cards WHERE id IN ('sukuna-secret','luffy-secret','izuku-secret','bakugo-secret','vegetto-secret') AND active AND rarity='secrete') <> 5 THEN
        RAISE EXCEPTION 'Etat final des cinq secretes non conforme';
    END IF;
END;
$activation$;

COMMIT;
SELECT id, active, rarity FROM public.cards
WHERE id IN ('sukuna-secret','luffy-secret','izuku-secret','bakugo-secret','vegetto-secret')
ORDER BY sort_order;
