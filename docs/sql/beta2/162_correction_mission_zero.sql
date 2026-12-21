-- Correction installee en production le 21/12/2026.
-- Archive historique : ne pas reexecuter en production.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE FUNCTION zenkai_private.observe_secret_zero_balance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
    PERFORM zenkai_private.grant_secret(NEW.id, 'zero');
    RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION zenkai_private.observe_secret_zero_balance() FROM PUBLIC, anon, authenticated;

CREATE CONSTRAINT TRIGGER secret_zero_balance
AFTER UPDATE ON public.profiles
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
WHEN (OLD.coins > 0 AND NEW.coins = 0)
EXECUTE FUNCTION zenkai_private.observe_secret_zero_balance();

-- La regularisation individuelle a deja ete effectuee en production.
-- Aucun nouveau credit ne doit etre effectue lors de la lecture de cette archive.
COMMIT;
