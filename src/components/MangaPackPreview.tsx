import { MangaCardView } from "@/components/MangaCards";
import type { MangaCatalogue } from "@/lib/manga.beta2";
import { searchKey } from "@/lib/catalogue-search";

type Props = {
  data: MangaCatalogue;
  pack: string;
  search: string;
  ownership: "all" | "owned" | "missing";
};

export function MangaPackPreview({
  data,
  pack,
  search,
  ownership,
}: Props) {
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

  const available = compatible.some(
    ({ card, serial, issued }) =>
      serial === null && issued < card.supplyLimit,
  );

  const rate = available
    ? data.rank / (pack === "zenkai" ? 5 : 10)
    : 0;

  return (
    <section
      aria-label="Cartes Manga du booster"
      className="space-y-4 rounded-2xl border border-violet-400/40 bg-violet-950/20 p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-black text-violet-200">
          Ascension Manga
        </h3>

        <span className="rounded-full border border-violet-400/40 bg-violet-950 px-3 py-1 text-xs font-bold text-violet-200">
          {rate.toFixed(2).replace(".", ",")} % par booster éligible
        </span>
      </div>

      <p className="text-xs text-muted-foreground">
        Renaissance {data.rank} ·{" "}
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