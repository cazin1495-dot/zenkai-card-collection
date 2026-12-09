BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

CREATE FUNCTION zenkai_private.notify_trade_offer()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_username text;
BEGIN
    -- Notification au destinataire de la proposition.
    IF TG_OP = 'INSERT' THEN
        IF NEW.status = 'pending' THEN

            SELECT username INTO v_username
            FROM public.profiles
            WHERE id = NEW.sender_id;

            PERFORM zenkai_private.enqueue_notification(
                NEW.receiver_id,
                'trade-offer-created:' || NEW.id::text,
                'echanges',
                '🔄 ' ||
                coalesce(v_username, 'Un joueur') ||
                ' te propose un échange ! Consulte tes échanges pour découvrir sa proposition.',
                '/echanges'
            );

        END IF;

    -- Notification a l'expediteur apres acceptation.
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.status = 'pending'
           AND NEW.status = 'accepted' THEN

            SELECT username INTO v_username
            FROM public.profiles
            WHERE id = NEW.receiver_id;

            PERFORM zenkai_private.enqueue_notification(
                NEW.sender_id,
                'trade-offer-accepted:' || NEW.id::text,
                'echanges',
                '✅ Bonne nouvelle ! ' ||
                coalesce(v_username, 'Un joueur') ||
                ' a accepté ta proposition d''échange !',
                '/echanges'
            );

        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION
    zenkai_private.notify_trade_offer()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER zenkai_notify_trade_offer
AFTER INSERT OR UPDATE OF status
ON public.trade_offers
FOR EACH ROW
EXECUTE FUNCTION zenkai_private.notify_trade_offer();

COMMIT;

SELECT
    tgname AS declencheur,
    tgenabled AS etat,
    pg_get_triggerdef(oid) AS definition
FROM pg_trigger
WHERE tgrelid = 'public.trade_offers'::regclass
  AND tgname = 'zenkai_notify_trade_offer';
