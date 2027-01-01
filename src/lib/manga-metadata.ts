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
export const isApotheoseManga = (id: string) => id.startsWith("manga-apotheose-");
export const mangaChapterOf = (id: string) => isApotheoseManga(id) ? "apotheose" : isEveilManga(id) ? "eveil" : "ascension";
export const mangaMetadata = (id: string) => (isApotheoseManga(id) ? MANGA_APOTHEOSE_METADATA : isEveilManga(id) ? MANGA_EVEIL_METADATA : MANGA_METADATA).find(card => card.id === id);
export const MANGA_APOTHEOSE_METADATA: readonly MangaMetadata[] = [
  {
    "id": "manga-apotheose-01-ferid",
    "position": 1,
    "name": "Ferid Bathory",
    "series": "Seraph of the End",
    "subtitle": "Le Sourire Écarlate",
    "supplyLimit": 50
  },
  {
    "id": "manga-apotheose-02-vanitas",
    "position": 2,
    "name": "Vanitas",
    "series": "Les Mémoires de Vanitas",
    "subtitle": "La Malédiction de la Lune Bleue",
    "supplyLimit": 50
  },
  {
    "id": "manga-apotheose-03-gabimaru-sagiri",
    "position": 3,
    "name": "Gabimaru & Sagiri",
    "series": "Hell’s Paradise",
    "subtitle": "La Volonté de Vivre",
    "supplyLimit": 50
  },
  {
    "id": "manga-apotheose-04-nene",
    "position": 4,
    "name": "Nene Yashiro",
    "series": "Toilet-Bound Hanako-kun",
    "subtitle": "L’Émerveillement des Neiges",
    "supplyLimit": 100
  },
  {
    "id": "manga-apotheose-05-hanako",
    "position": 5,
    "name": "Hanako",
    "series": "Toilet-Bound Hanako-kun",
    "subtitle": "Les Larmes de l’Au-Delà",
    "supplyLimit": 50
  },
  {
    "id": "manga-apotheose-06-deku-bakugo",
    "position": 6,
    "name": "Deku & Bakugo",
    "series": "My Hero Academia",
    "subtitle": "L’Union des Héritiers",
    "supplyLimit": 30
  },
  {
    "id": "manga-apotheose-07-lucia-seira",
    "position": 7,
    "name": "Lucia & Seira",
    "series": "Mermaid Melody",
    "subtitle": "L’Harmonie des Océans",
    "supplyLimit": 100
  },
  {
    "id": "manga-apotheose-08-kirari",
    "position": 8,
    "name": "Kirari Tsukishima",
    "series": "Kilari",
    "subtitle": "L’Étoile des Rêves",
    "supplyLimit": 100
  },
  {
    "id": "manga-apotheose-09-mark",
    "position": 9,
    "name": "Mark Evans",
    "series": "Inazuma Eleven",
    "subtitle": "Les Larmes du Capitaine",
    "supplyLimit": 50
  },
  {
    "id": "manga-apotheose-10-hori-miyamura",
    "position": 10,
    "name": "Hori & Miyamura",
    "series": "Horimiya",
    "subtitle": "La Chaleur d’un Regard",
    "supplyLimit": 100
  },
  {
    "id": "manga-apotheose-11-luffy",
    "position": 11,
    "name": "Luffy Gear 5",
    "series": "One Piece",
    "subtitle": "La Colère du Dieu Soleil",
    "supplyLimit": 10
  },
  {
    "id": "manga-apotheose-12-obanai",
    "position": 12,
    "name": "Obanai Iguro",
    "series": "Demon Slayer",
    "subtitle": "La Danse du Serpent",
    "supplyLimit": 50
  },
  {
    "id": "manga-apotheose-13-yamato",
    "position": 13,
    "name": "Yamato Endō",
    "series": "Wind Breaker",
    "subtitle": "Le Chaos Incarné",
    "supplyLimit": 50
  },
  {
    "id": "manga-apotheose-14-suo",
    "position": 14,
    "name": "Hayato Suo",
    "series": "Wind Breaker",
    "subtitle": "Le Calme dans le Chaos",
    "supplyLimit": 50
  },
  {
    "id": "manga-apotheose-15-rimuru",
    "position": 15,
    "name": "Rimuru Tempest",
    "series": "Tensura",
    "subtitle": "L’Avènement du Roi Démon",
    "supplyLimit": 30
  },
  {
    "id": "manga-apotheose-16-saitama-garou",
    "position": 16,
    "name": "Saitama & Garou",
    "series": "One Punch Man",
    "subtitle": "Le Choc des Absolus",
    "supplyLimit": 30
  },
  {
    "id": "manga-apotheose-17-ko-futaba",
    "position": 17,
    "name": "Kō & Futaba",
    "series": "Blue Spring Ride",
    "subtitle": "La Promesse Éternelle",
    "supplyLimit": 50
  },
  {
    "id": "manga-apotheose-18-seth",
    "position": 18,
    "name": "Seth",
    "series": "Radiant",
    "subtitle": "Le Fantasia Indomptable",
    "supplyLimit": 30
  },
  {
    "id": "manga-apotheose-19-asta-liebe",
    "position": 19,
    "name": "Asta & Liebe",
    "series": "Black Clover",
    "subtitle": "Le Pacte des Âmes",
    "supplyLimit": 30
  },
  {
    "id": "manga-apotheose-20-gohan",
    "position": 20,
    "name": "Gohan Beast",
    "series": "Dragon Ball Super",
    "subtitle": "L’Instinct de la Bête",
    "supplyLimit": 30
  }
];
export const mangaImage = (id: string) => `/manga/${id.startsWith("manga-apotheose-") ? "apotheose" : isEveilManga(id) ? "eveil" : "ascension"}/${id}.webp`;
