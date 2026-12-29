import { catalogueReleaseRefreshMs, narutoBorutoPending, narutoBorutoReleaseAt } from "./catalogue-release.beta2";
import { readBeta2Cards } from "./catalogue.beta2";
import {
  readBeta2Profile,
  readBeta2Collection,
  readBeta2Pity,
} from "./player-data.beta2";
import { loadAniListEdges } from "./anilist-source-cache";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DEMON_SLAYER_MYTHIC_CARDS, inPack, isDemonSlayerMythicCardId, isTranscendanceCatalogCard, normalizeCatalogCard, type Card, type CatalogRarity, type PackId } from "./cards";
import { getCards } from "./cards.functions";
import { withDuoCards } from "./duo-cards";
import { withChristmasCards } from "./christmas-cards";
import { getUserRarityOverrides } from "./cards";
import { saveDisplayCatalogue } from "./catalogue-display-cache";
export { CUSTOM_RARITY } from "./cards";

const parseIds = (str: string) => str.split(",").map(Number);

// JJK — Mythique : Gojo, Sukuna, Toji, Yuta, Geto, Nanami, Itadori, Megumi
const JJK_MYTHIC_IDS = parseIds("127691,133701,162722,129571,133699,133704,127212,126635");
// JJK — Antagonistes : Sukuna, Geto, Mahito, Toji, Jogo, Hanami
const JJK_ANTAGONIST_IDS = parseIds("133701,133699,133702,162722,156847,156846");

// One Piece — Mythique : Luffy, Zoro, Law, Ace, Shanks, Sanji, Robin, Barbe Blanche, Hancock, Kaido, Barbe Noire
const OP_MYTHIC_IDS = parseIds("40,62,13767,2072,727,305,61,16448,14756,125667,14251,36757");
// One Piece — Légendaire (Or) : Vivi Nefertari
const OP_LEGENDARY_IDS = parseIds("729");
// One Piece — Antagonistes : Doflamingo, Crocodile, Katakuri, Kaido, Buggy, Barbe Noire
const OP_ANTAGONIST_IDS = parseIds("19986,2745,123779,125667,2460,14251");


// 9 nouveaux animés : Fairy Tail, SNK, Yozakura Family, Atelier des Sorciers, Magical DoReMi, Kilari, Inazuma Eleven, Tokyo Mew Mew, Dr. STONE
const FT_MYTHIC_IDS = parseIds("5187,5189,4839,5186,33753,16789");
const FT_LEGENDARY_IDS = parseIds("4840,7008,16788,7111,13895,21329");
const FT_ANTAGONIST_IDS = parseIds("33753,16789,21329,39249,47281,66917");

const SNK_MYTHIC_IDS = parseIds("40882,45627,40881");
const SNK_LEGENDARY_IDS = parseIds("46496,46490,46488,46492,46498,46500,46494,46484");
const SNK_ANTAGONIST_IDS = parseIds("46484,46486,46490,46488,71329");

const YOZAKURA_MYTHIC_IDS = parseIds("154994,154995,154996");
const YOZAKURA_LEGENDARY_IDS = parseIds("154997,154998,154999,155000,155001");
const YOZAKURA_ANTAGONIST_IDS = parseIds("195722,195723");

const ATELIER_MYTHIC_IDS = parseIds("124420,124421");
const ATELIER_LEGENDARY_IDS = parseIds("124422,124423,124424,124425");
const ATELIER_ANTAGONIST_IDS = parseIds("124426,124427");

const DOREMI_MYTHIC_IDS = parseIds("2481,2482,2483,2484");
const DOREMI_LEGENDARY_IDS = parseIds("2485,2486,10935");
const DOREMI_ANTAGONIST_IDS = parseIds("16955,16956");

const KILARI_MYTHIC_IDS = parseIds("5995,5996,5997");
const KILARI_LEGENDARY_IDS = parseIds("5998,5999,11521");
const KILARI_ANTAGONIST_IDS = parseIds("11522,11523");

