-- Zenkai Beta 2 : garantie personnelle Ikea, Bakugo, prochain x10 Zenkai paye.
-- Historique de l'ancienne garantie Luffy conserve dans les gardes ci-dessous.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';
DO $install$
DECLARE
    u constant uuid := '63854f12-761d-4e3f-b1fd-103535e8ab6f';
    rpc constant regprocedure := 'public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure;
    original_def text;
BEGIN
    -- Verrou du profil : meme ordre que le RPC d'ouverture.
    PERFORM 1 FROM public.profiles p WHERE p.id=u AND p.username='Ikea' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Profil Ikea introuvable'; END IF;
    IF md5(replace(pg_get_functiondef(rpc),chr(13),'')) <> 'f0b34fb9e5b11b54965ca7143a50f2f2' THEN
        RAISE EXCEPTION 'RPC different de la version auditee';
    END IF;
    IF md5(replace(pg_get_functiondef('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure),chr(13),'')) <> '417a1d5357a440472d83628e31bd5878' THEN
        RAISE EXCEPTION 'Moteur de tirage different de la migration 167';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.cards WHERE id='bakugo-secret' AND active AND rarity='secrete')
       OR NOT EXISTS (SELECT 1 FROM pg_index WHERE indexrelid=to_regclass('public.user_cards_bakugo_unique_owner') AND indisunique AND indisvalid AND indisready)
       OR EXISTS (SELECT 1 FROM public.user_cards WHERE user_id=u AND card_id='bakugo-secret')
       OR EXISTS (SELECT 1 FROM zenkai_private.card_discoveries WHERE user_id=u AND card_id='bakugo-secret') THEN
        RAISE EXCEPTION 'Bakugo indisponible ou deja decouvert par Ikea';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM zenkai_private.one_time_secret_guarantees
        WHERE user_id=u AND card_id='luffy-secret'
          AND created_at='2026-12-21T23:28:30.6221+00:00'::timestamptz
          AND consumed_at='2026-12-21T23:29:26.123761+00:00'::timestamptz
          AND consumed_request_id='90f2a8d6-f22e-4a74-96b6-1e01f72e5748'::uuid
        FOR UPDATE
    ) THEN RAISE EXCEPTION 'Garantie precedente differente de l audit'; END IF;

    original_def := pg_get_functiondef(rpc);
    IF length(original_def)-length(replace(original_def,$old$u = '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid AND g.card_id = 'bakugo-secret'$old$, '')) <> length($old$u = '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid AND g.card_id = 'bakugo-secret'$old$) THEN
        RAISE EXCEPTION 'Point de modification RPC non unique';
    END IF;
    EXECUTE replace(original_def,$old$u = '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid AND g.card_id = 'bakugo-secret'$old$,$new$u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid) AND g.card_id = 'bakugo-secret'$new$);
    IF replace(pg_get_functiondef(rpc),chr(13),'') IS DISTINCT FROM
       replace(replace(original_def,$old$u = '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid AND g.card_id = 'bakugo-secret'$old$,$new$u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid) AND g.card_id = 'bakugo-secret'$new$),chr(13),'')
       OR NOT has_function_privilege('authenticated',rpc,'EXECUTE')
       OR has_function_privilege('anon',rpc,'EXECUTE') THEN
        RAISE EXCEPTION 'RPC modifie ou permissions inattendus';
    END IF;
    UPDATE zenkai_private.one_time_secret_guarantees
    SET card_id='bakugo-secret', created_at=clock_timestamp(),
        consumed_at=NULL, consumed_request_id=NULL
    WHERE user_id=u AND card_id='luffy-secret'
      AND consumed_request_id='90f2a8d6-f22e-4a74-96b6-1e01f72e5748'::uuid
      AND consumed_at IS NOT NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Rearmement impossible'; END IF;
END;
$install$;
COMMIT;
SELECT p.username, g.card_id, g.consumed_at, g.consumed_request_id
FROM zenkai_private.one_time_secret_guarantees g JOIN public.profiles p ON p.id=g.user_id
WHERE g.user_id='63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid;
