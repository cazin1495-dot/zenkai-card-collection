// Definitions de la migration 200, distinctes du catalogue et des raretes classiques.
export type MangaMetadata = {
  id: string;
  position: number;
  name: string;
  series: string;
  subtitle: string;
  supplyLimit: number;
};
export const MANGA_METADATA: readonly MangaMetadata[] = [
  {
    "id": "manga-01-tengen",
    "position": 1,
    "name": "Tengen Uzui",
    "series": "Demon Slayer",
    "subtitle": "Le Pilier du Son",
    "supplyLimit": 100
  },
  {
    "id": "manga-02-magna",
    "position": 2,
    "name": "Magna Swing",
    "series": "Black Clover",
    "subtitle": "L'Âme du Combattant",
    "supplyLimit": 100
  },
  {
    "id": "manga-03-kurama",
    "position": 3,
    "name": "Kurama",
    "series": "Naruto",
    "subtitle": "La Fureur de Kyûbi",
    "supplyLimit": 30
  },
  {
    "id": "manga-04-pain",
    "position": 4,
    "name": "Pain",
    "series": "Naruto",
    "subtitle": "La Douleur du Monde",
    "supplyLimit": 30
  },
  {
    "id": "manga-05-kakashi",
    "position": 5,
    "name": "Kakashi Hatake",
    "series": "Naruto",
    "subtitle": "Le Ninja Copieur",
    "supplyLimit": 50
  },
  {
    "id": "manga-06-rudo",
    "position": 6,
    "name": "Rudo Surebrec",
    "series": "Gachiakuta",
    "subtitle": "La Révolte des Oubliés",
    "supplyLimit": 50
  },
  {
    "id": "manga-07-zoro",
    "position": 7,
    "name": "Roronoa Zoro",
    "series": "One Piece",
    "subtitle": "Rien ne s'est passé",
    "supplyLimit": 10
  },
  {
    "id": "manga-08-sanji",
    "position": 8,
    "name": "Sanji",
    "series": "One Piece",
    "subtitle": "La Flamme du Sacrifice",
    "supplyLimit": 50
  },
  {
    "id": "manga-09-dabi",
    "position": 9,
    "name": "Dabi",
    "series": "My Hero Academia",
    "subtitle": "Le Passé ne meurt jamais",
    "supplyLimit": 30
  },
  {
    "id": "manga-10-ichigo",
    "position": 10,
    "name": "Ichigo Kurosaki",
    "series": "Bleach",
    "subtitle": "Le Sans-Nom",
    "supplyLimit": 30
  },
  {
    "id": "manga-11-yuji",
    "position": 11,
    "name": "Yuji Itadori",
    "series": "Jujutsu Kaisen",
    "subtitle": "L'Ultimatum",
    "supplyLimit": 50
  },
  {
    "id": "manga-12-goku",
    "position": 12,
    "name": "Son Goku",
    "series": "Dragon Ball",
    "subtitle": "Au-delà des limites",
    "supplyLimit": 30
  },
  {
    "id": "manga-13-chihiro",
    "position": 13,
    "name": "Chihiro Rokuhira",
    "series": "Kagurabachi",
    "subtitle": "La Lame Enflammée",
    "supplyLimit": 50
  },
  {
    "id": "manga-14-endeavor",
    "position": 14,
    "name": "Endeavor",
    "series": "My Hero Academia",
    "subtitle": "Le Héros Blessé",
    "supplyLimit": 50
  },
  {
    "id": "manga-15-senju",
    "position": 15,
    "name": "Senju Kawaragi",
    "series": "Tokyo Revengers",
    "subtitle": "La Reine du Brahman",
    "supplyLimit": 100
  },
  {
    "id": "manga-16-angry",
    "position": 16,
    "name": "Angry",
    "series": "Tokyo Revengers",
    "subtitle": "L'Ogre Bleu en Larmes",
    "supplyLimit": 100
  },
  {
    "id": "manga-17-nagi",
    "position": 17,
    "name": "Seishiro Nagi",
    "series": "Blue Lock",
    "subtitle": "Le Génie Absolu",
    "supplyLimit": 50
  },
  {
    "id": "manga-18-akashi",
    "position": 18,
    "name": "Seijuro Akashi",
    "series": "Kuroko no Basket",
    "subtitle": "L'Empereur Absolu",
    "supplyLimit": 30
  },
  {
    "id": "manga-19-taki-mitsuha",
    "position": 19,
    "name": "Taki & Mitsuha",
    "series": "Your Name",
    "subtitle": "Le Fil Rouge du Destin",
    "supplyLimit": 50
  },
  {
    "id": "manga-20-satoru-kayo",
    "position": 20,
    "name": "Satoru & Kayo",
    "series": "Erased",
    "subtitle": "Une Seconde Chance",
    "supplyLimit": 50
  }
];
// Chapitre II : contrat exact du SQL V3, sans changer le registre Ascension.
export const MANGA_EVEIL_METADATA: readonly MangaMetadata[] = [
  {
    "id": "manga-eveil-01-jiji",
    "position": 1,
    "name": "Jiji — Evil Eye",
    "series": "Dandadan",
    "subtitle": "L’Éveil de l’œil maléfique",
    "supplyLimit": 50
  },
  {
    "id": "manga-eveil-02-okarun",
    "position": 2,
    "name": "Okarun",
    "series": "Dandadan",
    "subtitle": "La Malédiction de Turbo Granny",
    "supplyLimit": 50
  },
  {
    "id": "manga-eveil-03-guts",
    "position": 3,
    "name": "Guts",
    "series": "Berserk",
    "subtitle": "L’Armure du Berserker",
    "supplyLimit": 30
  },
  {
    "id": "manga-eveil-04-thorfinn",
    "position": 4,
    "name": "Thorfinn",
    "series": "Vinland Saga",
    "subtitle": "La Véritable Force",
    "supplyLimit": 30
  },
  {
    "id": "manga-eveil-05-kurapika",
    "position": 5,
    "name": "Kurapika",
    "series": "Hunter x Hunter",
    "subtitle": "L’Empereur du Temps",
    "supplyLimit": 50
  },
  {
    "id": "manga-eveil-06-kirua",
    "position": 6,
    "name": "Kirua Zoldyck",
    "series": "Hunter x Hunter",
    "subtitle": "La Vitesse Divine",
    "supplyLimit": 30
  },
  {
    "id": "manga-eveil-07-sakamoto-equipe",
    "position": 7,
    "name": "Sakamoto et son équipe",
    "series": "Sakamoto Days",
    "subtitle": "La Chute des Assassins",
    "supplyLimit": 100
  },
  {
    "id": "manga-eveil-08-juvia",
    "position": 8,
    "name": "Juvia Lockser",
    "series": "Fairy Tail",
    "subtitle": "La Fureur de la Pluie",
    "supplyLimit": 100
  },
  {
    "id": "manga-eveil-09-erza",
    "position": 9,
    "name": "Erza Scarlet",
    "series": "Fairy Tail",
    "subtitle": "La Victoire de Titania",
    "supplyLimit": 50
  },
  {
    "id": "manga-eveil-10-natsu",
    "position": 10,
    "name": "Natsu Dragneel",
    "series": "Fairy Tail",
    "subtitle": "Le Rugissement du Dragon",
    "supplyLimit": 50
  },
  {
    "id": "manga-eveil-11-hikaru-yoshiki",
    "position": 11,
    "name": "Hikaru & Yoshiki",
    "series": "The Summer Hikaru Died",
    "subtitle": "Entre la Vie et la Mort",
    "supplyLimit": 100
  },
  {
    "id": "manga-eveil-12-nishinoya",
    "position": 12,
    "name": "Yū Nishinoya",
    "series": "Haikyuu!!",
    "subtitle": "Le Gardien de Karasuno",
    "supplyLimit": 50
  },
  {
    "id": "manga-eveil-13-mafuyu",
    "position": 13,
    "name": "Mafuyu Satō",
    "series": "Given",
    "subtitle": "Les Échos de l’Hiver",
    "supplyLimit": 100
  },
  {
    "id": "manga-eveil-14-eren",
    "position": 14,
    "name": "Eren Jäger",
    "series": "L'Attaque des Titans",
    "subtitle": "La Liberté Absolue",
    "supplyLimit": 10
  },
  {
    "id": "manga-eveil-15-kokushibo",
    "position": 15,
    "name": "Kokushibo",
    "series": "Demon Slayer",
    "subtitle": "Le Souffle de la Lune",
    "supplyLimit": 30
  },
  {
    "id": "manga-eveil-16-arthur",
    "position": 16,
    "name": "Arthur Boyle",
    "series": "Fire Force",
    "subtitle": "L’Épée Sacrée du Tueur de Dragons",
    "supplyLimit": 50
  },
  {
    "id": "manga-eveil-17-shinra",
    "position": 17,
    "name": "Shinra Banshōman",
    "series": "Fire Force",
    "subtitle": "Le Triomphe de l’Espoir",
    "supplyLimit": 50
  },
  {
    "id": "manga-eveil-18-dio",
    "position": 18,
    "name": "Dio Brando",
    "series": "JoJo's Bizarre Adventure",
    "subtitle": "Le Temps Suspendu",
    "supplyLimit": 30
  },
  {
    "id": "manga-eveil-19-jolyne",
    "position": 19,
    "name": "Jolyne Cujoh",
    "series": "JoJo's Bizarre Adventure",
    "subtitle": "Défier le Destin",
    "supplyLimit": 50
  },
  {
    "id": "manga-eveil-20-kaneki",
    "position": 20,
    "name": "Ken Kaneki",
    "series": "Tokyo Ghoul",
    "subtitle": "Le Mille-pattes",
    "supplyLimit": 30
  }
];
export const isEveilManga = (id: string) => id.startsWith("manga-eveil-");
export const mangaMetadata = (id: string) => (isEveilManga(id) ? MANGA_EVEIL_METADATA : MANGA_METADATA).find(card => card.id === id);
export const mangaImage = (id: string) => `/manga/${isEveilManga(id) ? "eveil" : "ascension"}/${id}.webp`;
