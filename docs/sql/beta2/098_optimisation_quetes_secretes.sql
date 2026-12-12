CREATE INDEX cards_secret_family_idx
ON public.cards (
    (split_part(lower(btrim(series)), ' ', 1) || ' ' ||
     split_part(lower(btrim(series)), ' ', 2)),
    id
);

CREATE OR REPLACE FUNCTION zenkai_private.secret_after_acquisition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_series text;
    v_family text;
    v_secret text;
    v_target integer;
    v_count integer;
BEGIN
    SELECT lower(btrim(series))
    INTO STRICT v_series
    FROM public.cards
    WHERE id = NEW.card_id;

    IF v_series = 'dragon ball'
       OR v_series LIKE 'dragon ball %' THEN
        v_family := 'dragon ball';
        v_secret := 'dragon';
        v_target := 7;

    ELSIF v_series = 'one piece'
       OR v_series LIKE 'one piece %' THEN
        v_family := 'one piece';
        v_secret := 'crew';
        v_target := 10;

    ELSE
        RETURN NEW;
    END IF;

    PERFORM 1
    FROM public.profiles
    WHERE id = NEW.user_id
    FOR UPDATE;

    IF EXISTS (
        SELECT 1
        FROM zenkai_private.secret_claims
        WHERE user_id = NEW.user_id
          AND secret_id = v_secret
    ) THEN
        RETURN NEW;
    END IF;

    SELECT count(DISTINCT uc.card_id)
    INTO v_count
    FROM public.user_cards uc
    JOIN public.cards c ON c.id = uc.card_id
    WHERE uc.user_id = NEW.user_id
      AND (
          split_part(lower(btrim(c.series)), ' ', 1)
          || ' ' ||
          split_part(lower(btrim(c.series)), ' ', 2) = v_family
      );

    IF v_count >= v_target THEN
        PERFORM zenkai_private.grant_secret(
            NEW.user_id, v_secret
        );
    END IF;

    RETURN NEW;
END;
$$;
