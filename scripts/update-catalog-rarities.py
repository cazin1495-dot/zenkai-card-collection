import json
import sys
from pathlib import Path

if len(sys.argv) != 2:
    raise SystemExit("Usage: python3 scripts/update-catalog-rarities.py audit.json")

registry_path = Path(__file__).resolve().parents[1] / "src/lib/catalog-rarities.json"
registry = json.loads(registry_path.read_text())
audit = json.loads(Path(sys.argv[1]).read_text())

allowed = {
    "commune", "non_commune", "rare",
    "epique", "legendaire", "mythique", "duo"
}

incoming = {}

for card in audit["catalogue"]:
    card_id = card["id"]
    rarity = card["rarete_actuelle"]

    assert isinstance(card_id, str) and card_id.strip()
    assert rarity in allowed
    assert card_id not in incoming

    incoming[card_id] = rarity

previous = dict(registry)

for card_id, rarity in incoming.items():
    registry.setdefault(card_id, rarity)

assert all(registry[k] == v for k, v in previous.items())

added = len(registry) - len(previous)

if added:
    tmp = registry_path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(registry, indent=2, ensure_ascii=False) + chr(10))
    tmp.replace(registry_path)

print("NOUVELLES CARTES AJOUTEES :", added)
print("RARETES EXISTANTES ECRASEES : 0")
print("TOTAL REGISTRE :", len(registry))
