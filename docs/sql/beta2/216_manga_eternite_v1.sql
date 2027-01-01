-- Migration 216 appliquee en deux transactions: catalogue, puis moteur V3.
-- 216 : phase catalogue uniquement, aucun tirage actif.
BEGIN;
CREATE TABLE zenkai_private.manga_eternite_config_v1 (singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton), enabled boolean NOT NULL DEFAULT false);
CREATE TABLE zenkai_private.manga_eternite_references_v1 (
 id text PRIMARY KEY CHECK (id ~ '^manga-eternite-[0-9]{2}-[a-z0-9-]+$'),
 position integer NOT NULL UNIQUE CHECK (position BETWEEN 1 AND 20),
 name text NOT NULL, series text NOT NULL, subtitle text NOT NULL,
 supply_limit integer NOT NULL CHECK (supply_limit IN (10,30,50,100)),
 packs text[] NOT NULL DEFAULT '{}' CHECK (array_position(packs,NULL) IS NULL AND packs <@ ARRAY['shonen','seinen','shojo','sport','protagoniste','antagoniste']::text[]),
 image_path text, published boolean NOT NULL DEFAULT false,
 UNIQUE(id,supply_limit),
 CHECK (NOT published OR (cardinality(packs)>0 AND image_path IS NOT NULL AND image_path='/manga/eternite/'||id||'.webp'))
);
CREATE TABLE zenkai_private.manga_eternite_issues_v1 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), card_id text NOT NULL, supply_limit integer NOT NULL,
 serial integer NOT NULL CHECK (serial BETWEEN 1 AND supply_limit),
 user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL, request_id uuid NOT NULL,
 booster_index integer NOT NULL CHECK (booster_index BETWEEN 1 AND 10), issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(card_id,supply_limit) REFERENCES zenkai_private.manga_eternite_references_v1(id,supply_limit),
 UNIQUE(card_id,serial), UNIQUE(user_id,card_id), UNIQUE(user_id,request_id,booster_index)
);
CREATE TABLE zenkai_private.manga_eternite_opening_receipts_v1 (user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, request_id uuid NOT NULL, result jsonb NOT NULL CHECK (jsonb_typeof(result)='object'), PRIMARY KEY(user_id,request_id));
CREATE TRIGGER manga_eternite_protect_issues_v1 BEFORE UPDATE OR DELETE ON zenkai_private.manga_eternite_issues_v1 FOR EACH ROW EXECUTE FUNCTION zenkai_private.manga_protect_issues_v6();
INSERT INTO zenkai_private.manga_eternite_config_v1(singleton,enabled) VALUES(true,false);

ALTER TABLE zenkai_private.manga_eternite_config_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE zenkai_private.manga_eternite_config_v1 FROM PUBLIC, anon, authenticated, service_role;

ALTER TABLE zenkai_private.manga_eternite_references_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE zenkai_private.manga_eternite_references_v1 FROM PUBLIC, anon, authenticated, service_role;

ALTER TABLE zenkai_private.manga_eternite_issues_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE zenkai_private.manga_eternite_issues_v1 FROM PUBLIC, anon, authenticated, service_role;

ALTER TABLE zenkai_private.manga_eternite_opening_receipts_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE zenkai_private.manga_eternite_opening_receipts_v1 FROM PUBLIC, anon, authenticated, service_role;

INSERT INTO zenkai_private.manga_eternite_references_v1(id,position,name,series,subtitle,supply_limit,packs,image_path,published) VALUES
('manga-eternite-01-denji-beam',1,'Denji & Beam','Chainsaw Man','La Frénésie du Chaos',50,ARRAY['shonen','protagoniste'],'/manga/eternite/manga-eternite-01-denji-beam.webp',false),
('manga-eternite-02-tsunayoshi',2,'Tsunayoshi Sawada','Reborn!','La Flamme de la Volonté',50,ARRAY['shonen','protagoniste'],'/manga/eternite/manga-eternite-02-tsunayoshi.webp',false),
('manga-eternite-03-schmelman',3,'Schmelman Bach','Plunderer','Le Souverain de la Justice',50,ARRAY['shonen','antagoniste'],'/manga/eternite/manga-eternite-03-schmelman.webp',false),
('manga-eternite-04-yatora',4,'Yatora Yaguchi','Blue Period','Les Larmes de l’Artiste',100,ARRAY['seinen','protagoniste'],'/manga/eternite/manga-eternite-04-yatora.webp',false),
('manga-eternite-05-gintoki',5,'Gintoki Sakata','Gintama','L’Âme du Samouraï',30,ARRAY['shonen','protagoniste'],'/manga/eternite/manga-eternite-05-gintoki.webp',false),
('manga-eternite-06-kogami',6,'Shinya Kōgami','Psycho-Pass','L’Instinct du Chasseur',50,ARRAY['seinen','protagoniste'],'/manga/eternite/manga-eternite-06-kogami.webp',false),
('manga-eternite-07-yamamoto',7,'Genryūsai Yamamoto','Bleach','Les Flammes de l’Enfer',30,ARRAY['shonen'],'/manga/eternite/manga-eternite-07-yamamoto.webp',false),
('manga-eternite-08-rem-subaru',8,'Rem & Subaru','Re:Zero','La Cruauté du Destin',50,ARRAY['shonen','protagoniste'],'/manga/eternite/manga-eternite-08-rem-subaru.webp',false),
('manga-eternite-09-sora-shiro',9,'Sora & Shiro','No Game No Life','Les Maîtres du Jeu',50,ARRAY['shonen','protagoniste'],'/manga/eternite/manga-eternite-09-sora-shiro.webp',false),
('manga-eternite-10-kaoruko-rintaro',10,'Kaoruko & Rintarō','The Fragrant Flower Blooms with Dignity','Les Couleurs de l’Amour',100,ARRAY['shonen','protagoniste'],'/manga/eternite/manga-eternite-10-kaoruko-rintaro.webp',false),
('manga-eternite-11-hisagi',11,'Shūhei Hisagi','Bleach','Les Chaînes de la Mort',50,ARRAY['shonen'],'/manga/eternite/manga-eternite-11-hisagi.webp',false),
('manga-eternite-12-mash',12,'Mash Burnedead','Mashle','La Force au-delà de la Magie',30,ARRAY['shonen','protagoniste'],'/manga/eternite/manga-eternite-12-mash.webp',false),
('manga-eternite-13-rin',13,'Rin Okumura','Blue Exorcist','L’Héritier des Flammes Bleues',50,ARRAY['shonen','protagoniste'],'/manga/eternite/manga-eternite-13-rin.webp',false),
('manga-eternite-14-qin',14,'Qin Shi Huang','Valkyrie Apocalypse','Le Roi des Rois',30,ARRAY['seinen'],'/manga/eternite/manga-eternite-14-qin.webp',false),
('manga-eternite-15-escanor',15,'Escanor','Seven Deadly Sins','L’Orgueil du Soleil',10,ARRAY['shonen'],'/manga/eternite/manga-eternite-15-escanor.webp',false),
('manga-eternite-16-gilbert-raven',16,'Gilbert Nightray & Raven','Pandora Hearts','Le Corbeau des Abysses',100,ARRAY['shonen'],'/manga/eternite/manga-eternite-16-gilbert-raven.webp',false),
('manga-eternite-17-tokoyami-dark-shadow',17,'Fumikage Tokoyami & Dark Shadow','My Hero Academia','Les Ténèbres Absolues',30,ARRAY['shonen'],'/manga/eternite/manga-eternite-17-tokoyami-dark-shadow.webp',false),
('manga-eternite-18-nagumo',18,'Nagumo','Sakamoto Days','La Danse de l’Assassin',50,ARRAY['shonen'],'/manga/eternite/manga-eternite-18-nagumo.webp',false),
('manga-eternite-19-bakugo',19,'Katsuki Bakugo','My Hero Academia','L’Explosion Ultime',30,ARRAY['shonen'],'/manga/eternite/manga-eternite-19-bakugo.webp',false),
('manga-eternite-20-ryuk',20,'Ryuk','Death Note','Le Dieu de la Mort',100,ARRAY['shonen'],'/manga/eternite/manga-eternite-20-ryuk.webp',false);
DO $$ BEGIN
 IF (SELECT count(*) FROM zenkai_private.manga_eternite_references_v1) <> 20 OR (SELECT sum(supply_limit) FROM zenkai_private.manga_eternite_references_v1) <> 1040 OR EXISTS (SELECT 1 FROM zenkai_private.manga_eternite_references_v1 WHERE published) OR EXISTS (SELECT 1 FROM zenkai_private.manga_eternite_config_v1 WHERE enabled) THEN RAISE EXCEPTION 'Catalogue Eternite invalide'; END IF;
END $$;
COMMIT;
SELECT 'CATALOGUE ETERNITE INSTALLE - INACTIF' AS statut, count(*) AS planches, sum(supply_limit) AS stock, count(*) FILTER (WHERE published) AS publiees FROM zenkai_private.manga_eternite_references_v1;

BEGIN;

SET LOCAL lock_timeout = '5s';

DO $audit$ BEGIN

IF md5(pg_get_functiondef(to_regprocedure('public.manga_catalogue_chapters_v1()'))) IS DISTINCT FROM 'd0e693d7c5582bb9fc4cf70157d05110' THEN RAISE EXCEPTION 'Definition modifiee: manga_catalogue_chapters_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('public.manga_catalogue_chapters_v2()'))) IS DISTINCT FROM '73d9edb3c2d6e2d35a83634206283454' THEN RAISE EXCEPTION 'Definition modifiee: manga_catalogue_chapters_v2'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('public.manga_catalogue_v6()'))) IS DISTINCT FROM '9217fb18cc0fd0a904faacd3520587b0' THEN RAISE EXCEPTION 'Definition modifiee: manga_catalogue_v6'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('public.open_boosters(text, integer, uuid, text, boolean)'))) IS DISTINCT FROM 'bf0a1814bf55971f2cc97438cef295c9' THEN RAISE EXCEPTION 'Definition modifiee: open_boosters'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('public.open_boosters_ghost_ready(text, integer, uuid, text, boolean)'))) IS DISTINCT FROM 'e41b599f00c43effe993dad2d6bd7fa2' THEN RAISE EXCEPTION 'Definition modifiee: open_boosters_ghost_ready'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('public.open_boosters_manga_awakening_v1(text, integer, uuid, text, boolean)'))) IS DISTINCT FROM '983663ff9f80f2a3a2aed8796683805e' THEN RAISE EXCEPTION 'Definition modifiee: open_boosters_manga_awakening_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('public.open_boosters_manga_awakening_v2(text, integer, uuid, text, boolean)'))) IS DISTINCT FROM '1fdc4440d9347fbcf901df4f02661c51' THEN RAISE EXCEPTION 'Definition modifiee: open_boosters_manga_awakening_v2'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('public.open_boosters_manga_chapters_v1(text, integer, uuid, text, boolean)'))) IS DISTINCT FROM 'a965d532c377c9f487aa990d9f3e4388' THEN RAISE EXCEPTION 'Definition modifiee: open_boosters_manga_chapters_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('public.open_boosters_manga_ready(text, integer, uuid, text, boolean)'))) IS DISTINCT FROM 'd06d14a9938888ef23c4e414c5dec72b' THEN RAISE EXCEPTION 'Definition modifiee: open_boosters_manga_ready'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('public.open_boosters_manga_slots_v1(text, integer, uuid, text, boolean)'))) IS DISTINCT FROM '79c6709bf5bdd54b071f54d1c8c87353' THEN RAISE EXCEPTION 'Definition modifiee: open_boosters_manga_slots_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.award_xp(uuid, bigint)'))) IS DISTINCT FROM '8f35f447251db2aa6e44790cebbf791f' THEN RAISE EXCEPTION 'Definition modifiee: award_xp'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_apotheose_chance_v1(integer, text, text, boolean)'))) IS DISTINCT FROM 'c7f63395c02b1b92f6b07a52fa9a8177' THEN RAISE EXCEPTION 'Definition modifiee: manga_apotheose_chance_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_attach_v6(uuid, double precision[], double precision[])'))) IS DISTINCT FROM '4ee9a9afc44a0722e6dc902923aefc57' THEN RAISE EXCEPTION 'Definition modifiee: manga_attach_v6'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_awakening_apply_v1(uuid, uuid, integer, integer, jsonb, jsonb, jsonb, double precision[])'))) IS DISTINCT FROM 'bf27289bf79c8b5c722be6ed1b7a62f5' THEN RAISE EXCEPTION 'Definition modifiee: manga_awakening_apply_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_awakening_apply_v2(uuid, uuid, integer, integer, jsonb, jsonb, jsonb, jsonb, double precision[])'))) IS DISTINCT FROM 'ae67da0f4edf29148de5b40af0d64c4f' THEN RAISE EXCEPTION 'Definition modifiee: manga_awakening_apply_v2'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_awakening_core_v1(text, integer, uuid, text, boolean, boolean)'))) IS DISTINCT FROM 'e4597947507026d9f50b17faedcfdb69' THEN RAISE EXCEPTION 'Definition modifiee: manga_awakening_core_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_awakening_core_v2(text, integer, uuid, text, boolean, boolean)'))) IS DISTINCT FROM '5b416b21edc4a097ac2d5e61bcb4ad91' THEN RAISE EXCEPTION 'Definition modifiee: manga_awakening_core_v2'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_awakening_plan_v1(integer, text, text, boolean, integer, integer, numeric, numeric, numeric, jsonb, jsonb, text[], text[], numeric, numeric, numeric)'))) IS DISTINCT FROM '403d71e48cc0bbfdfb000a59bae78249' THEN RAISE EXCEPTION 'Definition modifiee: manga_awakening_plan_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_chance_v6(integer, text, text, boolean)'))) IS DISTINCT FROM 'f9eb83850171939152763bdf7d4f583c' THEN RAISE EXCEPTION 'Definition modifiee: manga_chance_v6'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_eveil_attach_v1(uuid)'))) IS DISTINCT FROM 'b696bc16dbe820788dc311ac944e1de6' THEN RAISE EXCEPTION 'Definition modifiee: manga_eveil_attach_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_eveil_chance_v1(integer, text, text, boolean)'))) IS DISTINCT FROM 'b01f77d32de885080a4b01ed2e879c07' THEN RAISE EXCEPTION 'Definition modifiee: manga_eveil_chance_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_eveil_draw_v1(uuid, uuid, integer, text, text, boolean, integer, double precision[], double precision[])'))) IS DISTINCT FROM '1c225a80b75e8e4acdca89ef31819edd' THEN RAISE EXCEPTION 'Definition modifiee: manga_eveil_draw_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_protect_issues_v6()'))) IS DISTINCT FROM '0c38d96cddbd5339d2aba7ef482b806c' THEN RAISE EXCEPTION 'Definition modifiee: manga_protect_issues_v6'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_slots_apotheose_draw_v1(uuid, uuid, integer, text, text, boolean, integer, double precision[], double precision[], integer[])'))) IS DISTINCT FROM 'a4fdd8fcf8154e9754caa5dc94c17e28' THEN RAISE EXCEPTION 'Definition modifiee: manga_slots_apotheose_draw_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_slots_asc_v1(uuid, jsonb, jsonb, timestamp with time zone, double precision[], double precision[])'))) IS DISTINCT FROM '2f87eed5ade2a6ec37a0e8924ad566f0' THEN RAISE EXCEPTION 'Definition modifiee: manga_slots_asc_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_slots_candidates_v1(jsonb, integer)'))) IS DISTINCT FROM '09304d9a4daec72ab8a1e1586112b4eb' THEN RAISE EXCEPTION 'Definition modifiee: manga_slots_candidates_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_slots_core_v1(text, integer, uuid, text, boolean, boolean)'))) IS DISTINCT FROM '97ec6dca3dc596fb94829cbd8331b2eb' THEN RAISE EXCEPTION 'Definition modifiee: manga_slots_core_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_slots_eveil_draw_v1(uuid, uuid, integer, text, text, boolean, integer, double precision[], double precision[], integer[])'))) IS DISTINCT FROM '267cd5187e6a9a57aedd71dbb82bab17' THEN RAISE EXCEPTION 'Definition modifiee: manga_slots_eveil_draw_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_slots_filter_v1(jsonb, integer, boolean, integer[])'))) IS DISTINCT FROM '4642a41a775a0d839eed683a49a7eda7' THEN RAISE EXCEPTION 'Definition modifiee: manga_slots_filter_v1'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.manga_slots_filter_v2(jsonb, integer, boolean, integer[])'))) IS DISTINCT FROM '744c1ecc6b7c511ebb0b30d5b46a920c' THEN RAISE EXCEPTION 'Definition modifiee: manga_slots_filter_v2'; END IF;

IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.open_boosters_core(text, integer, uuid, text, boolean, boolean)'))) IS DISTINCT FROM 'aa0da8f01a4372e15feaf0c79d4a3720' THEN RAISE EXCEPTION 'Definition modifiee: open_boosters_core'; END IF;

IF (SELECT enabled FROM zenkai_private.manga_eternite_config_v1 WHERE singleton) IS DISTINCT FROM false THEN RAISE EXCEPTION 'Eternite doit rester inactive'; END IF;

END $audit$;

CREATE OR REPLACE FUNCTION zenkai_private.manga_eternite_chance_v1(_rank integer, _pack text, _reward text, _bonus boolean)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
    SELECT CASE
        WHEN _rank BETWEEN 4 AND 5 THEN
            zenkai_private.manga_chance_v6(
                _rank - 3,
                _pack,
                _reward,
                _bonus
            )
        ELSE 0::numeric
    END
$function$
;

