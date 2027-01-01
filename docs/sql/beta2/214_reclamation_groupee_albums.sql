BEGIN;
CREATE OR REPLACE FUNCTION public.claim_all_albums()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
    u uuid := auth.uid();
    album record;
    v_rewards jsonb := '[]'::jsonb;
    v_count integer := 0;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise' USING ERRCODE = '42501';
    END IF;
    PERFORM 1 FROM public.profiles WHERE id = u FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Profil introuvable'; END IF;
    FOR album IN
        SELECT a.series, a.total_cards FROM zenkai_private.album_progress(u) a
        WHERE a.total_cards > 0 AND a.owned_cards = a.total_cards AND NOT a.claimed
        ORDER BY a.series
    LOOP
        INSERT INTO zenkai_private.album_claims(user_id, series, cards_at_completion)
        VALUES (u, album.series, album.total_cards);
        UPDATE public.profiles SET coins = coins + 500 WHERE id = u;
        PERFORM zenkai_private.award_xp(u, 1000);
        v_rewards := v_rewards || jsonb_build_array(jsonb_build_object(
            'series', album.series, 'zen', 500, 'xp', 1000,
            'title', 'Maître ' || album.series, 'claimed', true,
            'cards_at_completion', album.total_cards));
        v_count := v_count + 1;
    END LOOP;
    RETURN jsonb_build_object('claimed_count', v_count, 'zen', v_count::bigint * 500,
        'xp', v_count::bigint * 1000, 'rewards', v_rewards);
END;
$function$;
REVOKE ALL ON FUNCTION public.claim_all_albums() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_all_albums() TO authenticated;
COMMIT;
