BEGIN;

DO $$
BEGIN
    IF to_regprocedure('public.album_state()') IS NULL THEN
        RAISE EXCEPTION 'Script 013 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

-- Definitions officielles des missions secretes.
CREATE TABLE zenkai_private.secret_rewards (
    secret_id text PRIMARY KEY,
    zen integer NOT NULL CHECK (zen >= 0),
    xp integer NOT NULL CHECK (xp >= 0),
    title text
);

INSERT INTO zenkai_private.secret_rewards VALUES
    ('night',   500, 250, 'Oiseau de Nuit'),
    ('recycle', 300, 150, NULL),
    ('zero',    500, 300, 'Joueur Sans Filet'),
    ('miracle', 800, 500, 'Béni des Dieux'),
    ('clicker', 500, 200, NULL),
    ('word',    600, 350, NULL),
    ('mirror', 1111, 400, NULL),
    ('dragon',  500, 250, 'Invocateur de Shenron'),
    ('konami', 1500, 500, 'Légende Rétro'),
    ('crew',    900, 400, 'Roi des Pirates');

-- Historique permanent des recompenses.
CREATE TABLE zenkai_private.secret_claims (
    user_id uuid NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    secret_id text NOT NULL
        REFERENCES zenkai_private.secret_rewards(secret_id),
    unlocked_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, secret_id)
);

REVOKE ALL ON
    zenkai_private.secret_rewards,
    zenkai_private.secret_claims
FROM PUBLIC, anon, authenticated;

ALTER TABLE public.profiles
    ADD COLUMN recycled_total bigint
        NOT NULL DEFAULT 0
        CHECK (recycled_total >= 0);

-- Attribution atomique et unique.
CREATE FUNCTION zenkai_private.grant_secret(
    _user_id uuid,
    _secret text
)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    reward zenkai_private.secret_rewards%ROWTYPE;
BEGIN
    SELECT * INTO STRICT reward
    FROM zenkai_private.secret_rewards
    WHERE secret_id = _secret;

    PERFORM 1
    FROM public.profiles
    WHERE id = _user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil introuvable';
    END IF;

    INSERT INTO zenkai_private.secret_claims (
        user_id, secret_id
    )
    VALUES (_user_id, _secret)
    ON CONFLICT (user_id, secret_id) DO NOTHING;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    UPDATE public.profiles
    SET coins = coins + reward.zen
    WHERE id = _user_id;

    PERFORM zenkai_private.award_xp(
        _user_id, reward.xp
    );

    RETURN true;
END;
$$;

-- Missions declenchees par les ouvertures.
CREATE FUNCTION zenkai_private.process_opening_secrets(
    _user_id uuid,
    _opened_at timestamptz,
    _count integer,
    _cards jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_hour integer;
    v_minute integer;
    v_rare_count integer;
BEGIN
    v_hour := extract(
        hour FROM _opened_at AT TIME ZONE 'UTC'
    )::integer;

    v_minute := extract(
        minute FROM _opened_at AT TIME ZONE 'UTC'
    )::integer;

    IF v_hour < 5 THEN
        PERFORM zenkai_private.grant_secret(
            _user_id, 'night'
        );
    END IF;

    IF v_hour = v_minute THEN
        PERFORM zenkai_private.grant_secret(
            _user_id, 'mirror'
        );
    END IF;

    IF _count = 10 THEN
        SELECT count(*)
        INTO v_rare_count
        FROM jsonb_array_elements(_cards) item
        JOIN public.cards c
            ON c.id = item ->> 'card_id'
        WHERE c.rarity IN ('mythique','transcendance')
           OR c.is_transcendance
           OR c.is_custom_transcendance;

        IF v_rare_count >= 2 THEN
            PERFORM zenkai_private.grant_secret(
                _user_id, 'miracle'
            );
        END IF;
    END IF;
END;
$$;

-- Raccordement aux ouvertures deja securisees.
CREATE FUNCTION zenkai_private.secret_after_opening()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    opened_at timestamptz;
BEGIN
    -- Les Sceaux Mythiques ne sont pas des boosters.
    IF NOT (NEW.payload ? 'pack') THEN
        RETURN NEW;
    END IF;

    SELECT last_booster_at INTO STRICT opened_at
    FROM public.profiles
    WHERE id = NEW.user_id;

    PERFORM zenkai_private.process_opening_secrets(
        NEW.user_id,
        opened_at,
        (NEW.payload ->> 'count')::integer,
        NEW.result -> 'cards'
    );

    RETURN NEW;
END;
$$;

CREATE TRIGGER secret_after_opening
AFTER INSERT ON zenkai_private.opening_receipts
FOR EACH ROW
EXECUTE FUNCTION zenkai_private.secret_after_opening();

-- Missions declenchees par les acquisitions de cartes.
CREATE FUNCTION zenkai_private.secret_after_acquisition()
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
          lower(btrim(c.series)) = v_family
          OR lower(btrim(c.series)) LIKE v_family || ' %'
      );

    IF v_count >= v_target THEN
        PERFORM zenkai_private.grant_secret(
            NEW.user_id, v_secret
        );
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER secret_after_acquisition
AFTER INSERT OR UPDATE OF user_id, card_id
ON public.user_cards
FOR EACH ROW
EXECUTE FUNCTION
    zenkai_private.secret_after_acquisition();

