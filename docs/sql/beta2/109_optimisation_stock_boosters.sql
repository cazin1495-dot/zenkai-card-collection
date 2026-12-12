BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
DECLARE
    v_original text;
    v_modified text;
    v_pattern text := 'UPDATE[[:space:]]+public\.profiles[[:space:]]+SET[[:space:]]+boosters_stored[[:space:]]*=[[:space:]]*p\.boosters_stored[[:space:]]*,[[:space:]]*stock_updated_at[[:space:]]*=[[:space:]]*p\.stock_updated_at[[:space:]]*,[[:space:]]*stock_capacity[[:space:]]*=[[:space:]]*p\.stock_capacity[[:space:]]+WHERE[[:space:]]+id[[:space:]]*=[[:space:]]*_user_id[[:space:]]*;';
    v_count integer;
    v_new text := $new$UPDATE public.profiles AS target
    SET boosters_stored = p.boosters_stored,
        stock_updated_at = p.stock_updated_at,
        stock_capacity = p.stock_capacity
    WHERE target.id = _user_id
      AND (
          target.boosters_stored IS DISTINCT FROM p.boosters_stored
          OR target.stock_updated_at IS DISTINCT FROM p.stock_updated_at
          OR target.stock_capacity IS DISTINCT FROM p.stock_capacity
      );$new$;
BEGIN
    v_original := pg_get_functiondef('zenkai_private.refresh_booster_stock(uuid,timestamptz)'::regprocedure);
    SELECT count(*) INTO v_count FROM regexp_matches(v_original, v_pattern, 'gi');
    IF v_count = 0 AND position(v_new IN replace(v_original, chr(13), '')) > 0 THEN
        RAISE NOTICE 'Optimisation deja installee';
        RETURN;
    END IF;
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'Bloc UPDATE inattendu : %', v_count;
    END IF;
    v_modified := regexp_replace(v_original, v_pattern, v_new, 'i');
    EXECUTE v_modified;
    IF position(v_new IN replace(pg_get_functiondef('zenkai_private.refresh_booster_stock(uuid,timestamptz)'::regprocedure), chr(13), '')) = 0 THEN
        RAISE EXCEPTION 'Verification echouee';
    END IF;
END;
$$;
COMMIT;
