import argparse
import json
import os
import sys
import tempfile
from pathlib import Path

from catalog_rarity_guard import (
    ALLOWED,
    check_append_only,
    read_registry,
    unique_keys,
)


REGISTRY = (
    Path(__file__).resolve().parents[1]
    / "src/lib/catalog-rarities.json"
)


def read_incoming(raw):
    audit = json.loads(raw, object_pairs_hook=unique_keys)

    if (
        not isinstance(audit, dict)
        or not isinstance(audit.get("catalogue"), list)
        or not audit["catalogue"]
    ):
        raise ValueError("Format du catalogue invalide ou vide")

    incoming = {}

    for card in audit["catalogue"]:
        if not isinstance(card, dict):
            raise ValueError("Carte invalide")

        card_id = card.get("id")
        rarity = card.get("rarete_actuelle")

        if (
            not isinstance(card_id, str)
            or not card_id.strip()
            or card_id != card_id.strip()
        ):
            raise ValueError("Identifiant invalide")

        if not isinstance(rarity, str) or rarity not in ALLOWED:
            raise ValueError(f"Rarete invalide : {card_id}")

        if card_id in incoming:
            raise ValueError(f"Identifiant en double : {card_id}")

        incoming[card_id] = rarity

    return incoming


def update_registry(
    registry_path,
    audit_path,
    *,
    dry_run=False,
    ignore_conflicts=False,
):
    original = registry_path.read_bytes()
    previous = read_registry(original.decode("utf-8"))

    incoming = read_incoming(
        audit_path.read_text(encoding="utf-8")
    )

    conflicts = {
        card_id: (previous[card_id], rarity)
        for card_id, rarity in incoming.items()
        if card_id in previous
        and previous[card_id] != rarity
    }

    if conflicts:
        print("CONFLITS DE RARETE :", len(conflicts))

        for card_id, values in list(conflicts.items())[:20]:
            print(
                f"CONFLIT : {card_id} : "
                f"{values[0]} -> {values[1]}"
            )

        if not ignore_conflicts:
            raise ValueError(
                "Import bloque : conflits historiques. "
                "Aucune carte enregistree."
            )

    current = dict(previous)

    for card_id, rarity in incoming.items():
        current.setdefault(card_id, rarity)

    added = check_append_only(previous, current)

    if added and not dry_run:
        content = json.dumps(
            current, indent=2, ensure_ascii=False
        ) + chr(10)

        assert read_registry(content) == current

        tmp = None

        try:
            with tempfile.NamedTemporaryFile(
                mode="w",
                encoding="utf-8",
                dir=registry_path.parent,
                prefix=".catalog-rarities-",
                suffix=".tmp",
                delete=False,
            ) as handle:
                tmp = Path(handle.name)
                handle.write(content)
                handle.flush()
                os.fsync(handle.fileno())

            os.chmod(tmp, registry_path.stat().st_mode & 0o777)

            if registry_path.read_bytes() != original:
                raise ValueError(
                    "Registre modifie pendant la preparation"
                )

            os.replace(tmp, registry_path)

        finally:
            if tmp is not None and tmp.exists():
                tmp.unlink()

    return {
        "added": added,
        "conflicts": len(conflicts),
        "total": len(current),
        "dry_run": dry_run,
    }


def main():
    parser = argparse.ArgumentParser(
        description="Ajout protege au registre Zenkai"
    )

    parser.add_argument("audit", type=Path)

    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Simuler sans modifier le registre",
    )

    parser.add_argument(
        "--ignore-conflicts",
        action="store_true",
        help="Conserver les anciennes raretes malgre les conflits",
    )

    args = parser.parse_args()

    try:
        result = update_registry(
            REGISTRY,
            args.audit,
            dry_run=args.dry_run,
            ignore_conflicts=args.ignore_conflicts,
        )

        print(
            "MODE :",
            "SIMULATION" if args.dry_run else "IMPORT",
        )

        print(
            "NOUVELLES CARTES PREVUES :"
            if args.dry_run
            else "NOUVELLES CARTES AJOUTEES :",
            result["added"],
        )

        print("CONFLITS CONSERVES :", result["conflicts"])
        print("RARETES EXISTANTES ECRASEES : 0")
        print("TOTAL REGISTRE PREVU :" if args.dry_run
              else "TOTAL REGISTRE :", result["total"])

        if args.dry_run:
            print("AUCUNE ECRITURE EFFECTUEE")

    except (ValueError, OSError) as error:
        print("IMPORT REFUSE :", error, file=sys.stderr)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
