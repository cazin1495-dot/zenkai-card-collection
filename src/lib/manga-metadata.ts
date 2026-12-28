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
export const mangaMetadata = (id: string) => MANGA_METADATA.find(card => card.id === id);
export const mangaImage = (id: string) => `/manga/ascension/${id}.webp`;
