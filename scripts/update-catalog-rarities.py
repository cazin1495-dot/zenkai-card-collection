import json
import sys
from pathlib import Path
from catalog_rarity_guard import read_registry, unique_keys

if len(sys.argv) != 2:
    raise SystemExit("Usage: python3 scripts/update-catalog-rarities.py audit.json")

registry_path = Path(__file__).resolve().parents[1] / "src/lib/catalog-rarities.json"
registry = read_registry(registry_path.read_text(encoding='utf-8'))
audit = json.loads(
    Path(sys.argv[1]).read_text(encoding='utf-8'),
    object_pairs_hook=unique_keys,
)
if not isinstance(audit, dict) or not isinstance(audit.get('catalogue'), list):
    raise ValueError('Format du catalogue invalide')

allowed = {
    "commune", "non_commune", "rare",
    "epique", "legendaire", "mythique", "duo"
}

incoming = {}

for card in audit["catalogue"]:
    card_id = card["id"]
    rarity = card["rarete_actuelle"]

    if not isinstance(card_id, str) or not card_id.strip():
        raise ValueError('Identifiant invalide')
    if not isinstance(rarity, str) or rarity not in allowed:
        raise ValueError(f'Rarete invalide : {card_id}')
    if card_id in incoming:
        raise ValueError(f'Identifiant en double : {card_id}')

    incoming[card_id] = rarity

previous = dict(registry)

for card_id, rarity in incoming.items():
    registry.setdefault(card_id, rarity)

if not all(registry.get(k) == v for k, v in previous.items()):
    raise ValueError('Modification historique interdite')

conflits = [k for k in incoming if k in previous and incoming[k] != previous[k]]
print('DIFFERENCES IGNOREES POUR PROTEGER LES RARETES :', len(conflits))
for k in conflits[:20]:
    print(f'RARETE CONSERVEE : {k} : {previous[k]}')

added = len(registry) - len(previous)

if added:
    tmp = registry_path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(registry, indent=2, ensure_ascii=False) + chr(10))
    tmp.replace(registry_path)

print("NOUVELLES CARTES AJOUTEES :", added)
print("RARETES EXISTANTES ECRASEES : 0")
print("TOTAL REGISTRE :", len(registry))
