-- Zenkai Beta 2 : protection anti-doublons des cartes Secretes.
-- ARCHIVE HISTORIQUE - NE PAS REEXECUTER.
-- Installation definitive validee en production.
-- 18 tests valides, 9 Secretes et 5 garanties conservees.
-- Etendre l index unique lors de chaque nouvelle Secrete.

BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

LOCK TABLE public.profiles IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE public.user_cards IN SHARE ROW EXCLUSIVE MODE;

DO $patch$
DECLARE
    v_draw regprocedure :=
        'zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure;

    v_open regprocedure :=
        'public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure;

    v_candidates regprocedure :=
        'zenkai_private.pack_candidates(text,public.card_rarity,text[])'::regprocedure;

    v_old text;
    v_new text;
    v_needle text;
    v_replacement text;
    v_id text;
BEGIN
    -- Protection des fonctions existantes.

    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = v_draw)
        IS DISTINCT FROM '0f792453e33781f8082b7cb0f1427d4d'
    THEN
        RAISE EXCEPTION 'Moteur de tirage inattendu';
    END IF;

    IF md5(pg_get_functiondef(v_open))
        IS DISTINCT FROM 'f73d0bc45d0bd0259f9ba5be8f295e56'
    THEN
        RAISE EXCEPTION 'Fonction ouverture inattendue';
    END IF;

    IF md5(pg_get_functiondef(v_candidates))
        IS DISTINCT FROM 'fa16f4079b794f0c6d0eb66a0d095934'
    THEN
        RAISE EXCEPTION 'Catalogue de tirage inattendu';
    END IF;

    IF md5(pg_get_functiondef(
        'zenkai_private.protect_secret_ownership()'::regprocedure
    )) IS DISTINCT FROM '420bd2ebd5a32319c79c98b1bafcf09b'
    THEN
        RAISE EXCEPTION 'Protection des Secretes inattendue';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.user_cards uc
        JOIN public.cards c ON c.id = uc.card_id
        WHERE c.rarity = 'secrete'
        GROUP BY uc.user_id, uc.card_id
        HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'Des doublons existent deja';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM zenkai_private.one_time_secret_guarantees
        WHERE consumed_at IS NULL
    ) THEN
        RAISE EXCEPTION 'Garantie individuelle encore active';
    END IF;

    IF (
        SELECT count(*)
        FROM public.cards
        WHERE rarity = 'secrete'
    ) <> 3 OR (
        SELECT count(*)
        FROM public.cards
        WHERE id IN (
            'sukuna-secret',
            'luffy-secret',
            'izuku-secret'
        )
        AND active
        AND rarity = 'secrete'
    ) <> 3 THEN
        RAISE EXCEPTION 'Catalogue des Secretes inattendu';
    END IF;

    -- 1. Exclusion des Secretes deja possedees
    -- ou deja obtenues pendant la meme ouverture.

    v_old := pg_get_functiondef(v_draw);
    v_new := v_old;

    FOREACH v_id IN ARRAY ARRAY[
        'sukuna-secret',
        'luffy-secret',
        'izuku-secret'
    ]
    LOOP
        v_needle := 'WHERE c.id = ' || quote_literal(v_id);

        IF (
            length(v_new) -
            length(replace(v_new, v_needle, ''))
        ) / length(v_needle) <> 1 THEN
            RAISE EXCEPTION 'Bloc Secrete introuvable : %', v_id;
        END IF;

        v_replacement := v_needle
            || chr(10)
            || '                   AND NOT (c.id = ANY(v_batch_used))'
            || chr(10)
            || '                   AND NOT EXISTS ('
            || chr(10)
            || '                       SELECT 1 FROM public.user_cards uc'
            || chr(10)
            || '                       WHERE uc.user_id = auth.uid()'
            || chr(10)
            || '                         AND uc.card_id = c.id'
            || chr(10)
            || '                   )';

        v_new := replace(
            v_new,
            v_needle,
            v_replacement
        );
    END LOOP;

    EXECUTE v_new;

    IF pg_get_functiondef(v_draw) IS DISTINCT FROM v_new THEN
        RAISE EXCEPTION 'Verification moteur echouee';
    END IF;

    -- 2. Protection des futures garanties individuelles.

    v_old := pg_get_functiondef(v_open);

    v_needle := 'AND g.consumed_at IS NULL';

    IF (
        length(v_old) -
        length(replace(v_old, v_needle, ''))
    ) / length(v_needle) <> 1 THEN
        RAISE EXCEPTION 'Bloc garantie introuvable';
    END IF;

    v_replacement := v_needle
        || chr(10)
        || '          AND NOT EXISTS ('
        || chr(10)
        || '              SELECT 1 FROM public.user_cards uc'
        || chr(10)
        || '              WHERE uc.user_id = u'
        || chr(10)
        || '                AND uc.card_id = g.card_id'
        || chr(10)
        || '          )';

    v_new := replace(
        v_old,
        v_needle,
        v_replacement
    );

    EXECUTE v_new;

    IF pg_get_functiondef(v_open) IS DISTINCT FROM v_new THEN
        RAISE EXCEPTION 'Verification ouverture echouee';
    END IF;

    -- 3. Exclusion explicite du tirage classique.

    v_old := pg_get_functiondef(v_candidates);

    v_needle := 'WHERE c.active';

    IF (
        length(v_old) -
        length(replace(v_old, v_needle, ''))
    ) / length(v_needle) <> 1 THEN
        RAISE EXCEPTION 'Bloc catalogue introuvable';
    END IF;

    v_new := replace(
        v_old,
        v_needle,
        v_needle || chr(10)
            || '      AND c.rarity <> ''secrete'''
    );

    EXECUTE v_new;

    IF pg_get_functiondef(v_candidates) IS DISTINCT FROM v_new THEN
        RAISE EXCEPTION 'Verification catalogue echouee';
    END IF;

    -- Verification des empreintes validees en simulation.

    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = v_draw)
        IS DISTINCT FROM 'd04fed1e89a92de84d254d951cfcba42'
    THEN
        RAISE EXCEPTION 'Nouvelle empreinte moteur incorrecte';
    END IF;

    IF md5(pg_get_functiondef(v_open))
        IS DISTINCT FROM 'f6015ac358d9f92d11bc53481199f281'
    THEN
        RAISE EXCEPTION 'Nouvelle empreinte ouverture incorrecte';
    END IF;

    IF md5(pg_get_functiondef(v_candidates))
        IS DISTINCT FROM '1c8b7fab4675ba833b4529e1d96e2d62'
    THEN
        RAISE EXCEPTION 'Nouvelle empreinte catalogue incorrecte';
    END IF;

