import { MangaCardView } from "@/components/MangaCards";
import { mangaPackRate, type MangaCatalogue } from "@/lib/manga.beta2";
import { searchKey } from "@/lib/catalogue-search";

type Props = {
  data: MangaCatalogue;
  pack: string;
  search: string;
  ownership: "all" | "owned" | "missing";
};

export function MangaPackPreview(props: Props) {
  const eveil = props.data?.eveil;
  return <>
    <ChapterPreview {...props} />
    {props.data.eternite && props.data.eternite.rank >= 4 && <ChapterPreview {...props} data={{...props.data.eternite, rank: props.data.eternite.rank - 3}} eveilRank={props.data.eternite.rank} eternite />}
    {props.data.apotheose && props.data.apotheose.rank >= 3 && <ChapterPreview {...props} data={{...props.data.apotheose, rank: props.data.apotheose.rank - 2}} eveilRank={props.data.apotheose.rank} apotheose />}
    {eveil && eveil.rank >= 2 && <ChapterPreview {...props} data={{...eveil, rank: eveil.rank - 1}} eveilRank={eveil.rank} />}
  </>;
}

function ChapterPreview({
  data,
  pack,
  search,
  ownership,
  eveilRank,
  apotheose,
  eternite,
}: Props & { eveilRank?: number; apotheose?: boolean; eternite?: boolean }) {
  if (!data || !data.enabled || data.rank < 1 || data.rank > 5 || !["shonen","seinen","shojo","sport","protagoniste","antagoniste","zenkai"].includes(pack)) {
    return null;
  }

  const compatible = data.cards.filter(
    ({ packs }) =>
      pack === "zenkai" || packs.includes(pack),
  );

  if (!compatible.length) return null;

  const term = searchKey(search);

  const visible = compatible.filter(({ card, serial }) => {
    if (ownership === "owned" && serial === null) {
      return false;
    }

    if (ownership === "missing" && serial !== null) {
      return false;
    }

    return (
      !term ||
      searchKey(
        `${card.name} ${card.series} ${card.subtitle}`,
      ).includes(term)
    );
  });

  const rate = mangaPackRate(data, pack);
  if (rate === null) return null;

  return (
    <section
      aria-label={eternite ? "Cartes Éternité du booster" : apotheose ? "Cartes Apothéose du booster" : eveilRank ? "Cartes Éveil du booster" : "Cartes Manga du booster"}
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-black text-violet-200">
          {eternite ? "Éternité Manga" : apotheose ? "Apothéose Manga" : eveilRank ? "Éveil Manga" : "Ascension Manga"}
        </h3>

        <span className="rounded-full border border-violet-400/40 bg-violet-950 px-3 py-1 text-xs font-bold text-violet-200">
          {rate.toFixed(2).replace(".", ",")} % par booster éligible
        </span>
      </div>

      <p className="text-xs text-muted-foreground">
        Renaissance {eveilRank ?? data.rank} ·{" "}
        {compatible.filter(c => c.serial !== null).length}
        {" / "}
        {compatible.length} cartes possédées
      </p>

      <p className="text-xs text-violet-300">
        Carte bonus exceptionnelle, sans doublon personnel.
        Stock mondial limité.
      </p>

      {visible.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {visible.map(({ card, serial, issued }) => (
            <MangaCardView
              key={card.id}
              card={card}
              serial={serial}
              issued={issued}
            />
          ))}
        </div>
      ) : (
        <p className="py-4 text-center text-sm text-muted-foreground">
          Aucune carte Manga ne correspond aux filtres.
        </p>
      )}
    </section>
  );
}