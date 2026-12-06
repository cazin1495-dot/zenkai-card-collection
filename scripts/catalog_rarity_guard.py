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

        added = check_append_only(before, current)

        print("PROTECTION DES RARETES : OK")
        print("REFERENCES HISTORIQUES :", len(before))
        print("NOUVELLES REFERENCES :", added)
        print("REFERENCES SUPPRIMEES : 0")
        print("RARETES MODIFIEES : 0")
        print("TOTAL REGISTRE :", len(current))

    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        print("PROTECTION DES RARETES : ECHEC", file=sys.stderr)
        print(error, file=sys.stderr)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
