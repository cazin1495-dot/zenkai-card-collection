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



import json
import sys

mode = sys.argv[1]

assert mode in (
    "zen_identique",
    "zen_limite",
    "stock_gratuit",
    "stock_bonus",
    "stock_recompense",
)

user = seller
request_a = str(uuid.uuid4())
request_b = str(uuid.uuid4())
probe_request = str(uuid.uuid4())

paid = mode.startswith("zen_")
identical = mode == "zen_identique"

pack = "zenkai" if paid else "shonen"
reward = "'rare'" if mode == "stock_recompense" else "NULL"
bonus = "true" if mode == "stock_bonus" else "false"

count = 5

def opening(req):
    return (
        f"public.open_boosters("
        f"'{pack}',{count},'{req}',{reward},{bonus})"
    )

def auth():
    return f"""
        SET LOCAL ROLE authenticated;

        SELECT set_config(
            'request.jwt.claims','{{}}',true
        );

        SELECT set_config(
            'request.jwt.claim.sub','{user}',true
        );
    """

def marker(lines, prefix):
    found = [
        line[len(prefix):]
        for line in lines
        if line.startswith(prefix)
    ]

    assert len(found) == 1, (
        f"Resultat {prefix} introuvable"
    )

    return found[0]

def snapshot():
    return f"""
        SELECT 'STATE:' || jsonb_build_object(
            'profile',to_jsonb(p),

            'copies',(
                SELECT coalesce(
                    jsonb_agg(to_jsonb(c) ORDER BY c.id),
                    '[]'::jsonb
                )
                FROM public.user_cards c
                WHERE c.user_id = p.id
            ),

            'receipts',(
                SELECT coalesce(
                    jsonb_agg(
                        to_jsonb(r) ORDER BY r.request_id
                    ),
                    '[]'::jsonb
                )
                FROM zenkai_private.opening_receipts r
                WHERE r.user_id = p.id
            ),

            'pity',(
                SELECT to_jsonb(b)
                FROM public.booster_pity b
                WHERE b.user_id = p.id
            )
        )::text
        FROM public.profiles p
        WHERE p.id = '{user}';
    """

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

    return lines

guard = None
first = None
second = None
setup_started = False

print("===== SCENARIO :",mode,"=====",flush=True)

