BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $patch$
DECLARE
    v_definition text;
    v_old constant text :=
        'WHERE n.category::text IN (''marche'', ''social'');';

    v_new constant text :=
        'WHERE n.category::text IN (''marche'', ''social'', ''echanges'');';

BEGIN
    SELECT pg_get_functiondef(
        'public.list_bell_notifications()'::regprocedure
    )
    INTO STRICT v_definition;

    IF strpos(v_definition, v_new) > 0 THEN
        RAISE NOTICE 'Correctif deja installe';
        RETURN;
    END IF;

    IF strpos(v_definition, v_old) = 0 THEN
        RAISE EXCEPTION 'Filtre attendu introuvable';
    END IF;

    IF length(v_definition)
       - length(replace(v_definition, v_old, ''))
       <> length(v_old) THEN
        RAISE EXCEPTION 'Filtre present plusieurs fois';
    END IF;

    EXECUTE replace(v_definition, v_old, v_new);

    IF strpos(
        pg_get_functiondef(
            'public.list_bell_notifications()'::regprocedure
        ),
        v_new
    ) = 0 THEN
        RAISE EXCEPTION 'Correction non appliquee';
    END IF;

    RAISE NOTICE 'Notifications echanges activees';

END;
$patch$;

COMMIT;

SELECT
    strpos(
        pg_get_functiondef(
            'public.list_bell_notifications()'::regprocedure
        ),
        'WHERE n.category::text IN (''marche'', ''social'', ''echanges'');'
    ) > 0 AS notifications_echanges_activees;
