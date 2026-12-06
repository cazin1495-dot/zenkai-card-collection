import csv
import sys
from catalog_rarity_guard import ROOT, REGISTRY, read_registry


def main():
    registry = read_registry(
        (ROOT / REGISTRY).read_text(encoding="utf-8")
    )

    database = {}
    identity_errors = []

    for row in csv.reader(sys.stdin):
        card_id, rarity, trans, custom = row

        if card_id in database:
            raise ValueError(f"Doublon SQL : {card_id}")

        if trans not in ("t", "f") or custom not in ("t", "f"):
            raise ValueError(f"Identite invalide : {card_id}")

        database[card_id] = rarity

        expected_trans = (
            rarity == "transcendance"
            or card_id == "c5-emma-tr"
        )

        expected_custom = rarity == "transcendance"

        if (
            (trans == "t") != expected_trans
            or (custom == "t") != expected_custom
        ):
            identity_errors.append(card_id)

    missing_sql = sorted(registry.keys() - database.keys())
    missing_registry = sorted(database.keys() - registry.keys())

    differences = [
        k for k in sorted(registry.keys() & database.keys())
        if registry[k] != database[k]
    ]

    print("CARTES REGISTRE :", len(registry))
    print("CARTES SUPABASE :", len(database))

    for label, errors in [
        ("ABSENTES SQL", missing_sql),
        ("ABSENTES REGISTRE", missing_registry),
        ("DIFFERENCES RARETE", differences),
        ("DIFFERENCES IDENTITE", identity_errors),
    ]:
        print(label, ":", len(errors))

        for card_id in errors[:5]:
            print("  ", card_id)

    if any([
        missing_sql,
        missing_registry,
        differences,
        identity_errors,
    ]):
        raise SystemExit("SYNCHRONISATION : ECHEC")

    print("SYNCHRONISATION : OK")


if __name__ == "__main__":
    main()
