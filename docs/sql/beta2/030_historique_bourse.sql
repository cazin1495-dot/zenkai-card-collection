BEGIN;

SELECT pg_advisory_xact_lock(6756,21);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;

    IF to_regclass('public.market_price_history') IS NOT NULL THEN
        RAISE EXCEPTION 'Historique deja installe';
    END IF;
END;
$$;

CREATE TABLE public.market_price_history (
    card_id text NOT NULL,
    form text NOT NULL,
    price_date date NOT NULL,
    price integer NOT NULL CHECK (price > 0),
    PRIMARY KEY (card_id, form, price_date),
    FOREIGN KEY (card_id, form)
        REFERENCES public.market_card_references(card_id, form)
);

ALTER TABLE public.market_price_history
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.market_price_history
    FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON public.market_price_history
    TO anon, authenticated;

CREATE POLICY market_history_read
ON public.market_price_history
FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.market_card_prices p
        WHERE p.card_id = market_price_history.card_id
          AND p.form = market_price_history.form
    )
);

INSERT INTO public.market_price_history (
    card_id, form, price_date, price
)
SELECT
    card_id,
    form,
    (calculated_at AT TIME ZONE 'Europe/Paris')::date,
    current_price
FROM public.market_card_prices;

CREATE FUNCTION zenkai_private.capture_market_price()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.market_price_history AS h (
        card_id, form, price_date, price
    )
    VALUES (
        NEW.card_id,
        NEW.form,
        (NEW.calculated_at AT TIME ZONE 'Europe/Paris')::date,
        NEW.current_price
    )
    ON CONFLICT (card_id, form, price_date)
    DO UPDATE SET price = EXCLUDED.price
    WHERE h.price IS DISTINCT FROM EXCLUDED.price;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.capture_market_price()
    FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER capture_market_price
AFTER INSERT OR UPDATE OF current_price, calculated_at
ON public.market_card_prices
FOR EACH ROW
EXECUTE FUNCTION zenkai_private.capture_market_price();

CREATE OR REPLACE FUNCTION
    zenkai_private.run_daily_market_refresh()
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_day date;
    v_result jsonb;
BEGIN
    PERFORM pg_advisory_xact_lock(6756,21);

    v_day := (
        clock_timestamp() AT TIME ZONE 'Europe/Paris'
    )::date;

    IF EXISTS (
        SELECT 1
        FROM zenkai_private.market_refresh_history
        WHERE market_day = v_day
    ) THEN
        RETURN jsonb_build_object(
            'status','already_completed',
            'date',v_day
        );
    END IF;

    v_result := zenkai_private.refresh_market_prices();

    IF (v_result->>'date')::date
       IS DISTINCT FROM v_day THEN
        RAISE EXCEPTION 'Changement de jour pendant le calcul';
    END IF;

    INSERT INTO public.market_price_history AS h (
        card_id, form, price_date, price
    )
    SELECT card_id, form, v_day, current_price
    FROM public.market_card_prices
    ON CONFLICT (card_id, form, price_date)
    DO UPDATE SET price = EXCLUDED.price
    WHERE h.price IS DISTINCT FROM EXCLUDED.price;

    INSERT INTO zenkai_private.market_refresh_history (
        market_day, completed_at, result
    )
    VALUES (
        v_day, clock_timestamp(), v_result
    );

    RETURN v_result || jsonb_build_object(
        'status','completed'
    );
END;
$$;

-- Verification des cotations initiales.
DO $$
BEGIN
    IF (SELECT count(*) FROM public.market_price_history)
       <> 6748 THEN
        RAISE EXCEPTION 'Historique incomplet';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.market_card_prices p
        LEFT JOIN public.market_price_history h
          ON h.card_id = p.card_id
         AND h.form = p.form
         AND h.price_date =
             (p.calculated_at AT TIME ZONE 'Europe/Paris')::date
        WHERE h.price IS DISTINCT FROM p.current_price
    ) THEN
        RAISE EXCEPTION 'Prix historique incorrect';
    END IF;

    RAISE NOTICE 'OK - 6748 cotations initiales exactes';
END;
$$;

-- Verification des permissions.
SET LOCAL ROLE anon;

DO $$
BEGIN
    IF (SELECT count(*) FROM public.market_price_history)
       <> 6748 THEN
        RAISE EXCEPTION 'Lecture publique incomplete';
    END IF;

    RAISE NOTICE 'OK - Lecture publique';
END;
$$;

RESET ROLE;

DO $$
DECLARE
    r text;
    p text;
BEGIN
    FOREACH r IN ARRAY ARRAY[
        'anon','authenticated','service_role'
    ] LOOP
        FOREACH p IN ARRAY ARRAY[
            'INSERT','UPDATE','DELETE','TRUNCATE'
        ] LOOP
            IF has_table_privilege(
                r, 'public.market_price_history', p
            ) THEN
                RAISE EXCEPTION
                    'Permission interdite : % %', r, p;
            END IF;
        END LOOP;
    END LOOP;

    RAISE NOTICE 'OK - Historique protege en ecriture';
END;
$$;

-- Tests temporaires sans modification permanente des prix.
SAVEPOINT tests_history;

DO $$
DECLARE
    v_card public.market_card_prices%ROWTYPE;
    v_day date;
    v_result jsonb;
BEGIN
    SELECT * INTO STRICT v_card
    FROM public.market_card_prices
    ORDER BY card_id, form
    LIMIT 1;

    v_day := (
        clock_timestamp() AT TIME ZONE 'Europe/Paris'
    )::date;

    DELETE FROM public.market_price_history
    WHERE card_id = v_card.card_id
      AND form = v_card.form;

    UPDATE public.market_card_prices
    SET current_price = current_price
    WHERE card_id = v_card.card_id
      AND form = v_card.form;

    IF NOT EXISTS (
        SELECT 1
        FROM public.market_price_history
        WHERE card_id = v_card.card_id
          AND form = v_card.form
          AND price = v_card.current_price
    ) THEN
        RAISE EXCEPTION 'Capture automatique en echec';
    END IF;

    RAISE NOTICE 'OK - Capture automatique';

    DELETE FROM public.market_price_history
    WHERE card_id = v_card.card_id
      AND form = v_card.form
      AND price_date = v_day;

    DELETE FROM zenkai_private.market_refresh_history
    WHERE market_day = v_day;

    v_result := zenkai_private.run_daily_market_refresh();

    IF v_result->>'status' IS DISTINCT FROM 'completed' THEN
        RAISE EXCEPTION 'Actualisation en echec';
    END IF;

    IF (
        SELECT count(*)
        FROM public.market_price_history
        WHERE price_date = v_day
    ) <> 6748 THEN
        RAISE EXCEPTION 'Historique quotidien incomplet';
    END IF;

    RAISE NOTICE 'OK - Historique quotidien automatique';

    v_result := zenkai_private.run_daily_market_refresh();

    IF v_result->>'status'
       IS DISTINCT FROM 'already_completed' THEN
        RAISE EXCEPTION 'Double actualisation';
    END IF;

    RAISE NOTICE 'OK - Protection contre les doublons';
END;
$$;

ROLLBACK TO SAVEPOINT tests_history;

COMMIT;