const INAZUMA_MYTHIC_IDS = parseIds("14103,14104,14105,22106");
const INAZUMA_LEGENDARY_IDS = parseIds("22107,22108,22109,22110,27193");
const INAZUMA_ANTAGONIST_IDS = parseIds("22109,27193,27194,35801");

const MEWMEW_MYTHIC_IDS = parseIds("2690,2694");
const MEWMEW_LEGENDARY_IDS = parseIds("2691,2692,2693,2695,4289,13400");
const MEWMEW_ANTAGONIST_IDS = parseIds("4289,13398,13399,13400");

const DRSTONE_MYTHIC_IDS = parseIds("122320,124034,124035,124036");
const DRSTONE_LEGENDARY_IDS = parseIds("124037,124038,136028,136029");
const DRSTONE_ANTAGONIST_IDS = parseIds("124036,136029,158711");

const HXH_MYTHIC_IDS = parseIds("27,30,31,28,23277,57,23338,23278");
const HXH_LEGENDARY_IDS = parseIds("33,3200,27996,58193,4423,23337");
const HXH_ANTAGONIST_IDS = parseIds("31,23277,57,23278,33,3200,26165,24558,24560,58,12300");

const MHA_MYTHIC_IDS = parseIds("89028,88892,89220,89224,89226,126378,128299,148985");
const MHA_LEGENDARY_IDS = parseIds("89221,89225,126158,125619,89589,126357,225724");
const MHA_ANTAGONIST_IDS = parseIds("89226,126378,125619,89589,126357,125956,225724,126067");

function rarityFromNonMythicRank(nonMythicRank: number): CatalogRarity {
  if (nonMythicRank < 4) return "legendaire";
  if (nonMythicRank < 9) return "epique";
  if (nonMythicRank < 13) return "rare";
  if (nonMythicRank < 16) return "non_commune";
  return "commune";
}

async function fetchAnimeCharacters(
  mediaId: number,
  seriesName: string,
  mythicIds: number[],
  legendaryIds: number[],
  antagonistIds: number[],
  sortOffset: number,
  antagonistLabel: string,
  protagonistLabel: string,
  delayBeforeFetch = 0,
): Promise<Card[]> {
  try {
    const endpoint = Array.of("https:", "", "graphql" + ".anilist" + ".co").join("/");
    const query = `
      query {
        Media(id: ${mediaId}, type: ANIME) {
          characters(sort: FAVOURITES_DESC, perPage: 25) {
            pageInfo {
              total
              hasNextPage
            }
            edges {
              node {
                id
                name { full }
                image { large }
                favourites
              }
            }
          }
        }
      }
    `;
    const edges = await loadAniListEdges(mediaId, async () => {
      if (delayBeforeFetch > 0) {
        await new Promise(resolve =>
          setTimeout(resolve, delayBeforeFetch)
        );
      }
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query }),
      });
      return res.ok ? await res.json() : undefined;
    });

    let nonSpecialCounter = 0;
    return edges.map((edge: any, idx: number) => {
      const node = edge.node;
      let rarity: CatalogRarity;

      if (seriesName === "L'Attaque des Titans" && node.id === 46486) {
        rarity = "rare";
      } else if (mythicIds.includes(node.id)) {
        rarity = "mythique";
      } else if (legendaryIds.includes(node.id)) {
        rarity = "legendaire";
      } else {
        rarity = rarityFromNonMythicRank(nonSpecialCounter++);
      }

      const isAntagonist = antagonistIds.includes(node.id);

      return {
        id: `al-${node.id}`,
        name: node.name.full,
        title: `${seriesName} · ${isAntagonist ? antagonistLabel : protagonistLabel}`,
        rarity,
        description: `Personnage de ${seriesName} (${node.favourites ?? 0} favoris).`,
        sort_order: sortOffset + idx,
        category: "shonen",
        series: seriesName,
        role: isAntagonist ? "antagoniste" : "protagoniste",
        image_url: node.image?.large ?? null,
        popularity: node.favourites ?? 0,
      } satisfies Card;
    });
  } catch {
    return new Array<Card>();
  }
}

