#!/usr/bin/env python3
"""Zenkai : ajout du lot Seinen valide. Simulation par defaut."""
import argparse
import collections
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile

EXPECTED_SHA = 'ff1dbac91d1a40c4237775a60384650aad9b9033c93d1319297552c3dbcc82b1'
EXPECTED_RARITIES = {'mythique':14,'legendaire':26,'epique':27,'rare':36,'non_commune':43,'commune':33}
# Rôles éditoriaux pour les boosters, pas jugement moral définitif.
ANTAGONISTS = {
    200406,200404,200405,200408,200410,200343, # Shadows House
    742,2325,2324,16832,2329,2330,2331, # Elfen Lied
    89968,89969,89964,89967,89971,89972,130543,130551,130547,130545,130548, # 91 Days
    19123,19125,133943, # 7SEEDS
    133823,33887,136990,136992,138647,133824,139935,135272, # Dororo
    89365,129807, # Erased
    308986, # Skip to Loafer
    132444, # High Score Girl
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
    source=root/'ZENKAI_SEINEN_RARETES_PROPOSEES.json'
    registry_path=base/'catalog-rarities.json'
    queries_path=base/'queries.ts'
    destination=base/'static-catalogue/part-12.ts'
    check(all(p.is_file() for p in (source,registry_path,queries_path,base/'static-catalogue/part-11.ts')), 'Lancer depuis la racine du depot, avec le JSON propose et part-11.ts')
    check(not destination.exists(), 'part-12.ts existe deja ; aucune reecriture')
    subprocess.run(['python3','scripts/catalog_rarity_guard.py','HEAD'],check=True)
    raw=source.read_bytes()
    check(hashlib.sha256(raw).hexdigest()==EXPECTED_SHA,'Empreinte du fichier Seinen incorrecte')
    data=json.loads(raw,object_pairs_hook=unique_object)
    registry_raw=registry_path.read_bytes()
    previous=json.loads(registry_raw,object_pairs_hook=unique_object)
    check(len(previous)==6179,'Le registre ne contient plus exactement 6179 references ; revoir le lot')
    queries_raw=queries_path.read_bytes()
    queries=queries_raw.decode('utf-8')
    anchor='import("./static-catalogue/part-11"),'
    check(queries.count(anchor)==1,'Import part-11 introuvable ou multiple')
    check('static-catalogue/part-12' not in queries,'Import part-12 deja present')
    check(queries.count('cards-v130')==1 and 'cards-v131' not in queries,'Version de cache inattendue')
    new_queries=queries.replace(anchor,anchor+'\n    import("./static-catalogue/part-12"),').replace('cards-v130','cards-v131')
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
            check(bool(name) and (label.casefold(),name.casefold()) not in names,'Nom duplique dans la serie : '+name)
            role='antagoniste' if aid in ANTAGONISTS else 'protagoniste'
            sort+=1
            cards.append(dict(id=cid,name=name,title=f'{label} • {name}',rarity=rarity,description=f'Personnage de {label}.',sort_order=sort,category='seinen',series=label,role=role,pack_ids=['seinen',role],image_url=url,popularity=max(0,int(c.get('favoris') or 0))))
            seen.add(cid);images.add(url);names.add((label.casefold(),name.casefold()));roles[role]+=1;rarities[rarity]+=1
    check(len(cards)==179 and dict(rarities)==EXPECTED_RARITIES,'Nombre ou raretes differents du lot valide')
    check(ANTAGONISTS <= {c['id_anilist'] for s in data['series'] for c in s['personnages']},'Role assigne a un ID absent')
    registry=dict(previous)
    for c in cards: registry[c['id']]=c['rarity']
    check(len(registry)==6358 and all(registry[k]==v for k,v in previous.items()),'Protection historique non respectee')
    part='import type { Card } from "../cards";\n\nconst cards: Card[] = [\n'+''.join('  '+json.dumps(c,ensure_ascii=False)+',\n' for c in cards)+'];\n\nexport default cards;\n'
    print('===== LOT SEINEN VALIDE =====')
    for r,n in rarities.items(): print(r,':',n)
    print('===== ROLES =====')
    for r,n in roles.items(): print(r,':',n)
    for c in cards:
        if c['role']=='antagoniste': print(c['series'],'-',c['name'])
    print('COLLISIONS STATIQUES : 0')
    print('ANCIENNES RARETES MODIFIEES : 0')
    print('NOUVELLES CARTES :',len(cards))
    print('TOTAL REGISTRE PROJETE :',len(registry))
    print('SEINEN PROJETE : 1059')
    if not args.apply:
        print('SIMULATION REUSSIE - AUCUN FICHIER MODIFIE');return
    # Préparer les fichiers avant remplacement ; restaurer les originaux si échec.
    updates=[(destination,part.encode('utf-8'),None),(registry_path,dump(registry).encode('utf-8'),registry_raw),(queries_path,new_queries.encode('utf-8'),queries_raw)]
    staged=[]; written=[]
    try:
        for p,content,old in updates:
            with tempfile.NamedTemporaryFile(dir=p.parent,prefix='.seinen-',delete=False) as f:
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
    print('179 CARTES SEINEN INTEGREES - CACHE cards-v131')

if __name__=='__main__': main()
