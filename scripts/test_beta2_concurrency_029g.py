import os
import queue
import subprocess
import threading
import time
import uuid

seller, buyer_a, buyer_b, copy, request = [
    str(uuid.uuid4()) for _ in range(5)
]

users = f"'{seller}','{buyer_a}','{buyer_b}'"

env = os.environ.copy()
env["PGPASSWORD"] = env["ZENKAI_BETA2_DB_PASSWORD"]

connection = (
    "host=aws-0-eu-west-1.pooler.supabase.com "
    "port=5432 dbname=postgres "
    "user=postgres.bhrmgwfwvnlhzztyihbl "
    "sslmode=verify-full "
    f"sslrootcert={os.environ['HOME']}/.postgresql/zenkai-beta2.crt "
    "connect_timeout=15"
)

cmd = [
    "psql", "-X", "-w", "-qAt",
    "-v", "ON_ERROR_STOP=1",
    connection,
]

def sql(statement):
    result = subprocess.run(
        cmd + ["-c", statement],
        env=env,
        text=True,
        capture_output=True,
        timeout=40,
    )
    if result.returncode:
        raise RuntimeError(result.stderr.strip())
    return result.stdout.strip()


class Session:
    def __init__(self, name):
        self.lines = queue.Queue()
        self.process = subprocess.Popen(
            cmd,
            env={**env, "PGAPPNAME": name},
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
        )

        def reader():
            for line in self.process.stdout:
                self.lines.put(line.strip())
            self.lines.put(None)

        threading.Thread(
            target=reader, daemon=True
        ).start()

    def execute(self, statement, marker):
        self.process.stdin.write(
            statement + "\n\\echo " + marker + "\n"
        )
        self.process.stdin.flush()

        deadline = time.monotonic() + 40
        recent = []

        while time.monotonic() < deadline:
            line = self.lines.get(
                timeout=max(0.1, deadline-time.monotonic())
            )

            if line == marker:
                return recent

            if line is None:
                raise RuntimeError(
                    "Session interrompue : "
                    + " ".join(recent[-4:])
                )

            recent.append(line)

        raise RuntimeError("Delai de session depasse")

    def close(self):
        if self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait()



import sys

mode = sys.argv[1]

assert mode in (
    "enchere_enchere",
    "recompense_enchere",
    "enchere_recompense",
)

ceiling = 9007199254740991

copy_b = str(uuid.uuid4())
request_b = str(uuid.uuid4())
bid_a = str(uuid.uuid4())
bid_b = str(uuid.uuid4())

guard = None
first = None
second = None
setup_started = False

def prepare(session, actor):
    lines = session.execute(f"""
        BEGIN;
        SET LOCAL statement_timeout = '45s';
        SET LOCAL lock_timeout = '40s';
        SET LOCAL idle_in_transaction_session_timeout = '90s';
        SET LOCAL ROLE authenticated;

        SELECT set_config(
            'request.jwt.claims','{{}}',true
        );

        SELECT set_config(
            'request.jwt.claim.sub','{actor}',true
        );

        SELECT pg_backend_pid();
    ""","SESSION_READY")

    return int([
        line for line in lines if line.isdigit()
    ][-1])

def collect(session):
    lines = []

    while True:
        try:
            line = session.lines.get(timeout=3)
        except queue.Empty:
            break

        if line is None:
            break

        lines.append(line)

    return "\n".join(lines)

def empty_check():
    return sql("""
        SELECT
            NOT EXISTS (SELECT 1 FROM auth.users)
            AND NOT EXISTS (SELECT 1 FROM public.profiles)
            AND NOT EXISTS (SELECT 1 FROM public.user_cards)
            AND NOT EXISTS (SELECT 1 FROM public.market_listings)
            AND NOT EXISTS (SELECT 1 FROM public.trade_offers)
            AND NOT EXISTS (
                SELECT 1
                FROM zenkai_private.pending_zen_rewards
            )
            AND NOT EXISTS (
                SELECT 1
                FROM zenkai_private.auction_bid_receipts
            )
            AND NOT EXISTS (
                SELECT 1
                FROM zenkai_private.notification_events
            );
    """) == "t"

print("===== SCENARIO :",mode,"=====",flush=True)