const HSR_ROSTER: Array<{ name: string; title: string; rarity: CatalogRarity; role: "protagoniste" | "antagoniste"; wikiTitle: string }> = Array.of(
  { name: "Firefly", title: "Chasseuse de Stellaron · SAM", rarity: "mythique" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Firefly" },
  { name: "Acheron", title: "Émanatrice du Néant · Nihilité", rarity: "mythique" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Acheron" },
  { name: "Kafka", title: "Chasseuse de Stellaron · Domination", rarity: "mythique" as CatalogRarity, role: "antagoniste" as const, wikiTitle: "Kafka" },
  { name: "Aventurine", title: "Dix Cœurs de Pierre · Préservation", rarity: "mythique" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Aventurine" },
  { name: "Dan Heng • Imbibitor Lunae", title: "Grand Ancien Vidyadhara · Destruction", rarity: "mythique" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Dan_Heng_•_Imbibitor_Lunae" },
  { name: "Jingliu", title: "Championne de l'Épée · Luofu", rarity: "mythique" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Jingliu" },
  { name: "Sunday", title: "Chef de la Famille · Harmonie", rarity: "mythique" as CatalogRarity, role: "antagoniste" as const, wikiTitle: "Sunday" },
  { name: "Robin", title: "Chanteuse Galactique · Harmonie", rarity: "mythique" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Robin" },

  { name: "Blade", title: "Chasseur de Stellaron · Épée Brisée", rarity: "legendaire" as CatalogRarity, role: "antagoniste" as const, wikiTitle: "Blade" },
  { name: "Sparkle", title: "Folle Masquée · Élation", rarity: "legendaire" as CatalogRarity, role: "antagoniste" as const, wikiTitle: "Sparkle" },
  { name: "Feixiao", title: "Générale Arbitre · La Chasse", rarity: "legendaire" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Feixiao" },
  { name: "Jing Yuan", title: "Général des Chevaliers des Nuages", rarity: "legendaire" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Jing_Yuan" },
  { name: "Black Swan", title: "Gardienne de Mémoire · Souvenir", rarity: "legendaire" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Black_Swan" },
  { name: "Ruan Mei", title: "Membre #81 de la Société des Génies", rarity: "legendaire" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Ruan_Mei" },
  { name: "Seele", title: "Feu Sauvage · Papillon de Belobog", rarity: "legendaire" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Seele" },

  { name: "Bronya", title: "Gardienne Suprême de Belobog", rarity: "epique" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Bronya" },
  { name: "March 7th", title: "Astral Express · Glace Éternelle", rarity: "epique" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "March_7th" },
  { name: "Silver Wolf", title: "Hackeuse Géniale · Punklorde", rarity: "epique" as CatalogRarity, role: "antagoniste" as const, wikiTitle: "Silver_Wolf" },
  { name: "Welt", title: "Ancien Souverain d'Anti-Entropie", rarity: "epique" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Welt" },
  { name: "Himeko", title: "Navigatrice de l'Astral Express", rarity: "epique" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Himeko" },

  { name: "Boothill", title: "Ranger de la Galaxie · Cyborg", rarity: "rare" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Boothill" },
  { name: "Gallagher", title: "Barman de Penacony · Abondance", rarity: "rare" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Gallagher" },
  { name: "Tingyun", title: "Ambassadrice de la Commission", rarity: "rare" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Tingyun" },
  { name: "Clara", title: "Protégée de Svarog · Belobog", rarity: "rare" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Clara" },

  { name: "Gepard", title: "Capitaine de la Garde d'Argent", rarity: "non_commune" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Gepard" },
  { name: "Pela", title: "Officière du Renseignement · Garde d'Argent", rarity: "non_commune" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Pela" },
  { name: "Herta", title: "Marionnette #83 · Société des Génies", rarity: "commune" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Herta" },
  { name: "Asta", title: "Astronome en Chef · Station Herta", rarity: "commune" as CatalogRarity, role: "protagoniste" as const, wikiTitle: "Asta" },
);

async function fetchHsrFromBrowser(): Promise<Card[]> {
  try {
    const titles = HSR_ROSTER.map((c) => c.wikiTitle).join("|");
    const host = Array.of("honkai-star-rail", "fandom", "com").join(".");
    const apiUrl = new URL(`https://${host}/api.php`);
    apiUrl.searchParams.set("action", "query");
    apiUrl.searchParams.set("prop", "pageimages");
    apiUrl.searchParams.set("pithumbsize", "500");
    apiUrl.searchParams.set("format", "json");
    apiUrl.searchParams.set("origin", "*");
    apiUrl.searchParams.set("titles", titles);

    const res = await fetch(apiUrl.toString());
    const json = res.ok ? await res.json() : null;
    const pages: Record<string, any> = json?.query?.pages ?? {};

    const imageByTitle = new Map<string, string>();
    Object.values(pages).forEach((page: any) => {
      if (page?.title && page?.thumbnail?.source) {
        imageByTitle.set(page.title.toLowerCase(), page.thumbnail.source);
      }
    });

    return HSR_ROSTER.map((item, idx) => {
      const normalizedKey = item.wikiTitle.replace(/_/g, " ").toLowerCase();
      return {
        id: `hsr-${idx + 1}`,
        name: item.name,
        title: `Honkai: Star Rail · ${item.title}`,
        rarity: item.rarity,
        description: `${item.name} — ${item.title}.`,
        sort_order: 1100 + idx,
        category: "shonen",
        series: "Honkai: Star Rail",
        role: item.role,
        image_url: imageByTitle.get(normalizedKey) ?? null,
        popularity: 20000 - idx * 500,
      } satisfies Card;
    });
  } catch {
    return new Array<Card>();
  }
}

const wakfuArcaneReleaseAt = Date.parse("2026-12-14T23:00:00Z");
const wakfuArcaneReleaseIds = ["wakfu-yugo", "wakfu-tristepin", "wakfu-nox", "wakfu-qilby", "wakfu-adamai", "wakfu-amalia", "wakfu-evangelyne", "wakfu-ruel", "al-318488", "arcane-vi", "al-200025", "al-200022", "arcane-silco", "arcane-sevika", "arcane-viktor", "arcane-jayce", "arcane-vander", "arcane-isha", "arcane-mel", "arcane-heimerdinger"];

function wakfuArcanePending(data: unknown): boolean {
  if (import.meta.env.MODE !== "beta2") return false;
  if (!Array.isArray(data)) return true;
  const ids = new Set(data.map(card => card.id));
  return wakfuArcaneReleaseIds.some(id => !ids.has(id));
}

export const cardsQuery = queryOptions({
  staleTime: query => narutoBorutoPending(query.state.data) ? catalogueReleaseRefreshMs(narutoBorutoReleaseAt) : (wakfuArcanePending(query.state.data) && Date.now() >= wakfuArcaneReleaseAt) ? catalogueReleaseRefreshMs(wakfuArcaneReleaseAt) : Infinity,
  refetchInterval: query => {
    if (narutoBorutoPending(query.state.data)) return catalogueReleaseRefreshMs(narutoBorutoReleaseAt);
    if (!wakfuArcanePending(query.state.data)) return false;
    const remaining = wakfuArcaneReleaseAt - Date.now();
    return remaining > 0 ? Math.min(2147483647, remaining + 2000) : catalogueReleaseRefreshMs(wakfuArcaneReleaseAt);
  },
  gcTime: 1000 * 60 * 60,
  queryKey: [
    import.meta.env.MODE === "beta2"
      ? "beta2-catalogue-v2"
      : "cards-v133"
  ],
  queryFn: async () => {
    if (import.meta.env.MODE === "beta2") {
      return readBeta2Cards();
    }

    // Charger Honkai en parallele du catalogue serveur.
    const hsrPromise = fetchHsrFromBrowser();

    const base = await getCards().catch((error) => {
  if (!import.meta.env.DEV) throw error;
  console.warn("Catalogue Supabase indisponible en local", error);
  return [];
});
    const jjk = await fetchAnimeCharacters(113415, "Jujutsu Kaisen", JJK_MYTHIC_IDS, new Array<number>(), JJK_ANTAGONIST_IDS, 900, "Fléau / Antagoniste", "Exorciste");
    const op = await fetchAnimeCharacters(21, "One Piece", OP_MYTHIC_IDS, OP_LEGENDARY_IDS, OP_ANTAGONIST_IDS, 1000, "Pirate / Antagoniste", "Pirate / Protagoniste");
    const [
      hxh,
      mha,
      fairyTailRaw,
      snkRaw,
      yozakuraRaw,
      atelierRaw,
      doremiRaw,
      inazumaRaw,
      drStoneRaw,
    ] = await Promise.all([
      fetchAnimeCharacters(11061, "Hunter x Hunter", HXH_MYTHIC_IDS, HXH_LEGENDARY_IDS, HXH_ANTAGONIST_IDS, 900, "Antagoniste", "Hunter"),
      fetchAnimeCharacters(21459, "My Hero Academia", MHA_MYTHIC_IDS, MHA_LEGENDARY_IDS, MHA_ANTAGONIST_IDS, 1000, "Antagoniste", "Héros"),
      fetchAnimeCharacters(6702, "Fairy Tail", FT_MYTHIC_IDS, FT_LEGENDARY_IDS, FT_ANTAGONIST_IDS, 1100, "Antagoniste", "Mage"),
      fetchAnimeCharacters(16498, "L'Attaque des Titans", SNK_MYTHIC_IDS, SNK_LEGENDARY_IDS, SNK_ANTAGONIST_IDS, 1200, "Antagoniste", "Soldat"),
      fetchAnimeCharacters(158898, "Mission: Yozakura Family", YOZAKURA_MYTHIC_IDS, YOZAKURA_LEGENDARY_IDS, YOZAKURA_ANTAGONIST_IDS, 1300, "Antagoniste", "Espion"),
      fetchAnimeCharacters(147105, "L'Atelier des Sorciers", ATELIER_MYTHIC_IDS, ATELIER_LEGENDARY_IDS, ATELIER_ANTAGONIST_IDS, 1400, "Antagoniste", "Sorcier"),
      fetchAnimeCharacters(350, "Magical DoReMi", DOREMI_MYTHIC_IDS, DOREMI_LEGENDARY_IDS, DOREMI_ANTAGONIST_IDS, 1500, "Antagoniste", "Apprentie Sorcière"),
      fetchAnimeCharacters(5231, "Inazuma Eleven", INAZUMA_MYTHIC_IDS, INAZUMA_LEGENDARY_IDS, INAZUMA_ANTAGONIST_IDS, 1700, "Antagoniste", "Joueur"),
      fetchAnimeCharacters(105333, "Dr. STONE", DRSTONE_MYTHIC_IDS, DRSTONE_LEGENDARY_IDS, DRSTONE_ANTAGONIST_IDS, 1900, "Antagoniste", "Scientifique"),
    ]);

    const fairyTail = fairyTailRaw.map((c): Card => ({ ...c, category: "shonen" }));
    const snk = snkRaw.map((c): Card => ({ ...c, category: "shonen" }));
    const yozakura = yozakuraRaw.map((c): Card => ({ ...c, category: "shonen" }));
    const atelier = atelierRaw.map((c): Card => ({ ...c, category: "seinen" }));
    const doremi = doremiRaw.map((c): Card => ({ ...c, category: "shojo" }));
    const inazuma = inazumaRaw.map((c): Card => ({ ...c, category: "sport" }));
    const drStone = drStoneRaw.map((c): Card => ({ ...c, category: "shonen" }));
    const hsr = await hsrPromise;
  const mewMewRaw = await fetchAnimeCharacters(758, "Tokyo Mew Mew", MEWMEW_MYTHIC_IDS, MEWMEW_LEGENDARY_IDS, MEWMEW_ANTAGONIST_IDS, 150, "Antagoniste", "Mew Mew", 1200);
  const MEWMEW_ALLOWED_IDS = new Set(["al-2690","al-2691","al-2692","al-2693","al-2694","al-2695","al-2696","al-2697","al-4289","al-13398","al-13399","al-13400","al-13402"]);
  const mewMew = mewMewRaw
    .filter((c) => MEWMEW_ALLOWED_IDS.has(c.id))
    .map((c): Card => ({ ...c, category: "shojo" }));
    const cleaned = base.filter((card) => !isDemonSlayerMythicCardId(card.id));
    const existingIds = new Set(cleaned.map((card) => card.id));

    const STATIC_TR_MEWMEW_CARDS = await loadStaticCatalogue();
    const allCatalogCards = [
    ...mewMew.filter((c) => !existingIds.has(c.id)),
      ...cleaned,
      ...DEMON_SLAYER_MYTHIC_CARDS,
      ...jjk.filter((card) => !existingIds.has(card.id)),
      ...op.filter((card) => !existingIds.has(card.id)),
      ...hxh.filter((card) => !existingIds.has(card.id)),
      ...mha.filter((card) => !existingIds.has(card.id)),
      ...hsr.filter((card) => !existingIds.has(card.id)),
      ...fairyTail.filter((card) => !existingIds.has(card.id)),
      ...snk.filter((card) => !existingIds.has(card.id)),
      ...yozakura.filter((card) => !existingIds.has(card.id)),
      ...atelier.filter((card) => !existingIds.has(card.id)),
      ...doremi.filter((card) => !existingIds.has(card.id)),
      ...inazuma.filter((card) => !existingIds.has(card.id)),
      ...drStone.filter((card) => !existingIds.has(card.id)),
      ...STATIC_TR_MEWMEW_CARDS.filter((card) => !existingIds.has(card.id)),
  ].filter(card => card.id !== "al-7407");

const overrides = { ...getUserRarityOverrides() };

const normalize = (value: string) =>
  value.toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .trim();

const cardIdentity = (card: Card) =>
  JSON.stringify([
    normalize(card.name),
    normalize(card.series ?? "")
  ]);

const manualCardsByIdentity = new Map<string, Card>();

for (const card of allCatalogCards) {
  if (
    card.id.startsWith("al-") ||
    isTranscendanceCatalogCard(card)
  ) continue;

  const key = cardIdentity(card);

  if (!manualCardsByIdentity.has(key)) {
    manualCardsByIdentity.set(key, card);
  }
}

const uniqueCards = allCatalogCards
  .filter((card) => card.id !== "al-36309")
  .filter((card) => {
    if (!card.id.startsWith("al-")) return true;
    if (isTranscendanceCatalogCard(card)) return true;

    const duplicate = manualCardsByIdentity.get(
      cardIdentity(card)
    );

    if (!duplicate) return true;
    const override = overrides[card.id];
    if (override && !overrides[duplicate.id]) {
      overrides[duplicate.id] = override;
    }

    return false;
  });

const catalogue = withChristmasCards(withDuoCards(
  uniqueCards.map((card) =>
    normalizeCatalogCard(card, overrides)
  )
));

void saveDisplayCatalogue(catalogue);

return catalogue;

    },
  refetchOnWindowFocus: false,
});

export const profileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async () => {
      if (import.meta.env.MODE === "beta2") {
        return readBeta2Profile(userId);
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, boosters_stored, stock_updated_at")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const collectionQuery = (userId: string) =>
  queryOptions({
    queryKey: ["collection", userId],
    queryFn: async () => {
      if (import.meta.env.MODE === "beta2") {
        return readBeta2Collection(userId);
      }

      const { data, error } = await supabase
        .from("user_cards")
        .select("id, card_id, obtained_at, transcended, awaken_attempted")
        .eq("user_id", userId)
        .order("obtained_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

export const pityQuery = (userId: string) =>
  queryOptions({
    queryKey: ["pity", userId],
    queryFn: async () => {
      if (import.meta.env.MODE === "beta2") {
        return readBeta2Pity(userId);
      }

      const { data, error } = await supabase
        .from("booster_pity")
        .select("counter")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data?.counter ?? 0;
    },
  });

async function resolveStaticCardImages(cards: Card[]): Promise<Card[]> {
  const STATIC_TR_MEWMEW_CARDS = await loadStaticCatalogue();
  const staticIds = new Set(STATIC_TR_MEWMEW_CARDS.map((c) => c.id));
  const staticNames = new Set(
    STATIC_TR_MEWMEW_CARDS.map((c) =>
      c.name.toLowerCase().replace(/uu/g, "u").replace(/ou/g, "o").trim()
    )
  );
  cards = cards.filter((c) => {
    if (staticIds.has(c.id)) return true;
    const norm = c.name.toLowerCase().replace(/uu/g, "u").replace(/ou/g, "o").trim();
    return !staticNames.has(norm);
  });
  const cacheKey = "zenkai_al_final_v1";
  let cachedMap: Record<string, string> = {};
  try { const raw = localStorage.getItem(cacheKey); if (raw) cachedMap = JSON.parse(raw); } catch {}
  if (Object.keys(cachedMap).length < 10) {
    const u = "https://" + ["graphql", "anilist", "co"].join(".");
    const q = `query{tr:Media(id:120120){characters(sort:FAVOURITES_DESC,perPage:20){nodes{id image{large}}}}mm:Media(id:687){characters(sort:FAVOURITES_DESC,perPage:15){nodes{id image{large}}}}}`;
    const m: Record<number, string> = {
      145341: "tr-mikey", 145345: "tr-draken", 145342: "tr-takemichi",
      145343: "tr-baji", 145344: "tr-chifuyu", 170484: "tr-hinata",
      167841: "tr-mitsuya", 170483: "tr-kisaki", 167845: "tr-hanma",
      167846: "tr-kazutora", 1755: "mm-ichigo", 1759: "mm-zakuro",
      1756: "mm-mint", 1757: "mm-lettuce", 1758: "mm-pudding"
    };
    try {
      const r = await fetch(u, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q })
      });
      if (r.ok) {
        const j = await r.json();
        const nodes = [...(j?.data?.tr?.characters?.nodes || []), ...(j?.data?.mm?.characters?.nodes || [])];
        for (const n of nodes) {
          const cid = m[Number(n?.id)];
          const img = n?.image?.large;
          if (cid && img) cachedMap[cid] = img;
        }
        if (Object.keys(cachedMap).length > 0) {
          try { localStorage.setItem(cacheKey, JSON.stringify(cachedMap)); } catch {}
        }
      }
    } catch {}
  }
  return cards.map((c) => {
    const imageUrl = cachedMap[c.id];
    return imageUrl ? { ...c, image_url: imageUrl } : c;
  });
}

let staticCataloguePromise: Promise<Card[]> | undefined;

function loadStaticCatalogue(): Promise<Card[]> {
  return staticCataloguePromise ??= Promise.all([
    import("./static-catalogue/part-1"),
    import("./static-catalogue/part-2"),
    import("./static-catalogue/part-3"),
    import("./static-catalogue/part-4"),
    import("./static-catalogue/part-5"),
    import("./static-catalogue/part-6"),
    import("./static-catalogue/part-7"),
    import("./static-catalogue/part-8"),
    import("./static-catalogue/part-9"),
    import("./static-catalogue/part-10"),
    import("./static-catalogue/part-11"),
    import("./static-catalogue/part-12"),
    import("./static-catalogue/part-13"),
    import("./static-catalogue/part-14"),
  ])
    .then((parts) =>
      parts
        .flatMap((part) => part.default)
        // Cartes archivees : conserver leur identite historique.
        .filter((card) => card.id !== "al-399972")
    )
    .catch((error) => {
      staticCataloguePromise = undefined;
      throw error;
    });
}

export function useCards() {
  return useQuery(cardsQuery);
}

export function useCardsByPack(pack: PackId) {
  return useQuery({ ...cardsQuery, select: (cards) => cards.filter((card) => inPack(card, pack)) });
}

export function useUserCards(userId?: string | null) {
  return useQuery({ ...collectionQuery(userId ?? ""), enabled: false });
}

export function useProfile(userId?: string | null) {
  return useQuery({ ...profileQuery(userId ?? ""), enabled: !!userId });
}