REVOKE ALL ON FUNCTION zenkai_private.manga_eternite_chance_v1(integer, text, text, boolean) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION zenkai_private.manga_slots_eternite_draw_v1(_user uuid, _request uuid, _rank integer, _pack text, _reward text, _bonus boolean, _count integer, _rolls double precision[], _picks double precision[], _allowed integer[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
    chance numeric;
    cfg boolean;
    actual_rank integer;
    b integer;
    selected record;
    next_serial integer;
    issue_id uuid;
    cards jsonb := '[]'::jsonb;
BEGIN
    IF _user IS NULL
       OR _request IS NULL
       OR _count IS NULL
       OR _count NOT IN (1,5,10)
       OR _bonus IS NULL
       OR array_ndims(_rolls) IS DISTINCT FROM 1
       OR array_ndims(_picks) IS DISTINCT FROM 1
       OR array_lower(_rolls,1) IS DISTINCT FROM 1
       OR array_lower(_picks,1) IS DISTINCT FROM 1
       OR cardinality(_rolls) IS DISTINCT FROM _count
       OR cardinality(_picks) IS DISTINCT FROM _count
       OR EXISTS (
           SELECT 1
           FROM unnest(_rolls || _picks) AS t(v)
           WHERE v IS NULL OR NOT (v >= 0 AND v < 1)
       )
       OR _allowed IS NULL
       OR EXISTS (
           SELECT 1
           FROM unnest(_allowed) AS t(v)
           WHERE v IS NULL OR v NOT BETWEEN 1 AND _count
       )
       OR cardinality(_allowed) <> (
           SELECT count(DISTINCT v)
           FROM unnest(_allowed) AS t(v)
       )
    THEN
        RAISE EXCEPTION 'Parametres Eternite invalides'
            USING ERRCODE = '22023';
    END IF;

    chance := zenkai_private.manga_eternite_chance_v1(
        _rank,_pack,_reward,_bonus
    );

    SELECT enabled INTO STRICT cfg
    FROM zenkai_private.manga_eternite_config_v1
    WHERE singleton;

    IF NOT cfg
       OR chance <= 0
       OR cardinality(_allowed) = 0
       OR NOT EXISTS (
           SELECT 1
           FROM unnest(_rolls) AS t(v)
           WHERE v < chance
       )
    THEN
        RETURN cards;
    END IF;

    IF current_setting('transaction_isolation')
       <> 'read committed'
    THEN
        RAISE EXCEPTION 'Isolation Eternite inattendue';
    END IF;

    PERFORM 1
    FROM public.profiles
    WHERE id = _user
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil Eternite absent';
    END IF;

    SELECT enabled INTO STRICT cfg
    FROM zenkai_private.manga_eternite_config_v1
    WHERE singleton
    FOR UPDATE;


        IF _user IS DISTINCT FROM auth.uid() THEN
            RAISE EXCEPTION 'Authentification Eternite invalide'
                USING ERRCODE = '42501';
        END IF;

        SELECT coalesce((
            SELECT rang
            FROM zenkai_private.renaissance_progression
            WHERE user_id = _user
        ), 0)
        INTO actual_rank;

        IF actual_rank IS DISTINCT FROM _rank
           OR actual_rank NOT BETWEEN 4 AND 5
        THEN
            RAISE EXCEPTION 'Rang Eternite invalide'
                USING ERRCODE = '42501';
        END IF;

        IF NOT cfg THEN

        RETURN cards;
    END IF;

    -- Protection contre une seconde attribution.
    IF EXISTS (
        SELECT 1
        FROM zenkai_private.manga_eternite_opening_receipts_v1
        WHERE user_id = _user
          AND request_id = _request
    ) OR EXISTS (
        SELECT 1
        FROM zenkai_private.manga_eternite_issues_v1
        WHERE user_id = _user
          AND request_id = _request
    ) THEN
        RAISE EXCEPTION 'Requete Eternite deja traitee';
    END IF;

    FOR b IN 1.._count LOOP

        IF _rolls[b] >= chance
           OR NOT (b = ANY(_allowed))
        THEN
            CONTINUE;
        END IF;

        WITH eligible AS (
            SELECT
                r.id,
                r.supply_limit,
                r.supply_limit / 10 AS weight,
                coalesce((
                    SELECT max(i.serial)
                    FROM zenkai_private.manga_eternite_issues_v1 i
                    WHERE i.card_id = r.id
                ),0) AS issued
            FROM zenkai_private.manga_eternite_references_v1 r
            WHERE r.published
              AND (
                  _pack = 'zenkai'
                  OR _pack = ANY(r.packs)
              )
              AND NOT EXISTS (
                  SELECT 1
                  FROM zenkai_private.manga_eternite_issues_v1 i
                  WHERE i.user_id = _user
                    AND i.card_id = r.id
              )
        ),
        available AS (
            SELECT *,
                sum(weight) OVER (ORDER BY id) AS cumulative,
                sum(weight) OVER () AS total
            FROM eligible
            WHERE issued < supply_limit
        )
        SELECT id,supply_limit,issued
        INTO selected
        FROM available
        WHERE cumulative > _picks[b] * total
        ORDER BY cumulative
        LIMIT 1;

        IF NOT FOUND THEN
            CONTINUE;
        END IF;

        next_serial := selected.issued + 1;

        INSERT INTO zenkai_private.manga_eternite_issues_v1(
            card_id,
            supply_limit,
            serial,
            user_id,
            request_id,
            booster_index
        )
        VALUES (
            selected.id,
            selected.supply_limit,
            next_serial,
            _user,
            _request,
            b
        )
        RETURNING id INTO issue_id;

        cards := cards || jsonb_build_array(
            jsonb_build_object(
                'issue_id',issue_id,
                'card_id',selected.id,
                'serial',next_serial,
                'supply_limit',selected.supply_limit,
                'booster_index',b
            )
        );

    END LOOP;

    RETURN cards;
END;
$function$
;

REVOKE ALL ON FUNCTION zenkai_private.manga_slots_eternite_draw_v1(uuid, uuid, integer, text, text, boolean, integer, double precision[], double precision[], integer[]) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION zenkai_private.manga_slots_filter_v3(_drawn jsonb, _count integer, _ghost boolean, _manga_boosters integer[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
    v_out jsonb;
    v_expected integer;
BEGIN
    IF _count IS NULL OR _count NOT IN (1,5,10)
       OR _ghost IS NULL OR (_ghost AND _count <> 10)
       OR _manga_boosters IS NULL
       OR array_position(_manga_boosters,NULL) IS NOT NULL
       OR jsonb_typeof(_drawn) IS DISTINCT FROM 'array'
    THEN RAISE EXCEPTION 'Parametres selection invalides' USING ERRCODE='22023'; END IF;

    v_expected := _count*5 + CASE WHEN _ghost THEN 5 ELSE 0 END;
    IF jsonb_array_length(_drawn) <> v_expected
       OR EXISTS (
           SELECT 1 FROM unnest(_manga_boosters) x(b)
           WHERE b NOT BETWEEN 1 AND _count
       )
       OR EXISTS (
           SELECT 1 FROM unnest(_manga_boosters) x(b)
           GROUP BY b HAVING count(*) > 4
       )
    THEN RAISE EXCEPTION 'Format selection invalide' USING ERRCODE='22023'; END IF;

    -- Le moteur amont doit fournir exactement une carte connue par position.
    IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(_drawn) x(item)
        LEFT JOIN public.cards c ON c.id = x.item->>'card_id'
        WHERE c.id IS NULL
           OR (x.item->>'card_index')::integer IS NULL
           OR (x.item->>'card_index')::integer NOT BETWEEN 1 AND 5
           OR (x.item->>'booster_index')::integer IS NULL
           OR NOT (
               (x.item->>'booster_index')::integer BETWEEN 1 AND _count
               OR (_ghost AND (x.item->>'booster_index')::integer=11)
           )
           OR jsonb_typeof(x.item->'custom_transcendance') IS DISTINCT FROM 'boolean'
    ) OR EXISTS (
        SELECT 1 FROM jsonb_array_elements(_drawn) x(item)
        GROUP BY (x.item->>'booster_index')::integer,(x.item->>'card_index')::integer
        HAVING count(*) <> 1
    )
    THEN RAISE EXCEPTION 'Positions selection invalides' USING ERRCODE='22023'; END IF;

    -- Refus defensif, jamais une suppression de carte protegee.
    -- Le moteur final limitera les issues naturelles a la capacite disponible
    -- AVANT leur insertion, pour ne pas echouer sur une ouverture ordinaire.
    IF EXISTS (
        SELECT 1
        FROM unnest(_manga_boosters) x(b)
        GROUP BY b
        HAVING count(*) > (
            SELECT count(*) FROM zenkai_private.manga_slots_candidates_v1(_drawn,_count) c
            WHERE c.booster_index=x.b
        )
    ) THEN RAISE EXCEPTION 'Emplacements Manga insuffisants' USING ERRCODE='22023'; END IF;

    WITH needed AS (
        SELECT b,count(*) AS n FROM unnest(_manga_boosters) x(b) GROUP BY b
    ), ranked AS (
        SELECT c.*,row_number() OVER (
            PARTITION BY c.booster_index ORDER BY c.priorite,c.card_index DESC
        ) AS rn
        FROM zenkai_private.manga_slots_candidates_v1(_drawn,_count) c
    ), removed AS (
        SELECT r.booster_index,r.card_index
        FROM ranked r JOIN needed n ON n.b=r.booster_index WHERE r.rn<=n.n
    )
    SELECT coalesce(jsonb_agg(x.item ORDER BY x.ord),'[]'::jsonb)
    INTO v_out
    FROM jsonb_array_elements(_drawn) WITH ORDINALITY x(item,ord)
    WHERE NOT EXISTS (
        SELECT 1 FROM removed r
        WHERE r.booster_index=(x.item->>'booster_index')::integer
          AND r.card_index=(x.item->>'card_index')::integer
    );

    IF jsonb_array_length(v_out)+cardinality(_manga_boosters)<>v_expected THEN
        RAISE EXCEPTION 'Total selection invalide';
    END IF;
    RETURN v_out;
END;
$function$
;

REVOKE ALL ON FUNCTION zenkai_private.manga_slots_filter_v3(jsonb, integer, boolean, integer[]) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.manga_catalogue_chapters_v3()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    base jsonb;
    eternite jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    base := public.manga_catalogue_chapters_v2();

    SELECT jsonb_build_object(
        'enabled', (
            SELECT enabled
            FROM zenkai_private.manga_eternite_config_v1
            WHERE singleton
        ),
        'rank', (base->>'rank')::integer,
        'cards', coalesce((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'card_id', r.id,
                    'position', r.position,
                    'name', r.name,
                    'series', r.series,
                    'subtitle', r.subtitle,
                    'supply_limit', r.supply_limit,
                    'image_path', r.image_path,
                    'packs', r.packs,
                    'issued', (
                        SELECT count(*)
                        FROM zenkai_private.manga_eternite_issues_v1 i
                        WHERE i.card_id = r.id
                    ),
                    'serial', (
                        SELECT i.serial
                        FROM zenkai_private.manga_eternite_issues_v1 i
                        WHERE i.card_id = r.id
                          AND i.user_id = u
                    )
                )
                ORDER BY r.position
            )
            FROM zenkai_private.manga_eternite_references_v1 r
            WHERE r.published
        ), '[]'::jsonb)
    ) INTO eternite;

    RETURN base || jsonb_build_object(
        'eternite', eternite
    );
END;
$function$
;

REVOKE ALL ON FUNCTION public.manga_catalogue_chapters_v3() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.manga_catalogue_chapters_v3() TO authenticated;

CREATE OR REPLACE FUNCTION zenkai_private.manga_awakening_apply_v3(_u uuid, _req uuid, _rank integer, _n integer, _drawn jsonb, _asc jsonb, _eveil jsonb, _apotheose jsonb, _eternite jsonb, _rolls double precision[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
 a jsonb:=_asc->'manga_cards'; e jsonb:=_eveil->'manga_eveil_cards'; drawn jsonb:=_drawn; ap jsonb:=_apotheose->'manga_apotheose_cards'; et jsonb:=_eternite->'manga_eternite_cards';
 events jsonb:='[]'; slots jsonb; cat jsonb; plan jsonb; chosen jsonb; item jsonb; original jsonb;
 new_issue uuid; b integer; my text[]; tr text[]; enabled_a boolean; enabled_e boolean; enabled_ap boolean; enabled_et boolean;
BEGIN
 IF _u IS NULL OR _u IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 IF cardinality(_rolls)<>_n THEN RAISE EXCEPTION 'Aleas invalides'; END IF;
 IF _rank<1 OR NOT EXISTS(SELECT 1 FROM unnest(_rolls) r(v) WHERE r.v<0.0005) THEN
   RETURN jsonb_build_object('drawn',drawn,'asc',_asc,'eveil',_eveil,'apotheose',_apotheose,'eternite',_eternite,'events',events);
 END IF;
 -- Deja verrouilles dans le core, avant le moindre tirage naturel (ordre fixe).
 SELECT enabled INTO STRICT enabled_a FROM zenkai_private.manga_config_v6 WHERE singleton;
 SELECT enabled INTO STRICT enabled_e FROM zenkai_private.manga_eveil_config_v1 WHERE singleton;
             SELECT enabled INTO STRICT enabled_ap FROM zenkai_private.manga_apotheose_config_v1 WHERE singleton;
 SELECT enabled INTO STRICT enabled_et FROM zenkai_private.manga_eternite_config_v1 WHERE singleton;
 SELECT ARRAY(SELECT c.id FROM public.cards c WHERE c.id=ANY(zenkai_private.pack_candidates('zenkai','mythique',ARRAY[]::text[])) AND c.active AND c.rarity::text='mythique' AND NOT c.is_transcendance AND NOT c.is_custom_transcendance ORDER BY c.id) INTO my;
 SELECT ARRAY(SELECT c.id FROM public.cards c WHERE c.id=ANY(zenkai_private.pack_candidates('zenkai','transcendance',ARRAY[]::text[])) AND c.active AND c.rarity::text='transcendance' AND c.is_transcendance AND c.is_custom_transcendance ORDER BY c.id) INTO tr;
 FOR b IN 1.._n LOOP
   IF _rolls[b]>=0.0005 THEN CONTINUE; END IF;
   -- Les Manga naturelles ne portent pas de card_index. Associer uniquement les trous
   -- aux issues existantes dans l'ordre Ascension, Eveil. Ne jamais modifier ces issues.
   WITH regular AS (
     SELECT (j->>'card_index')::integer AS slot,j->>'card_id' AS card_id,
       CASE WHEN c.rarity::text='secrete' THEN 'secrete'
            WHEN c.id=ANY(tr) AND j->>'custom_transcendance'='true' THEN 'transcendance'
            WHEN c.id=ANY(my) AND j->>'custom_transcendance'='false' THEN 'mythique'
            WHEN c.is_transcendance OR c.is_custom_transcendance OR j->>'custom_transcendance'='true' OR c.rarity::text NOT IN ('commune','non_commune','rare','epique','legendaire') THEN 'protected'
            ELSE c.rarity::text END AS kind
     FROM jsonb_array_elements(drawn) j JOIN public.cards c ON c.id=j->>'card_id' WHERE (j->>'booster_index')::integer=b
   ), holes AS (
     SELECT k AS slot,row_number() OVER(ORDER BY k) AS rn FROM generate_series(1,5) k WHERE NOT EXISTS(SELECT 1 FROM regular r WHERE r.slot=k)
   ), natural_manga AS (
     SELECT j->>'card_id' AS card_id,'ascension'::text AS chapter,1 AS priority FROM jsonb_array_elements(a) j WHERE (j->>'booster_index')::integer=b
     UNION ALL SELECT j->>'card_id','eveil',2 FROM jsonb_array_elements(e) j WHERE (j->>'booster_index')::integer=b
             UNION ALL SELECT j->>'card_id','apotheose',3 FROM jsonb_array_elements(ap) j WHERE (j->>'booster_index')::integer=b
             UNION ALL SELECT j->>'card_id','eternite',4 FROM jsonb_array_elements(et) j WHERE (j->>'booster_index')::integer=b
   ), ranked AS (SELECT n.*,row_number() OVER(ORDER BY n.priority) AS rn FROM natural_manga n), combined AS (
     SELECT r.slot,r.card_id,r.kind,NULL::text AS chapter FROM regular r
     UNION ALL SELECT h.slot,n.card_id,'manga',n.chapter FROM holes h JOIN ranked n USING(rn)
   ) SELECT jsonb_agg(to_jsonb(c) ORDER BY c.slot) INTO slots FROM combined c;
   IF jsonb_array_length(slots) IS DISTINCT FROM 5 THEN RAISE EXCEPTION 'Slots naturels incomplets'; END IF;
   -- Registre des chapitres: les deux adaptateurs actuels. Un futur chapitre exige
   -- son adaptateur de lecture ET d'insertion (ne jamais router vers le mauvais registre).
   SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]'::jsonb) INTO cat FROM (
      SELECT 'ascension'::text AS chapter,r.id AS card_id,1 AS min_rank,enabled_a AS enabled,r.published,
        EXISTS(SELECT 1 FROM zenkai_private.manga_issues_v6 i WHERE i.user_id=_u AND i.card_id=r.id) AS owned,
        r.supply_limit,coalesce((SELECT max(i.serial) FROM zenkai_private.manga_issues_v6 i WHERE i.card_id=r.id),0) AS issued
      FROM zenkai_private.manga_references_v6 r WHERE r.supply_limit IN(10,30)
      UNION ALL
      SELECT 'eveil',r.id,2,enabled_e,r.published,
        EXISTS(SELECT 1 FROM zenkai_private.manga_eveil_issues_v1 i WHERE i.user_id=_u AND i.card_id=r.id),
        r.supply_limit,coalesce((SELECT max(i.serial) FROM zenkai_private.manga_eveil_issues_v1 i WHERE i.card_id=r.id),0)

            FROM zenkai_private.manga_eveil_references_v1 r WHERE r.supply_limit IN(10,30)
            UNION ALL
            SELECT 'apotheose',r.id,3,enabled_ap,r.published,
                EXISTS(
                    SELECT 1
                    FROM zenkai_private.manga_apotheose_issues_v1 i
                    WHERE i.user_id=_u AND i.card_id=r.id
                ),
                r.supply_limit,
                coalesce((
                    SELECT max(i.serial)
                    FROM zenkai_private.manga_apotheose_issues_v1 i
                    WHERE i.card_id=r.id
                ),0)
            FROM zenkai_private.manga_apotheose_references_v1 r
            WHERE r.supply_limit IN(10,30)

            UNION ALL
            SELECT 'eternite',r.id,4,enabled_et,r.published,
                EXISTS(
                    SELECT 1
                    FROM zenkai_private.manga_eternite_issues_v1 i
                    WHERE i.user_id=_u AND i.card_id=r.id
                ),
                r.supply_limit,
                coalesce((
                    SELECT max(i.serial)
                    FROM zenkai_private.manga_eternite_issues_v1 i
                    WHERE i.card_id=r.id
                ),0)
            FROM zenkai_private.manga_eternite_references_v1 r
            WHERE r.supply_limit IN(10,30)

   ) c;
   plan:=zenkai_private.manga_awakening_plan_v1(_rank,'zenkai',NULL,false,_n,b,_rolls[b]::numeric,random()::numeric,random()::numeric,slots,cat,my,tr,random()::numeric,random()::numeric,random()::numeric);
   IF plan IS NULL THEN CONTINUE; END IF;
   chosen:=plan->'guaranteed'->3;
   IF chosen->>'chapter'='ascension' THEN
      INSERT INTO zenkai_private.manga_issues_v6(card_id,supply_limit,serial,user_id,request_id,booster_index)
      VALUES(chosen->>'card_id',(chosen->>'supply_limit')::integer,(chosen->>'serial')::integer,_u,_req,b) RETURNING id INTO new_issue;
   ELSIF chosen->>'chapter'='eveil' THEN
      INSERT INTO zenkai_private.manga_eveil_issues_v1(card_id,supply_limit,serial,user_id,request_id,booster_index)
      VALUES(chosen->>'card_id',(chosen->>'supply_limit')::integer,(chosen->>'serial')::integer,_u,_req,b) RETURNING id INTO new_issue;

            ELSIF chosen->>'chapter'='apotheose' THEN
                IF _rank NOT BETWEEN 3 AND 5 OR NOT enabled_ap THEN
                    RAISE EXCEPTION 'Apotheose non autorisee';
                END IF;

                INSERT INTO zenkai_private.manga_apotheose_issues_v1(
                    card_id,supply_limit,serial,
                    user_id,request_id,booster_index
                )
                VALUES(
                    chosen->>'card_id',
                    (chosen->>'supply_limit')::integer,
                    (chosen->>'serial')::integer,
                    _u,_req,b
                )
                RETURNING id INTO new_issue;
            ELSIF chosen->>'chapter'='eternite' THEN
                IF _rank NOT BETWEEN 4 AND 5 OR NOT enabled_et THEN
                    RAISE EXCEPTION 'Eternite non autorisee';
                END IF;

                INSERT INTO zenkai_private.manga_eternite_issues_v1(
                    card_id,supply_limit,serial,
                    user_id,request_id,booster_index
                )
                VALUES(
                    chosen->>'card_id',
                    (chosen->>'supply_limit')::integer,
                    (chosen->>'serial')::integer,
                    _u,_req,b
                )
                RETURNING id INTO new_issue;
            ELSE
                RAISE EXCEPTION 'Adaptateur chapitre absent';
            END IF;

   item:=jsonb_build_object('issue_id',new_issue,'card_id',chosen->>'card_id','serial',(chosen->>'serial')::integer,'supply_limit',(chosen->>'supply_limit')::integer,'booster_index',b);

            IF chosen->>'chapter'='ascension' THEN
                a:=a||jsonb_build_array(item);
            ELSIF chosen->>'chapter'='eveil' THEN
                e:=e||jsonb_build_array(item);
            ELSIF chosen->>'chapter'='apotheose' THEN
                ap:=ap||jsonb_build_array(item);
            ELSIF chosen->>'chapter'='eternite' THEN
                et:=et||jsonb_build_array(item);
            ELSE
                RAISE EXCEPTION 'Chapitre inconnu';
            END IF;

   -- Reconstruire seulement les cartes ordinaires de ce booster. Les autres boosters,
   -- le Ghost et tous les objets d'origine conserves restent inchanges.
   SELECT coalesce(jsonb_agg(j ORDER BY (j->>'booster_index')::integer,(j->>'card_index')::integer),'[]'::jsonb) INTO drawn FROM (
      SELECT j FROM jsonb_array_elements(drawn) j WHERE (j->>'booster_index')::integer<>b
      UNION ALL
      SELECT CASE WHEN old.j IS NOT NULL AND old.j->>'card_id'=p.j->>'card_id' THEN old.j
           ELSE jsonb_build_object('booster_index',b,'card_index',(p.j->>'slot')::integer,'card_id',p.j->>'card_id','custom_transcendance',p.j->>'kind'='transcendance','pity_after',NULL::integer) END
      FROM jsonb_array_elements(plan->'cards') p(j)
      LEFT JOIN LATERAL (SELECT d.j FROM jsonb_array_elements(drawn) d(j) WHERE (d.j->>'booster_index')::integer=b AND (d.j->>'card_index')::integer=(p.j->>'slot')::integer) old ON true
      WHERE p.j->>'kind'<>'manga'
   ) merged;
   -- Le recu identifie les quatre cartes par slot (classiques) et issue_id (Manga).
   events:=events||jsonb_build_array(jsonb_build_object('booster_index',b,'guaranteed',jsonb_build_array(plan->'guaranteed'->0,plan->'guaranteed'->1,plan->'guaranteed'->2,chosen||jsonb_build_object('issue_id',new_issue))));
 END LOOP;
 -- Trier les sidecars par booster apres fusion des issues naturelles et Awakening.
 SELECT coalesce(jsonb_agg(j ORDER BY (j->>'booster_index')::integer),'[]'::jsonb) INTO a FROM jsonb_array_elements(a) AS q(j);
 SELECT coalesce(jsonb_agg(j ORDER BY (j->>'booster_index')::integer),'[]'::jsonb) INTO e FROM jsonb_array_elements(e) AS q(j);

            SELECT coalesce(
                jsonb_agg(j ORDER BY (j->>'booster_index')::integer),
                '[]'::jsonb
            )
            INTO ap
            FROM jsonb_array_elements(ap) AS q(j);

            SELECT coalesce(
                jsonb_agg(j ORDER BY (j->>'booster_index')::integer),
                '[]'::jsonb
            )
            INTO et
            FROM jsonb_array_elements(et) AS q(j);

            RETURN jsonb_build_object('drawn',drawn,'asc',jsonb_build_object(
            'manga_cards',a,'manga_discovery_xp',15000*jsonb_array_length(a)),
 'eveil',jsonb_build_object('manga_eveil_cards',e,'manga_eveil_discovery_xp',
            15000*jsonb_array_length(e)),
            'apotheose',jsonb_build_object(
                'manga_apotheose_cards',ap,
                'manga_apotheose_discovery_xp',
                15000*jsonb_array_length(ap)
            ),
            'eternite',jsonb_build_object(
                'manga_eternite_cards',et,
                'manga_eternite_discovery_xp',
                15000*jsonb_array_length(et)
            ),
            'events',events);

END; $function$
;

REVOKE ALL ON FUNCTION zenkai_private.manga_awakening_apply_v3(uuid, uuid, integer, integer, jsonb, jsonb, jsonb, jsonb, jsonb, double precision[]) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION zenkai_private.manga_awakening_core_v3(_pack text, _count integer, _request_id uuid, _reward text, _use_bonus boolean, _ghost_pack_supported boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    receipt zenkai_private.opening_receipts%ROWTYPE;
    v_payload jsonb;
    v_result jsonb;
    v_now timestamptz;
    v_divine text;
    v_guaranteed text;
    v_cost bigint := 0;
    v_available bigint;
    v_stock_used integer := 0;
    v_bonus_used integer := 0;
    v_pity integer;
    v_initial_pity integer;
    v_cards jsonb := '[]'::jsonb;
    v_discoveries jsonb := '{}'::jsonb;
    v_discovery_xp integer := 0;
    v_new_xp integer;
    v_rarity text;
    v_copy uuid;
    v_new_collection boolean;
    d record;
    v_forced_card text;
    v_drawn jsonb;
    v_target jsonb;
    v_ghost_cards text[] := ARRAY[]::text[];
    v_ghost_owned text[];
    v_ghost_drawn jsonb;

            v_apotheose jsonb;
            v_apotheose_cards jsonb := '[]'::jsonb;
            v_apotheose_enabled boolean;
            v_eternite jsonb;
            v_eternite_cards jsonb := '[]'::jsonb;
            v_eternite_enabled boolean;
            v_asc jsonb; v_eveil jsonb;
             v_eveil_cards jsonb:='[]'::jsonb;
    v_manga_boosters integer[]; v_allowed integer[]; v_manga_count integer;
    v_rk integer; v_eveil_enabled boolean; v_rolls double precision[]; v_picks double precision[];
    v_aw_rolls double precision[]; v_aw jsonb; v_aw_events jsonb:='[]';
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _request_id IS NULL
       OR _count IS NULL
       OR _count NOT IN (1,5,10)
       OR _use_bonus IS NULL
       OR _pack IS NULL
       OR _pack NOT IN (
           'shonen','seinen','shojo','sport',
           'protagoniste','antagoniste','zenkai','duo'
       ) THEN
        RAISE EXCEPTION 'Ouverture invalide'
            USING ERRCODE = '22023';
    END IF;

    IF _reward IS NOT NULL AND (
        _reward NOT IN (
            'classique','rare','epique','legendaire',
            'divin_1','divin_2','divin_3','divin_ultime'
        )
        OR _pack <> 'shonen'
        OR _use_bonus
    ) THEN
        RAISE EXCEPTION 'Recompense invalide'
            USING ERRCODE = '22023';
    END IF;

    IF _use_bonus AND _pack IN ('zenkai','duo') THEN
        RAISE EXCEPTION 'Pack incompatible avec le stock bonus'
            USING ERRCODE = '22023';
    END IF;

    -- Toutes les ouvertures du meme compte sont serialisees.
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    v_payload := jsonb_build_object(
        'pack', _pack,
        'count', _count,
        'reward', _reward,
        'use_bonus', _use_bonus
    );

    SELECT * INTO receipt
    FROM zenkai_private.opening_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM v_payload THEN
            RAISE EXCEPTION 'Identifiant de requete deja utilise'
                USING ERRCODE = '22023';
        END IF;


        IF NOT _ghost_pack_supported
           AND receipt.result->>'ghost_pack' = 'true'
        THEN
            RAISE EXCEPTION
                'Actualisez Zenkai pour reprendre cette ouverture Ghost Pack'
                USING ERRCODE = '55000';
        END IF;

        RETURN receipt.result;

    END IF;

    v_now := clock_timestamp();

    PERFORM zenkai_private.sync_daily(u, v_now);

    p := zenkai_private.refresh_booster_stock(u, v_now);

    -- Consommation des ressources decidee par le serveur.
    IF _reward IS NOT NULL THEN
        v_available := COALESCE(
            (p.reward_packs ->> _reward)::bigint, 0
        );

        IF v_available < _count THEN
            RAISE EXCEPTION 'Stock de recompenses insuffisant';
        END IF;

        p.reward_packs := jsonb_set(
            p.reward_packs,
            ARRAY[_reward],
            to_jsonb(v_available - _count),
            true
        );

        IF _reward IN ('rare','epique','legendaire') THEN
            v_guaranteed := _reward;
        ELSIF _reward IN (
            'divin_1','divin_2','divin_3','divin_ultime'
        ) THEN
            v_divine := _reward;
        END IF;

    ELSIF _pack IN ('zenkai','duo') THEN
        v_cost := _count * CASE _pack
            WHEN 'zenkai' THEN 500
            WHEN 'duo' THEN 250
        END;

        IF p.coins < v_cost THEN
            RAISE EXCEPTION 'Solde Zen insuffisant';
        END IF;

        p.coins := p.coins - v_cost;

    ELSIF _use_bonus THEN
        IF p.bonus_boosters < _count THEN
            RAISE EXCEPTION 'Stock bonus insuffisant';
        END IF;

        p.bonus_boosters := p.bonus_boosters - _count;
        v_bonus_used := _count;

    ELSE
        IF p.boosters_stored < _count THEN
            RAISE EXCEPTION 'Stock de boosters insuffisant';
        END IF;

        IF p.boosters_stored >= p.stock_capacity THEN
            p.stock_updated_at := v_now;
        END IF;

        p.boosters_stored := p.boosters_stored - _count;
        v_stock_used := _count;
    END IF;

    UPDATE public.profiles
    SET coins = p.coins,
        boosters_stored = p.boosters_stored,
        stock_updated_at = p.stock_updated_at,
        bonus_boosters = p.bonus_boosters,
        reward_packs = p.reward_packs
    WHERE id = u;

    SELECT counter INTO STRICT v_initial_pity
    FROM public.booster_pity
    WHERE user_id = u
    FOR UPDATE;

    v_pity := v_initial_pity;


    -- Tirage normal, conserve avant attribution.
    SELECT jsonb_agg(
        to_jsonb(drawn)
        ORDER BY drawn.booster_index, drawn.card_index
    )
    INTO v_drawn
    FROM zenkai_private.draw_pack_cards_with_secret(
        _pack, _count, v_initial_pity,
        v_divine, v_guaranteed,
        NULL::double precision[], _reward IS NULL
    ) drawn;

    IF u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '7377d547-8aee-48a4-89e5-5d151aec7277'::uuid, 'd182c852-fa56-479c-a86a-4ffe8173f43f'::uuid, '231b3219-683e-4a0a-b73f-382e1a0eac84'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid, 'b4cf10e4-4959-4f04-ba6f-1c2a49fd9a2a'::uuid)
       AND _pack = 'zenkai'
       AND _count = 10
       AND _reward IS NULL
       AND NOT _use_bonus THEN

        SELECT g.card_id INTO v_forced_card
        FROM zenkai_private.one_time_secret_guarantees g
        WHERE g.user_id = u
          AND (
              g.card_id IN ('luffy-secret', 'sukuna-secret', 'izuku-secret')
              OR (u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid) AND g.card_id = 'bakugo-secret') OR (u = '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid AND g.card_id = 'vegetto-secret') OR (u = 'b4cf10e4-4959-4f04-ba6f-1c2a49fd9a2a'::uuid AND g.card_id = 'levi-secret')
          )
          AND g.consumed_at IS NULL
          AND NOT EXISTS (
              SELECT 1 FROM public.user_cards uc
              WHERE uc.user_id = u
                AND uc.card_id = g.card_id
          )
        FOR UPDATE;

        IF v_forced_card IS NOT NULL THEN

            IF NOT EXISTS (
                SELECT 1 FROM public.cards c
                WHERE c.id = v_forced_card
                  AND c.active
                  AND c.rarity = 'secrete'
            ) THEN
                RAISE EXCEPTION 'Carte garantie indisponible';
            END IF;

            IF NOT EXISTS (
                SELECT 1
                FROM jsonb_array_elements(v_drawn) x
                WHERE x->>'card_id' = v_forced_card
            ) THEN

                SELECT x.item INTO v_target
                FROM jsonb_array_elements(v_drawn)
                    WITH ORDINALITY AS x(item, pos)
                JOIN public.cards c
                  ON c.id = x.item->>'card_id'
                WHERE c.rarity IN (
                    'commune', 'non_commune', 'rare'
                )
                  AND NOT c.is_custom_transcendance
                  AND NOT EXISTS (
                      SELECT 1
                      FROM jsonb_array_elements(v_drawn) y
                      JOIN public.cards sc
                        ON sc.id = y->>'card_id'
                      WHERE y->>'booster_index' =
                            x.item->>'booster_index'
                        AND sc.rarity = 'secrete'
                  )
                ORDER BY random()
                LIMIT 1;

                IF v_target IS NULL THEN
                    RAISE EXCEPTION 'Aucun emplacement eligible';
                END IF;

                SELECT jsonb_agg(
                    CASE
                        WHEN x.item = v_target THEN
                            x.item || jsonb_build_object(
                                'card_id', v_forced_card,
                                'custom_transcendance', false
                            )
                        ELSE x.item
                    END ORDER BY x.pos
                )
                INTO v_drawn
                FROM jsonb_array_elements(v_drawn)
                    WITH ORDINALITY AS x(item, pos);

            END IF;

            UPDATE zenkai_private.one_time_secret_guarantees
            SET consumed_at = clock_timestamp(),
                consumed_request_id = _request_id
            WHERE user_id = u
              AND consumed_at IS NULL;

        END IF;
    END IF;



        -- Garantie individuelle Duo Secrete.
        IF u IN (
            '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid,
            '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid
        )
           AND _pack = 'duo'
           AND _count = 10
           AND _reward IS NULL
           AND NOT _use_bonus
           AND NOT EXISTS (
               SELECT 1 FROM public.user_cards uc
               WHERE uc.user_id = u
               AND uc.card_id = 'izuku-katsuki-duo-secret'
           )
        THEN
            UPDATE zenkai_private.one_time_duo_secret_guarantees
            SET consumed_at = clock_timestamp(),
                consumed_request_id = _request_id
            WHERE user_id = u
              AND consumed_at IS NULL
              AND consumed_request_id IS NULL;

            IF FOUND THEN

                IF NOT EXISTS (
                    SELECT 1 FROM public.cards c
                    WHERE c.id = 'izuku-katsuki-duo-secret'
                      AND c.active
                      AND c.rarity = 'secrete'
                      AND NOT c.is_transcendance
                      AND NOT c.is_custom_transcendance
                ) THEN
                    RAISE EXCEPTION 'Duo Secrete indisponible';
                END IF;

                IF NOT EXISTS (
                    SELECT 1
                    FROM jsonb_array_elements(v_drawn) x
                    WHERE x->>'card_id' =
                        'izuku-katsuki-duo-secret'
                ) THEN

                    SELECT x.item INTO v_target
                    FROM jsonb_array_elements(v_drawn)
                        WITH ORDINALITY AS x(item, pos)
                    JOIN public.cards c
                        ON c.id = x.item->>'card_id'
                    WHERE c.rarity NOT IN (
                        'secrete','transcendance'
                    )
                    AND NOT c.is_transcendance
                    AND NOT c.is_custom_transcendance
                    ORDER BY
                        CASE WHEN c.rarity IN (
                            'commune','non_commune','rare'
                        ) THEN 0 ELSE 1 END,
                        random()
                    LIMIT 1;

                    IF v_target IS NULL THEN
                        RAISE EXCEPTION 'Aucun emplacement eligible';
                    END IF;

                    SELECT jsonb_agg(
                        CASE WHEN x.item = v_target THEN
                            x.item || jsonb_build_object(
                                'card_id',
                                'izuku-katsuki-duo-secret',
                                'custom_transcendance', false
                            )
                        ELSE x.item END
                        ORDER BY x.pos
                    )
                    INTO v_drawn
                    FROM jsonb_array_elements(v_drawn)
                        WITH ORDINALITY AS x(item, pos);

                END IF;
            END IF;
        END IF;


        -- Ghost Pack independant du tirage normal.
    IF _pack = 'zenkai'
       AND _count = 10
       AND _reward IS NULL
       AND NOT _use_bonus THEN

        IF (CASE WHEN _ghost_pack_supported THEN zenkai_private.ghost_pack_roll_for_request(u, _request_id) ELSE false END) THEN

            IF jsonb_array_length(v_drawn)
                IS DISTINCT FROM 50 THEN
                RAISE EXCEPTION 'Tirage normal incomplet';
            END IF;

            -- Secretes possedees ou deja obtenues
            -- dans les 50 cartes normales.
            SELECT ARRAY(
                SELECT c.id
                FROM public.cards c
                WHERE c.rarity = 'secrete'
                  AND (
                      EXISTS (
                          SELECT 1
                          FROM public.user_cards uc
                          WHERE uc.user_id = u
                            AND uc.card_id = c.id
                      )
                      OR EXISTS (
                          SELECT 1
                          FROM jsonb_array_elements(v_drawn) x
                          WHERE x->>'card_id' = c.id
                      )
                  )
            ) INTO v_ghost_owned;

            v_ghost_cards :=
                zenkai_private.draw_ghost_pack_cards(
                    v_ghost_owned
                );

            IF cardinality(v_ghost_cards)
                IS DISTINCT FROM 5 THEN
                RAISE EXCEPTION 'Ghost Pack incomplet';
            END IF;

            SELECT jsonb_agg(
                jsonb_build_object(
                    'booster_index', 11,
                    'card_index', x.pos,
                    'card_id', x.id,
                    'custom_transcendance',
                        c.is_custom_transcendance,
                    'pity_after', NULL::integer
                )
                ORDER BY x.pos
            )
            INTO v_ghost_drawn
            FROM unnest(v_ghost_cards)
                WITH ORDINALITY AS x(id, pos)
            JOIN public.cards c
              ON c.id = x.id;

            IF jsonb_array_length(v_ghost_drawn)
                IS DISTINCT FROM 5 THEN
                RAISE EXCEPTION 'Cartes Ghost Pack invalides';
            END IF;

            v_drawn := v_drawn || v_ghost_drawn;
        END IF;
    END IF;

    -- Conserver le pity final du tirage COMPLET avant tout retrait de slot.
    SELECT (x.item->>'pity_after')::integer INTO STRICT v_pity
    FROM jsonb_array_elements(v_drawn) x(item)
    WHERE (x.item->>'booster_index')::integer=_count AND (x.item->>'card_index')::integer=5;
    IF v_pity IS NULL THEN RAISE EXCEPTION 'Pity final absent'; END IF;
    -- Tirage serveur independant par booster eligible. Aucun parametre de forcage.
    SELECT coalesce((SELECT rang FROM zenkai_private.renaissance_progression WHERE user_id=u),0) INTO v_rk;
    SELECT array_agg(CASE WHEN v_rk>=1 AND _pack='zenkai' AND _reward IS NULL AND NOT _use_bonus THEN random() ELSE 0.9::double precision END ORDER BY i) INTO v_aw_rolls FROM generate_series(1,_count) i;
    IF EXISTS(SELECT 1 FROM unnest(v_aw_rolls) r(v) WHERE r.v<0.0005) THEN
      PERFORM 1 FROM zenkai_private.manga_config_v6 WHERE singleton FOR UPDATE;

            PERFORM 1 FROM zenkai_private.manga_eveil_config_v1 WHERE singleton FOR UPDATE;
            PERFORM 1 FROM zenkai_private.manga_apotheose_config_v1 WHERE singleton FOR UPDATE;
            PERFORM 1 FROM zenkai_private.manga_eternite_config_v1 WHERE singleton FOR UPDATE;

    END IF;
    v_asc:=zenkai_private.manga_slots_asc_v1(_request_id,v_drawn,v_payload,now());
    -- Ascension occupe son emplacement avant Eveil; une place par issue.
    v_allowed:=ARRAY(
      SELECT c.booster_index FROM zenkai_private.manga_slots_candidates_v1(v_drawn,_count) c
      GROUP BY c.booster_index HAVING count(*)>(SELECT count(*) FROM jsonb_array_elements(v_asc->'manga_cards') a WHERE (a->>'booster_index')::integer=c.booster_index)
      ORDER BY c.booster_index
    );
    SELECT coalesce((SELECT rang FROM zenkai_private.renaissance_progression WHERE user_id=u),0) INTO v_rk;
    SELECT enabled INTO STRICT v_eveil_enabled FROM zenkai_private.manga_eveil_config_v1 WHERE singleton;
    IF v_eveil_enabled AND cardinality(v_allowed)>0 AND zenkai_private.manga_eveil_chance_v1(v_rk,_pack,_reward,_use_bonus)>0 THEN
      SELECT array_agg(random() ORDER BY i) INTO v_rolls FROM generate_series(1,_count) i;
      SELECT array_agg(random() ORDER BY i) INTO v_picks FROM generate_series(1,_count) i;
      v_eveil_cards:=zenkai_private.manga_slots_eveil_draw_v1(u,_request_id,v_rk,_pack,_reward,_use_bonus,_count,v_rolls,v_picks,v_allowed);
    END IF;
    v_eveil:=jsonb_build_object('manga_eveil_cards',v_eveil_cards,'manga_eveil_discovery_xp',15000*jsonb_array_length(v_eveil_cards));
    INSERT INTO zenkai_private.manga_eveil_opening_receipts_v1(user_id,request_id,result) VALUES(u,_request_id,v_eveil);


            -- Apothéose utilise uniquement les emplacements
            -- encore disponibles après Ascension et Éveil.

            v_allowed := ARRAY(
                SELECT c.booster_index
                FROM zenkai_private.manga_slots_candidates_v1(
                    v_drawn,_count
                ) c
                GROUP BY c.booster_index
                HAVING count(*) > (
                    SELECT count(*)
                    FROM jsonb_array_elements(
                        (v_asc->'manga_cards') || v_eveil_cards
                    ) a
                    WHERE (a->>'booster_index')::integer
                          = c.booster_index
                )
                ORDER BY c.booster_index
            );

            SELECT enabled INTO STRICT v_apotheose_enabled
            FROM zenkai_private.manga_apotheose_config_v1
            WHERE singleton;

            IF v_apotheose_enabled
               AND cardinality(v_allowed)>0
               AND zenkai_private.manga_apotheose_chance_v1(
                   v_rk,_pack,_reward,_use_bonus
               )>0
            THEN
                SELECT array_agg(random() ORDER BY i)
                INTO v_rolls
                FROM generate_series(1,_count) i;

                SELECT array_agg(random() ORDER BY i)
                INTO v_picks
                FROM generate_series(1,_count) i;

                v_apotheose_cards :=
                    zenkai_private.manga_slots_apotheose_draw_v1(
                        u,_request_id,v_rk,_pack,
                        _reward,_use_bonus,_count,
                        v_rolls,v_picks,v_allowed
                    );
            END IF;

            v_apotheose := jsonb_build_object(
                'manga_apotheose_cards',
                v_apotheose_cards,
                'manga_apotheose_discovery_xp',
                15000*jsonb_array_length(v_apotheose_cards)
            );

            INSERT INTO
                zenkai_private.manga_apotheose_opening_receipts_v1(
                    user_id,request_id,result
                )
            VALUES(u,_request_id,v_apotheose);

            -- Éternité utilise uniquement les emplacements
            -- encore disponibles après Ascension et Éveil.

            v_allowed := ARRAY(
                SELECT c.booster_index
                FROM zenkai_private.manga_slots_candidates_v1(
                    v_drawn,_count
                ) c
                GROUP BY c.booster_index
                HAVING count(*) > (
                    SELECT count(*)
                    FROM jsonb_array_elements(
                        (v_asc->'manga_cards') || v_eveil_cards || v_apotheose_cards
                    ) a
                    WHERE (a->>'booster_index')::integer
                          = c.booster_index
                )
                ORDER BY c.booster_index
            );

            SELECT enabled INTO STRICT v_eternite_enabled
            FROM zenkai_private.manga_eternite_config_v1
            WHERE singleton;

            IF v_eternite_enabled
               AND cardinality(v_allowed)>0
               AND zenkai_private.manga_eternite_chance_v1(
                   v_rk,_pack,_reward,_use_bonus
               )>0
            THEN
                SELECT array_agg(random() ORDER BY i)
                INTO v_rolls
                FROM generate_series(1,_count) i;

                SELECT array_agg(random() ORDER BY i)
                INTO v_picks
                FROM generate_series(1,_count) i;

                v_eternite_cards :=
                    zenkai_private.manga_slots_eternite_draw_v1(
                        u,_request_id,v_rk,_pack,
                        _reward,_use_bonus,_count,
                        v_rolls,v_picks,v_allowed
                    );
            END IF;

            v_eternite := jsonb_build_object(
                'manga_eternite_cards',
                v_eternite_cards,
                'manga_eternite_discovery_xp',
                15000*jsonb_array_length(v_eternite_cards)
            );

            INSERT INTO
                zenkai_private.manga_eternite_opening_receipts_v1(
                    user_id,request_id,result
                )
            VALUES(u,_request_id,v_eternite);

            v_manga_boosters := ARRAY(
                SELECT (x->>'booster_index')::integer
                FROM jsonb_array_elements(
                    (v_asc->'manga_cards')
                    || v_eveil_cards
                    || v_apotheose_cards
                    || v_eternite_cards
                ) x
            );

    v_manga_count:=cardinality(v_manga_boosters);
    IF v_manga_count>0 THEN
      v_drawn:=zenkai_private.manga_slots_filter_v3(v_drawn,_count,cardinality(v_ghost_cards)=5,v_manga_boosters);
    END IF;

    IF EXISTS(SELECT 1 FROM unnest(v_aw_rolls) r(v) WHERE r.v<0.0005) THEN
      v_aw:=zenkai_private.manga_awakening_apply_v3(u,_request_id,v_rk,_count,v_drawn,v_asc,v_eveil,v_apotheose,v_eternite,v_aw_rolls);
      v_aw_events:=v_aw->'events';
      IF jsonb_array_length(v_aw_events)>0 THEN
        v_drawn:=v_aw->'drawn'; v_asc:=v_aw->'asc'; v_eveil:=v_aw->'eveil'; v_apotheose:=v_aw->'apotheose'; v_eternite:=v_aw->'eternite';
        UPDATE zenkai_private.manga_opening_receipts_v6 SET result=v_asc WHERE user_id=u AND request_id=_request_id;
        IF NOT FOUND THEN RAISE EXCEPTION 'Recu Ascension absent'; END IF;
        UPDATE zenkai_private.manga_eveil_opening_receipts_v1 SET result=v_eveil WHERE user_id=u AND request_id=_request_id;
        IF NOT FOUND THEN RAISE EXCEPTION 'Recu Eveil absent'; END IF;


            UPDATE
                zenkai_private.manga_apotheose_opening_receipts_v1
            SET result=v_apotheose
            WHERE user_id=u
              AND request_id=_request_id;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'Recu Apotheose absent';
            END IF;

            UPDATE
                zenkai_private.manga_eternite_opening_receipts_v1
            SET result=v_eternite
            WHERE user_id=u
              AND request_id=_request_id;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'Recu Eternite absent';
            END IF;

            v_manga_count :=
                jsonb_array_length(v_asc->'manga_cards')
                + jsonb_array_length(v_eveil->'manga_eveil_cards')
                + jsonb_array_length(v_apotheose->'manga_apotheose_cards') + jsonb_array_length(v_eternite->'manga_eternite_cards');

      END IF;
    END IF;
    FOR d IN
        SELECT drawn.*, c.rarity, c.is_transcendance
        FROM jsonb_to_recordset(v_drawn) AS drawn(
            booster_index integer,
            card_index integer,
            card_id text,
            custom_transcendance boolean,
            pity_after integer
        )
        JOIN public.cards c ON c.id = drawn.card_id
        ORDER BY drawn.booster_index, drawn.card_index

    LOOP
        SELECT NOT EXISTS (
            SELECT 1 FROM public.user_cards uc
            WHERE uc.user_id = u
              AND uc.card_id = d.card_id
        ) INTO v_new_collection;

        INSERT INTO public.user_cards
            (user_id, card_id, obtained_at)
        VALUES (u, d.card_id, v_now)
        RETURNING id INTO v_copy;

        v_new_xp := zenkai_private.record_discovery(
            u, d.card_id
        );

        IF v_new_xp > 0 THEN
            v_discovery_xp := v_discovery_xp + v_new_xp;

            v_rarity := CASE
                WHEN d.custom_transcendance
                  OR d.is_transcendance
                THEN 'transcendance'
                ELSE d.rarity::text
            END;

            v_discoveries := jsonb_set(
                v_discoveries,
                ARRAY[v_rarity],
                to_jsonb(
                    COALESCE(
                        (v_discoveries ->> v_rarity)::integer,
                        0
                    ) + 1
                ),
                true
            );
        END IF;

        v_cards := v_cards || jsonb_build_array(
            jsonb_build_object(
                'user_card_id', v_copy,
                'card_id', d.card_id,
                'booster_index', d.booster_index,
                'card_index', d.card_index,
                'custom_transcendance', d.custom_transcendance,
                'new_discovery', v_new_xp > 0,
                'new_to_collection', v_new_collection
            )
        );

        -- Pity final deja conserve avant filtrage.
    END LOOP;

    IF jsonb_array_length(v_cards)
        <> _count * 5 + cardinality(v_ghost_cards) - v_manga_count THEN
        RAISE EXCEPTION 'Tirage incomplet';
    END IF;

    UPDATE public.booster_pity
    SET counter = v_pity
    WHERE user_id = u;

    PERFORM zenkai_private.award_xp(
        u, _count * 50 + v_discovery_xp
    );

    UPDATE public.profiles
    SET last_booster_at = v_now,
        mission_opened = mission_opened + _count,
        mission_cards = mission_cards + _count * 5
            + cardinality(v_ghost_cards),
        mission_zenkai_opened = mission_zenkai_opened
            + CASE WHEN _pack = 'zenkai' THEN _count ELSE 0 END,
        boosters_opened_total = boosters_opened_total + _count
    WHERE id = u;

    v_result := jsonb_build_object(
        'manga_in_slots_v1', true,
        'request_id', _request_id,
        'pack', _pack,
        'opened', _count,
        'cards', v_cards,
        'zen_cost', v_cost,
        'stock_used', v_stock_used,
        'bonus_used', v_bonus_used,
        'consumed_reward', _reward,
        'pity_after', v_pity,
        'booster_xp', _count * 50,
        'discovery_xp', v_discovery_xp,
        'discoveries', v_discoveries
    );

    IF cardinality(v_ghost_cards) = 5 THEN
        v_result := v_result || jsonb_build_object(
            'ghost_pack', true
        );
    END IF;

    IF jsonb_array_length(v_aw_events)>0 THEN
      v_result:=v_result||jsonb_build_object('manga_awakening_v1',v_aw_events);
    END IF;
    INSERT INTO zenkai_private.opening_receipts
        (user_id, request_id, payload, result)
    VALUES (u, _request_id, v_payload, v_result);

    -- Meme ordre XP historique : classiques, trigger de missions, Ascension, Eveil.
    IF (v_asc->>'manga_discovery_xp')::integer>0 THEN PERFORM zenkai_private.award_xp(u,(v_asc->>'manga_discovery_xp')::integer); END IF;


            IF (v_eveil->>'manga_eveil_discovery_xp')::integer>0
            THEN
                PERFORM zenkai_private.award_xp(
                    u,(v_eveil->>'manga_eveil_discovery_xp')::integer
                );
            END IF;

            IF (v_apotheose->>'manga_apotheose_discovery_xp')::integer>0
            THEN
                PERFORM zenkai_private.award_xp(
                    u,(v_apotheose->>'manga_apotheose_discovery_xp')::integer
                );
            END IF;

            IF (v_eternite->>'manga_eternite_discovery_xp')::integer>0
            THEN
                PERFORM zenkai_private.award_xp(
                    u,(v_eternite->>'manga_eternite_discovery_xp')::integer
                );
            END IF;

    RETURN v_result;
END;
$function$
;

REVOKE ALL ON FUNCTION zenkai_private.manga_awakening_core_v3(text, integer, uuid, text, boolean, boolean) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.open_boosters_manga_awakening_v3(_pack text, _count integer, _request_id uuid, _reward text DEFAULT NULL::text, _use_bonus boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    base jsonb;
    a jsonb;
    e jsonb;
    ap jsonb;
    et jsonb;
BEGIN
    IF u IS NULL OR _request_id IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    base := zenkai_private.manga_awakening_core_v3(
        _pack,
        _count,
        _request_id,
        _reward,
        _use_bonus,
        true
    );

    SELECT result INTO a
    FROM zenkai_private.manga_opening_receipts_v6
    WHERE user_id = u
      AND request_id = _request_id;

    SELECT result INTO e
    FROM zenkai_private.manga_eveil_opening_receipts_v1
    WHERE user_id = u
      AND request_id = _request_id;

    SELECT result INTO ap
    FROM zenkai_private.manga_apotheose_opening_receipts_v1
    WHERE user_id = u
      AND request_id = _request_id;

    SELECT result INTO et
    FROM zenkai_private.manga_eternite_opening_receipts_v1
    WHERE user_id = u
      AND request_id = _request_id;

    RETURN base
        || coalesce(
            a,
            '{"manga_cards":[],"manga_discovery_xp":0}'::jsonb
        )
        || coalesce(
            e,
            '{"manga_eveil_cards":[],"manga_eveil_discovery_xp":0}'::jsonb
        )
        || coalesce(
            ap,
            '{"manga_apotheose_cards":[],"manga_apotheose_discovery_xp":0}'::jsonb
        ) || coalesce(et,'{"manga_eternite_cards":[],"manga_eternite_discovery_xp":0}'::jsonb);
END;
$function$
;

REVOKE ALL ON FUNCTION public.open_boosters_manga_awakening_v3(text, integer, uuid, text, boolean) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.open_boosters_manga_awakening_v3(text, integer, uuid, text, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION zenkai_private.open_boosters_core(_pack text, _count integer, _request_id uuid, _reward text, _use_bonus boolean, _ghost_pack_supported boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    receipt zenkai_private.opening_receipts%ROWTYPE;
    v_payload jsonb;
    v_result jsonb;
    v_now timestamptz;
    v_divine text;
    v_guaranteed text;
    v_cost bigint := 0;
    v_available bigint;
    v_stock_used integer := 0;
    v_bonus_used integer := 0;
    v_pity integer;
    v_initial_pity integer;
    v_cards jsonb := '[]'::jsonb;
    v_discoveries jsonb := '{}'::jsonb;
    v_discovery_xp integer := 0;
    v_new_xp integer;
    v_rarity text;
    v_copy uuid;
    v_new_collection boolean;
    d record;
    v_forced_card text;
    v_drawn jsonb;
    v_target jsonb;
    v_ghost_cards text[] := ARRAY[]::text[];
    v_ghost_owned text[];
    v_ghost_drawn jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _request_id IS NULL
       OR _count IS NULL
       OR _count NOT IN (1,5,10)
       OR _use_bonus IS NULL
       OR _pack IS NULL
       OR _pack NOT IN (
           'shonen','seinen','shojo','sport',
           'protagoniste','antagoniste','zenkai','duo'
       ) THEN
        RAISE EXCEPTION 'Ouverture invalide'
            USING ERRCODE = '22023';
    END IF;

    IF _reward IS NOT NULL AND (
        _reward NOT IN (
            'classique','rare','epique','legendaire',
            'divin_1','divin_2','divin_3','divin_ultime'
        )
        OR _pack <> 'shonen'
        OR _use_bonus
    ) THEN
        RAISE EXCEPTION 'Recompense invalide'
            USING ERRCODE = '22023';
    END IF;

    IF _use_bonus AND _pack IN ('zenkai','duo') THEN
        RAISE EXCEPTION 'Pack incompatible avec le stock bonus'
            USING ERRCODE = '22023';
    END IF;

    -- Toutes les ouvertures du meme compte sont serialisees.
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    v_payload := jsonb_build_object(
        'pack', _pack,
        'count', _count,
        'reward', _reward,
        'use_bonus', _use_bonus
    );

    SELECT * INTO receipt
    FROM zenkai_private.opening_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM v_payload THEN
            RAISE EXCEPTION 'Identifiant de requete deja utilise'
                USING ERRCODE = '22023';
        END IF;


        IF NOT _ghost_pack_supported
           AND receipt.result->>'ghost_pack' = 'true'
        THEN
            RAISE EXCEPTION
                'Actualisez Zenkai pour reprendre cette ouverture Ghost Pack'
                USING ERRCODE = '55000';
        END IF;



        IF EXISTS (
            SELECT 1
            FROM zenkai_private.manga_apotheose_opening_receipts_v1 ap
            WHERE ap.user_id = u
              AND ap.request_id = _request_id
              AND jsonb_array_length(
                  ap.result->'manga_apotheose_cards'
              ) > 0
        ) THEN
            RAISE EXCEPTION
                'Actualisez Zenkai pour reprendre cette ouverture Apotheose'
                USING ERRCODE = '55000';
        END IF;

        IF EXISTS (SELECT 1 FROM zenkai_private.manga_eternite_opening_receipts_v1 r WHERE r.user_id=u AND r.request_id=_request_id AND jsonb_array_length(r.result->'manga_eternite_cards')>0) THEN RAISE EXCEPTION 'Actualisez Zenkai pour reprendre cette ouverture Eternite' USING ERRCODE='55000'; END IF;
        RETURN receipt.result;


    END IF;

    v_now := clock_timestamp();

    PERFORM zenkai_private.sync_daily(u, v_now);

    p := zenkai_private.refresh_booster_stock(u, v_now);

    -- Consommation des ressources decidee par le serveur.
    IF _reward IS NOT NULL THEN
        v_available := COALESCE(
            (p.reward_packs ->> _reward)::bigint, 0
        );

        IF v_available < _count THEN
            RAISE EXCEPTION 'Stock de recompenses insuffisant';
        END IF;

        p.reward_packs := jsonb_set(
            p.reward_packs,
            ARRAY[_reward],
            to_jsonb(v_available - _count),
            true
        );

        IF _reward IN ('rare','epique','legendaire') THEN
            v_guaranteed := _reward;
        ELSIF _reward IN (
            'divin_1','divin_2','divin_3','divin_ultime'
        ) THEN
            v_divine := _reward;
        END IF;

    ELSIF _pack IN ('zenkai','duo') THEN
        v_cost := _count * CASE _pack
            WHEN 'zenkai' THEN 500
            WHEN 'duo' THEN 250
        END;

        IF p.coins < v_cost THEN
            RAISE EXCEPTION 'Solde Zen insuffisant';
        END IF;

        p.coins := p.coins - v_cost;

    ELSIF _use_bonus THEN
        IF p.bonus_boosters < _count THEN
            RAISE EXCEPTION 'Stock bonus insuffisant';
        END IF;

        p.bonus_boosters := p.bonus_boosters - _count;
        v_bonus_used := _count;

    ELSE
        IF p.boosters_stored < _count THEN
            RAISE EXCEPTION 'Stock de boosters insuffisant';
        END IF;

        IF p.boosters_stored >= p.stock_capacity THEN
            p.stock_updated_at := v_now;
        END IF;

        p.boosters_stored := p.boosters_stored - _count;
        v_stock_used := _count;
    END IF;

    UPDATE public.profiles
    SET coins = p.coins,
        boosters_stored = p.boosters_stored,
        stock_updated_at = p.stock_updated_at,
        bonus_boosters = p.bonus_boosters,
        reward_packs = p.reward_packs
    WHERE id = u;

    SELECT counter INTO STRICT v_initial_pity
    FROM public.booster_pity
    WHERE user_id = u
    FOR UPDATE;

    v_pity := v_initial_pity;


    -- Tirage normal, conserve avant attribution.
    SELECT jsonb_agg(
        to_jsonb(drawn)
        ORDER BY drawn.booster_index, drawn.card_index
    )
    INTO v_drawn
    FROM zenkai_private.draw_pack_cards_with_secret(
        _pack, _count, v_initial_pity,
        v_divine, v_guaranteed,
        NULL::double precision[], _reward IS NULL
    ) drawn;

    IF u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '7377d547-8aee-48a4-89e5-5d151aec7277'::uuid, 'd182c852-fa56-479c-a86a-4ffe8173f43f'::uuid, '231b3219-683e-4a0a-b73f-382e1a0eac84'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid, 'b4cf10e4-4959-4f04-ba6f-1c2a49fd9a2a'::uuid)
       AND _pack = 'zenkai'
       AND _count = 10
       AND _reward IS NULL
       AND NOT _use_bonus THEN

        SELECT g.card_id INTO v_forced_card
        FROM zenkai_private.one_time_secret_guarantees g
        WHERE g.user_id = u
          AND (
              g.card_id IN ('luffy-secret', 'sukuna-secret', 'izuku-secret')
              OR (u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid) AND g.card_id = 'bakugo-secret') OR (u = '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid AND g.card_id = 'vegetto-secret') OR (u = 'b4cf10e4-4959-4f04-ba6f-1c2a49fd9a2a'::uuid AND g.card_id = 'levi-secret')
          )
          AND g.consumed_at IS NULL
          AND NOT EXISTS (
              SELECT 1 FROM public.user_cards uc
              WHERE uc.user_id = u
                AND uc.card_id = g.card_id
          )
        FOR UPDATE;

        IF v_forced_card IS NOT NULL THEN

            IF NOT EXISTS (
                SELECT 1 FROM public.cards c
                WHERE c.id = v_forced_card
                  AND c.active
                  AND c.rarity = 'secrete'
            ) THEN
                RAISE EXCEPTION 'Carte garantie indisponible';
            END IF;

            IF NOT EXISTS (
                SELECT 1
                FROM jsonb_array_elements(v_drawn) x
                WHERE x->>'card_id' = v_forced_card
            ) THEN

                SELECT x.item INTO v_target
                FROM jsonb_array_elements(v_drawn)
                    WITH ORDINALITY AS x(item, pos)
                JOIN public.cards c
                  ON c.id = x.item->>'card_id'
                WHERE c.rarity IN (
                    'commune', 'non_commune', 'rare'
                )
                  AND NOT c.is_custom_transcendance
                  AND NOT EXISTS (
                      SELECT 1
                      FROM jsonb_array_elements(v_drawn) y
                      JOIN public.cards sc
                        ON sc.id = y->>'card_id'
                      WHERE y->>'booster_index' =
                            x.item->>'booster_index'
                        AND sc.rarity = 'secrete'
                  )
                ORDER BY random()
                LIMIT 1;

                IF v_target IS NULL THEN
                    RAISE EXCEPTION 'Aucun emplacement eligible';
                END IF;

                SELECT jsonb_agg(
                    CASE
                        WHEN x.item = v_target THEN
                            x.item || jsonb_build_object(
                                'card_id', v_forced_card,
                                'custom_transcendance', false
                            )
                        ELSE x.item
                    END ORDER BY x.pos
                )
                INTO v_drawn
                FROM jsonb_array_elements(v_drawn)
                    WITH ORDINALITY AS x(item, pos);

            END IF;

            UPDATE zenkai_private.one_time_secret_guarantees
            SET consumed_at = clock_timestamp(),
                consumed_request_id = _request_id
            WHERE user_id = u
              AND consumed_at IS NULL;

        END IF;
    END IF;



        -- Garantie individuelle Duo Secrete.
        IF u IN (
            '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid,
            '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid
        )
           AND _pack = 'duo'
           AND _count = 10
           AND _reward IS NULL
           AND NOT _use_bonus
           AND NOT EXISTS (
               SELECT 1 FROM public.user_cards uc
               WHERE uc.user_id = u
               AND uc.card_id = 'izuku-katsuki-duo-secret'
           )
        THEN
            UPDATE zenkai_private.one_time_duo_secret_guarantees
            SET consumed_at = clock_timestamp(),
                consumed_request_id = _request_id
            WHERE user_id = u
              AND consumed_at IS NULL
              AND consumed_request_id IS NULL;

            IF FOUND THEN

                IF NOT EXISTS (
                    SELECT 1 FROM public.cards c
                    WHERE c.id = 'izuku-katsuki-duo-secret'
                      AND c.active
                      AND c.rarity = 'secrete'
                      AND NOT c.is_transcendance
                      AND NOT c.is_custom_transcendance
                ) THEN
                    RAISE EXCEPTION 'Duo Secrete indisponible';
                END IF;

                IF NOT EXISTS (
                    SELECT 1
                    FROM jsonb_array_elements(v_drawn) x
                    WHERE x->>'card_id' =
                        'izuku-katsuki-duo-secret'
                ) THEN

                    SELECT x.item INTO v_target
                    FROM jsonb_array_elements(v_drawn)
                        WITH ORDINALITY AS x(item, pos)
                    JOIN public.cards c
                        ON c.id = x.item->>'card_id'
                    WHERE c.rarity NOT IN (
                        'secrete','transcendance'
                    )
                    AND NOT c.is_transcendance
                    AND NOT c.is_custom_transcendance
                    ORDER BY
                        CASE WHEN c.rarity IN (
                            'commune','non_commune','rare'
                        ) THEN 0 ELSE 1 END,
                        random()
                    LIMIT 1;

                    IF v_target IS NULL THEN
                        RAISE EXCEPTION 'Aucun emplacement eligible';
                    END IF;

                    SELECT jsonb_agg(
                        CASE WHEN x.item = v_target THEN
                            x.item || jsonb_build_object(
                                'card_id',
                                'izuku-katsuki-duo-secret',
                                'custom_transcendance', false
                            )
                        ELSE x.item END
                        ORDER BY x.pos
                    )
                    INTO v_drawn
                    FROM jsonb_array_elements(v_drawn)
                        WITH ORDINALITY AS x(item, pos);

                END IF;
            END IF;
        END IF;


        -- Ghost Pack independant du tirage normal.
    IF _pack = 'zenkai'
       AND _count = 10
       AND _reward IS NULL
       AND NOT _use_bonus THEN

        IF (CASE WHEN _ghost_pack_supported THEN zenkai_private.ghost_pack_roll_for_request(u, _request_id) ELSE false END) THEN

            IF jsonb_array_length(v_drawn)
                IS DISTINCT FROM 50 THEN
                RAISE EXCEPTION 'Tirage normal incomplet';
            END IF;

            -- Secretes possedees ou deja obtenues
            -- dans les 50 cartes normales.
            SELECT ARRAY(
                SELECT c.id
                FROM public.cards c
                WHERE c.rarity = 'secrete'
                  AND (
                      EXISTS (
                          SELECT 1
                          FROM public.user_cards uc
                          WHERE uc.user_id = u
                            AND uc.card_id = c.id
                      )
                      OR EXISTS (
                          SELECT 1
                          FROM jsonb_array_elements(v_drawn) x
                          WHERE x->>'card_id' = c.id
                      )
                  )
            ) INTO v_ghost_owned;

            v_ghost_cards :=
                zenkai_private.draw_ghost_pack_cards(
                    v_ghost_owned
                );

            IF cardinality(v_ghost_cards)
                IS DISTINCT FROM 5 THEN
                RAISE EXCEPTION 'Ghost Pack incomplet';
            END IF;

            SELECT jsonb_agg(
                jsonb_build_object(
                    'booster_index', 11,
                    'card_index', x.pos,
                    'card_id', x.id,
                    'custom_transcendance',
                        c.is_custom_transcendance,
                    'pity_after', NULL::integer
                )
                ORDER BY x.pos
            )
            INTO v_ghost_drawn
            FROM unnest(v_ghost_cards)
                WITH ORDINALITY AS x(id, pos)
            JOIN public.cards c
              ON c.id = x.id;

            IF jsonb_array_length(v_ghost_drawn)
                IS DISTINCT FROM 5 THEN
                RAISE EXCEPTION 'Cartes Ghost Pack invalides';
            END IF;

            v_drawn := v_drawn || v_ghost_drawn;
        END IF;
    END IF;

    FOR d IN
        SELECT drawn.*, c.rarity, c.is_transcendance
        FROM jsonb_to_recordset(v_drawn) AS drawn(
            booster_index integer,
            card_index integer,
            card_id text,
            custom_transcendance boolean,
            pity_after integer
        )
        JOIN public.cards c ON c.id = drawn.card_id
        ORDER BY drawn.booster_index, drawn.card_index

    LOOP
        SELECT NOT EXISTS (
            SELECT 1 FROM public.user_cards uc
            WHERE uc.user_id = u
              AND uc.card_id = d.card_id
        ) INTO v_new_collection;

        INSERT INTO public.user_cards
            (user_id, card_id, obtained_at)
        VALUES (u, d.card_id, v_now)
        RETURNING id INTO v_copy;

        v_new_xp := zenkai_private.record_discovery(
            u, d.card_id
        );

        IF v_new_xp > 0 THEN
            v_discovery_xp := v_discovery_xp + v_new_xp;

            v_rarity := CASE
                WHEN d.custom_transcendance
                  OR d.is_transcendance
                THEN 'transcendance'
                ELSE d.rarity::text
            END;

            v_discoveries := jsonb_set(
                v_discoveries,
                ARRAY[v_rarity],
                to_jsonb(
                    COALESCE(
                        (v_discoveries ->> v_rarity)::integer,
                        0
                    ) + 1
                ),
                true
            );
        END IF;

        v_cards := v_cards || jsonb_build_array(
            jsonb_build_object(
                'user_card_id', v_copy,
                'card_id', d.card_id,
                'booster_index', d.booster_index,
                'card_index', d.card_index,
                'custom_transcendance', d.custom_transcendance,
                'new_discovery', v_new_xp > 0,
                'new_to_collection', v_new_collection
            )
        );

        IF d.pity_after IS NOT NULL THEN
            v_pity := d.pity_after;
        END IF;
    END LOOP;

    IF jsonb_array_length(v_cards)
        <> _count * 5 + cardinality(v_ghost_cards) THEN
        RAISE EXCEPTION 'Tirage incomplet';
    END IF;

    UPDATE public.booster_pity
    SET counter = v_pity
    WHERE user_id = u;

    PERFORM zenkai_private.award_xp(
        u, _count * 50 + v_discovery_xp
    );

    UPDATE public.profiles
    SET last_booster_at = v_now,
        mission_opened = mission_opened + _count,
        mission_cards = mission_cards + _count * 5
            + cardinality(v_ghost_cards),
        mission_zenkai_opened = mission_zenkai_opened
            + CASE WHEN _pack = 'zenkai' THEN _count ELSE 0 END,
        boosters_opened_total = boosters_opened_total + _count
    WHERE id = u;

    v_result := jsonb_build_object(
        'request_id', _request_id,
        'pack', _pack,
        'opened', _count,
        'cards', v_cards,
        'zen_cost', v_cost,
        'stock_used', v_stock_used,
        'bonus_used', v_bonus_used,
        'consumed_reward', _reward,
        'pity_after', v_pity,
        'booster_xp', _count * 50,
        'discovery_xp', v_discovery_xp,
        'discoveries', v_discoveries
    );

    IF cardinality(v_ghost_cards) = 5 THEN
        v_result := v_result || jsonb_build_object(
            'ghost_pack', true
        );
    END IF;

    INSERT INTO zenkai_private.opening_receipts
        (user_id, request_id, payload, result)
    VALUES (u, _request_id, v_payload, v_result);

    RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION zenkai_private.manga_slots_core_v1(_pack text, _count integer, _request_id uuid, _reward text, _use_bonus boolean, _ghost_pack_supported boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    receipt zenkai_private.opening_receipts%ROWTYPE;
    v_payload jsonb;
    v_result jsonb;
    v_now timestamptz;
    v_divine text;
    v_guaranteed text;
    v_cost bigint := 0;
    v_available bigint;
    v_stock_used integer := 0;
    v_bonus_used integer := 0;
    v_pity integer;
    v_initial_pity integer;
    v_cards jsonb := '[]'::jsonb;
    v_discoveries jsonb := '{}'::jsonb;
    v_discovery_xp integer := 0;
    v_new_xp integer;
    v_rarity text;
    v_copy uuid;
    v_new_collection boolean;
    d record;
    v_forced_card text;
    v_drawn jsonb;
    v_target jsonb;
    v_ghost_cards text[] := ARRAY[]::text[];
    v_ghost_owned text[];
    v_ghost_drawn jsonb;
    v_asc jsonb; v_eveil jsonb; v_eveil_cards jsonb:='[]'::jsonb;
    v_manga_boosters integer[]; v_allowed integer[]; v_manga_count integer;
    v_rk integer; v_eveil_enabled boolean; v_rolls double precision[]; v_picks double precision[];
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _request_id IS NULL
       OR _count IS NULL
       OR _count NOT IN (1,5,10)
       OR _use_bonus IS NULL
       OR _pack IS NULL
       OR _pack NOT IN (
           'shonen','seinen','shojo','sport',
           'protagoniste','antagoniste','zenkai','duo'
       ) THEN
        RAISE EXCEPTION 'Ouverture invalide'
            USING ERRCODE = '22023';
    END IF;

    IF _reward IS NOT NULL AND (
        _reward NOT IN (
            'classique','rare','epique','legendaire',
            'divin_1','divin_2','divin_3','divin_ultime'
        )
        OR _pack <> 'shonen'
        OR _use_bonus
    ) THEN
        RAISE EXCEPTION 'Recompense invalide'
            USING ERRCODE = '22023';
    END IF;

    IF _use_bonus AND _pack IN ('zenkai','duo') THEN
        RAISE EXCEPTION 'Pack incompatible avec le stock bonus'
            USING ERRCODE = '22023';
    END IF;

    -- Toutes les ouvertures du meme compte sont serialisees.
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    v_payload := jsonb_build_object(
        'pack', _pack,
        'count', _count,
        'reward', _reward,
        'use_bonus', _use_bonus
    );

    SELECT * INTO receipt
    FROM zenkai_private.opening_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM v_payload THEN
            RAISE EXCEPTION 'Identifiant de requete deja utilise'
                USING ERRCODE = '22023';
        END IF;


        IF NOT _ghost_pack_supported
           AND receipt.result->>'ghost_pack' = 'true'
        THEN
            RAISE EXCEPTION
                'Actualisez Zenkai pour reprendre cette ouverture Ghost Pack'
                USING ERRCODE = '55000';
        END IF;



        IF EXISTS (
            SELECT 1
            FROM zenkai_private.manga_apotheose_opening_receipts_v1 ap
            WHERE ap.user_id = u
              AND ap.request_id = _request_id
              AND jsonb_array_length(
                  ap.result->'manga_apotheose_cards'
              ) > 0
        ) THEN
            RAISE EXCEPTION
                'Actualisez Zenkai pour reprendre cette ouverture Apotheose'
                USING ERRCODE = '55000';
        END IF;

        IF EXISTS (SELECT 1 FROM zenkai_private.manga_eternite_opening_receipts_v1 r WHERE r.user_id=u AND r.request_id=_request_id AND jsonb_array_length(r.result->'manga_eternite_cards')>0) THEN RAISE EXCEPTION 'Actualisez Zenkai pour reprendre cette ouverture Eternite' USING ERRCODE='55000'; END IF;
        RETURN receipt.result;


    END IF;

    v_now := clock_timestamp();

    PERFORM zenkai_private.sync_daily(u, v_now);

    p := zenkai_private.refresh_booster_stock(u, v_now);

    -- Consommation des ressources decidee par le serveur.
    IF _reward IS NOT NULL THEN
        v_available := COALESCE(
            (p.reward_packs ->> _reward)::bigint, 0
        );

        IF v_available < _count THEN
            RAISE EXCEPTION 'Stock de recompenses insuffisant';
        END IF;

        p.reward_packs := jsonb_set(
            p.reward_packs,
            ARRAY[_reward],
            to_jsonb(v_available - _count),
            true
        );

        IF _reward IN ('rare','epique','legendaire') THEN
            v_guaranteed := _reward;
        ELSIF _reward IN (
            'divin_1','divin_2','divin_3','divin_ultime'
        ) THEN
            v_divine := _reward;
        END IF;

    ELSIF _pack IN ('zenkai','duo') THEN
        v_cost := _count * CASE _pack
            WHEN 'zenkai' THEN 500
            WHEN 'duo' THEN 250
        END;

        IF p.coins < v_cost THEN
            RAISE EXCEPTION 'Solde Zen insuffisant';
        END IF;

        p.coins := p.coins - v_cost;

    ELSIF _use_bonus THEN
        IF p.bonus_boosters < _count THEN
            RAISE EXCEPTION 'Stock bonus insuffisant';
        END IF;

        p.bonus_boosters := p.bonus_boosters - _count;
        v_bonus_used := _count;

    ELSE
        IF p.boosters_stored < _count THEN
            RAISE EXCEPTION 'Stock de boosters insuffisant';
        END IF;

        IF p.boosters_stored >= p.stock_capacity THEN
            p.stock_updated_at := v_now;
        END IF;

        p.boosters_stored := p.boosters_stored - _count;
        v_stock_used := _count;
    END IF;

    UPDATE public.profiles
    SET coins = p.coins,
        boosters_stored = p.boosters_stored,
        stock_updated_at = p.stock_updated_at,
        bonus_boosters = p.bonus_boosters,
        reward_packs = p.reward_packs
    WHERE id = u;

    SELECT counter INTO STRICT v_initial_pity
    FROM public.booster_pity
    WHERE user_id = u
    FOR UPDATE;

    v_pity := v_initial_pity;


    -- Tirage normal, conserve avant attribution.
    SELECT jsonb_agg(
        to_jsonb(drawn)
        ORDER BY drawn.booster_index, drawn.card_index
    )
    INTO v_drawn
    FROM zenkai_private.draw_pack_cards_with_secret(
        _pack, _count, v_initial_pity,
        v_divine, v_guaranteed,
        NULL::double precision[], _reward IS NULL
    ) drawn;

    IF u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '7377d547-8aee-48a4-89e5-5d151aec7277'::uuid, 'd182c852-fa56-479c-a86a-4ffe8173f43f'::uuid, '231b3219-683e-4a0a-b73f-382e1a0eac84'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid, 'b4cf10e4-4959-4f04-ba6f-1c2a49fd9a2a'::uuid)
       AND _pack = 'zenkai'
       AND _count = 10
       AND _reward IS NULL
       AND NOT _use_bonus THEN

        SELECT g.card_id INTO v_forced_card
        FROM zenkai_private.one_time_secret_guarantees g
        WHERE g.user_id = u
          AND (
              g.card_id IN ('luffy-secret', 'sukuna-secret', 'izuku-secret')
              OR (u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid) AND g.card_id = 'bakugo-secret') OR (u = '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid AND g.card_id = 'vegetto-secret') OR (u = 'b4cf10e4-4959-4f04-ba6f-1c2a49fd9a2a'::uuid AND g.card_id = 'levi-secret')
          )
          AND g.consumed_at IS NULL
          AND NOT EXISTS (
              SELECT 1 FROM public.user_cards uc
              WHERE uc.user_id = u
                AND uc.card_id = g.card_id
          )
        FOR UPDATE;

        IF v_forced_card IS NOT NULL THEN

            IF NOT EXISTS (
                SELECT 1 FROM public.cards c
                WHERE c.id = v_forced_card
                  AND c.active
                  AND c.rarity = 'secrete'
            ) THEN
                RAISE EXCEPTION 'Carte garantie indisponible';
            END IF;

            IF NOT EXISTS (
                SELECT 1
                FROM jsonb_array_elements(v_drawn) x
                WHERE x->>'card_id' = v_forced_card
            ) THEN

                SELECT x.item INTO v_target
                FROM jsonb_array_elements(v_drawn)
                    WITH ORDINALITY AS x(item, pos)
                JOIN public.cards c
                  ON c.id = x.item->>'card_id'
                WHERE c.rarity IN (
                    'commune', 'non_commune', 'rare'
                )
                  AND NOT c.is_custom_transcendance
                  AND NOT EXISTS (
                      SELECT 1
                      FROM jsonb_array_elements(v_drawn) y
                      JOIN public.cards sc
                        ON sc.id = y->>'card_id'
                      WHERE y->>'booster_index' =
                            x.item->>'booster_index'
                        AND sc.rarity = 'secrete'
                  )
                ORDER BY random()
                LIMIT 1;

                IF v_target IS NULL THEN
                    RAISE EXCEPTION 'Aucun emplacement eligible';
                END IF;

                SELECT jsonb_agg(
                    CASE
                        WHEN x.item = v_target THEN
                            x.item || jsonb_build_object(
                                'card_id', v_forced_card,
                                'custom_transcendance', false
                            )
                        ELSE x.item
                    END ORDER BY x.pos
                )
                INTO v_drawn
                FROM jsonb_array_elements(v_drawn)
                    WITH ORDINALITY AS x(item, pos);

            END IF;

            UPDATE zenkai_private.one_time_secret_guarantees
            SET consumed_at = clock_timestamp(),
                consumed_request_id = _request_id
            WHERE user_id = u
              AND consumed_at IS NULL;

        END IF;
    END IF;



        -- Garantie individuelle Duo Secrete.
        IF u IN (
            '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid,
            '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid
        )
           AND _pack = 'duo'
           AND _count = 10
           AND _reward IS NULL
           AND NOT _use_bonus
           AND NOT EXISTS (
               SELECT 1 FROM public.user_cards uc
               WHERE uc.user_id = u
               AND uc.card_id = 'izuku-katsuki-duo-secret'
           )
        THEN
            UPDATE zenkai_private.one_time_duo_secret_guarantees
            SET consumed_at = clock_timestamp(),
                consumed_request_id = _request_id
            WHERE user_id = u
              AND consumed_at IS NULL
              AND consumed_request_id IS NULL;

            IF FOUND THEN

                IF NOT EXISTS (
                    SELECT 1 FROM public.cards c
                    WHERE c.id = 'izuku-katsuki-duo-secret'
                      AND c.active
                      AND c.rarity = 'secrete'
                      AND NOT c.is_transcendance
                      AND NOT c.is_custom_transcendance
                ) THEN
                    RAISE EXCEPTION 'Duo Secrete indisponible';
                END IF;

                IF NOT EXISTS (
                    SELECT 1
                    FROM jsonb_array_elements(v_drawn) x
                    WHERE x->>'card_id' =
                        'izuku-katsuki-duo-secret'
                ) THEN

                    SELECT x.item INTO v_target
                    FROM jsonb_array_elements(v_drawn)
                        WITH ORDINALITY AS x(item, pos)
                    JOIN public.cards c
                        ON c.id = x.item->>'card_id'
                    WHERE c.rarity NOT IN (
                        'secrete','transcendance'
                    )
                    AND NOT c.is_transcendance
                    AND NOT c.is_custom_transcendance
                    ORDER BY
                        CASE WHEN c.rarity IN (
                            'commune','non_commune','rare'
                        ) THEN 0 ELSE 1 END,
                        random()
                    LIMIT 1;

                    IF v_target IS NULL THEN
                        RAISE EXCEPTION 'Aucun emplacement eligible';
                    END IF;

                    SELECT jsonb_agg(
                        CASE WHEN x.item = v_target THEN
                            x.item || jsonb_build_object(
                                'card_id',
                                'izuku-katsuki-duo-secret',
                                'custom_transcendance', false
                            )
                        ELSE x.item END
                        ORDER BY x.pos
                    )
                    INTO v_drawn
                    FROM jsonb_array_elements(v_drawn)
                        WITH ORDINALITY AS x(item, pos);

                END IF;
            END IF;
        END IF;


        -- Ghost Pack independant du tirage normal.
    IF _pack = 'zenkai'
       AND _count = 10
       AND _reward IS NULL
       AND NOT _use_bonus THEN

        IF (CASE WHEN _ghost_pack_supported THEN zenkai_private.ghost_pack_roll_for_request(u, _request_id) ELSE false END) THEN

            IF jsonb_array_length(v_drawn)
                IS DISTINCT FROM 50 THEN
                RAISE EXCEPTION 'Tirage normal incomplet';
            END IF;

            -- Secretes possedees ou deja obtenues
            -- dans les 50 cartes normales.
            SELECT ARRAY(
                SELECT c.id
                FROM public.cards c
                WHERE c.rarity = 'secrete'
                  AND (
                      EXISTS (
                          SELECT 1
                          FROM public.user_cards uc
                          WHERE uc.user_id = u
                            AND uc.card_id = c.id
                      )
                      OR EXISTS (
                          SELECT 1
                          FROM jsonb_array_elements(v_drawn) x
                          WHERE x->>'card_id' = c.id
                      )
                  )
            ) INTO v_ghost_owned;

            v_ghost_cards :=
                zenkai_private.draw_ghost_pack_cards(
                    v_ghost_owned
                );

            IF cardinality(v_ghost_cards)
                IS DISTINCT FROM 5 THEN
                RAISE EXCEPTION 'Ghost Pack incomplet';
            END IF;

            SELECT jsonb_agg(
                jsonb_build_object(
                    'booster_index', 11,
                    'card_index', x.pos,
                    'card_id', x.id,
                    'custom_transcendance',
                        c.is_custom_transcendance,
                    'pity_after', NULL::integer
                )
                ORDER BY x.pos
            )
            INTO v_ghost_drawn
            FROM unnest(v_ghost_cards)
                WITH ORDINALITY AS x(id, pos)
            JOIN public.cards c
              ON c.id = x.id;

            IF jsonb_array_length(v_ghost_drawn)
                IS DISTINCT FROM 5 THEN
                RAISE EXCEPTION 'Cartes Ghost Pack invalides';
            END IF;

            v_drawn := v_drawn || v_ghost_drawn;
        END IF;
    END IF;

    -- Conserver le pity final du tirage COMPLET avant tout retrait de slot.
    SELECT (x.item->>'pity_after')::integer INTO STRICT v_pity
    FROM jsonb_array_elements(v_drawn) x(item)
    WHERE (x.item->>'booster_index')::integer=_count AND (x.item->>'card_index')::integer=5;
    IF v_pity IS NULL THEN RAISE EXCEPTION 'Pity final absent'; END IF;
    v_asc:=zenkai_private.manga_slots_asc_v1(_request_id,v_drawn,v_payload,now());
    -- Ascension occupe son emplacement avant Eveil; une place par issue.
    v_allowed:=ARRAY(
      SELECT c.booster_index FROM zenkai_private.manga_slots_candidates_v1(v_drawn,_count) c
      GROUP BY c.booster_index HAVING count(*)>(SELECT count(*) FROM jsonb_array_elements(v_asc->'manga_cards') a WHERE (a->>'booster_index')::integer=c.booster_index)
      ORDER BY c.booster_index
    );
    SELECT coalesce((SELECT rang FROM zenkai_private.renaissance_progression WHERE user_id=u),0) INTO v_rk;
    SELECT enabled INTO STRICT v_eveil_enabled FROM zenkai_private.manga_eveil_config_v1 WHERE singleton;
    IF v_eveil_enabled AND cardinality(v_allowed)>0 AND zenkai_private.manga_eveil_chance_v1(v_rk,_pack,_reward,_use_bonus)>0 THEN
      SELECT array_agg(random() ORDER BY i) INTO v_rolls FROM generate_series(1,_count) i;
      SELECT array_agg(random() ORDER BY i) INTO v_picks FROM generate_series(1,_count) i;
      v_eveil_cards:=zenkai_private.manga_slots_eveil_draw_v1(u,_request_id,v_rk,_pack,_reward,_use_bonus,_count,v_rolls,v_picks,v_allowed);
    END IF;
    v_eveil:=jsonb_build_object('manga_eveil_cards',v_eveil_cards,'manga_eveil_discovery_xp',15000*jsonb_array_length(v_eveil_cards));
    INSERT INTO zenkai_private.manga_eveil_opening_receipts_v1(user_id,request_id,result) VALUES(u,_request_id,v_eveil);
    v_manga_boosters:=ARRAY(SELECT (x->>'booster_index')::integer FROM jsonb_array_elements((v_asc->'manga_cards')||v_eveil_cards) x);
    v_manga_count:=cardinality(v_manga_boosters);
    IF v_manga_count>0 THEN
      v_drawn:=zenkai_private.manga_slots_filter_v1(v_drawn,_count,cardinality(v_ghost_cards)=5,v_manga_boosters);
    END IF;

    FOR d IN
        SELECT drawn.*, c.rarity, c.is_transcendance
        FROM jsonb_to_recordset(v_drawn) AS drawn(
            booster_index integer,
            card_index integer,
            card_id text,
            custom_transcendance boolean,
            pity_after integer
        )
        JOIN public.cards c ON c.id = drawn.card_id
        ORDER BY drawn.booster_index, drawn.card_index

    LOOP
        SELECT NOT EXISTS (
            SELECT 1 FROM public.user_cards uc
            WHERE uc.user_id = u
              AND uc.card_id = d.card_id
        ) INTO v_new_collection;

        INSERT INTO public.user_cards
            (user_id, card_id, obtained_at)
        VALUES (u, d.card_id, v_now)
        RETURNING id INTO v_copy;

        v_new_xp := zenkai_private.record_discovery(
            u, d.card_id
        );

        IF v_new_xp > 0 THEN
            v_discovery_xp := v_discovery_xp + v_new_xp;

            v_rarity := CASE
                WHEN d.custom_transcendance
                  OR d.is_transcendance
                THEN 'transcendance'
                ELSE d.rarity::text
            END;

            v_discoveries := jsonb_set(
                v_discoveries,
                ARRAY[v_rarity],
                to_jsonb(
                    COALESCE(
                        (v_discoveries ->> v_rarity)::integer,
                        0
                    ) + 1
                ),
                true
            );
        END IF;

        v_cards := v_cards || jsonb_build_array(
            jsonb_build_object(
                'user_card_id', v_copy,
                'card_id', d.card_id,
                'booster_index', d.booster_index,
                'card_index', d.card_index,
                'custom_transcendance', d.custom_transcendance,
                'new_discovery', v_new_xp > 0,
                'new_to_collection', v_new_collection
            )
        );

        -- Pity final deja conserve avant filtrage.
    END LOOP;

    IF jsonb_array_length(v_cards)
        <> _count * 5 + cardinality(v_ghost_cards) - v_manga_count THEN
        RAISE EXCEPTION 'Tirage incomplet';
    END IF;

    UPDATE public.booster_pity
    SET counter = v_pity
    WHERE user_id = u;

    PERFORM zenkai_private.award_xp(
        u, _count * 50 + v_discovery_xp
    );

    UPDATE public.profiles
    SET last_booster_at = v_now,
        mission_opened = mission_opened + _count,
        mission_cards = mission_cards + _count * 5
            + cardinality(v_ghost_cards),
        mission_zenkai_opened = mission_zenkai_opened
            + CASE WHEN _pack = 'zenkai' THEN _count ELSE 0 END,
        boosters_opened_total = boosters_opened_total + _count
    WHERE id = u;

    v_result := jsonb_build_object(
        'manga_in_slots_v1', true,
        'request_id', _request_id,
        'pack', _pack,
        'opened', _count,
        'cards', v_cards,
        'zen_cost', v_cost,
        'stock_used', v_stock_used,
        'bonus_used', v_bonus_used,
        'consumed_reward', _reward,
        'pity_after', v_pity,
        'booster_xp', _count * 50,
        'discovery_xp', v_discovery_xp,
        'discoveries', v_discoveries
    );

    IF cardinality(v_ghost_cards) = 5 THEN
        v_result := v_result || jsonb_build_object(
            'ghost_pack', true
        );
    END IF;

    INSERT INTO zenkai_private.opening_receipts
        (user_id, request_id, payload, result)
    VALUES (u, _request_id, v_payload, v_result);

    -- Meme ordre XP historique : classiques, trigger de missions, Ascension, Eveil.
    IF (v_asc->>'manga_discovery_xp')::integer>0 THEN PERFORM zenkai_private.award_xp(u,(v_asc->>'manga_discovery_xp')::integer); END IF;
    IF (v_eveil->>'manga_eveil_discovery_xp')::integer>0 THEN PERFORM zenkai_private.award_xp(u,(v_eveil->>'manga_eveil_discovery_xp')::integer); END IF;
    RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION zenkai_private.manga_awakening_core_v1(_pack text, _count integer, _request_id uuid, _reward text, _use_bonus boolean, _ghost_pack_supported boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    receipt zenkai_private.opening_receipts%ROWTYPE;
    v_payload jsonb;
    v_result jsonb;
    v_now timestamptz;
    v_divine text;
    v_guaranteed text;
    v_cost bigint := 0;
    v_available bigint;
    v_stock_used integer := 0;
    v_bonus_used integer := 0;
    v_pity integer;
    v_initial_pity integer;
    v_cards jsonb := '[]'::jsonb;
    v_discoveries jsonb := '{}'::jsonb;
    v_discovery_xp integer := 0;
    v_new_xp integer;
    v_rarity text;
    v_copy uuid;
    v_new_collection boolean;
    d record;
    v_forced_card text;
    v_drawn jsonb;
    v_target jsonb;
    v_ghost_cards text[] := ARRAY[]::text[];
    v_ghost_owned text[];
    v_ghost_drawn jsonb;
    v_asc jsonb; v_eveil jsonb; v_eveil_cards jsonb:='[]'::jsonb;
    v_manga_boosters integer[]; v_allowed integer[]; v_manga_count integer;
    v_rk integer; v_eveil_enabled boolean; v_rolls double precision[]; v_picks double precision[];
    v_aw_rolls double precision[]; v_aw jsonb; v_aw_events jsonb:='[]';
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _request_id IS NULL
       OR _count IS NULL
       OR _count NOT IN (1,5,10)
       OR _use_bonus IS NULL
       OR _pack IS NULL
       OR _pack NOT IN (
           'shonen','seinen','shojo','sport',
           'protagoniste','antagoniste','zenkai','duo'
       ) THEN
        RAISE EXCEPTION 'Ouverture invalide'
            USING ERRCODE = '22023';
    END IF;

    IF _reward IS NOT NULL AND (
        _reward NOT IN (
            'classique','rare','epique','legendaire',
            'divin_1','divin_2','divin_3','divin_ultime'
        )
        OR _pack <> 'shonen'
        OR _use_bonus
    ) THEN
        RAISE EXCEPTION 'Recompense invalide'
            USING ERRCODE = '22023';
    END IF;

    IF _use_bonus AND _pack IN ('zenkai','duo') THEN
        RAISE EXCEPTION 'Pack incompatible avec le stock bonus'
            USING ERRCODE = '22023';
    END IF;

    -- Toutes les ouvertures du meme compte sont serialisees.
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    v_payload := jsonb_build_object(
        'pack', _pack,
        'count', _count,
        'reward', _reward,
        'use_bonus', _use_bonus
    );

    SELECT * INTO receipt
    FROM zenkai_private.opening_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM v_payload THEN
            RAISE EXCEPTION 'Identifiant de requete deja utilise'
                USING ERRCODE = '22023';
        END IF;


        IF NOT _ghost_pack_supported
           AND receipt.result->>'ghost_pack' = 'true'
        THEN
            RAISE EXCEPTION
                'Actualisez Zenkai pour reprendre cette ouverture Ghost Pack'
                USING ERRCODE = '55000';
        END IF;



        IF EXISTS (
            SELECT 1
            FROM zenkai_private.manga_apotheose_opening_receipts_v1 ap
            WHERE ap.user_id = u
              AND ap.request_id = _request_id
              AND jsonb_array_length(
                  ap.result->'manga_apotheose_cards'
              ) > 0
        ) THEN
            RAISE EXCEPTION
                'Actualisez Zenkai pour reprendre cette ouverture Apotheose'
                USING ERRCODE = '55000';
        END IF;

        IF EXISTS (SELECT 1 FROM zenkai_private.manga_eternite_opening_receipts_v1 r WHERE r.user_id=u AND r.request_id=_request_id AND jsonb_array_length(r.result->'manga_eternite_cards')>0) THEN RAISE EXCEPTION 'Actualisez Zenkai pour reprendre cette ouverture Eternite' USING ERRCODE='55000'; END IF;
        RETURN receipt.result;


    END IF;

    v_now := clock_timestamp();

    PERFORM zenkai_private.sync_daily(u, v_now);

    p := zenkai_private.refresh_booster_stock(u, v_now);

    -- Consommation des ressources decidee par le serveur.
    IF _reward IS NOT NULL THEN
        v_available := COALESCE(
            (p.reward_packs ->> _reward)::bigint, 0
        );

        IF v_available < _count THEN
            RAISE EXCEPTION 'Stock de recompenses insuffisant';
        END IF;

        p.reward_packs := jsonb_set(
            p.reward_packs,
            ARRAY[_reward],
            to_jsonb(v_available - _count),
            true
        );

        IF _reward IN ('rare','epique','legendaire') THEN
            v_guaranteed := _reward;
        ELSIF _reward IN (
            'divin_1','divin_2','divin_3','divin_ultime'
        ) THEN
            v_divine := _reward;
        END IF;

    ELSIF _pack IN ('zenkai','duo') THEN
        v_cost := _count * CASE _pack
            WHEN 'zenkai' THEN 500
            WHEN 'duo' THEN 250
        END;

        IF p.coins < v_cost THEN
            RAISE EXCEPTION 'Solde Zen insuffisant';
        END IF;

        p.coins := p.coins - v_cost;

    ELSIF _use_bonus THEN
        IF p.bonus_boosters < _count THEN
            RAISE EXCEPTION 'Stock bonus insuffisant';
        END IF;

        p.bonus_boosters := p.bonus_boosters - _count;
        v_bonus_used := _count;

    ELSE
        IF p.boosters_stored < _count THEN
            RAISE EXCEPTION 'Stock de boosters insuffisant';
        END IF;

        IF p.boosters_stored >= p.stock_capacity THEN
            p.stock_updated_at := v_now;
        END IF;

        p.boosters_stored := p.boosters_stored - _count;
        v_stock_used := _count;
    END IF;

    UPDATE public.profiles
    SET coins = p.coins,
        boosters_stored = p.boosters_stored,
        stock_updated_at = p.stock_updated_at,
        bonus_boosters = p.bonus_boosters,
        reward_packs = p.reward_packs
    WHERE id = u;

    SELECT counter INTO STRICT v_initial_pity
    FROM public.booster_pity
    WHERE user_id = u
    FOR UPDATE;

    v_pity := v_initial_pity;


    -- Tirage normal, conserve avant attribution.
    SELECT jsonb_agg(
        to_jsonb(drawn)
        ORDER BY drawn.booster_index, drawn.card_index
    )
    INTO v_drawn
    FROM zenkai_private.draw_pack_cards_with_secret(
        _pack, _count, v_initial_pity,
        v_divine, v_guaranteed,
        NULL::double precision[], _reward IS NULL
    ) drawn;

    IF u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '7377d547-8aee-48a4-89e5-5d151aec7277'::uuid, 'd182c852-fa56-479c-a86a-4ffe8173f43f'::uuid, '231b3219-683e-4a0a-b73f-382e1a0eac84'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid, 'b4cf10e4-4959-4f04-ba6f-1c2a49fd9a2a'::uuid)
       AND _pack = 'zenkai'
       AND _count = 10
       AND _reward IS NULL
       AND NOT _use_bonus THEN

        SELECT g.card_id INTO v_forced_card
        FROM zenkai_private.one_time_secret_guarantees g
        WHERE g.user_id = u
          AND (
              g.card_id IN ('luffy-secret', 'sukuna-secret', 'izuku-secret')
              OR (u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid) AND g.card_id = 'bakugo-secret') OR (u = '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid AND g.card_id = 'vegetto-secret') OR (u = 'b4cf10e4-4959-4f04-ba6f-1c2a49fd9a2a'::uuid AND g.card_id = 'levi-secret')
          )
          AND g.consumed_at IS NULL
          AND NOT EXISTS (
              SELECT 1 FROM public.user_cards uc
              WHERE uc.user_id = u
                AND uc.card_id = g.card_id
          )
        FOR UPDATE;

        IF v_forced_card IS NOT NULL THEN

            IF NOT EXISTS (
                SELECT 1 FROM public.cards c
                WHERE c.id = v_forced_card
                  AND c.active
                  AND c.rarity = 'secrete'
            ) THEN
                RAISE EXCEPTION 'Carte garantie indisponible';
            END IF;

            IF NOT EXISTS (
                SELECT 1
                FROM jsonb_array_elements(v_drawn) x
                WHERE x->>'card_id' = v_forced_card
            ) THEN

                SELECT x.item INTO v_target
                FROM jsonb_array_elements(v_drawn)
                    WITH ORDINALITY AS x(item, pos)
                JOIN public.cards c
                  ON c.id = x.item->>'card_id'
                WHERE c.rarity IN (
                    'commune', 'non_commune', 'rare'
                )
                  AND NOT c.is_custom_transcendance
                  AND NOT EXISTS (
                      SELECT 1
                      FROM jsonb_array_elements(v_drawn) y
                      JOIN public.cards sc
                        ON sc.id = y->>'card_id'
                      WHERE y->>'booster_index' =
                            x.item->>'booster_index'
                        AND sc.rarity = 'secrete'
                  )
                ORDER BY random()
                LIMIT 1;

                IF v_target IS NULL THEN
                    RAISE EXCEPTION 'Aucun emplacement eligible';
                END IF;

                SELECT jsonb_agg(
                    CASE
                        WHEN x.item = v_target THEN
                            x.item || jsonb_build_object(
                                'card_id', v_forced_card,
                                'custom_transcendance', false
                            )
                        ELSE x.item
                    END ORDER BY x.pos
                )
                INTO v_drawn
                FROM jsonb_array_elements(v_drawn)
                    WITH ORDINALITY AS x(item, pos);

            END IF;

            UPDATE zenkai_private.one_time_secret_guarantees
            SET consumed_at = clock_timestamp(),
                consumed_request_id = _request_id
            WHERE user_id = u
              AND consumed_at IS NULL;

        END IF;
    END IF;



        -- Garantie individuelle Duo Secrete.
        IF u IN (
            '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid,
            '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid
        )
           AND _pack = 'duo'
           AND _count = 10
           AND _reward IS NULL
           AND NOT _use_bonus
           AND NOT EXISTS (
               SELECT 1 FROM public.user_cards uc
               WHERE uc.user_id = u
               AND uc.card_id = 'izuku-katsuki-duo-secret'
           )
        THEN
            UPDATE zenkai_private.one_time_duo_secret_guarantees
            SET consumed_at = clock_timestamp(),
                consumed_request_id = _request_id
            WHERE user_id = u
              AND consumed_at IS NULL
              AND consumed_request_id IS NULL;

            IF FOUND THEN

                IF NOT EXISTS (
                    SELECT 1 FROM public.cards c
                    WHERE c.id = 'izuku-katsuki-duo-secret'
                      AND c.active
                      AND c.rarity = 'secrete'
                      AND NOT c.is_transcendance
                      AND NOT c.is_custom_transcendance
                ) THEN
                    RAISE EXCEPTION 'Duo Secrete indisponible';
                END IF;

                IF NOT EXISTS (
                    SELECT 1
                    FROM jsonb_array_elements(v_drawn) x
                    WHERE x->>'card_id' =
                        'izuku-katsuki-duo-secret'
                ) THEN

                    SELECT x.item INTO v_target
                    FROM jsonb_array_elements(v_drawn)
                        WITH ORDINALITY AS x(item, pos)
                    JOIN public.cards c
                        ON c.id = x.item->>'card_id'
                    WHERE c.rarity NOT IN (
                        'secrete','transcendance'
                    )
                    AND NOT c.is_transcendance
                    AND NOT c.is_custom_transcendance
                    ORDER BY
                        CASE WHEN c.rarity IN (
                            'commune','non_commune','rare'
                        ) THEN 0 ELSE 1 END,
                        random()
                    LIMIT 1;

                    IF v_target IS NULL THEN
                        RAISE EXCEPTION 'Aucun emplacement eligible';
                    END IF;

                    SELECT jsonb_agg(
                        CASE WHEN x.item = v_target THEN
                            x.item || jsonb_build_object(
                                'card_id',
                                'izuku-katsuki-duo-secret',
                                'custom_transcendance', false
                            )
                        ELSE x.item END
                        ORDER BY x.pos
                    )
                    INTO v_drawn
                    FROM jsonb_array_elements(v_drawn)
                        WITH ORDINALITY AS x(item, pos);

                END IF;
            END IF;
        END IF;


        -- Ghost Pack independant du tirage normal.
    IF _pack = 'zenkai'
       AND _count = 10
       AND _reward IS NULL
       AND NOT _use_bonus THEN

        IF (CASE WHEN _ghost_pack_supported THEN zenkai_private.ghost_pack_roll_for_request(u, _request_id) ELSE false END) THEN

            IF jsonb_array_length(v_drawn)
                IS DISTINCT FROM 50 THEN
                RAISE EXCEPTION 'Tirage normal incomplet';
            END IF;

            -- Secretes possedees ou deja obtenues
            -- dans les 50 cartes normales.
            SELECT ARRAY(
                SELECT c.id
                FROM public.cards c
                WHERE c.rarity = 'secrete'
                  AND (
                      EXISTS (
                          SELECT 1
                          FROM public.user_cards uc
                          WHERE uc.user_id = u
                            AND uc.card_id = c.id
                      )
                      OR EXISTS (
                          SELECT 1
                          FROM jsonb_array_elements(v_drawn) x
                          WHERE x->>'card_id' = c.id
                      )
                  )
            ) INTO v_ghost_owned;

            v_ghost_cards :=
                zenkai_private.draw_ghost_pack_cards(
                    v_ghost_owned
                );

            IF cardinality(v_ghost_cards)
                IS DISTINCT FROM 5 THEN
                RAISE EXCEPTION 'Ghost Pack incomplet';
            END IF;

            SELECT jsonb_agg(
                jsonb_build_object(
                    'booster_index', 11,
                    'card_index', x.pos,
                    'card_id', x.id,
                    'custom_transcendance',
                        c.is_custom_transcendance,
                    'pity_after', NULL::integer
                )
                ORDER BY x.pos
            )
            INTO v_ghost_drawn
            FROM unnest(v_ghost_cards)
                WITH ORDINALITY AS x(id, pos)
            JOIN public.cards c
              ON c.id = x.id;

            IF jsonb_array_length(v_ghost_drawn)
                IS DISTINCT FROM 5 THEN
                RAISE EXCEPTION 'Cartes Ghost Pack invalides';
            END IF;

            v_drawn := v_drawn || v_ghost_drawn;
        END IF;
    END IF;

    -- Conserver le pity final du tirage COMPLET avant tout retrait de slot.
    SELECT (x.item->>'pity_after')::integer INTO STRICT v_pity
    FROM jsonb_array_elements(v_drawn) x(item)
    WHERE (x.item->>'booster_index')::integer=_count AND (x.item->>'card_index')::integer=5;
    IF v_pity IS NULL THEN RAISE EXCEPTION 'Pity final absent'; END IF;
    -- Tirage serveur independant par booster eligible. Aucun parametre de forcage.
    SELECT coalesce((SELECT rang FROM zenkai_private.renaissance_progression WHERE user_id=u),0) INTO v_rk;
    SELECT array_agg(CASE WHEN v_rk>=1 AND _pack='zenkai' AND _reward IS NULL AND NOT _use_bonus THEN random() ELSE 0.9::double precision END ORDER BY i) INTO v_aw_rolls FROM generate_series(1,_count) i;
    IF EXISTS(SELECT 1 FROM unnest(v_aw_rolls) r(v) WHERE r.v<0.0005) THEN
      PERFORM 1 FROM zenkai_private.manga_config_v6 WHERE singleton FOR UPDATE;
      PERFORM 1 FROM zenkai_private.manga_eveil_config_v1 WHERE singleton FOR UPDATE;
    END IF;
    v_asc:=zenkai_private.manga_slots_asc_v1(_request_id,v_drawn,v_payload,now());
    -- Ascension occupe son emplacement avant Eveil; une place par issue.
    v_allowed:=ARRAY(
      SELECT c.booster_index FROM zenkai_private.manga_slots_candidates_v1(v_drawn,_count) c
      GROUP BY c.booster_index HAVING count(*)>(SELECT count(*) FROM jsonb_array_elements(v_asc->'manga_cards') a WHERE (a->>'booster_index')::integer=c.booster_index)
      ORDER BY c.booster_index
    );
    SELECT coalesce((SELECT rang FROM zenkai_private.renaissance_progression WHERE user_id=u),0) INTO v_rk;
    SELECT enabled INTO STRICT v_eveil_enabled FROM zenkai_private.manga_eveil_config_v1 WHERE singleton;
    IF v_eveil_enabled AND cardinality(v_allowed)>0 AND zenkai_private.manga_eveil_chance_v1(v_rk,_pack,_reward,_use_bonus)>0 THEN
      SELECT array_agg(random() ORDER BY i) INTO v_rolls FROM generate_series(1,_count) i;
      SELECT array_agg(random() ORDER BY i) INTO v_picks FROM generate_series(1,_count) i;
      v_eveil_cards:=zenkai_private.manga_slots_eveil_draw_v1(u,_request_id,v_rk,_pack,_reward,_use_bonus,_count,v_rolls,v_picks,v_allowed);
    END IF;
    v_eveil:=jsonb_build_object('manga_eveil_cards',v_eveil_cards,'manga_eveil_discovery_xp',15000*jsonb_array_length(v_eveil_cards));
    INSERT INTO zenkai_private.manga_eveil_opening_receipts_v1(user_id,request_id,result) VALUES(u,_request_id,v_eveil);
    v_manga_boosters:=ARRAY(SELECT (x->>'booster_index')::integer FROM jsonb_array_elements((v_asc->'manga_cards')||v_eveil_cards) x);
    v_manga_count:=cardinality(v_manga_boosters);
    IF v_manga_count>0 THEN
      v_drawn:=zenkai_private.manga_slots_filter_v1(v_drawn,_count,cardinality(v_ghost_cards)=5,v_manga_boosters);
    END IF;

    IF EXISTS(SELECT 1 FROM unnest(v_aw_rolls) r(v) WHERE r.v<0.0005) THEN
      v_aw:=zenkai_private.manga_awakening_apply_v1(u,_request_id,v_rk,_count,v_drawn,v_asc,v_eveil,v_aw_rolls);
      v_aw_events:=v_aw->'events';
      IF jsonb_array_length(v_aw_events)>0 THEN
        v_drawn:=v_aw->'drawn'; v_asc:=v_aw->'asc'; v_eveil:=v_aw->'eveil';
        UPDATE zenkai_private.manga_opening_receipts_v6 SET result=v_asc WHERE user_id=u AND request_id=_request_id;
        IF NOT FOUND THEN RAISE EXCEPTION 'Recu Ascension absent'; END IF;
        UPDATE zenkai_private.manga_eveil_opening_receipts_v1 SET result=v_eveil WHERE user_id=u AND request_id=_request_id;
        IF NOT FOUND THEN RAISE EXCEPTION 'Recu Eveil absent'; END IF;
        v_manga_count:=jsonb_array_length(v_asc->'manga_cards')+jsonb_array_length(v_eveil->'manga_eveil_cards');
      END IF;
    END IF;
    FOR d IN
        SELECT drawn.*, c.rarity, c.is_transcendance
        FROM jsonb_to_recordset(v_drawn) AS drawn(
            booster_index integer,
            card_index integer,
            card_id text,
            custom_transcendance boolean,
            pity_after integer
        )
        JOIN public.cards c ON c.id = drawn.card_id
        ORDER BY drawn.booster_index, drawn.card_index

    LOOP
        SELECT NOT EXISTS (
            SELECT 1 FROM public.user_cards uc
            WHERE uc.user_id = u
              AND uc.card_id = d.card_id
        ) INTO v_new_collection;

        INSERT INTO public.user_cards
            (user_id, card_id, obtained_at)
        VALUES (u, d.card_id, v_now)
        RETURNING id INTO v_copy;

        v_new_xp := zenkai_private.record_discovery(
            u, d.card_id
        );

        IF v_new_xp > 0 THEN
            v_discovery_xp := v_discovery_xp + v_new_xp;

            v_rarity := CASE
                WHEN d.custom_transcendance
                  OR d.is_transcendance
                THEN 'transcendance'
                ELSE d.rarity::text
            END;

            v_discoveries := jsonb_set(
                v_discoveries,
                ARRAY[v_rarity],
                to_jsonb(
                    COALESCE(
                        (v_discoveries ->> v_rarity)::integer,
                        0
                    ) + 1
                ),
                true
            );
        END IF;

        v_cards := v_cards || jsonb_build_array(
            jsonb_build_object(
                'user_card_id', v_copy,
                'card_id', d.card_id,
                'booster_index', d.booster_index,
                'card_index', d.card_index,
                'custom_transcendance', d.custom_transcendance,
                'new_discovery', v_new_xp > 0,
                'new_to_collection', v_new_collection
            )
        );

        -- Pity final deja conserve avant filtrage.
    END LOOP;

    IF jsonb_array_length(v_cards)
        <> _count * 5 + cardinality(v_ghost_cards) - v_manga_count THEN
        RAISE EXCEPTION 'Tirage incomplet';
    END IF;

    UPDATE public.booster_pity
    SET counter = v_pity
    WHERE user_id = u;

    PERFORM zenkai_private.award_xp(
        u, _count * 50 + v_discovery_xp
    );

    UPDATE public.profiles
    SET last_booster_at = v_now,
        mission_opened = mission_opened + _count,
        mission_cards = mission_cards + _count * 5
            + cardinality(v_ghost_cards),
        mission_zenkai_opened = mission_zenkai_opened
            + CASE WHEN _pack = 'zenkai' THEN _count ELSE 0 END,
        boosters_opened_total = boosters_opened_total + _count
    WHERE id = u;

    v_result := jsonb_build_object(
        'manga_in_slots_v1', true,
        'request_id', _request_id,
        'pack', _pack,
        'opened', _count,
        'cards', v_cards,
        'zen_cost', v_cost,
        'stock_used', v_stock_used,
        'bonus_used', v_bonus_used,
        'consumed_reward', _reward,
        'pity_after', v_pity,
        'booster_xp', _count * 50,
        'discovery_xp', v_discovery_xp,
        'discoveries', v_discoveries
    );

    IF cardinality(v_ghost_cards) = 5 THEN
        v_result := v_result || jsonb_build_object(
            'ghost_pack', true
        );
    END IF;

    IF jsonb_array_length(v_aw_events)>0 THEN
      v_result:=v_result||jsonb_build_object('manga_awakening_v1',v_aw_events);
    END IF;
    INSERT INTO zenkai_private.opening_receipts
        (user_id, request_id, payload, result)
    VALUES (u, _request_id, v_payload, v_result);

    -- Meme ordre XP historique : classiques, trigger de missions, Ascension, Eveil.
    IF (v_asc->>'manga_discovery_xp')::integer>0 THEN PERFORM zenkai_private.award_xp(u,(v_asc->>'manga_discovery_xp')::integer); END IF;
    IF (v_eveil->>'manga_eveil_discovery_xp')::integer>0 THEN PERFORM zenkai_private.award_xp(u,(v_eveil->>'manga_eveil_discovery_xp')::integer); END IF;
    RETURN v_result;
END;
$function$
;

CREATE OR REPLACE FUNCTION zenkai_private.manga_awakening_core_v2(_pack text, _count integer, _request_id uuid, _reward text, _use_bonus boolean, _ghost_pack_supported boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    receipt zenkai_private.opening_receipts%ROWTYPE;
    v_payload jsonb;
    v_result jsonb;
    v_now timestamptz;
    v_divine text;
    v_guaranteed text;
    v_cost bigint := 0;
    v_available bigint;
    v_stock_used integer := 0;
    v_bonus_used integer := 0;
    v_pity integer;
    v_initial_pity integer;
    v_cards jsonb := '[]'::jsonb;
    v_discoveries jsonb := '{}'::jsonb;
    v_discovery_xp integer := 0;
    v_new_xp integer;
    v_rarity text;
    v_copy uuid;
    v_new_collection boolean;
    d record;
    v_forced_card text;
    v_drawn jsonb;
    v_target jsonb;
    v_ghost_cards text[] := ARRAY[]::text[];
    v_ghost_owned text[];
    v_ghost_drawn jsonb;

            v_apotheose jsonb;
            v_apotheose_cards jsonb := '[]'::jsonb;
            v_apotheose_enabled boolean;
            v_asc jsonb; v_eveil jsonb;
             v_eveil_cards jsonb:='[]'::jsonb;
    v_manga_boosters integer[]; v_allowed integer[]; v_manga_count integer;
    v_rk integer; v_eveil_enabled boolean; v_rolls double precision[]; v_picks double precision[];
    v_aw_rolls double precision[]; v_aw jsonb; v_aw_events jsonb:='[]';
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _request_id IS NULL
       OR _count IS NULL
       OR _count NOT IN (1,5,10)
       OR _use_bonus IS NULL
       OR _pack IS NULL
       OR _pack NOT IN (
           'shonen','seinen','shojo','sport',
           'protagoniste','antagoniste','zenkai','duo'
       ) THEN
        RAISE EXCEPTION 'Ouverture invalide'
            USING ERRCODE = '22023';
    END IF;

    IF _reward IS NOT NULL AND (
        _reward NOT IN (
            'classique','rare','epique','legendaire',
            'divin_1','divin_2','divin_3','divin_ultime'
        )
        OR _pack <> 'shonen'
        OR _use_bonus
    ) THEN
        RAISE EXCEPTION 'Recompense invalide'
            USING ERRCODE = '22023';
    END IF;

    IF _use_bonus AND _pack IN ('zenkai','duo') THEN
        RAISE EXCEPTION 'Pack incompatible avec le stock bonus'
            USING ERRCODE = '22023';
    END IF;

    -- Toutes les ouvertures du meme compte sont serialisees.
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    v_payload := jsonb_build_object(
        'pack', _pack,
        'count', _count,
        'reward', _reward,
        'use_bonus', _use_bonus
    );

    SELECT * INTO receipt
    FROM zenkai_private.opening_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM v_payload THEN
            RAISE EXCEPTION 'Identifiant de requete deja utilise'
                USING ERRCODE = '22023';
        END IF;


        IF NOT _ghost_pack_supported
           AND receipt.result->>'ghost_pack' = 'true'
        THEN
            RAISE EXCEPTION
                'Actualisez Zenkai pour reprendre cette ouverture Ghost Pack'
                USING ERRCODE = '55000';
        END IF;

        IF EXISTS (SELECT 1 FROM zenkai_private.manga_eternite_opening_receipts_v1 r WHERE r.user_id=u AND r.request_id=_request_id AND jsonb_array_length(r.result->'manga_eternite_cards')>0) THEN RAISE EXCEPTION 'Actualisez Zenkai pour reprendre cette ouverture Eternite' USING ERRCODE='55000'; END IF;
        RETURN receipt.result;

    END IF;

    v_now := clock_timestamp();

    PERFORM zenkai_private.sync_daily(u, v_now);

    p := zenkai_private.refresh_booster_stock(u, v_now);

    -- Consommation des ressources decidee par le serveur.
    IF _reward IS NOT NULL THEN
        v_available := COALESCE(
            (p.reward_packs ->> _reward)::bigint, 0
        );

        IF v_available < _count THEN
            RAISE EXCEPTION 'Stock de recompenses insuffisant';
        END IF;

        p.reward_packs := jsonb_set(
            p.reward_packs,
            ARRAY[_reward],
            to_jsonb(v_available - _count),
            true
        );

        IF _reward IN ('rare','epique','legendaire') THEN
            v_guaranteed := _reward;
        ELSIF _reward IN (
            'divin_1','divin_2','divin_3','divin_ultime'
        ) THEN
            v_divine := _reward;
        END IF;

    ELSIF _pack IN ('zenkai','duo') THEN
        v_cost := _count * CASE _pack
            WHEN 'zenkai' THEN 500
            WHEN 'duo' THEN 250
        END;

        IF p.coins < v_cost THEN
            RAISE EXCEPTION 'Solde Zen insuffisant';
        END IF;

        p.coins := p.coins - v_cost;

    ELSIF _use_bonus THEN
        IF p.bonus_boosters < _count THEN
            RAISE EXCEPTION 'Stock bonus insuffisant';
        END IF;

        p.bonus_boosters := p.bonus_boosters - _count;
        v_bonus_used := _count;

    ELSE
        IF p.boosters_stored < _count THEN
            RAISE EXCEPTION 'Stock de boosters insuffisant';
        END IF;

        IF p.boosters_stored >= p.stock_capacity THEN
            p.stock_updated_at := v_now;
        END IF;

        p.boosters_stored := p.boosters_stored - _count;
        v_stock_used := _count;
    END IF;

    UPDATE public.profiles
    SET coins = p.coins,
        boosters_stored = p.boosters_stored,
        stock_updated_at = p.stock_updated_at,
        bonus_boosters = p.bonus_boosters,
        reward_packs = p.reward_packs
    WHERE id = u;

    SELECT counter INTO STRICT v_initial_pity
    FROM public.booster_pity
    WHERE user_id = u
    FOR UPDATE;

    v_pity := v_initial_pity;


    -- Tirage normal, conserve avant attribution.
    SELECT jsonb_agg(
        to_jsonb(drawn)
        ORDER BY drawn.booster_index, drawn.card_index
    )
    INTO v_drawn
    FROM zenkai_private.draw_pack_cards_with_secret(
        _pack, _count, v_initial_pity,
        v_divine, v_guaranteed,
        NULL::double precision[], _reward IS NULL
    ) drawn;

    IF u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '7377d547-8aee-48a4-89e5-5d151aec7277'::uuid, 'd182c852-fa56-479c-a86a-4ffe8173f43f'::uuid, '231b3219-683e-4a0a-b73f-382e1a0eac84'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid, 'b4cf10e4-4959-4f04-ba6f-1c2a49fd9a2a'::uuid)
       AND _pack = 'zenkai'
       AND _count = 10
       AND _reward IS NULL
       AND NOT _use_bonus THEN

        SELECT g.card_id INTO v_forced_card
        FROM zenkai_private.one_time_secret_guarantees g
        WHERE g.user_id = u
          AND (
              g.card_id IN ('luffy-secret', 'sukuna-secret', 'izuku-secret')
              OR (u IN ('1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid, '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid) AND g.card_id = 'bakugo-secret') OR (u = '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid AND g.card_id = 'vegetto-secret') OR (u = 'b4cf10e4-4959-4f04-ba6f-1c2a49fd9a2a'::uuid AND g.card_id = 'levi-secret')
          )
          AND g.consumed_at IS NULL
          AND NOT EXISTS (
              SELECT 1 FROM public.user_cards uc
              WHERE uc.user_id = u
                AND uc.card_id = g.card_id
          )
        FOR UPDATE;

        IF v_forced_card IS NOT NULL THEN

            IF NOT EXISTS (
                SELECT 1 FROM public.cards c
                WHERE c.id = v_forced_card
                  AND c.active
                  AND c.rarity = 'secrete'
            ) THEN
                RAISE EXCEPTION 'Carte garantie indisponible';
            END IF;

            IF NOT EXISTS (
                SELECT 1
                FROM jsonb_array_elements(v_drawn) x
                WHERE x->>'card_id' = v_forced_card
            ) THEN

                SELECT x.item INTO v_target
                FROM jsonb_array_elements(v_drawn)
                    WITH ORDINALITY AS x(item, pos)
                JOIN public.cards c
                  ON c.id = x.item->>'card_id'
                WHERE c.rarity IN (
                    'commune', 'non_commune', 'rare'
                )
                  AND NOT c.is_custom_transcendance
                  AND NOT EXISTS (
                      SELECT 1
                      FROM jsonb_array_elements(v_drawn) y
                      JOIN public.cards sc
                        ON sc.id = y->>'card_id'
                      WHERE y->>'booster_index' =
                            x.item->>'booster_index'
                        AND sc.rarity = 'secrete'
                  )
                ORDER BY random()
                LIMIT 1;

                IF v_target IS NULL THEN
                    RAISE EXCEPTION 'Aucun emplacement eligible';
                END IF;

                SELECT jsonb_agg(
                    CASE
                        WHEN x.item = v_target THEN
                            x.item || jsonb_build_object(
                                'card_id', v_forced_card,
                                'custom_transcendance', false
                            )
                        ELSE x.item
                    END ORDER BY x.pos
                )
                INTO v_drawn
                FROM jsonb_array_elements(v_drawn)
                    WITH ORDINALITY AS x(item, pos);

            END IF;

            UPDATE zenkai_private.one_time_secret_guarantees
            SET consumed_at = clock_timestamp(),
                consumed_request_id = _request_id
            WHERE user_id = u
              AND consumed_at IS NULL;

        END IF;
    END IF;



        -- Garantie individuelle Duo Secrete.
        IF u IN (
            '1b39ec97-5001-4ff8-b001-1f4c997818ad'::uuid,
            '63854f12-761d-4e3f-b1fd-103535e8ab6f'::uuid
        )
           AND _pack = 'duo'
           AND _count = 10
           AND _reward IS NULL
           AND NOT _use_bonus
           AND NOT EXISTS (
               SELECT 1 FROM public.user_cards uc
               WHERE uc.user_id = u
               AND uc.card_id = 'izuku-katsuki-duo-secret'
           )
        THEN
            UPDATE zenkai_private.one_time_duo_secret_guarantees
            SET consumed_at = clock_timestamp(),
                consumed_request_id = _request_id
            WHERE user_id = u
              AND consumed_at IS NULL
              AND consumed_request_id IS NULL;

            IF FOUND THEN

                IF NOT EXISTS (
                    SELECT 1 FROM public.cards c
                    WHERE c.id = 'izuku-katsuki-duo-secret'
                      AND c.active
                      AND c.rarity = 'secrete'
                      AND NOT c.is_transcendance
                      AND NOT c.is_custom_transcendance
                ) THEN
                    RAISE EXCEPTION 'Duo Secrete indisponible';
                END IF;

                IF NOT EXISTS (
                    SELECT 1
                    FROM jsonb_array_elements(v_drawn) x
                    WHERE x->>'card_id' =
                        'izuku-katsuki-duo-secret'
                ) THEN

                    SELECT x.item INTO v_target
                    FROM jsonb_array_elements(v_drawn)
                        WITH ORDINALITY AS x(item, pos)
                    JOIN public.cards c
                        ON c.id = x.item->>'card_id'
                    WHERE c.rarity NOT IN (
                        'secrete','transcendance'
                    )
                    AND NOT c.is_transcendance
                    AND NOT c.is_custom_transcendance
                    ORDER BY
                        CASE WHEN c.rarity IN (
                            'commune','non_commune','rare'
                        ) THEN 0 ELSE 1 END,
                        random()
                    LIMIT 1;

                    IF v_target IS NULL THEN
                        RAISE EXCEPTION 'Aucun emplacement eligible';
                    END IF;

                    SELECT jsonb_agg(
                        CASE WHEN x.item = v_target THEN
                            x.item || jsonb_build_object(
                                'card_id',
                                'izuku-katsuki-duo-secret',
                                'custom_transcendance', false
                            )
                        ELSE x.item END
                        ORDER BY x.pos
                    )
                    INTO v_drawn
                    FROM jsonb_array_elements(v_drawn)
                        WITH ORDINALITY AS x(item, pos);

                END IF;
            END IF;
        END IF;


        -- Ghost Pack independant du tirage normal.
    IF _pack = 'zenkai'
       AND _count = 10
       AND _reward IS NULL
       AND NOT _use_bonus THEN

        IF (CASE WHEN _ghost_pack_supported THEN zenkai_private.ghost_pack_roll_for_request(u, _request_id) ELSE false END) THEN

            IF jsonb_array_length(v_drawn)
                IS DISTINCT FROM 50 THEN
                RAISE EXCEPTION 'Tirage normal incomplet';
            END IF;

            -- Secretes possedees ou deja obtenues
            -- dans les 50 cartes normales.
            SELECT ARRAY(
                SELECT c.id
                FROM public.cards c
                WHERE c.rarity = 'secrete'
                  AND (
                      EXISTS (
                          SELECT 1
                          FROM public.user_cards uc
                          WHERE uc.user_id = u
                            AND uc.card_id = c.id
                      )
                      OR EXISTS (
                          SELECT 1
                          FROM jsonb_array_elements(v_drawn) x
                          WHERE x->>'card_id' = c.id
                      )
                  )
            ) INTO v_ghost_owned;

            v_ghost_cards :=
                zenkai_private.draw_ghost_pack_cards(
                    v_ghost_owned
                );

            IF cardinality(v_ghost_cards)
                IS DISTINCT FROM 5 THEN
                RAISE EXCEPTION 'Ghost Pack incomplet';
            END IF;

            SELECT jsonb_agg(
                jsonb_build_object(
                    'booster_index', 11,
                    'card_index', x.pos,
                    'card_id', x.id,
                    'custom_transcendance',
                        c.is_custom_transcendance,
                    'pity_after', NULL::integer
                )
                ORDER BY x.pos
            )
            INTO v_ghost_drawn
            FROM unnest(v_ghost_cards)
                WITH ORDINALITY AS x(id, pos)
            JOIN public.cards c
              ON c.id = x.id;

            IF jsonb_array_length(v_ghost_drawn)
                IS DISTINCT FROM 5 THEN
                RAISE EXCEPTION 'Cartes Ghost Pack invalides';
            END IF;

            v_drawn := v_drawn || v_ghost_drawn;
        END IF;
    END IF;

    -- Conserver le pity final du tirage COMPLET avant tout retrait de slot.
    SELECT (x.item->>'pity_after')::integer INTO STRICT v_pity
    FROM jsonb_array_elements(v_drawn) x(item)
    WHERE (x.item->>'booster_index')::integer=_count AND (x.item->>'card_index')::integer=5;
    IF v_pity IS NULL THEN RAISE EXCEPTION 'Pity final absent'; END IF;
    -- Tirage serveur independant par booster eligible. Aucun parametre de forcage.
    SELECT coalesce((SELECT rang FROM zenkai_private.renaissance_progression WHERE user_id=u),0) INTO v_rk;
    SELECT array_agg(CASE WHEN v_rk>=1 AND _pack='zenkai' AND _reward IS NULL AND NOT _use_bonus THEN random() ELSE 0.9::double precision END ORDER BY i) INTO v_aw_rolls FROM generate_series(1,_count) i;
    IF EXISTS(SELECT 1 FROM unnest(v_aw_rolls) r(v) WHERE r.v<0.0005) THEN
      PERFORM 1 FROM zenkai_private.manga_config_v6 WHERE singleton FOR UPDATE;

            PERFORM 1 FROM zenkai_private.manga_eveil_config_v1 WHERE singleton FOR UPDATE;
            PERFORM 1 FROM zenkai_private.manga_apotheose_config_v1 WHERE singleton FOR UPDATE;

    END IF;
    v_asc:=zenkai_private.manga_slots_asc_v1(_request_id,v_drawn,v_payload,now());
    -- Ascension occupe son emplacement avant Eveil; une place par issue.
    v_allowed:=ARRAY(
      SELECT c.booster_index FROM zenkai_private.manga_slots_candidates_v1(v_drawn,_count) c
      GROUP BY c.booster_index HAVING count(*)>(SELECT count(*) FROM jsonb_array_elements(v_asc->'manga_cards') a WHERE (a->>'booster_index')::integer=c.booster_index)
      ORDER BY c.booster_index
    );
    SELECT coalesce((SELECT rang FROM zenkai_private.renaissance_progression WHERE user_id=u),0) INTO v_rk;
    SELECT enabled INTO STRICT v_eveil_enabled FROM zenkai_private.manga_eveil_config_v1 WHERE singleton;
    IF v_eveil_enabled AND cardinality(v_allowed)>0 AND zenkai_private.manga_eveil_chance_v1(v_rk,_pack,_reward,_use_bonus)>0 THEN
      SELECT array_agg(random() ORDER BY i) INTO v_rolls FROM generate_series(1,_count) i;
      SELECT array_agg(random() ORDER BY i) INTO v_picks FROM generate_series(1,_count) i;
      v_eveil_cards:=zenkai_private.manga_slots_eveil_draw_v1(u,_request_id,v_rk,_pack,_reward,_use_bonus,_count,v_rolls,v_picks,v_allowed);
    END IF;
    v_eveil:=jsonb_build_object('manga_eveil_cards',v_eveil_cards,'manga_eveil_discovery_xp',15000*jsonb_array_length(v_eveil_cards));
    INSERT INTO zenkai_private.manga_eveil_opening_receipts_v1(user_id,request_id,result) VALUES(u,_request_id,v_eveil);


            -- Apothéose utilise uniquement les emplacements
            -- encore disponibles après Ascension et Éveil.

            v_allowed := ARRAY(
                SELECT c.booster_index
                FROM zenkai_private.manga_slots_candidates_v1(
                    v_drawn,_count
                ) c
                GROUP BY c.booster_index
                HAVING count(*) > (
                    SELECT count(*)
                    FROM jsonb_array_elements(
                        (v_asc->'manga_cards') || v_eveil_cards
                    ) a
                    WHERE (a->>'booster_index')::integer
                          = c.booster_index
                )
                ORDER BY c.booster_index
            );

            SELECT enabled INTO STRICT v_apotheose_enabled
            FROM zenkai_private.manga_apotheose_config_v1
            WHERE singleton;

            IF v_apotheose_enabled
               AND cardinality(v_allowed)>0
               AND zenkai_private.manga_apotheose_chance_v1(
                   v_rk,_pack,_reward,_use_bonus
               )>0
            THEN
                SELECT array_agg(random() ORDER BY i)
                INTO v_rolls
                FROM generate_series(1,_count) i;

                SELECT array_agg(random() ORDER BY i)
                INTO v_picks
                FROM generate_series(1,_count) i;

                v_apotheose_cards :=
                    zenkai_private.manga_slots_apotheose_draw_v1(
                        u,_request_id,v_rk,_pack,
                        _reward,_use_bonus,_count,
                        v_rolls,v_picks,v_allowed
                    );
            END IF;

            v_apotheose := jsonb_build_object(
                'manga_apotheose_cards',
                v_apotheose_cards,
                'manga_apotheose_discovery_xp',
                15000*jsonb_array_length(v_apotheose_cards)
            );

            INSERT INTO
                zenkai_private.manga_apotheose_opening_receipts_v1(
                    user_id,request_id,result
                )
            VALUES(u,_request_id,v_apotheose);

            v_manga_boosters := ARRAY(
                SELECT (x->>'booster_index')::integer
                FROM jsonb_array_elements(
                    (v_asc->'manga_cards')
                    || v_eveil_cards
                    || v_apotheose_cards
                ) x
            );

    v_manga_count:=cardinality(v_manga_boosters);
    IF v_manga_count>0 THEN
      v_drawn:=zenkai_private.manga_slots_filter_v2(v_drawn,_count,cardinality(v_ghost_cards)=5,v_manga_boosters);
    END IF;

    IF EXISTS(SELECT 1 FROM unnest(v_aw_rolls) r(v) WHERE r.v<0.0005) THEN
      v_aw:=zenkai_private.manga_awakening_apply_v2(u,_request_id,v_rk,_count,v_drawn,v_asc,v_eveil,v_apotheose,v_aw_rolls);
      v_aw_events:=v_aw->'events';
      IF jsonb_array_length(v_aw_events)>0 THEN
        v_drawn:=v_aw->'drawn'; v_asc:=v_aw->'asc'; v_eveil:=v_aw->'eveil'; v_apotheose:=v_aw->'apotheose';
        UPDATE zenkai_private.manga_opening_receipts_v6 SET result=v_asc WHERE user_id=u AND request_id=_request_id;
        IF NOT FOUND THEN RAISE EXCEPTION 'Recu Ascension absent'; END IF;
        UPDATE zenkai_private.manga_eveil_opening_receipts_v1 SET result=v_eveil WHERE user_id=u AND request_id=_request_id;
        IF NOT FOUND THEN RAISE EXCEPTION 'Recu Eveil absent'; END IF;


            UPDATE
                zenkai_private.manga_apotheose_opening_receipts_v1
            SET result=v_apotheose
            WHERE user_id=u
              AND request_id=_request_id;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'Recu Apotheose absent';
            END IF;

            v_manga_count :=
                jsonb_array_length(v_asc->'manga_cards')
                + jsonb_array_length(v_eveil->'manga_eveil_cards')
                + jsonb_array_length(v_apotheose->'manga_apotheose_cards');

      END IF;
    END IF;
    FOR d IN
        SELECT drawn.*, c.rarity, c.is_transcendance
        FROM jsonb_to_recordset(v_drawn) AS drawn(
            booster_index integer,
            card_index integer,
            card_id text,
            custom_transcendance boolean,
            pity_after integer
        )
        JOIN public.cards c ON c.id = drawn.card_id
        ORDER BY drawn.booster_index, drawn.card_index

    LOOP
        SELECT NOT EXISTS (
            SELECT 1 FROM public.user_cards uc
            WHERE uc.user_id = u
              AND uc.card_id = d.card_id
        ) INTO v_new_collection;

        INSERT INTO public.user_cards
            (user_id, card_id, obtained_at)
        VALUES (u, d.card_id, v_now)
        RETURNING id INTO v_copy;

        v_new_xp := zenkai_private.record_discovery(
            u, d.card_id
        );

        IF v_new_xp > 0 THEN
            v_discovery_xp := v_discovery_xp + v_new_xp;

            v_rarity := CASE
                WHEN d.custom_transcendance
                  OR d.is_transcendance
                THEN 'transcendance'
                ELSE d.rarity::text
            END;

            v_discoveries := jsonb_set(
                v_discoveries,
                ARRAY[v_rarity],
                to_jsonb(
                    COALESCE(
                        (v_discoveries ->> v_rarity)::integer,
                        0
                    ) + 1
                ),
                true
            );
        END IF;

        v_cards := v_cards || jsonb_build_array(
            jsonb_build_object(
                'user_card_id', v_copy,
                'card_id', d.card_id,
                'booster_index', d.booster_index,
                'card_index', d.card_index,
                'custom_transcendance', d.custom_transcendance,
                'new_discovery', v_new_xp > 0,
                'new_to_collection', v_new_collection
            )
        );

        -- Pity final deja conserve avant filtrage.
    END LOOP;

    IF jsonb_array_length(v_cards)
        <> _count * 5 + cardinality(v_ghost_cards) - v_manga_count THEN
        RAISE EXCEPTION 'Tirage incomplet';
    END IF;

    UPDATE public.booster_pity
    SET counter = v_pity
    WHERE user_id = u;

    PERFORM zenkai_private.award_xp(
        u, _count * 50 + v_discovery_xp
    );

    UPDATE public.profiles
    SET last_booster_at = v_now,
        mission_opened = mission_opened + _count,
        mission_cards = mission_cards + _count * 5
            + cardinality(v_ghost_cards),
        mission_zenkai_opened = mission_zenkai_opened
            + CASE WHEN _pack = 'zenkai' THEN _count ELSE 0 END,
        boosters_opened_total = boosters_opened_total + _count
    WHERE id = u;

    v_result := jsonb_build_object(
        'manga_in_slots_v1', true,
        'request_id', _request_id,
        'pack', _pack,
        'opened', _count,
        'cards', v_cards,
        'zen_cost', v_cost,
        'stock_used', v_stock_used,
        'bonus_used', v_bonus_used,
        'consumed_reward', _reward,
        'pity_after', v_pity,
        'booster_xp', _count * 50,
        'discovery_xp', v_discovery_xp,
        'discoveries', v_discoveries
    );

    IF cardinality(v_ghost_cards) = 5 THEN
        v_result := v_result || jsonb_build_object(
            'ghost_pack', true
        );
    END IF;

    IF jsonb_array_length(v_aw_events)>0 THEN
      v_result:=v_result||jsonb_build_object('manga_awakening_v1',v_aw_events);
    END IF;
    INSERT INTO zenkai_private.opening_receipts
        (user_id, request_id, payload, result)
    VALUES (u, _request_id, v_payload, v_result);

    -- Meme ordre XP historique : classiques, trigger de missions, Ascension, Eveil.
    IF (v_asc->>'manga_discovery_xp')::integer>0 THEN PERFORM zenkai_private.award_xp(u,(v_asc->>'manga_discovery_xp')::integer); END IF;


            IF (v_eveil->>'manga_eveil_discovery_xp')::integer>0
            THEN
                PERFORM zenkai_private.award_xp(
                    u,(v_eveil->>'manga_eveil_discovery_xp')::integer
                );
            END IF;

            IF (v_apotheose->>'manga_apotheose_discovery_xp')::integer>0
            THEN
                PERFORM zenkai_private.award_xp(
                    u,(v_apotheose->>'manga_apotheose_discovery_xp')::integer
                );
            END IF;

    RETURN v_result;
END;
$function$
;

DO $test$ BEGIN IF zenkai_private.manga_eternite_chance_v1(3,'zenkai',NULL,false)<>0 OR zenkai_private.manga_eternite_chance_v1(4,'zenkai',NULL,false)<>0.0002 OR zenkai_private.manga_eternite_chance_v1(5,'shonen',NULL,false)<>0.0002 THEN RAISE EXCEPTION 'Taux incorrects'; END IF; END $test$;

COMMIT;

SELECT 'MOTEUR ETERNITE V3 INSTALLE - INACTIF' AS statut;
