import os
import queue
import subprocess
import threading
import time
import uuid

seller, buyer_a, buyer_b, copy, request = [
    str(uuid.uuid4()) for _ in range(5)
]

request_a = str(uuid.uuid4())
request_b = str(uuid.uuid4())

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


guard = None
first = None
second = None
setup_started = False

try:
    # Suspendre temporairement le calcul de la Bourse
    # pour ne pas inclure les joueurs de test.

    guard = Session("zenkai029b_guard")

    guard.execute("""
        SET statement_timeout = '15s';
        SELECT pg_advisory_lock(6756,21);
    """, "GUARD_READY")

    assert sql("""
        SELECT
            (SELECT count(*) FROM auth.users) = 0
            AND (SELECT count(*) FROM public.profiles) = 0
            AND (SELECT count(*) FROM public.user_cards) = 0
            AND (SELECT count(*) FROM public.market_listings) = 0
            AND (SELECT count(*) FROM public.trade_offers) = 0;
    """) == "t", "Beta2 doit etre vide"

    print("OK - Beta2 vide avant les tests", flush=True)
    print("Identifiants temporaires :", users, flush=True)

    setup_started = True

    listing = sql(f"""
        BEGIN;

        INSERT INTO auth.users(id,email)
        VALUES
            ('{seller}','{seller}@test029b.invalid'),
            ('{buyer_a}','{buyer_a}@test029b.invalid'),
            ('{buyer_b}','{buyer_b}@test029b.invalid');

        INSERT INTO public.user_cards(id,user_id,card_id)
        VALUES ('{copy}','{seller}','pc5-chousou');

        DO $$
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

            PERFORM public.create_market_auction(
                '{copy}',100,60,NULL::bigint,'{request}'
            );
        END;
        $$;

        COMMIT;

        SELECT id FROM public.market_listings
        WHERE copy_id = '{copy}';
    """)

    listing = str(uuid.UUID(listing))

    print("OK - Trois comptes et une annonce prepares",
          flush=True)

    # Connexion A : acheter sans valider la transaction.
    first = Session("zenkai029b_buyer_a")

    first.execute(f"""
        BEGIN;
        SET LOCAL statement_timeout = '20s';
        SET LOCAL idle_in_transaction_session_timeout = '90s';
        SET LOCAL ROLE authenticated;

        SELECT set_config(
            'request.jwt.claims','{{}}',true
        );

        SELECT set_config(
            'request.jwt.claim.sub','{buyer_a}',true
        );

        SELECT public.place_market_bid(
            '{listing}',100,'{request_a}'
        );
    """, "FIRST_PURCHASE_READY")

    print("OK - Enchere A executee, verrou maintenu", flush=True)


    # Identifier le processus reel de la connexion A.

    first_pid = int([
        line for line in first.execute(
            "SELECT pg_backend_pid();",
            "FIRST_PID"
        ) if line.isdigit()
    ][-1])

    # Preparer une seconde session independante.

    second = Session("zenkai029b_buyer_b")

    second_pid = int([
        line for line in second.execute(f"""
            BEGIN;
            SET LOCAL statement_timeout = '45s';
            SET LOCAL lock_timeout = '40s';
            SET LOCAL ROLE authenticated;

            SELECT set_config(
                'request.jwt.claims','{{}}',true
            );

            SELECT set_config(
                'request.jwt.claim.sub','{buyer_b}',true
            );

            SELECT pg_backend_pid();
        """, "SECOND_READY")
        if line.isdigit()
    ][-1])

    assert first_pid != second_pid, \
        "Connexions non independantes"

    print(
        f"OK - Deux processus distincts : "
        f"{first_pid} et {second_pid}",
        flush=True
    )

    # Lancer B pendant que A conserve son verrou.

    second.process.stdin.write("\\set VERBOSITY verbose\n" + f"""
        SELECT public.place_market_bid(
            '{listing}',150,'{request_b}'
        );
        COMMIT;
    """ + "\n\\q\n")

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

    def remaining_output(session):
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

    if not blocked:
        print("DIAG - Etat des processus :", flush=True)

        print(sql(f"""
            SELECT pid,state,wait_event_type,
                   wait_event,pg_blocking_pids(pid)
            FROM pg_stat_activity
            WHERE pid IN ({first_pid},{second_pid});
        """), flush=True)

        if second.process.poll() is not None:
            print(
                remaining_output(second)[-1500:],
                flush=True
            )

        raise AssertionError(
            "Concurrence reelle non demontree"
        )

    print("OK - Encherisseur B reellement bloque par A",
          flush=True)

    first.execute("COMMIT;", "FIRST_COMMITTED")
    first.close()

    print("OK - Transaction A validee", flush=True)

    second.process.wait(timeout=45)

    error = remaining_output(second)


    assert second.process.returncode != 0, \
        "Transaction concurrente non controlee"

    assert "40001" in error, error
    assert "Enchere modifiee" in error, error

    print("OK - Conflit concurrent 40001 detecte")

    # La tentative concurrente rejetee
    # ne doit avoir debite aucun Zen.

    assert sql(f"""
        SELECT
            (SELECT coins FROM public.profiles
             WHERE id = '{seller}') = 1000
            AND (SELECT coins FROM public.profiles
                 WHERE id = '{buyer_a}') = 900
            AND (SELECT coins FROM public.profiles
                 WHERE id = '{buyer_b}') = 1000
            AND EXISTS (
                SELECT 1 FROM public.market_listings
                WHERE id = '{listing}'
                  AND status = 'active'
                  AND auction_bid = 100
                  AND auction_bidder_id = '{buyer_a}'
                  AND auction_bid_count = 1
            )
            AND NOT EXISTS (
                SELECT 1
                FROM zenkai_private.auction_bid_receipts
                WHERE request_id = '{request_b}'
            );
    """) == "t", "Reservation initiale invalide"

    print("OK - Aucun debit lors du conflit")

    # Reessayer avec le meme identifiant de requete.
    # Verifier aussi la repetition idempotente.

    sql(f"""
        BEGIN;
        SET LOCAL ROLE authenticated;

        DO $$
        DECLARE
            r jsonb;
            replay jsonb;
        BEGIN
            PERFORM set_config(
                'request.jwt.claims','{{}}',true
            );

            PERFORM set_config(
                'request.jwt.claim.sub','{buyer_b}',true
            );

            r := public.place_market_bid(
                '{listing}',150,'{request_b}'
            );

            replay := public.place_market_bid(
                '{listing}',150,'{request_b}'
            );

            IF r IS DISTINCT FROM replay THEN
                RAISE EXCEPTION 'Repetition non idempotente';
            END IF;

            IF (r->>'debited')::bigint
                IS DISTINCT FROM 150::bigint THEN
                RAISE EXCEPTION 'Debit incorrect';
            END IF;
        END;
        $$;

        COMMIT;
    """)

    print("OK - Nouvelle tentative acceptee")
    print("OK - Repetition sans double debit")

    assert sql(f"""
        SELECT
            (SELECT coins FROM public.profiles
             WHERE id = '{seller}') = 1000

            AND (SELECT coins FROM public.profiles
                 WHERE id = '{buyer_a}') = 1000

            AND (SELECT coins FROM public.profiles
                 WHERE id = '{buyer_b}') = 850

            AND EXISTS (
                SELECT 1 FROM public.market_listings
                WHERE id = '{listing}'
                  AND status = 'active'
                  AND auction_bid = 150
                  AND auction_bidder_id = '{buyer_b}'
                  AND auction_bid_count = 2
            )

            AND (
                (SELECT sum(coins)
                 FROM public.profiles
                 WHERE id IN ({users}))
                +
                (SELECT auction_bid
                 FROM public.market_listings
                 WHERE id = '{listing}')
            ) = 3000

            AND (SELECT count(*) FROM public.user_cards
                 WHERE user_id IN ({users})) = 1

            AND (SELECT user_id FROM public.user_cards
                 WHERE id = '{copy}') = '{seller}'::uuid

            AND (
                SELECT count(*)
                FROM zenkai_private.auction_bid_receipts
                WHERE listing_id = '{listing}'
            ) = 2

            AND (
                SELECT count(*)
                FROM zenkai_private.notification_events
                WHERE user_id = '{buyer_a}'
                  AND event_key =
                      'outbid:{listing}:2'
            ) = 1;
    """) == "t", "Integrite des encheres invalide"

    print("OK - Vendeur : 1000 Zen")
    print("OK - Joueur A rembourse : 1000 Zen")
    print("OK - Joueur B : 850 Zen")
    print("OK - Reservation : 150 Zen")
    print("OK - Conservation exacte des 3000 Zen")
    print("OK - Notification de remboursement unique")
    print("OK - Carte originale preservee")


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
                        FROM public.market_listings
                        WHERE copy_id = '{copy}'
                          AND (
                              seller_id NOT IN ({users})
                              OR buyer_id NOT IN ({users})
                              OR auction_bidder_id NOT IN ({users})
                          )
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

            assert sql(f"""
                SELECT
                    NOT EXISTS (
                        SELECT 1 FROM auth.users
                        WHERE id IN ({users})
                    )
                    AND NOT EXISTS (
                        SELECT 1 FROM public.profiles
                        WHERE id IN ({users})
                    )
                    AND NOT EXISTS (
                        SELECT 1 FROM public.user_cards
                        WHERE id = '{copy}'
                    )
                    AND NOT EXISTS (
                        SELECT 1 FROM public.market_listings
                        WHERE copy_id = '{copy}'
                    )
                    AND NOT EXISTS (
                        SELECT 1
                        FROM zenkai_private.notification_events
                        WHERE user_id IN ({users})
                    );
            """) == "t", "Nettoyage incomplet"

            print("OK - Donnees temporaires nettoyees")

    finally:
        if guard is not None:
            guard.close()

print("===== TEST 029B REUSSI =====")
