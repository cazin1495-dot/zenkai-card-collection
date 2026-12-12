
BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- BETA2 SQL 101
-- Optimisation des ouvertures de Sceaux.
-- Simulation uniquement : ROLLBACK.

DO $install$
DECLARE
    v_oid oid;
    v_definition text;
    v_replacement text;
    v_start integer;
    v_end integer;
    v_owner oid;
    v_acl aclitem[];
    v_security boolean;
    v_volatility "char";
    v_config text[];
BEGIN
    SELECT
        p.oid,
        replace(pg_get_functiondef(p.oid), chr(13), ''),
        p.proowner,
        p.proacl,
        p.prosecdef,
        p.provolatile,
        p.proconfig
    INTO
        v_oid, v_definition, v_owner, v_acl,
        v_security, v_volatility, v_config
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'redeem_reward_seal'
      AND pg_get_function_identity_arguments(p.oid)
          = '_seal text, _request_id uuid';

    IF v_oid IS NULL THEN
        RAISE EXCEPTION 'Fonction introuvable';
    END IF;

    IF md5(v_definition) <> 'b1a375e00595ea9e9fd11a3c308ced73' THEN
        RAISE EXCEPTION 'Empreinte originale inattendue';
    END IF;

    -- Reperage robuste de la premiere boucle.

    v_start := strpos(
        v_definition,
        '    FOREACH v_rarity IN ARRAY ARRAY['
    );

    v_end := strpos(
        v_definition,
        '    -- Consommation d''un seul sceau.'
    );

    IF v_start = 0 OR v_end <= v_start THEN
        RAISE EXCEPTION 'Delimiteurs du bloc introuvables';
    END IF;

    v_replacement := $new$
    -- Chargement unique des sept pools.

    SELECT jsonb_build_object(
        'commune',
        to_jsonb(COALESCE(
            array_agg(c.id ORDER BY c.id) FILTER (
                WHERE c.rarity = 'commune'
                  AND NOT c.is_transcendance
                  AND NOT c.is_custom_transcendance
            ), ARRAY[]::text[]
        )),
        'non_commune',
        to_jsonb(COALESCE(
            array_agg(c.id ORDER BY c.id) FILTER (
                WHERE c.rarity = 'non_commune'
                  AND NOT c.is_transcendance
                  AND NOT c.is_custom_transcendance
            ), ARRAY[]::text[]
        )),
        'rare',
        to_jsonb(COALESCE(
            array_agg(c.id ORDER BY c.id) FILTER (
                WHERE c.rarity = 'rare'
                  AND NOT c.is_transcendance
                  AND NOT c.is_custom_transcendance
            ), ARRAY[]::text[]
        )),
        'epique',
        to_jsonb(COALESCE(
            array_agg(c.id ORDER BY c.id) FILTER (
                WHERE c.rarity = 'epique'
                  AND NOT c.is_transcendance
                  AND NOT c.is_custom_transcendance
            ), ARRAY[]::text[]
        )),
        'mythique',
        to_jsonb(COALESCE(
            array_agg(c.id ORDER BY c.id) FILTER (
                WHERE c.rarity = 'mythique'
                  AND NOT c.is_transcendance
                  AND NOT c.is_custom_transcendance
            ), ARRAY[]::text[]
        )),
        'transcendance',
        to_jsonb(COALESCE(
            array_agg(c.id ORDER BY c.id) FILTER (
                WHERE c.is_custom_transcendance
            ), ARRAY[]::text[]
        )),
        'duo',
        to_jsonb(COALESCE(
            array_agg(c.id ORDER BY c.id) FILTER (
                WHERE c.rarity = 'duo'
                  AND NOT c.is_transcendance
                  AND NOT c.is_custom_transcendance
            ), ARRAY[]::text[]
        ))
    )
    INTO v_cache
    FROM public.cards c
    WHERE c.active
      AND lower(c.id) NOT LIKE 'noel-%'
      AND (
          (
              'shonen' = ANY(c.draw_packs)
              AND (
                  c.rarity IN (
                      'commune',
                      'non_commune',
                      'rare',
                      'epique',
                      'mythique'
                  )
                  OR c.is_custom_transcendance
              )
          )
          OR (
              'duo' = ANY(c.draw_packs)
              AND c.rarity = 'duo'
              AND NOT c.is_transcendance
              AND NOT c.is_custom_transcendance
          )
      );

    -- Verification des cinq raretes necessaires.

    FOREACH v_rarity IN ARRAY ARRAY[
        'commune'::public.card_rarity,
        'non_commune'::public.card_rarity,
        'rare'::public.card_rarity,
        'epique'::public.card_rarity,
        v_last
    ]
    LOOP
        SELECT ARRAY(
            SELECT e.id
            FROM jsonb_array_elements_text(
                v_cache -> v_rarity::text
            ) WITH ORDINALITY AS e(id, ord)
            ORDER BY e.ord
        )
        INTO v_pool;

        IF cardinality(v_pool) = 0 THEN
            RAISE EXCEPTION
                'Catalogue insuffisant : %',
                v_rarity;
        END IF;
    END LOOP;