-- A appeler uniquement apres un recyclage reel.
CREATE FUNCTION zenkai_private.record_secret_recycle(
    _user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_total bigint;
BEGIN
    UPDATE public.profiles
    SET recycled_total = recycled_total + 1
    WHERE id = _user_id
    RETURNING recycled_total INTO STRICT v_total;

    IF v_total >= 50 THEN
        PERFORM zenkai_private.grant_secret(
            _user_id, 'recycle'
        );
    END IF;
END;
$$;

-- A appeler apres le debit reel d'un achat eligible.
CREATE FUNCTION zenkai_private.check_secret_zero(
    _user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    balance bigint;
BEGIN
    SELECT coins INTO STRICT balance
    FROM public.profiles
    WHERE id = _user_id
    FOR UPDATE;

    IF balance = 0 THEN
        PERFORM zenkai_private.grant_secret(
            _user_id, 'zero'
        );
    END IF;
END;
$$;

-- Les trois easter eggs du navigateur.
CREATE FUNCTION public.claim_browser_secret(
    _secret text,
    _sequence text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    expected text[];
    awarded boolean;
    reward zenkai_private.secret_rewards%ROWTYPE;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    expected := CASE _secret
        WHEN 'word' THEN
            ARRAY['z','e','n','k','a','i']
        WHEN 'konami' THEN
            ARRAY[
                'arrowup','arrowup',
                'arrowdown','arrowdown',
                'arrowleft','arrowright',
                'arrowleft','arrowright','b','a'
            ]
        WHEN 'clicker' THEN
            array_fill('logo'::text, ARRAY[10])
        ELSE NULL
    END;

    IF expected IS NULL
       OR _sequence IS DISTINCT FROM expected THEN
        RAISE EXCEPTION 'Sequence invalide'
            USING ERRCODE = '22023';
    END IF;

    awarded := zenkai_private.grant_secret(
        u, _secret
    );

    SELECT * INTO STRICT reward
    FROM zenkai_private.secret_rewards
    WHERE secret_id = _secret;

    RETURN jsonb_build_object(
        'id', _secret,
        'awarded', awarded,
        'zen', CASE WHEN awarded THEN reward.zen ELSE 0 END,
        'xp', CASE WHEN awarded THEN reward.xp ELSE 0 END,
        'title', reward.title
    );
END;
$$;

-- Seuls les secrets deja debloques sont renvoyes.
CREATE FUNCTION public.secret_state()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    v_ids jsonb;
    v_rewards jsonb;
    v_recycled bigint;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    SELECT recycled_total
    INTO STRICT v_recycled
    FROM public.profiles
    WHERE id = u;

    SELECT
        COALESCE(
            jsonb_agg(c.secret_id ORDER BY c.unlocked_at,c.secret_id),
            '[]'::jsonb
        ),
        COALESCE(
            jsonb_agg(
                jsonb_build_object(
                    'id', c.secret_id,
                    'zen', r.zen,
                    'xp', r.xp,
                    'title', r.title
                )
                ORDER BY c.unlocked_at,c.secret_id
            ),
            '[]'::jsonb
        )
    INTO v_ids, v_rewards
    FROM zenkai_private.secret_claims c
    JOIN zenkai_private.secret_rewards r
        ON r.secret_id = c.secret_id
    WHERE c.user_id = u;

    RETURN jsonb_build_object(
        'unlocked', v_ids,
        'claimed', v_ids,
        'recycled', v_recycled,
        'rewards', v_rewards
    );
END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.grant_secret(uuid,text),
    zenkai_private.process_opening_secrets(
        uuid,timestamptz,integer,jsonb
    ),
    zenkai_private.secret_after_opening(),
    zenkai_private.secret_after_acquisition(),
    zenkai_private.record_secret_recycle(uuid),
    zenkai_private.check_secret_zero(uuid),
    public.claim_browser_secret(text,text[]),
    public.secret_state()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.claim_browser_secret(text,text[]),
    public.secret_state()
TO authenticated;

-- TESTS TEMPORAIRES.
SAVEPOINT tests_secrets;

INSERT INTO auth.users (id,email)
VALUES
('00000000-0000-4000-8000-000000000001',
 'secret-a@example.invalid'),
('00000000-0000-4000-8000-000000000002',
 'secret-b@example.invalid');

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
    v_cards jsonb;
    v_before bigint;
BEGIN
    IF (SELECT count(*) FROM zenkai_private.secret_rewards) <> 10
       OR (SELECT sum(zen) FROM zenkai_private.secret_rewards) <> 7211
       OR (SELECT sum(xp) FROM zenkai_private.secret_rewards) <> 3300
    THEN
        RAISE EXCEPTION 'Definitions incorrectes';
    END IF;

    RAISE NOTICE 'OK 01 - Dix missions et recompenses conformes';

    PERFORM zenkai_private.process_opening_secrets(
        u, '2026-01-01 05:00:00+00', 1, '[]'
    );

    IF EXISTS (
        SELECT 1 FROM zenkai_private.secret_claims
        WHERE user_id = u
    ) THEN
        RAISE EXCEPTION 'Horaire incorrectement accepte';
    END IF;

    RAISE NOTICE 'OK 02 - Horaire nocturne respecte';

    PERFORM zenkai_private.process_opening_secrets(
        u, '2026-01-01 00:00:00+00', 1, '[]'
    );

    IF (
        SELECT count(*)
        FROM zenkai_private.secret_claims
        WHERE user_id = u
          AND secret_id IN ('night','mirror')
    ) <> 2 THEN
        RAISE EXCEPTION 'Secrets horaires manquants';
    END IF;

    RAISE NOTICE 'OK 03 - Deux secrets simultanes a minuit';

    SELECT coins INTO v_before
    FROM public.profiles WHERE id = u;

    PERFORM zenkai_private.process_opening_secrets(
        u, '2026-01-01 00:00:00+00', 1, '[]'
    );

    IF (SELECT coins FROM public.profiles WHERE id = u)
        <> v_before THEN
        RAISE EXCEPTION 'Double recompense';
    END IF;

    RAISE NOTICE 'OK 04 - Secrets horaires uniques';

    SELECT jsonb_agg(jsonb_build_object('card_id', id))
    INTO v_cards
    FROM (
        SELECT id FROM public.cards
        WHERE active
          AND rarity = 'mythique'
          AND NOT is_transcendance
          AND lower(id) NOT LIKE 'noel-%'
        ORDER BY id
        LIMIT 2
    ) c;

    PERFORM zenkai_private.process_opening_secrets(
        u, '2026-01-01 12:30:00+00', 1, v_cards
    );

    IF EXISTS (
        SELECT 1 FROM zenkai_private.secret_claims
        WHERE user_id = u AND secret_id = 'miracle'
    ) THEN
        RAISE EXCEPTION 'Miracle hors x10';
    END IF;

    PERFORM zenkai_private.process_opening_secrets(
        u, '2026-01-01 12:30:00+00', 10, v_cards
    );

    IF NOT EXISTS (
        SELECT 1 FROM zenkai_private.secret_claims
        WHERE user_id = u AND secret_id = 'miracle'
    ) THEN
        RAISE EXCEPTION 'Double Miracle absent';
    END IF;

    RAISE NOTICE 'OK 05 - Double Miracle reserve au x10';
END;
$$;

-- Tests des collections par franchise.
DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
    family text;
    secret text;
    target integer;
BEGIN
    FOR family,secret,target IN
        SELECT * FROM (VALUES
            ('dragon ball','dragon',7),
            ('one piece','crew',10)
        ) v(family,secret,target)
    LOOP
        INSERT INTO public.user_cards (user_id,card_id)
        SELECT u,c.id
        FROM public.cards c
        WHERE c.active
          AND (
              lower(btrim(c.series)) = family
              OR lower(btrim(c.series)) LIKE family || ' %'
          )
        ORDER BY c.id
        LIMIT (target - 1);

        IF EXISTS (
            SELECT 1 FROM zenkai_private.secret_claims
            WHERE user_id = u AND secret_id = secret
        ) THEN
            RAISE EXCEPTION 'Secret premature : %', secret;
        END IF;

        INSERT INTO public.user_cards (user_id,card_id)
        SELECT u,c.id
        FROM public.cards c
        WHERE c.active
          AND (
              lower(btrim(c.series)) = family
              OR lower(btrim(c.series)) LIKE family || ' %'
          )
        ORDER BY c.id
        OFFSET (target - 1)
        LIMIT 1;

        IF NOT EXISTS (
            SELECT 1 FROM zenkai_private.secret_claims
            WHERE user_id = u AND secret_id = secret
        ) THEN
            RAISE EXCEPTION 'Secret absent : %', secret;
        END IF;

        RAISE NOTICE 'OK - Collection % : % cartes uniques',
            family,target;
    END LOOP;

    RAISE NOTICE 'OK 06 - Deux secrets de collection conformes';
END;
$$;

-- Tests des futurs declencheurs de recyclage et achat.
DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
BEGIN
    UPDATE public.profiles
    SET recycled_total = 48
    WHERE id = u;

    PERFORM zenkai_private.record_secret_recycle(u);

    IF EXISTS (
        SELECT 1 FROM zenkai_private.secret_claims
        WHERE user_id = u AND secret_id = 'recycle'
    ) THEN
        RAISE EXCEPTION 'Recompense prematuree';
    END IF;

    PERFORM zenkai_private.record_secret_recycle(u);
    PERFORM zenkai_private.record_secret_recycle(u);

    IF NOT EXISTS (
        SELECT 1 FROM zenkai_private.secret_claims
        WHERE user_id = u AND secret_id = 'recycle'
    ) OR (
        SELECT recycled_total
        FROM public.profiles WHERE id = u
    ) <> 51 THEN
        RAISE EXCEPTION 'Recyclage incorrect';
    END IF;

    RAISE NOTICE 'OK 07 - Secret au 50e recyclage';

    PERFORM zenkai_private.check_secret_zero(u);

    IF EXISTS (
        SELECT 1 FROM zenkai_private.secret_claims
        WHERE user_id = u AND secret_id = 'zero'
    ) THEN
        RAISE EXCEPTION 'Solde positif accepte';
    END IF;

    UPDATE public.profiles
    SET coins = 0
    WHERE id = u;

    PERFORM zenkai_private.check_secret_zero(u);

    IF NOT EXISTS (
        SELECT 1 FROM zenkai_private.secret_claims
        WHERE user_id = u AND secret_id = 'zero'
    ) THEN
        RAISE EXCEPTION 'Secret solde nul absent';
    END IF;

    RAISE NOTICE 'OK 08 - Secret solde nul conforme';
END;
$$;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';
    r jsonb;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub', a::text, true
    );

    BEGIN
        PERFORM public.claim_browser_secret(
            'miracle', ARRAY['fake']
        );
        RAISE EXCEPTION 'Secret serveur accessible';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    BEGIN
        PERFORM public.claim_browser_secret(
            'clicker', array_fill('logo'::text, ARRAY[9])
        );
        RAISE EXCEPTION 'Neuf clics acceptes';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    RAISE NOTICE 'OK 09 - Sequences invalides refusees';

    r := public.claim_browser_secret(
        'word', ARRAY['z','e','n','k','a','i']
    );

    IF (r ->> 'awarded')::boolean IS DISTINCT FROM true
       OR (r ->> 'zen')::integer <> 600 THEN
        RAISE EXCEPTION 'Secret Zenkai incorrect';
    END IF;

    r := public.claim_browser_secret(
        'konami', ARRAY[
            'arrowup','arrowup',
            'arrowdown','arrowdown',
            'arrowleft','arrowright',
            'arrowleft','arrowright','b','a'
        ]
    );

    IF r ->> 'title' IS DISTINCT FROM 'Légende Rétro'
       OR (r ->> 'awarded')::boolean IS DISTINCT FROM true
    THEN
        RAISE EXCEPTION 'Secret Konami incorrect';
    END IF;

    r := public.claim_browser_secret(
        'clicker', array_fill('logo'::text, ARRAY[10])
    );

    IF (r ->> 'awarded')::boolean IS DISTINCT FROM true
       OR jsonb_array_length(
           public.secret_state() -> 'claimed'
       ) <> 10 THEN
        RAISE EXCEPTION 'Secrets incomplets';
    END IF;

    RAISE NOTICE 'OK 10 - Dix secrets debloques';

    r := public.claim_browser_secret(
        'word', ARRAY['z','e','n','k','a','i']
    );

    IF (r ->> 'awarded')::boolean IS DISTINCT FROM false
       OR (r ->> 'zen')::integer <> 0
       OR (r ->> 'xp')::integer <> 0 THEN
        RAISE EXCEPTION 'Double recompense navigateur';
    END IF;

    RAISE NOTICE 'OK 11 - Recompenses uniques';

    PERFORM set_config(
        'request.jwt.claim.sub', b::text, true
    );

    IF jsonb_array_length(
        public.secret_state() -> 'unlocked'
    ) <> 0 THEN
        RAISE EXCEPTION 'Secrets du compte A visibles';
    END IF;

    RAISE NOTICE 'OK 12 - Isolation des comptes';

    -- Une vraie ouverture avec les nouveaux declencheurs.
    r := public.open_boosters(
        'shonen', 1, gen_random_uuid()
    );

    IF jsonb_array_length(r -> 'cards') <> 5 THEN
        RAISE EXCEPTION 'Ouverture incompatible';
    END IF;

    RAISE NOTICE 'OK 13 - Ouverture reelle compatible';
END;
$$;

RESET ROLE;

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
BEGIN
    IF (
        SELECT xp FROM public.profiles WHERE id = u
    ) <> 3300 THEN
        RAISE EXCEPTION 'XP totale des secrets incorrecte';
    END IF;

    RAISE NOTICE 'OK 14 - 3300 XP attribues une seule fois';

    IF has_function_privilege(
        'anon','public.secret_state()','EXECUTE'
    ) OR has_function_privilege(
        'anon','public.claim_browser_secret(text,text[])','EXECUTE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.grant_secret(uuid,text)','EXECUTE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.record_secret_recycle(uuid)','EXECUTE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.check_secret_zero(uuid)','EXECUTE'
    ) OR has_table_privilege(
        'authenticated',
        'zenkai_private.secret_claims','INSERT'
    ) OR has_column_privilege(
        'authenticated','public.profiles',
        'recycled_total','UPDATE'
    ) THEN
        RAISE EXCEPTION 'Permissions dangereuses';
    END IF;

    RAISE NOTICE 'OK 15 - Permissions securisees';
END;
$$;

ROLLBACK TO SAVEPOINT tests_secrets;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.user_cards) AS collections,
    (SELECT count(*) FROM public.cards) AS cartes,
    (SELECT count(*) FROM zenkai_private.secret_rewards)
        AS missions_secretes,
    (SELECT count(*) FROM zenkai_private.secret_claims)
        AS secrets_reclames;
