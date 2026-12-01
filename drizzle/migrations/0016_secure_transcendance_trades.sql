-- Step 150: block Transcendance trades, including on installations with migration 0015.
-- Deployment changes database functions and trigger only; no existing data is changed.
BEGIN;

-- Shared eligibility check. The RPC and trigger call it as their owner.
CREATE OR REPLACE FUNCTION public.assert_trade_copies_eligible(_copy_ids uuid[])
RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
BEGIN
  -- Lock copies and their catalogue rows until the transaction ends.
  PERFORM uc.id FROM public.user_cards uc
  WHERE uc.id = ANY(_copy_ids)
  ORDER BY uc.id FOR UPDATE;

  PERFORM c.id FROM public.cards c
  WHERE c.id IN (SELECT uc.card_id FROM public.user_cards uc WHERE uc.id = ANY(_copy_ids))
  ORDER BY c.id FOR SHARE;

  IF EXISTS (
    SELECT 1 FROM unnest(coalesce(_copy_ids, '{}'::uuid[])) AS x(copy_id)
    LEFT JOIN public.user_cards uc ON uc.id = x.copy_id
    LEFT JOIN public.cards c ON c.id = uc.card_id
    WHERE uc.id IS NULL
       OR uc.transcended IS TRUE
       OR to_jsonb(uc)->>'custom_transcendence' = 'true'
       OR lower(uc.card_id) IN (
          'goku-ui-transcendance', 'goku-black-rose-transcendance',
          'naruto-baryon-transcendance', 'borushiki-transcendance',
          'ichigo-bankai-transcendance', 'sukuna-fuga-transcendance',
          'luffy-gear-5-transcendance', 'trans-gon', 'trans-deku',
          'trans-bakugo', 'trans-shigaraki', 'trans-meliodas'
       )
       OR upper(uc.card_id) LIKE '%-TR'
       OR c.id IS NULL
       OR nullif(to_jsonb(c)->>'transcendance_series_number', '') IS NOT NULL
       OR lower(trim(c.name)) IN ('son goku (ultra instinct)', 'goku ultra instinct')
       OR (lower(c.rarity::text) = 'transcendance'
           AND lower(trim(c.name)) IS DISTINCT FROM 'goku black')
  ) THEN
    RAISE EXCEPTION 'Les cartes Transcendance ou inconnues ne sont pas echangeables.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.assert_trade_copies_eligible(uuid[]) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_trade_offer(
  _receiver_id uuid,
  _offered_copy_ids uuid[],
  _requested_copy_ids uuid[],
  _offered_coins integer DEFAULT 0,
  _requested_coins integer DEFAULT 0
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  u uuid := auth.uid();
  v_id uuid;
  v_coins integer;
  v_count integer;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF u = _receiver_id THEN RAISE EXCEPTION 'cannot_trade_self'; END IF;
  IF _offered_coins < 0 OR _requested_coins < 0 THEN RAISE EXCEPTION 'invalid_coins'; END IF;
  IF coalesce(array_length(_offered_copy_ids, 1), 0) = 0
     AND coalesce(array_length(_requested_copy_ids, 1), 0) = 0
     AND _offered_coins = 0 AND _requested_coins = 0 THEN
    RAISE EXCEPTION 'empty_trade';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.friendships
    WHERE status = 'accepted'
      AND ((requester_id = u AND addressee_id = _receiver_id) OR (requester_id = _receiver_id AND addressee_id = u))
  ) THEN
    RAISE EXCEPTION 'not_friends';
  END IF;
  SELECT coins INTO v_coins FROM public.profiles WHERE id = u;
  IF coalesce(v_coins, 0) < _offered_coins THEN RAISE EXCEPTION 'insufficient_zen'; END IF;

  -- Lock the copies before checking their ownership and eligibility.
  PERFORM uc.id FROM public.user_cards uc
  WHERE (uc.user_id = u AND uc.id = ANY(_offered_copy_ids))
     OR (uc.user_id = _receiver_id AND uc.id = ANY(_requested_copy_ids))
  ORDER BY uc.id FOR UPDATE;

  IF coalesce(array_length(_offered_copy_ids, 1), 0) > 0 THEN
    SELECT count(*) INTO v_count FROM public.user_cards WHERE user_id = u AND id = ANY(_offered_copy_ids);
    IF v_count <> array_length(_offered_copy_ids, 1) THEN RAISE EXCEPTION 'missing_offered_cards'; END IF;
  END IF;
  IF coalesce(array_length(_requested_copy_ids, 1), 0) > 0 THEN
    SELECT count(*) INTO v_count FROM public.user_cards WHERE user_id = _receiver_id AND id = ANY(_requested_copy_ids);
    IF v_count <> array_length(_requested_copy_ids, 1) THEN RAISE EXCEPTION 'missing_requested_cards'; END IF;
  END IF;

  PERFORM public.assert_trade_copies_eligible(
    coalesce(_offered_copy_ids, '{}'::uuid[]) || coalesce(_requested_copy_ids, '{}'::uuid[])
  );

  INSERT INTO public.trade_offers (sender_id, receiver_id, offered_copy_ids, requested_copy_ids, offered_coins, requested_coins)
  VALUES (u, _receiver_id, coalesce(_offered_copy_ids, '{}'), coalesce(_requested_copy_ids, '{}'), _offered_coins, _requested_coins)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_trade_offer(_offer_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  u uuid := auth.uid();
  t public.trade_offers%ROWTYPE;
  s_coins integer;
  r_coins integer;
  v_count integer;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT * INTO t FROM public.trade_offers WHERE id = _offer_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'trade_not_found'; END IF;
  IF t.receiver_id <> u THEN RAISE EXCEPTION 'not_receiver'; END IF;
  IF t.status <> 'pending' THEN RAISE EXCEPTION 'trade_not_pending'; END IF;

  SELECT coins INTO s_coins FROM public.profiles WHERE id = t.sender_id FOR UPDATE;
  SELECT coins INTO r_coins FROM public.profiles WHERE id = t.receiver_id FOR UPDATE;
  IF coalesce(s_coins, 0) < t.offered_coins THEN RAISE EXCEPTION 'sender_insufficient_zen'; END IF;
  IF coalesce(r_coins, 0) < t.requested_coins THEN RAISE EXCEPTION 'receiver_insufficient_zen'; END IF;

  -- Lock the copies before checking their ownership and eligibility.
  PERFORM uc.id FROM public.user_cards uc
  WHERE (uc.user_id = t.sender_id AND uc.id = ANY(t.offered_copy_ids))
     OR (uc.user_id = t.receiver_id AND uc.id = ANY(t.requested_copy_ids))
  ORDER BY uc.id FOR UPDATE;

  IF coalesce(array_length(t.offered_copy_ids, 1), 0) > 0 THEN
    SELECT count(*) INTO v_count FROM public.user_cards WHERE user_id = t.sender_id AND id = ANY(t.offered_copy_ids);
    IF v_count <> array_length(t.offered_copy_ids, 1) THEN RAISE EXCEPTION 'sender_missing_cards'; END IF;
  END IF;
  IF coalesce(array_length(t.requested_copy_ids, 1), 0) > 0 THEN
    SELECT count(*) INTO v_count FROM public.user_cards WHERE user_id = t.receiver_id AND id = ANY(t.requested_copy_ids);
    IF v_count <> array_length(t.requested_copy_ids, 1) THEN RAISE EXCEPTION 'receiver_missing_cards'; END IF;
  END IF;

  PERFORM public.assert_trade_copies_eligible(
    coalesce(t.offered_copy_ids, '{}'::uuid[]) || coalesce(t.requested_copy_ids, '{}'::uuid[])
  );

  IF coalesce(array_length(t.offered_copy_ids, 1), 0) > 0 THEN
    UPDATE public.user_cards SET user_id = t.receiver_id WHERE id = ANY(t.offered_copy_ids) AND user_id = t.sender_id;
  END IF;
  IF coalesce(array_length(t.requested_copy_ids, 1), 0) > 0 THEN
    UPDATE public.user_cards SET user_id = t.sender_id WHERE id = ANY(t.requested_copy_ids) AND user_id = t.receiver_id;
  END IF;

  IF t.offered_coins > 0 OR t.requested_coins > 0 THEN
    UPDATE public.profiles SET coins = coins - t.offered_coins + t.requested_coins WHERE id = t.sender_id;
    UPDATE public.profiles SET coins = coins - t.requested_coins + t.offered_coins WHERE id = t.receiver_id;
  END IF;

  UPDATE public.trade_offers SET status = 'accepted', resolved_at = now() WHERE id = _offer_id;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.create_trade_offer(uuid, uuid[], uuid[], integer, integer), public.accept_trade_offer(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_trade_offer(uuid, uuid[], uuid[], integer, integer), public.accept_trade_offer(uuid) TO authenticated;

-- Replace the old 0015 trigger if present. Do not block cancellation or refusal.
CREATE OR REPLACE FUNCTION public.enforce_no_transcendance_trade()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.status IN ('pending', 'accepted') THEN
    PERFORM public.assert_trade_copies_eligible(
      coalesce(NEW.offered_copy_ids, '{}'::uuid[]) ||
      coalesce(NEW.requested_copy_ids, '{}'::uuid[])
    );
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_no_transcendance_trade() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_no_transcendance_trade ON public.trade_offers;
CREATE TRIGGER trg_no_transcendance_trade
  BEFORE INSERT OR UPDATE OF status, offered_copy_ids, requested_copy_ids ON public.trade_offers
  FOR EACH ROW EXECUTE FUNCTION public.enforce_no_transcendance_trade();

-- Abort atomically if existing SECURITY DEFINER owners cannot call the helper.
DO $$
DECLARE f record;
BEGIN
  FOR f IN
    SELECT p.proname, p.proowner
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.oid IN (
        'public.create_trade_offer(uuid,uuid[],uuid[],integer,integer)'::regprocedure,
        'public.accept_trade_offer(uuid)'::regprocedure,
        'public.enforce_no_transcendance_trade()'::regprocedure
      )
  LOOP
    IF NOT has_function_privilege(f.proowner, 'public.assert_trade_copies_eligible(uuid[])'::regprocedure, 'EXECUTE') THEN
      RAISE EXCEPTION 'Owner of % cannot execute trade guard', f.proname;
    END IF;
  END LOOP;
END;
$$;

COMMIT;
