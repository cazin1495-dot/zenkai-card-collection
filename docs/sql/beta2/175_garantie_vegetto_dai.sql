-- Zenkai Beta 2 : garantie unique Vegetto Blue pour Dai.
-- Installation definitive, sans ouverture de booster ni attribution immediate.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
DO $install$
DECLARE
    u constant uuid := '1b39ec97-5001-4ff8-b001-1f4c997818ad';
    rpc constant regprocedure := 'public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure;
    drawfn constant regprocedure := 'zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure;
    original_def text;
BEGIN
    -- Verrouillage dans le meme ordre que le RPC.
    PERFORM 1 FROM public.profiles p WHERE p.id=u AND p.username='Dai' AND p.coins>=5000 FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Profil Dai introuvable ou solde insuffisant'; END IF;
    original_def := pg_get_functiondef(rpc);
    IF md5(replace(original_def,chr(13),'')) IS DISTINCT FROM '9bfd204c0fd7fc205c146347aa5d6112' THEN
        RAISE EXCEPTION 'RPC different de la version auditee';
    END IF;
    IF md5(replace(pg_get_functiondef(drawfn),chr(13),'')) IS DISTINCT FROM 'f54efc1476db6e53283a83e3c9025ed7' THEN
        RAISE EXCEPTION 'Moteur de tirage different de la migration 172';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.protect_secret_ownership()'::regprocedure),chr(13),'')) IS DISTINCT FROM 'd9c26a3a2e0067d1431dc055989b3032'
       OR md5(replace(pg_get_functiondef('zenkai_private.record_discovery(uuid,text)'::regprocedure),chr(13),'')) IS DISTINCT FROM '461438ea9b52fb9b29a248c170cd7f52' THEN
        RAISE EXCEPTION 'Protection des secretes ou decouverte modifiee';
    END IF;
    IF (SELECT count(*) FROM public.cards WHERE id IN ('sukuna-secret','luffy-secret','izuku-secret','bakugo-secret','vegetto-secret') AND active AND rarity='secrete') <> 5
       OR NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid=to_regclass('public.user_cards_vegetto_unique_owner') AND i.indrelid='public.user_cards'::regclass AND i.indisunique AND i.indisvalid AND i.indisready AND pg_get_indexdef(i.indexrelid) LIKE '%(user_id, card_id)%' AND pg_get_expr(i.indpred,i.indrelid) IN ('(card_id = ''vegetto-secret''::text)', 'card_id = ''vegetto-secret''::text'))
       OR EXISTS (SELECT 1 FROM public.user_cards WHERE user_id=u AND card_id='vegetto-secret')
       OR EXISTS (SELECT 1 FROM zenkai_private.card_discoveries WHERE user_id=u AND card_id='vegetto-secret') THEN
        RAISE EXCEPTION 'Vegetto indisponible, deja possede ou decouvert, ou index invalide';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM zenkai_private.one_time_secret_guarantees
        WHERE user_id=u AND card_id='bakugo-secret'
          AND consumed_at='2026-12-23 00:08:02.482564+00'::timestamptz
          AND consumed_request_id='af5df1c9-d1c0-4c65-b1e5-cc62f7fe320a'::uuid
        FOR UPDATE
    ) THEN RAISE EXCEPTION 'Garantie precedente differente de l audit'; END IF;

    IF length(original_def)-length(replace(original_def,$old$OR (u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid) AND g.card_id = 'bakugo-secret')$old$, '')) <> length($old$OR (u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid) AND g.card_id = 'bakugo-secret')$old$) THEN
        RAISE EXCEPTION 'Point de modification RPC non unique';
    END IF;
    EXECUTE replace(original_def,$old$OR (u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid) AND g.card_id = 'bakugo-secret')$old$,$new$OR (u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid) AND g.card_id = 'bakugo-secret') OR (u = '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid AND g.card_id = 'vegetto-secret')$new$);
    IF md5(replace(pg_get_functiondef(rpc),chr(13),'')) IS DISTINCT FROM 'b4d8c8bb71b0bd980a4666b2cde99a9b'
       OR NOT has_function_privilege('authenticated',rpc,'EXECUTE')
       OR has_function_privilege('anon',rpc,'EXECUTE')
       OR has_function_privilege('authenticated',drawfn,'EXECUTE')
       OR has_function_privilege('anon',drawfn,'EXECUTE') THEN
        RAISE EXCEPTION 'RPC ou permissions inattendus';
    END IF;
    UPDATE zenkai_private.one_time_secret_guarantees
    SET card_id='vegetto-secret', created_at=clock_timestamp(),
        consumed_at=NULL, consumed_request_id=NULL
    WHERE user_id=u AND card_id='bakugo-secret'
      AND consumed_request_id='af5df1c9-d1c0-4c65-b1e5-cc62f7fe320a'::uuid
      AND consumed_at='2026-12-23 00:08:02.482564+00'::timestamptz;
    IF NOT FOUND THEN RAISE EXCEPTION 'Rearmement impossible'; END IF;
    IF NOT EXISTS (
        SELECT 1 FROM zenkai_private.one_time_secret_guarantees
        WHERE user_id=u AND card_id='vegetto-secret'
          AND consumed_at IS NULL AND consumed_request_id IS NULL
    ) OR EXISTS (SELECT 1 FROM public.user_cards WHERE user_id=u AND card_id='vegetto-secret')
       OR md5(replace(pg_get_functiondef(drawfn),chr(13),'')) IS DISTINCT FROM 'f54efc1476db6e53283a83e3c9025ed7' THEN
        RAISE EXCEPTION 'Verification finale de la garantie invalide';
    END IF;
END;
$install$;
SET CONSTRAINTS ALL IMMEDIATE;
COMMIT;
SELECT p.username, g.card_id, g.consumed_at, g.consumed_request_id
FROM zenkai_private.one_time_secret_guarantees g
JOIN public.profiles p ON p.id=g.user_id
WHERE g.user_id='1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid;
