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
    "achat_suppression",
    "suppression_achat",
    "enchere_suppression",
    "suppression_enchere",
)

auction = "enchere" in mode
deletion_first = mode.startswith("suppression")

bid_a = str(uuid.uuid4())
bid_b = str(uuid.uuid4())

guard = None
first = None
second = None
setup_started = False

def prepare(session, deletion):
    role = "" if deletion else "SET LOCAL ROLE authenticated;"
    actor = "" if deletion else buyer_a

    lines = session.execute(f"""
        BEGIN;
        SET LOCAL statement_timeout = '45s';
        SET LOCAL lock_timeout = '40s';
        SET LOCAL idle_in_transaction_session_timeout = '90s';

        {role}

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

print("===== SCENARIO :",mode,"=====",flush=True)

try:
    guard = Session("zenkai029f_guard")

    guard.execute("""
        SET statement_timeout = '15s';
        SELECT pg_advisory_lock(6756,21);
    ""","GUARD_READY")

    assert sql("""
        SELECT
            NOT EXISTS (SELECT 1 FROM auth.users)
            AND NOT EXISTS (SELECT 1 FROM public.profiles)
            AND NOT EXISTS (SELECT 1 FROM public.user_cards)
            AND NOT EXISTS (SELECT 1 FROM public.market_listings)
            AND NOT EXISTS (SELECT 1 FROM public.trade_offers);
    """) == "t", "Beta2 doit etre vide"

    setup_started = True

    print("Comptes temporaires :",users,flush=True)

    create = (
        f"public.create_market_auction("
        f"'{copy}',100,60,NULL::bigint,'{request}')"
        if auction else
        f"public.create_market_listing("
        f"'{copy}',100,'{request}')"
    )

    initial_bid = f"""
        PERFORM set_config(
            'request.jwt.claim.sub','{buyer_b}',true
        );

        PERFORM public.place_market_bid(
            v_listing,100,'{bid_b}'
        );
    """ if auction else ""

    listing = sql(f"""
        BEGIN;

        INSERT INTO auth.users(id,email)
        VALUES
            ('{seller}','{seller}@test029f.invalid'),
            ('{buyer_a}','{buyer_a}@test029f.invalid'),
            ('{buyer_b}','{buyer_b}@test029f.invalid');

        INSERT INTO public.user_cards(id,user_id,card_id)
        VALUES ('{copy}','{seller}','pc5-chousou');

        DO $$
        DECLARE
            v_listing uuid;
        BEGIN
            PERFORM zenkai_private.record_discovery(
                '{buyer_a}','pc5-chousou'
            );

            PERFORM zenkai_private.record_discovery(
                '{buyer_b}','pc5-chousou'
            );

            UPDATE public.profiles
            SET coins = 1000
            WHERE id IN ({users});

            PERFORM set_config(
                'request.jwt.claims','{{}}',true
            );

            PERFORM set_config(
                'request.jwt.claim.sub','{seller}',true
            );

            v_listing := ({create}->>'id')::uuid;

            {initial_bid}
        END;
        $$;

        COMMIT;

        SELECT id FROM public.market_listings
        WHERE copy_id = '{copy}';
    """)

    listing = str(uuid.UUID(listing))

    deletion = (
        f"DELETE FROM auth.users WHERE id = '{seller}';"
    )

    transaction = (
        f"SELECT public.place_market_bid("
        f"'{listing}',150,'{bid_a}');"
        if auction else
        f"SELECT public.buy_market_listing("
        f"'{listing}',100);"
    )

    first_action = (
        deletion if deletion_first else transaction
    )

    second_action = (
        transaction if deletion_first else deletion
    )

    print("OK - Comptes et annonce prepares",flush=True)

    first = Session("zenkai029f_first")

    first_pid = prepare(first,deletion_first)

    first.execute(
        first_action,
        "FIRST_EXECUTED"
    )

    print("OK - Premiere operation executee",flush=True)

    second = Session("zenkai029f_second")

    second_pid = prepare(second,not deletion_first)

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

    if not blocked:
        print(sql(f"""
            SELECT pid,state,wait_event_type,
                   wait_event,pg_blocking_pids(pid)
            FROM pg_stat_activity
            WHERE pid IN ({first_pid},{second_pid});
        """))

        if second.process.poll() is not None:
            print(collect(second)[-1500:])

        raise AssertionError(
            "Concurrence reelle non demontree"
        )

    print("OK - Seconde operation reellement bloquee",
          flush=True)

    first.execute("COMMIT;","FIRST_COMMITTED")
    first.close()

    second.process.wait(timeout=45)

    output = collect(second)

    if deletion_first:
        assert second.process.returncode != 0, \
            "Transaction acceptee apres suppression"

        assert any(
            f"ERROR:  {code}:" in output
            for code in ("P0001","40001","22023")
        ), output

        print("OK - Transaction tardive refusee")

    elif second.process.returncode != 0:

        # Un nouvel encherisseur peut modifier les
        # participants pendant le verrouillage.
        # La suppression doit alors etre reessayee.

        assert auction and "40001" in output, output

        assert sql(f"""
            SELECT
                EXISTS (
                    SELECT 1 FROM auth.users
                    WHERE id = '{seller}'
                )
                AND EXISTS (
                    SELECT 1 FROM public.market_listings
                    WHERE id = '{listing}'
                      AND status = 'active'
                      AND auction_bid = 150
                      AND auction_bidder_id = '{buyer_a}'
                )
                AND (SELECT coins FROM public.profiles
                     WHERE id = '{buyer_a}') = 850
                AND (SELECT coins FROM public.profiles
                     WHERE id = '{buyer_b}') = 1000;
        """) == "t", "Suppression partielle detectee"

        print("OK - Conflit 40001 sans perte de donnees")

        sql(deletion)

        print("OK - Suppression reessayee avec succes")

    else:
        print("OK - Suppression concurrente validee")

    purchased = mode == "achat_suppression"

    expected_a = 900 if purchased else 1000
    expected_status = "sold" if purchased else "cancelled"

    copy_check = (
        f"""
            EXISTS (
                SELECT 1 FROM public.user_cards
                WHERE id = '{copy}'
                  AND user_id = '{buyer_a}'
                  AND card_id = 'pc5-chousou'
            )
        """
        if purchased else
        f"""
            NOT EXISTS (
                SELECT 1 FROM public.user_cards
                WHERE id = '{copy}'
            )
        """
    )

    buyer_check = (
        f"buyer_id = '{buyer_a}'"
        if purchased else
        "buyer_id IS NULL"
    )

    assert sql(f"""
        SELECT
            NOT EXISTS (
                SELECT 1 FROM auth.users
                WHERE id = '{seller}'
            )

            AND NOT EXISTS (
                SELECT 1 FROM public.profiles
                WHERE id = '{seller}'
            )

            AND NOT EXISTS (
                SELECT 1 FROM public.user_cards
                WHERE user_id = '{seller}'
            )

            AND (SELECT coins FROM public.profiles
                 WHERE id = '{buyer_a}') = {expected_a}

            AND (SELECT coins FROM public.profiles
                 WHERE id = '{buyer_b}') = 1000

            AND ({copy_check})

            AND EXISTS (
                SELECT 1 FROM public.market_listings
                WHERE id = '{listing}'
                  AND status = '{expected_status}'
                  AND seller_id <> '{seller}'
                  AND seller_name = 'Compte supprime'
                  AND {buyer_check}
                  AND auction_bid IS NULL
                  AND auction_bidder_id IS NULL
            )

            AND NOT zenkai_private.market_copy_locked(
                '{copy}'::uuid
            )

            AND (SELECT count(*) FROM public.user_cards
                 WHERE user_id IN ({users}))
                = {1 if purchased else 0};

    """) == "t", "Integrite finale incorrecte"

    if auction:
        refunded = buyer_b if deletion_first else buyer_a

        assert sql(f"""
            SELECT
                (
                    SELECT count(*)
                    FROM zenkai_private.notification_events
                    WHERE user_id = '{refunded}'
                      AND event_key =
                          'account-refund:{listing}'
                ) = 1

                AND NOT EXISTS (
                    SELECT 1
                    FROM zenkai_private.auction_bid_receipts
                    WHERE listing_id = '{listing}'
                      AND result->>'seller_id' = '{seller}'
                );
        """) == "t", "Remboursement ou recu incorrect"

        print("OK - Reservations integralement remboursees")
        print("OK - Notification de remboursement unique")
        print("OK - Recus sans ancien identifiant vendeur")

    print("OK - Compte vendeur supprime")
    print(f"OK - Joueur A : {expected_a} Zen")
    print("OK - Joueur B : 1000 Zen")
    print("OK - Aucune duplication de carte")
    print("OK - Historique preserve et pseudonymise")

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
                        SELECT 1 FROM public.user_cards
                        WHERE id = '{copy}'
                          AND user_id NOT IN ({users})
                    ) OR EXISTS (
                        SELECT 1
                        FROM public.market_listings m
                        JOIN public.profiles p
                          ON p.id IN (
                              m.seller_id,
                              m.buyer_id,
                              m.auction_bidder_id
                          )
                        WHERE m.copy_id = '{copy}'
                          AND p.id NOT IN ({users})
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
                    WHERE copy_id = '{copy}'
                );

                DELETE FROM
                    zenkai_private.auction_settlement_failures
                WHERE listing_id IN (
                    SELECT id FROM public.market_listings
                    WHERE copy_id = '{copy}'
                );

                DELETE FROM public.market_listings
                WHERE copy_id = '{copy}';

                COMMIT;
            """)

            assert sql("""
                SELECT
                    NOT EXISTS (SELECT 1 FROM auth.users)
                    AND NOT EXISTS (SELECT 1 FROM public.profiles)
                    AND NOT EXISTS (SELECT 1 FROM public.user_cards)
                    AND NOT EXISTS (SELECT 1 FROM public.market_listings)
                    AND NOT EXISTS (
                        SELECT 1
                        FROM zenkai_private.auction_bid_receipts
                    )
                    AND NOT EXISTS (
                        SELECT 1
                        FROM zenkai_private.notification_events
                    );
            """) == "t", "Nettoyage incomplet"

            print("OK - Donnees temporaires nettoyees")

    finally:
        if guard is not None:
            guard.close()

print("===== TEST 029F REUSSI =====")