try:
    guard = Session("zenkai029e_guard")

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
            AND NOT EXISTS (
                SELECT 1
                FROM zenkai_private.opening_receipts
            );
    """) == "t", "Beta2 doit etre vide"

    setup_started = True

    print("Compte temporaire :",user,flush=True)

    sql(f"""
        INSERT INTO auth.users(id,email)
        VALUES ('{user}','{user}@test029e.invalid');

        UPDATE public.profiles
        SET coins = 1000000000
        WHERE id = '{user}';
    """)

    # Determiner le tarif officiel par une ouverture
    # de simulation, annulee integralement.

    cost = 0

    if paid:
        probe = sql(f"""
            BEGIN;
            {auth()}

            SELECT 'COST:' ||
                ({opening(probe_request)}->>'zen_cost');

            ROLLBACK;
        """)

        cost = int(marker(
            probe.splitlines(),"COST:"
        ))

        assert cost > 0

    initial_coins = cost + 1 if paid else 1000

    stock = count if mode == "stock_gratuit" else 0
    bonus_stock = count if mode == "stock_bonus" else 0
    reward_stock = count if mode == "stock_recompense" else 0

    sql(f"""
        UPDATE public.profiles
        SET coins = {initial_coins},
            boosters_stored = {stock},
            stock_updated_at = clock_timestamp(),
            bonus_boosters = {bonus_stock},
            reward_packs = jsonb_build_object(
                'rare',{reward_stock}
            )
        WHERE id = '{user}';
    """)

    print(
        f"OK - Ressources preparees, cout : {cost} Zen",
        flush=True
    )

    first = Session("zenkai029e_first")

    lines = first.execute(f"""
        BEGIN;
        SET LOCAL statement_timeout = '40s';
        SET LOCAL idle_in_transaction_session_timeout = '90s';

        {auth()}

        SELECT 'RESULT:' || {opening(request_a)}::text;

        RESET ROLE;

        {snapshot()}

        SELECT pg_backend_pid();
    ""","FIRST_READY")

    result_a = json.loads(marker(lines,"RESULT:"))
    state_a = json.loads(marker(lines,"STATE:"))

    first_pid = int([
        line for line in lines
        if line.isdigit()
    ][-1])

    assert result_a["opened"] == count
    assert result_a["zen_cost"] == cost

    assert len(state_a["copies"]) == count * 5, \
        "Nombre de cartes inattendu"

    assert len(state_a["receipts"]) == 1

    p = state_a["profile"]

    assert p["boosters_opened_total"] == count

    assert p["coins"] >= 0

    if mode == "zen_limite":
        available = p["coins"]
        needed = cost
        expected_error = "Solde Zen insuffisant"

    elif mode == "stock_gratuit":
        available = p["boosters_stored"]
        needed = count
        expected_error = "Stock de boosters insuffisant"

    elif mode == "stock_bonus":
        available = p["bonus_boosters"]
        needed = count
        expected_error = "Stock bonus insuffisant"

    elif mode == "stock_recompense":
        available = p["reward_packs"].get("rare",0)
        needed = count
        expected_error = "Stock de recompenses insuffisant"

    if not identical:
        assert available < needed, (
            f"Ressources apres ouverture : {available}, "
            f"besoin : {needed}. "
            "Une recompense peut avoir modifie le stock."
        )

    print("OK - Premiere ouverture : 25 cartes",flush=True)

    # Connexion concurrente du meme joueur.

    second = Session("zenkai029e_second")

    lines = second.execute(f"""
        BEGIN;
        SET LOCAL statement_timeout = '45s';
        SET LOCAL lock_timeout = '40s';

        {auth()}

        SELECT pg_backend_pid();
    ""","SECOND_READY")

    second_pid = int([
        line for line in lines
        if line.isdigit()
    ][-1])

    assert first_pid != second_pid

    req = request_a if identical else request_b

    second.process.stdin.write(
        "\\set VERBOSITY verbose\n"
        + f"""
            SELECT 'RESULT:' || {opening(req)}::text;
            COMMIT;
        """
        + "\n\\q\n"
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

    print("OK - Seconde ouverture reellement bloquee",
          flush=True)

    first.execute("COMMIT;","FIRST_COMMITTED")
    first.close()

    second.process.wait(timeout=45)

    output = collect(second)

    if identical:
        assert second.process.returncode == 0, output

        result_b = json.loads(
            marker(output,"RESULT:")
        )

        assert result_a == result_b, \
            "Recu identique non restitue"

        print("OK - Requete identique sans nouveau tirage")

    else:
        assert second.process.returncode != 0, \
            "Ouverture supplementaire acceptee"

        assert expected_error in "\n".join(output), output

        print("OK - Stock ou solde insuffisant detecte")

    state_b = json.loads(marker(
        sql(snapshot()).splitlines(),
        "STATE:"
    ))

    assert state_a == state_b, \
        "Modification inattendue apres concurrence"

    # Rejouer le premier identifiant une nouvelle fois.

    replay = sql(f"""
        BEGIN;
        {auth()}

        SELECT 'RESULT:' || {opening(request_a)}::text;

        COMMIT;
    """)

    assert json.loads(marker(
        replay.splitlines(),"RESULT:"
    )) == result_a

    state_c = json.loads(marker(
        sql(snapshot()).splitlines(),
        "STATE:"
    ))

    assert state_c == state_a, \
        "Modification apres repetition"

    print("OK - 25 cartes et un seul recu")
    print("OK - Aucun double debit ni double tirage")
    print("OK - Profil, stocks et pity inchanges apres conflit")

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

                DELETE FROM auth.users
                WHERE id = '{user}';

                COMMIT;
            """)

            assert sql(f"""
                SELECT
                    NOT EXISTS (
                        SELECT 1 FROM auth.users
                        WHERE id = '{user}'
                    )
                    AND NOT EXISTS (
                        SELECT 1 FROM public.profiles
                        WHERE id = '{user}'
                    )
                    AND NOT EXISTS (
                        SELECT 1 FROM public.user_cards
                        WHERE user_id = '{user}'
                    )
                    AND NOT EXISTS (
                        SELECT 1
                        FROM zenkai_private.opening_receipts
                        WHERE user_id = '{user}'
                    )
                    AND NOT EXISTS (
                        SELECT 1 FROM public.booster_pity
                        WHERE user_id = '{user}'
                    )
                    AND NOT EXISTS (
                        SELECT 1
                        FROM zenkai_private.card_discoveries
                        WHERE user_id = '{user}'
                    );
            """) == "t", "Nettoyage incomplet"

            print("OK - Donnees temporaires nettoyees")

    finally:
        if guard is not None:
            guard.close()

print("===== TEST 029E REUSSI =====")