try:
    guard = Session("zenkai029g_guard")

    guard.execute("""
        SET statement_timeout = '15s';
        SELECT pg_advisory_lock(6756,21);
    ""","GUARD_READY")

    assert empty_check(), "Beta2 doit etre vide"

    setup_started = True

    print("Comptes temporaires :",users,flush=True)

    sql(f"""
        BEGIN;

        INSERT INTO auth.users(id,email)
        VALUES
            ('{seller}','{seller}@test029g.invalid'),
            ('{buyer_a}','{buyer_a}@test029g.invalid'),
            ('{buyer_b}','{buyer_b}@test029g.invalid');

        INSERT INTO public.user_cards(id,user_id,card_id)
        VALUES
            ('{copy}','{seller}','pc5-chousou'),
            ('{copy_b}','{seller}','pc5-chousou');

        UPDATE public.profiles
        SET coins = CASE
            WHEN id = '{seller}'
            THEN {ceiling - 100}
            ELSE 1000
        END
        WHERE id IN ({users});

        INSERT INTO zenkai_private.pending_zen_rewards(
            user_id,amount
        )
        VALUES ('{seller}',100);

        DO $$
        BEGIN
            PERFORM set_config(
                'request.jwt.claims','{{}}',true
            );

            PERFORM set_config(
                'request.jwt.claim.sub','{seller}',true
            );

            PERFORM public.create_market_auction(
                '{copy}',100,60,NULL::bigint,'{request}'
            );

            PERFORM public.create_market_auction(
                '{copy_b}',100,60,NULL::bigint,'{request_b}'
            );
        END;
        $$;

        COMMIT;
    """)

    listing_a = str(uuid.UUID(sql(f"""
        SELECT id FROM public.market_listings
        WHERE copy_id = '{copy}';
    """)))

    listing_b = str(uuid.UUID(sql(f"""
        SELECT id FROM public.market_listings
        WHERE copy_id = '{copy_b}';
    """)))

    claim = "SELECT public.claim_pending_zen();"

    action_a = (
        f"SELECT public.place_market_bid("
        f"'{listing_a}',100,'{bid_a}');"
    )

    action_b = (
        f"SELECT public.place_market_bid("
        f"'{listing_b}',100,'{bid_b}');"
    )

    if mode == "recompense_enchere":
        first_actor = seller
        first_action = claim
        second_actor = buyer_b
        second_action = action_b
    else:
        first_actor = buyer_a
        first_action = action_a

        if mode == "enchere_recompense":
            second_actor = seller
            second_action = claim
        else:
            second_actor = buyer_b
            second_action = action_b

    print("OK - Marge disponible : 100 Zen")
    print("OK - Deux encheres et une recompense preparees")

    first = Session("zenkai029g_first")
    first_pid = prepare(first,first_actor)

    first.execute(first_action,"FIRST_EXECUTED")

    second = Session("zenkai029g_second")
    second_pid = prepare(second,second_actor)

    assert first_pid != second_pid

    second.process.stdin.write(
        "\\set VERBOSITY verbose\n"
        + second_action
        + "\nCOMMIT;\n\\q\n"
    )

    second.process.stdin.flush()

    blocked = False
    deadline = time.monotonic() + 15

    while time.monotonic() < deadline:
        if second.process.poll() is not None:
            break

        if sql(f"""
            SELECT {first_pid} = ANY(
                pg_blocking_pids({second_pid})
            );
        """) == "t":
            blocked = True
            break

        time.sleep(0.2)

    assert blocked, "Concurrence reelle non demontree"

    print("OK - Seconde transaction reellement bloquee",
          flush=True)

    first.execute("COMMIT;","FIRST_COMMITTED")
    first.close()

    second.process.wait(timeout=45)

    output = collect(second)

    if mode == "enchere_recompense":
        assert second.process.returncode == 0, output

        print("OK - Recompense conservee en attente")

    else:
        assert second.process.returncode != 0, \
            "Depassement concurrent accepte"

        assert "23514" in output, output
        assert "Plafond Zen engagements depasse" in output, output

        print("OK - Depassement concurrent refuse")

    expected_bid = mode != "recompense_enchere"

    seller_balance = (
        ceiling - 100 if expected_bid else ceiling
    )

    buyer_a_balance = 900 if expected_bid else 1000

    expected_pending = 100 if expected_bid else 0
    expected_commitments = 100 if expected_bid else 0

    bid_check = (
        f"auction_bid = 100 AND auction_bidder_id = '{buyer_a}'"
        if expected_bid else
        "auction_bid IS NULL AND auction_bidder_id IS NULL"
    )

    assert sql(f"""
        SELECT
            (SELECT coins FROM public.profiles
             WHERE id = '{seller}') = {seller_balance}

            AND (SELECT coins FROM public.profiles
                 WHERE id = '{buyer_a}') = {buyer_a_balance}

            AND (SELECT coins FROM public.profiles
                 WHERE id = '{buyer_b}') = 1000

            AND zenkai_private.zen_commitments(
                '{seller}'
            ) = {expected_commitments}

            AND COALESCE((
                SELECT amount
                FROM zenkai_private.pending_zen_rewards
                WHERE user_id = '{seller}'
            ),0) = {expected_pending}

            AND EXISTS (
                SELECT 1 FROM public.market_listings
                WHERE id = '{listing_a}'
                  AND status = 'active'
                  AND {bid_check}
            )

            AND EXISTS (
                SELECT 1 FROM public.market_listings
                WHERE id = '{listing_b}'
                  AND status = 'active'
                  AND auction_bid IS NULL
                  AND auction_bidder_id IS NULL
            )

            AND NOT EXISTS (
                SELECT 1
                FROM zenkai_private.auction_bid_receipts
                WHERE request_id = '{bid_b}'
            )

            AND (
                SELECT count(*)
                FROM zenkai_private.auction_bid_receipts
            ) = {1 if expected_bid else 0}

            AND NOT EXISTS (
                SELECT 1 FROM public.profiles p
                WHERE p.coins::numeric
                    + zenkai_private.zen_commitments(p.id)
                    > {ceiling}
            )

            AND (
                SELECT count(*)
                FROM public.user_cards
                WHERE user_id = '{seller}'
                  AND id IN ('{copy}','{copy_b}')
            ) = 2

            AND (
                SELECT sum(coins)
                FROM public.profiles
                WHERE id IN ({users})
            ) + {expected_commitments}
              + {expected_pending}
                = {ceiling + 2000};

    """) == "t", "Integrite economique incorrecte"

    print("OK - Aucun debit injustifie")
    print("OK - Aucun depassement du plafond")
    print("OK - Total des Zen et recompenses conserve")
    print("OK - Les deux cartes sont preservees")