$new$;

    v_definition :=
        left(v_definition, v_start - 1)
        || v_replacement
        || substring(v_definition FROM v_end);

    EXECUTE v_definition;

    -- Verification des protections de la fonction.

    IF NOT EXISTS (
        SELECT 1
        FROM pg_proc p
        WHERE p.oid = v_oid
          AND p.proowner IS NOT DISTINCT FROM v_owner
          AND p.proacl IS NOT DISTINCT FROM v_acl
          AND p.prosecdef IS NOT DISTINCT FROM v_security
          AND p.provolatile IS NOT DISTINCT FROM v_volatility
          AND p.proconfig IS NOT DISTINCT FROM v_config
    ) THEN
        RAISE EXCEPTION 'Protection de securite modifiee';
    END IF;

    RAISE NOTICE 'FONCTION OPTIMISEE EN SIMULATION';

END;
$install$;


-- Construction independante des sept pools pour validation.

CREATE TEMP TABLE zen_seal_pool_check
ON COMMIT DROP
AS
SELECT jsonb_build_object(
    'commune',
    to_jsonb(COALESCE(
        array_agg(c.id ORDER BY c.id) FILTER (
            WHERE c.rarity = 'commune'
              AND NOT c.is_transcendance
              AND NOT c.is_custom_transcendance
        ), ARRAY[]::text[]
    )),
    'non_commune',
    to_jsonb(COALESCE(
        array_agg(c.id ORDER BY c.id) FILTER (
            WHERE c.rarity = 'non_commune'
              AND NOT c.is_transcendance
              AND NOT c.is_custom_transcendance
        ), ARRAY[]::text[]
    )),
    'rare',
    to_jsonb(COALESCE(
        array_agg(c.id ORDER BY c.id) FILTER (
            WHERE c.rarity = 'rare'
              AND NOT c.is_transcendance
              AND NOT c.is_custom_transcendance
        ), ARRAY[]::text[]
    )),
    'epique',
    to_jsonb(COALESCE(
        array_agg(c.id ORDER BY c.id) FILTER (
            WHERE c.rarity = 'epique'
              AND NOT c.is_transcendance
              AND NOT c.is_custom_transcendance
        ), ARRAY[]::text[]
    )),
    'mythique',
    to_jsonb(COALESCE(
        array_agg(c.id ORDER BY c.id) FILTER (
            WHERE c.rarity = 'mythique'
              AND NOT c.is_transcendance
              AND NOT c.is_custom_transcendance
        ), ARRAY[]::text[]
    )),
    'transcendance',
    to_jsonb(COALESCE(
        array_agg(c.id ORDER BY c.id) FILTER (
            WHERE c.is_custom_transcendance
        ), ARRAY[]::text[]
    )),
    'duo',
    to_jsonb(COALESCE(
        array_agg(c.id ORDER BY c.id) FILTER (
            WHERE c.rarity = 'duo'
              AND NOT c.is_transcendance
              AND NOT c.is_custom_transcendance
        ), ARRAY[]::text[]
    ))
) AS pools
FROM public.cards c
WHERE c.active
  AND lower(c.id) NOT LIKE 'noel-%'
  AND (
      (
          'shonen' = ANY(c.draw_packs)
          AND (
              c.rarity IN (
                  'commune',
                  'non_commune',
                  'rare',
                  'epique',
                  'mythique'
              )
              OR c.is_custom_transcendance
          )
      )
      OR (
          'duo' = ANY(c.draw_packs)
          AND c.rarity = 'duo'
          AND NOT c.is_transcendance
          AND NOT c.is_custom_transcendance
      )
  );


-- Comparaison exacte avec les sept pools historiques.

DO $validation$
DECLARE
    v_cache jsonb;
    v_pool text[];
    v_rarity public.card_rarity;
    v_verified integer := 0;
BEGIN
    SELECT pools
    INTO STRICT v_cache
    FROM zen_seal_pool_check;

    FOREACH v_rarity IN ARRAY ARRAY[
        'commune'::public.card_rarity,
        'non_commune'::public.card_rarity,
        'rare'::public.card_rarity,
        'epique'::public.card_rarity,
        'mythique'::public.card_rarity,
        'transcendance'::public.card_rarity,
        'duo'::public.card_rarity
    ]
    LOOP
        SELECT ARRAY(
            SELECT e.id
            FROM jsonb_array_elements_text(
                v_cache -> v_rarity::text
            ) WITH ORDINALITY AS e(id, ord)
            ORDER BY e.ord
        )
        INTO v_pool;

        IF v_pool IS DISTINCT FROM
            zenkai_private.pack_candidates(
                CASE
                    WHEN v_rarity = 'duo' THEN 'duo'
                    ELSE 'shonen'
                END,
                v_rarity,
                ARRAY[]::text[]
            )
        THEN
            RAISE EXCEPTION
                'DIFFERENCE DE CATALOGUE : %',
                v_rarity;
        END IF;

        v_verified := v_verified + 1;
    END LOOP;

    RAISE NOTICE 'SEPT POOLS IDENTIQUES : %', v_verified;
END;
$validation$;


-- Resultat.

SELECT
    'INSTALLATION VALIDEE' AS resultat,
    7 AS pools_verifies,
    'IDENTIQUES' AS catalogue,
    'COMMIT' AS mode;

COMMIT;
