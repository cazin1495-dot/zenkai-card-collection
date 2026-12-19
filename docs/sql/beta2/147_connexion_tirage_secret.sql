BEGIN;
SET LOCAL lock_timeout = '5s';

DO $patch$
DECLARE
    v_definition text;
    v_anchor text := $old$zenkai_private[.]draw_pack_cards\([[:space:]]*_pack,[[:space:]]*_count,[[:space:]]*v_initial_pity,[[:space:]]*v_divine,[[:space:]]*v_guaranteed[[:space:]]*\)$old$;
    v_replacement text := $new$zenkai_private.draw_pack_cards_with_secret(
            _pack, _count, v_initial_pity,
            v_divine, v_guaranteed, NULL::double precision[], _reward IS NULL
        )$new$;
BEGIN
    v_definition := pg_get_functiondef('public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure);
    IF (SELECT count(*) FROM regexp_matches(v_definition,v_anchor,'g')) <> 1 THEN
        RAISE EXCEPTION 'Structure inattendue de open_boosters';
    END IF;
    EXECUTE regexp_replace(v_definition,v_anchor,v_replacement);
END;
$patch$;

COMMIT;
