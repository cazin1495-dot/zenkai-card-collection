#!/usr/bin/env python3
"""Zenkai : ajout du lot Sport valide. Simulation par defaut."""
import argparse
import collections
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile

EXPECTED_SHA = '514a526de1eda2c9b88ac744735c6583f8a7e99331f3ac6adf2594f868580eb9'
EXPECTED_RARITIES = {'mythique':20,'legendaire':34,'epique':42,'rare':49,'non_commune':70,'commune':83}
# Rôles éditoriaux pour les boosters, pas jugement moral définitif.
ANTAGONISTS = {
    7128,6756,7129,7143,7127,7130,7124,7126,7133,7162,21712,29136,29137, # Beyblade
    39094,23294,23330,38506,46879,54531,227596,54527,54529,226230, # Beyblade: Metal Fusion
    133961,216450,134508,271205,265579,271210, # Beyblade Burst
    317657,320046,370677,320043,320047,370666,370672,370679,317665,370667,370673,370674,370675, # Beyblade X
    122987,122990,122985,122986, # All Out!!
    149002,149001, # Number24
    36725,40929,42204, # Giant Killing
    62993,70817,70819, # Area no Kishi
    17114,22806,20063,27566,27568, # Whistle!
    213499,213503,213498,213504,213500,213501,213502, # Burning Kabaddi
    263428,263427,263429,270186,270188,270187,270184,270185,264663,264664,264665,264666,264662, # Ryman's Club
    254146,254170,254145,254153,254168,254147,254152,254154,254159,254160,254167,254141,254142,254143,254144,254150,254151,254156,254157, # Futsal Boys!!!!!
    203127,203132,203126,203125,203124,203129,203128,203131, # 2.43: Seiin Koukou Danshi Volley-bu
}

def check(ok, message):
    if not ok: raise SystemExit('ARRET : '+message)

def unique_object(pairs):
    d={}
    for key,value in pairs:
        check(key not in d, 'Cle JSON dupliquee : '+key)
        d[key]=value
    return d