finally:
    try:
        if second is not None:
            second.close()

        if first is not None:
            first.close()

        if setup_started:
            sql(f"""
                BEGIN;
                SET LOCAL lock_timeout = '10s';

                DO $$
                BEGIN
                    IF EXISTS (
                        SELECT 1
                        FROM public.user_cards
                        WHERE id IN ('{copy}','{copy_b}')
                          AND user_id NOT IN ({users})
                    ) OR EXISTS (
                        SELECT 1
                        FROM public.market_listings
                        WHERE copy_id IN ('{copy}','{copy_b}')
                          AND (
                              seller_id NOT IN ({users})
                              OR buyer_id NOT IN ({users})
                              OR auction_bidder_id NOT IN ({users})
                          )
                    ) OR EXISTS (
                        SELECT 1
                        FROM zenkai_private.auction_bid_receipts r
                        JOIN public.market_listings m
                          ON m.id = r.listing_id
                        WHERE m.copy_id IN ('{copy}','{copy_b}')
                          AND r.user_id NOT IN ({users})
                    ) THEN
                        RAISE EXCEPTION
                            'Participant externe detecte';
                    END IF;
                END;
                $$;

                DELETE FROM auth.users
                WHERE id IN ({users});

                DELETE FROM
                    zenkai_private.auction_bid_receipts
                WHERE listing_id IN (
                    SELECT id FROM public.market_listings
                    WHERE copy_id IN ('{copy}','{copy_b}')
                );

                DELETE FROM
                    zenkai_private.auction_settlement_failures
                WHERE listing_id IN (
                    SELECT id FROM public.market_listings
                    WHERE copy_id IN ('{copy}','{copy_b}')
                );

                DELETE FROM public.market_listings
                WHERE copy_id IN ('{copy}','{copy_b}');

                COMMIT;
            """)

            assert empty_check(), "Nettoyage incomplet"

            print("OK - Donnees temporaires nettoyees")

    finally:
        if guard is not None:
            guard.close()

print("===== TEST 029G REUSSI =====")
