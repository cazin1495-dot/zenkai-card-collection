-- Zenkai Beta 2 : garantie personnelle Dai, Bakugo, prochain x10 Zenkai paye.
-- Historique de l'ancienne garantie Izuku conserve dans les gardes ci-dessous.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';
DO $install$
DECLARE
    u constant uuid := '1b39ec97-5001-4ff8-b001-1f4c997818ad';
    rpc constant regprocedure := 'public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure;
    original_def text;
BEGIN
    -- Verrou du profil : meme ordre que le RPC d'ouverture.
    PERFORM 1 FROM public.profiles p WHERE p.id=u AND p.username='Dai' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Profil Dai introuvable'; END IF;
    IF md5(replace(pg_get_functiondef(rpc),chr(13),'')) <> '0046ddda682b592cd5f4a843bcc0169c' THEN
        RAISE EXCEPTION 'RPC different de la version auditee';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.cards WHERE id='bakugo-secret' AND active AND rarity='secrete')
       OR NOT EXISTS (SELECT 1 FROM pg_index WHERE indexrelid=to_regclass('public.user_cards_bakugo_unique_owner') AND indisunique AND indisvalid AND indisready)
       OR EXISTS (SELECT 1 FROM public.user_cards WHERE user_id=u AND card_id='bakugo-secret')
       OR EXISTS (SELECT 1 FROM zenkai_private.card_discoveries WHERE user_id=u AND card_id='bakugo-secret') THEN
        RAISE EXCEPTION 'Bakugo indisponible ou deja decouvert par Dai';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM zenkai_private.one_time_secret_guarantees
        WHERE user_id=u AND card_id='izuku-secret'
          AND created_at='2026-12-21T23:20:59.958132+00:00'::timestamptz
          AND consumed_at='2026-12-21T23:25:27.399467+00:00'::timestamptz
          AND consumed_request_id='fbc75498-23ec-443e-8e5d-b96bd1bb885a'::uuid
        FOR UPDATE
    ) THEN RAISE EXCEPTION 'Garantie precedente differente de l audit'; END IF;

    original_def := pg_get_functiondef(rpc);
    IF length(original_def)-length(replace(original_def,$old$AND g.card_id IN ('luffy-secret', 'sukuna-secret', 'izuku-secret')$old$, '')) <> length($old$AND g.card_id IN ('luffy-secret', 'sukuna-secret', 'izuku-secret')$old$) THEN
        RAISE EXCEPTION 'Point de modification RPC non unique';
    END IF;
    EXECUTE replace(original_def,$old$AND g.card_id IN ('luffy-secret', 'sukuna-secret', 'izuku-secret')$old$,$new$AND (
              g.card_id IN ('luffy-secret', 'sukuna-secret', 'izuku-secret')
              OR (u = '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid AND g.card_id = 'bakugo-secret')
          )$new$);
    IF md5(replace(pg_get_functiondef(rpc),chr(13),'')) <> 'f0b34fb9e5b11b54965ca7143a50f2f2'
       OR NOT has_function_privilege('authenticated',rpc,'EXECUTE')
       OR has_function_privilege('anon',rpc,'EXECUTE') THEN
        RAISE EXCEPTION 'RPC modifie ou permissions inattendus';
    END IF;
    UPDATE zenkai_private.one_time_secret_guarantees
    SET card_id='bakugo-secret', created_at=clock_timestamp(),
        consumed_at=NULL, consumed_request_id=NULL
    WHERE user_id=u AND card_id='izuku-secret'
      AND consumed_request_id='fbc75498-23ec-443e-8e5d-b96bd1bb885a'::uuid
      AND consumed_at IS NOT NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Rearmement impossible'; END IF;
END;
$install$;
COMMIT;
SELECT p.username, g.card_id, g.consumed_at, g.consumed_request_id
FROM zenkai_private.one_time_secret_guarantees g JOIN public.profiles p ON p.id=g.user_id
WHERE g.user_id='1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid;