def dump(obj):
    return json.dumps(obj,ensure_ascii=False,indent=2)+'\n'

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply',action='store_true',help='Ecrire les trois fichiers apres validation')
    args=parser.parse_args()
    root=Path.cwd()
    base=root/'src/lib'
    source=root/'ZENKAI_SPORT_RARETES_PROPOSEES.json'
    registry_path=base/'catalog-rarities.json'
    queries_path=base/'queries.ts'
    destination=base/'static-catalogue/part-13.ts'
    check(all(p.is_file() for p in (source,registry_path,queries_path,base/'static-catalogue/part-12.ts')), 'Lancer depuis la racine du depot, avec le JSON propose et part-12.ts')
    check(not destination.exists(), 'part-13.ts existe deja ; aucune reecriture')
    subprocess.run(['python3','scripts/catalog_rarity_guard.py','HEAD'],check=True)
    raw=source.read_bytes()
    check(hashlib.sha256(raw).hexdigest()==EXPECTED_SHA,'Empreinte du fichier Sport incorrecte')
    data=json.loads(raw,object_pairs_hook=unique_object)
    check(data.get('categorie_prevue')=='sport' and len(data['series'])==13,'Lot Sport incorrect')
    registry_raw=registry_path.read_bytes()
    previous=json.loads(registry_raw,object_pairs_hook=unique_object)
    check(len(previous)==6358,'Le registre ne contient plus exactement 6358 references ; revoir le lot')
    queries_raw=queries_path.read_bytes()
    queries=queries_raw.decode('utf-8')
    anchor='import("./static-catalogue/part-12"),'
    check(queries.count(anchor)==1,'Import part-12 introuvable ou multiple')
    check('static-catalogue/part-13' not in queries,'Import part-13 deja present')
    check(queries.count('cards-v131')==1 and 'cards-v132' not in queries,'Version de cache inattendue')
    new_queries=queries.replace(anchor,anchor+'\n    import("./static-catalogue/part-13"),').replace('cards-v131','cards-v132')
    texts=[p.read_text(encoding='utf-8') for p in base.rglob('*.ts') if not p.name.endswith('.test.ts')]
    all_text='\n'.join(texts)
    static_ids=set(re.findall(r'''["'](al-\d+)["']''',all_text))
    image_ids=set(re.findall(r'/character/(?:large|medium)/[bn]?(\d+)[.-]',all_text))
    sort=max([120000]+[int(x) for x in re.findall(r'["\']?sort_order["\']?\s*:\s*(\d+)',all_text)])
    cards=[]; seen=set(); images=set(); names=set(); roles=collections.Counter(); rarities=collections.Counter()
    for series in data['series']:
        label=series['anime']
        for c in series['personnages']:
            aid=c['id_anilist']; cid=c['id_zenkai_propose']; name=' '.join(c['nom'].split()); url=c['image_url']; rarity=c['rarete_proposee']
            check(isinstance(aid,int) and aid>0 and cid==f'al-{aid}','Identifiant invalide : '+str(cid))
            check(cid not in previous and cid not in static_ids and cid not in seen and str(aid) not in image_ids,'Collision identifiant/image : '+cid)
            check(url.startswith('https://') and not url.endswith('/default.jpg') and url not in images and url not in all_text,'Illustration invalide ou dupliquee : '+cid)
            check(rarity in EXPECTED_RARITIES,'Rarete invalide : '+cid)
            check(c.get('rarete_validee') in (None,rarity),'Rarete validee contradictoire : '+cid)
            check(bool(name) and (label.casefold(),name.casefold()) not in names,'Nom duplique dans la serie : '+name)
            role='antagoniste' if aid in ANTAGONISTS else 'protagoniste'
            sort+=1
            cards.append(dict(id=cid,name=name,title=f'{label} • {name}',rarity=rarity,description=f'Personnage de {label}.',sort_order=sort,category='sport',series=label,role=role,pack_ids=['sport',role],image_url=url,popularity=max(0,int(c.get('favoris') or 0))))
            seen.add(cid);images.add(url);names.add((label.casefold(),name.casefold()));roles[role]+=1;rarities[rarity]+=1
    check(len(cards)==298 and dict(rarities)==EXPECTED_RARITIES,'Nombre ou raretes differents du lot valide')
    check(dict(roles)=={'protagoniste': 192, 'antagoniste': 106},'Repartition des roles inattendue')
    check(ANTAGONISTS <= {c['id_anilist'] for s in data['series'] for c in s['personnages']},'Role assigne a un ID absent')
    registry=dict(previous)
    for c in cards: registry[c['id']]=c['rarity']
    check(len(registry)==6656 and all(registry[k]==v for k,v in previous.items()),'Protection historique non respectee')
    part='import type { Card } from "../cards";\n\nconst cards: Card[] = [\n'+''.join('  '+json.dumps(c,ensure_ascii=False)+',\n' for c in cards)+'];\n\nexport default cards;\n'
    print('===== LOT SPORT VALIDE =====')
    for r,n in rarities.items(): print(r,':',n)
    print('===== ROLES =====')
    for r,n in roles.items(): print(r,':',n)
    for c in cards:
        if c['role']=='antagoniste': print(c['series'],'-',c['name'])
    print('COLLISIONS STATIQUES : 0')
    print('ANCIENNES RARETES MODIFIEES : 0')
    print('NOUVELLES CARTES :',len(cards))
    print('TOTAL REGISTRE PROJETE :',len(registry))
    print('SPORT PROJETE : 1075')
    if not args.apply:
        print('SIMULATION REUSSIE - AUCUN FICHIER MODIFIE');return
    # Préparer les fichiers avant remplacement ; restaurer les originaux si échec.
    updates=[(destination,part.encode('utf-8'),None),(registry_path,dump(registry).encode('utf-8'),registry_raw),(queries_path,new_queries.encode('utf-8'),queries_raw)]
    staged=[]; written=[]
    try:
        for p,content,old in updates:
            with tempfile.NamedTemporaryFile(dir=p.parent,prefix='.sport-',delete=False) as f:
                staged.append((p,Path(f.name),old));f.write(content)
        for p,tmp,old in staged:
            check((not p.exists()) if old is None else p.read_bytes()==old,'Modification concurrente : '+str(p))
            if old is not None: tmp.chmod(p.stat().st_mode & 0o777)
            else: tmp.chmod(0o644)
            tmp.replace(p);written.append((p,old))
        subprocess.run(['python3','scripts/catalog_rarity_guard.py','HEAD'],check=True)
    except BaseException:
        for p,old in reversed(written):
            if old is None: p.unlink(missing_ok=True)
            else: p.write_bytes(old)
        raise
    finally:
        for _,tmp,_ in staged: tmp.unlink(missing_ok=True)
    print('298 CARTES SPORT INTEGREES - CACHE cards-v132')

if __name__=='__main__': main()
