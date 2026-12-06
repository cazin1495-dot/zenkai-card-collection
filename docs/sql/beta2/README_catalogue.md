# Protection permanente du catalogue Zenkai

## Reference officielle

Le registre src/lib/catalog-rarities.json
est la reference officielle des raretes.

Supabase Beta2 doit contenir exactement les memes
identifiants, raretes et identites Transcendance.

Les modifications automatiques des raretes
historiques sont interdites.

## Ajout de nouvelles cartes

1. Preparer les nouveaux personnages et leurs raretes.
2. Verifier les identifiants, images et boosters.
3. Simuler l'ajout au registre :

   python3 scripts/update-catalog-rarities.py audit.json --dry-run

4. Examiner les conflits eventuels.
5. Enregistrer les nouvelles references :

   python3 scripts/update-catalog-rarities.py audit.json

6. Integrer les nouvelles cartes aux sources du jeu.
7. Preparer une nouvelle migration SQL additive.
8. Verifier les references de la Bourse et du marche.
9. Tester la migration avant son installation.
10. Controler la synchronisation registre et Supabase.
11. Executer les tests et valider le deploiement.

Ne jamais relancer le script historique 003
pour ajouter de nouvelles cartes.

## Modification volontaire d'une rarete historique

Une modification exceptionnelle necessite :

- Une validation explicite du proprietaire de Zenkai.
- L'identifiant exact de la carte.
- Son ancienne rarete.
- Sa nouvelle rarete.
- La justification de la modification.
- Une sauvegarde prealable.
- Une migration SQL specifique et testee.
- Une adaptation controlee du registre et de son garde.
- Une verification des boosters, prix, collections,
  recompenses et annonces du marche.
- Une verification finale de la synchronisation.
- Une trace GitHub de la modification.

Aucun contournement permanent du verrouillage
ne doit etre introduit.

Cette procedure ne constitue pas une autorisation
technique de modifier les raretes existantes.

## Operations interdites

- Recalcul automatique des raretes historiques.
- Ecrasement du registre par un audit externe.
- Suppression des identifiants historiques.
- Vidage du catalogue Supabase.
- Desactivation permanente des protections SQL.
- Deploiement avec un catalogue non synchronise.

## Controles obligatoires

python3 -B -m unittest discover -s scripts -p 'test_catalog*.py'

python3 -B scripts/catalog_rarity_guard.py HEAD

npx --no-install tsc --noEmit

npx --no-install vitest run

npm run build

Le controle catalogue_sync_guard.py doit aussi
etre execute avec les donnees reelles de Supabase
avant tout deploiement modifiant le catalogue.
