BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
CREATE FUNCTION public.list_my_locked_market_copy_ids()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
    SELECT coalesce(
        array_agg(m.copy_id ORDER BY m.copy_id),
        ARRAY[]::uuid[]
    )
    FROM public.market_listings m
    WHERE m.seller_id = auth.uid()
      AND m.status = 'active';
$function$;
REVOKE ALL ON FUNCTION public.list_my_locked_market_copy_ids() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_my_locked_market_copy_ids() TO authenticated;
COMMIT;
