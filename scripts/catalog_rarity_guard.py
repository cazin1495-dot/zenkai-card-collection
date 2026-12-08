import json
import subprocess
import sys
from pathlib import Path

REGISTRY = "src/lib/catalog-rarities.json"
ROOT = Path(__file__).resolve().parents[1]

ALLOWED = {
    "commune", "non_commune", "rare",
    "epique", "legendaire", "mythique", "duo", "transcendance"
}


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Identifiant en double : {key}")
        result[key] = value
    return result


def read_registry(raw):
    data = json.loads(raw, object_pairs_hook=unique_keys)

    if not isinstance(data, dict) or not data:
        raise ValueError("Registre vide ou invalide")

    for key, rarity in data.items():
        if not key.strip():
            raise ValueError("Identifiant vide")

        if not isinstance(rarity, str) or rarity not in ALLOWED:
            raise ValueError(f"Rarete invalide : {key} = {rarity}")

    return data


def check_append_only(before, current):
    removed = sorted(before.keys() - current.keys())

    changed = sorted(
        key for key in before.keys() & current.keys()
        if before[key] != current[key]
    )

    errors = []

    for key in removed[:20]:
        errors.append(f"SUPPRESSION INTERDITE : {key}")

    for key in changed[:20]:
        errors.append(
            f"MODIFICATION INTERDITE : {key} : "
            f"{before[key]} -> {current[key]}"
        )

    if removed or changed:
        raise ValueError(
            f"{len(removed)} suppression(s), "
            f"{len(changed)} modification(s) interdites.\n"
            + "\n".join(errors)
        )

    return len(current.keys() - before.keys())


CORRECTIONS = "src/lib/catalog-rarity-corrections.json"
# Special identities (Duo/Transcendance) require a separate migration.
CORRECTABLE = ALLOWED - {"duo", "transcendance"}


def read_corrections(raw):
    entries = json.loads(raw, object_pairs_hook=unique_keys)
    if not isinstance(entries, list):
        raise ValueError("Journal de corrections invalide")
    last = {}
    for entry in entries:
        if not isinstance(entry, dict) or set(entry) != {"id", "from", "to", "reason"}:
            raise ValueError("Correction invalide")
        if any(not isinstance(value, str) or not value.strip() or value != value.strip()
               for value in entry.values()):
            raise ValueError("Champ de correction invalide")
        card = entry["id"]
        old, new = entry["from"], entry["to"]
        if old not in CORRECTABLE or new not in CORRECTABLE or old == new:
            raise ValueError("Transition interdite : " + card)
        if card in last and last[card] != old:
            raise ValueError("Historique discontinu : " + card)
        last[card] = new
    return entries


def check_corrections(before, current, previous, corrections):
    # The previously committed journal cannot be deleted or rewritten.
    if corrections[:len(previous)] != previous:
        raise ValueError("Journal historique modifie ou supprime")

    for registry, entries in ((before, previous), (current, corrections)):
        latest = {entry["id"]: entry["to"] for entry in entries}
        for card, rarity in latest.items():
            if registry.get(card) != rarity:
                raise ValueError("Correction non appliquee : " + card)

    expected = dict(before)
    for entry in corrections[len(previous):]:
        card = entry["id"]
        # An ID absent from an older base may have been added since then.
        if card not in expected:
            if card not in current:
                raise ValueError("Carte de correction absente : " + card)
            continue
        if expected[card] != entry["from"]:
            raise ValueError("Rarete de depart incorrecte : " + card)
        expected[card] = entry["to"]

    added = check_append_only(expected, current)
    changed = sum(before[card] != current[card] for card in before)
    return added, changed


def main():
    if len(sys.argv) != 2:
        raise SystemExit(
            "Usage : python3 scripts/catalog_rarity_guard.py BASE_GIT"
        )

    try:
        raw = subprocess.check_output(
            ["git", "show", f"{sys.argv[1]}:{REGISTRY}"],
            cwd=ROOT,
            encoding="utf-8",
        )

        before = read_registry(raw)
        current = read_registry(
            (ROOT / REGISTRY).read_text(encoding="utf-8")
        )

        previous = []
        journal_path = subprocess.check_output(
            ["git", "ls-tree", "--name-only", sys.argv[1], "--", CORRECTIONS],
            cwd=ROOT, encoding="utf-8",
        ).strip()
        if journal_path:
            previous = read_corrections(subprocess.check_output(
                ["git", "show", f"{sys.argv[1]}:{CORRECTIONS}"],
                cwd=ROOT, encoding="utf-8",
            ))
        corrections = read_corrections((ROOT / CORRECTIONS).read_text(encoding="utf-8"))
        added, changed = check_corrections(before, current, previous, corrections)

        print("PROTECTION DES RARETES : OK")
        print("REFERENCES HISTORIQUES :", len(before))
        print("NOUVELLES REFERENCES :", added)
        print("REFERENCES SUPPRIMEES : 0")
        print("RARETES MODIFIEES AUTORISEES :", changed)
        print("RARETES MODIFIEES NON AUTORISEES : 0")
        print("TOTAL REGISTRE :", len(current))

    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        print("PROTECTION DES RARETES : ECHEC", file=sys.stderr)
        print(error, file=sys.stderr)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