END;
$patch$;

-- 4. Unicite physique des trois Secretes.

CREATE UNIQUE INDEX user_cards_secret_unique_owner
ON public.user_cards (user_id, card_id)
WHERE card_id IN (
    'sukuna-secret',
    'luffy-secret',
    'izuku-secret'
);

SET CONSTRAINTS ALL IMMEDIATE;

COMMIT;

-- Verification apres installation definitive.

SELECT
    md5(p.prosrc) AS nouveau_moteur,
    md5(pg_get_functiondef(
        'public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure
    )) AS nouvelle_ouverture,
    md5(pg_get_functiondef(
        'zenkai_private.pack_candidates(text,public.card_rarity,text[])'::regprocedure
    )) AS nouveau_catalogue,
    EXISTS (
        SELECT 1
        FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename = 'user_cards'
          AND indexname = 'user_cards_secret_unique_owner'
    ) AS index_unique_installe,
    (
        SELECT count(*)
        FROM public.user_cards uc
        JOIN public.cards c ON c.id = uc.card_id
        WHERE c.rarity = 'secrete'
    ) AS secretes_conservees,
    (
        SELECT count(*)
        FROM zenkai_private.one_time_secret_guarantees
        WHERE consumed_at IS NOT NULL
    ) AS garanties_consommees_conservees,
    'PROTECTION ANTI-DOUBLONS ACTIVE' AS statut
FROM pg_proc p
WHERE p.oid = to_regprocedure(
    'zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'
);