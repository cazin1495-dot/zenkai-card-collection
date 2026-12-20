-- Doublement du taux nominal Secret pour le booster Zenkai uniquement.
-- Shonen et Antagoniste : 0.001 %. Zenkai : 0.002 %.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
DO $patch$
DECLARE
    v_function regprocedure := 'zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure;
    v_before text;
    v_after text;
    v_actual text;
    v_old constant text := 'IF random() < 0.00001 THEN';
    v_new constant text := 'IF random() < (CASE WHEN _pack = ''zenkai'' THEN 0.00002 ELSE 0.00001 END) THEN';
BEGIN
    v_before := pg_get_functiondef(v_function);
    IF md5(v_before) <> '0f87cab02913e8eeb987faed80086f54' THEN
        RAISE EXCEPTION 'Fonction de production modifiee';
    END IF;
    IF length(v_before) - length(replace(v_before, v_old, '')) <> length(v_old) THEN
        RAISE EXCEPTION 'Condition de tirage introuvable ou multiple';
    END IF;
    v_after := replace(v_before, v_old, v_new);
    EXECUTE v_after;
    v_actual := pg_get_functiondef(v_function);
    IF v_actual IS DISTINCT FROM v_after THEN
        RAISE EXCEPTION 'Definition installee incorrecte';
    END IF;
    IF replace(v_actual, v_new, v_old) IS DISTINCT FROM v_before THEN
        RAISE EXCEPTION 'Modification non autorisee';
    END IF;
END;
$patch$;
COMMIT;
