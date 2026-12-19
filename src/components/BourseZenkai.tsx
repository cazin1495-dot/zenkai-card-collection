import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getBourseClient,
  useMarketQuotes,
  type Quote,
} from "@/lib/market-quotes";
import { Button } from "@/components/ui/button";
import { ImageOff } from "lucide-react";
import { cardsQuery } from "@/lib/queries";
import { CUSTOM_TRANSCENDANCE_CARDS } from "@/lib/transcendance-cards";

const labels: Record<string, string> = {
  commune: "Commune",
  non_commune: "Peu Commune",
  rare: "Rare",
  epique: "Épique",
  legendaire: "Légendaire",
  mythique: "Mythique",
  duo: "Duo",
  transcendance: "Transcendance",
};

const colors: Record<string, string> = {
  commune: "text-zinc-400",
  non_commune: "text-green-400",
  rare: "text-blue-400",
  epique: "text-purple-400",
  legendaire: "text-amber-400",
  mythique: "text-red-400",
  duo: "text-fuchsia-400",
  transcendance: "text-cyan-300",
};

const formatZen = (n: number) =>
  n.toLocaleString("fr-FR");

function variation(q: Quote) {
  return (
    (q.current_price - q.previous_price) /
    q.previous_price * 100
  );
}

type HistoryPoint = {
  price_date: string;
  price: number;
};

function QuoteHistory({ quote }: { quote: Quote }) {
  const history = useQuery({
    queryKey: ["zenkai-price-history", quote.card_id, quote.form],
    queryFn: async (): Promise<HistoryPoint[]> => {
      const { data, error } = await getBourseClient()
        .from("market_price_history")
        .select("price_date,price")
        .eq("card_id", quote.card_id)
        .eq("form", quote.form)
        .order("price_date", { ascending: false })
        .limit(90);

      if (error) throw error;

      return ((data ?? []) as HistoryPoint[]).slice().reverse();
    },
    staleTime: 60_000,
  });

  const rows = history.data ?? [];
  const prices = rows.map(row => row.price);
  const low = prices.length ? Math.min(...prices) : 0;
  const high = prices.length ? Math.max(...prices) : 0;
  const padding = Math.max(1, (high - low) * 0.1);
  const dates = rows.map(row => Date.parse(row.price_date));
  const first = dates[0] ?? 0;
  const duration = (dates[dates.length - 1] ?? first) - first;

  const points = rows.map(row => ({
    x: duration > 0
      ? 24 + (Date.parse(row.price_date) - first) / duration * 592
      : 320,
    y: 16 + (high + padding - row.price)
      / (high - low + padding * 2) * 128,
  }));

  const last = points[points.length - 1];
  const dateLabel = (date: string) =>
    date.split("-").reverse().join("/");

  return (
    <div className="space-y-4 border-t border-amber-400/20 bg-black/20 p-4">
      <h3 className="font-bold text-amber-400">
        Historique des cotations
      </h3>

      {history.isPending && (
        <p className="text-sm text-muted-foreground">
          Chargement de l'historique...
        </p>
      )}

      {history.isError && (
        <div>
          <p>Impossible de charger l'historique.</p>
          <Button
            className="mt-2"
            onClick={() => void history.refetch()}
          >
            Réessayer
          </Button>
        </div>
      )}

      {history.isSuccess && !rows.length && (
        <p>Aucune cotation enregistrée.</p>
      )}

      {history.isSuccess && rows.length > 0 && (
        <>
          <p className="text-xs text-muted-foreground">
            {rows.length} cotation(s) enregistrée(s)
            {" · 90 dernières cotations maximum"}
          </p>

          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Min. {formatZen(low)} Zen</span>
              <span>Max. {formatZen(high)} Zen</span>
            </div>

            <svg
              viewBox="0 0 640 160"
              className="w-full text-amber-400"
              role="img"
              aria-label="Historique du prix en Zen"
            >
              {[16, 48, 80, 112, 144].map(y => (
                <line
                  key={y}
                  x1={24}
                  x2={616}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  opacity={0.12}
                  strokeDasharray="4 4"
                />
              ))}

              <polyline
                points={points.map(p => `${p.x},${p.y}`).join(" ")}
                fill="none"
                stroke="currentColor"
                strokeWidth={3}
                strokeLinejoin="round"
              />

              {last && (
                <circle
                  cx={last.x}
                  cy={last.y}
                  r={5}
                  fill="currentColor"
                />
              )}
            </svg>

            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{dateLabel(rows[0]?.price_date ?? "")}</span>
              {rows.length > 1 && (
                <span>{dateLabel(rows[rows.length - 1]?.price_date ?? "")}</span>
              )}
            </div>
          </div>

          {rows.length === 1 && (
            <p className="text-xs text-muted-foreground">
              Première cotation enregistrée.
              La courbe évoluera avec les prochains recalculs.
            </p>
          )}
        </>
      )}

      <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {[
          ["Prix de référence", formatZen(quote.reference.reference_price) + " Zen"],
          ["Cote actuelle", formatZen(quote.current_price) + " Zen"],
          ["Propriétaires", formatZen(quote.unique_owners)],
          ["Exemplaires", formatZen(quote.circulating_copies)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-white/10 p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 font-bold">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function BourseThumbnail({ src }: { src?: string | undefined }) {
  const [failed, setFailed] = useState(false);

  return (
    <span
      aria-hidden="true"
      className="relative flex aspect-[2.5/3.5] w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-black/30 sm:w-16"
    >
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="flex flex-col items-center gap-1 text-muted-foreground">
          <ImageOff className="size-4" />
          <span className="text-center text-[8px]">Sans image</span>
        </span>
      )}
    </span>
  );
}

export function BourseZenkai() {
  const [search, setSearch] = useState("");
  const [rarity, setRarity] = useState("all");
  const [sort, setSort] = useState("price");
  const [limit, setLimit] = useState(50);
  const [expanded, setExpanded] = useState<string | null>(null);


  const query = useMarketQuotes();
  const catalogue = useQuery(cardsQuery);

  const imagesById = useMemo(() => {
    const images = new Map<string, string>();

    for (const card of catalogue.data ?? []) {
      if (card.image_url?.trim()) {
        images.set(card.id, card.image_url);
      }
    }

    for (const card of CUSTOM_TRANSCENDANCE_CARDS) {
      if (card.image_url?.trim()) {
        images.set(card.id, card.image_url);
      }
    }

    return images;
  }, [catalogue.data]);

  const publicQuotes = useMemo(() => (query.data ?? []).filter(q => q.card_id !== "sukuna-secret" && String(q.reference.rarity) !== "secrete"), [query.data]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    return publicQuotes
      .filter(q =>
        (rarity === "all" ||
          q.reference.rarity === rarity) &&
        q.reference.name.toLowerCase().includes(term)
      )
      .sort((a, b) => {
        if (sort === "up")
          return variation(b) - variation(a);
        if (sort === "down")
          return variation(a) - variation(b);
        if (sort === "scarcity")
          return a.unique_owners - b.unique_owners;

        return b.current_price - a.current_price;
      });
  }, [publicQuotes, search, rarity, sort]);

  return (
    <section className="mt-6 space-y-4">
      <div className="rounded-2xl border border-amber-400/25 bg-gradient-to-br from-amber-500/10 via-surface to-purple-950/20 p-5">
        <p className="text-xs font-bold tracking-widest text-amber-400">
          ECONOMIE ZENKAI
        </p>

        <h2 className="mt-2 text-3xl font-black">
          Bourse Zenkai
        </h2>

        <p className="mt-2 text-sm text-muted-foreground">
          Popularité des personnages et rareté réelle.
          Recalcul quotidien à minuit, heure de Paris.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-white/10 bg-black/20 p-4">
            <p className="text-xs text-muted-foreground">
              Cartes cotées
            </p>
            <p className="mt-1 text-2xl font-black text-amber-400">
              {query.data ? formatZen(publicQuotes.length) : "—"}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/20 p-4">
            <p className="text-xs text-muted-foreground">
              Recalcul programmé
            </p>
            <p className="mt-1 text-2xl font-black">
              00h00
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs text-muted-foreground">
          Les statistiques concernent uniquement
          les collections serveur, pas les collections locales.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <input
          aria-label="Rechercher une carte"
          placeholder="Rechercher un personnage..."
          value={search}
          onChange={e => {
            setSearch(e.target.value);
            setLimit(50);
          }}
          className="min-w-0 rounded-xl border border-white/10 bg-surface p-3 text-sm"
        />

        <select
          aria-label="Filtrer par rareté"
          value={rarity}
          onChange={e => {
            setRarity(e.target.value);
            setLimit(50);
          }}
          className="rounded-xl border border-white/10 bg-surface p-3 text-sm"
        >
          <option value="all">Toutes les raretés</option>
          {Object.entries(labels).map(([id, name]) =>
            <option key={id} value={id}>{name}</option>
          )}
        </select>

        <select
          aria-label="Trier les cotes"
          value={sort}
          onChange={e => {
            setSort(e.target.value);
            setLimit(50);
          }}
          className="rounded-xl border border-white/10 bg-surface p-3 text-sm"
        >
          <option value="price">Plus grandes valeurs</option>
          <option value="up">Plus fortes hausses</option>
          <option value="down">Plus fortes baisses</option>
          <option value="scarcity">Moins de propriétaires</option>
        </select>
      </div>

      {query.isPending && (
        <p className="p-6 text-center text-muted-foreground">
          Chargement des cotes...
        </p>
      )}

      {query.isError && (
        <div className="rounded-xl border border-red-500/30 p-4">
          <p>Impossible de charger les cotes Supabase.</p>
          <Button
            className="mt-3"
            onClick={() => void query.refetch()}
          >
            Réessayer
          </Button>
        </div>
      )}

      {query.isSuccess && (
        <>
          <p className="text-sm text-muted-foreground">
            {formatZen(filtered.length)} cartes
          </p>

          <div className="overflow-hidden rounded-xl border border-white/10 bg-surface">
            {filtered.slice(0, limit).map(q => {
              const change = variation(q);
              const r = q.reference.rarity;

              const id = q.card_id + ":" + q.form;
              const open = expanded === id;
              const imageUrl = imagesById.get(q.card_id);

              return (
                <div key={id} className="border-b border-white/5">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setExpanded(open ? null : id)}
                    className="flex w-full items-center justify-between gap-3 p-3 text-left transition-colors hover:bg-white/5 sm:p-4"
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                      <BourseThumbnail
                        key={imageUrl ?? "missing"}
                        src={imageUrl}
                      />

                      <span className="min-w-0">
                      <span className="block break-words font-bold">
                        {q.reference.name}
                        {q.form === "awakened" ? " · Éveillée" : ""}
                      </span>
                      <span className={"block text-xs font-semibold " + (colors[r] ?? "")}>
                        {labels[r] ?? r}
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {q.unique_owners} propriétaire(s)
                        {" · "}
                        {q.circulating_copies} exemplaire(s)
                      </span>
                      </span>
                    </span>

                    <span className="flex shrink-0 items-center gap-2 sm:gap-3">
                      <span className="text-right">
                        <span className="block font-black text-amber-400">
                          {formatZen(q.current_price)} Zen
                        </span>
                        <span className={
                          "block text-xs font-semibold " +
                          (change > 0 ? "text-green-400" :
                            change < 0 ? "text-red-400" :
                            "text-muted-foreground")
                        }>
                          {change > 0 ? "+" : ""}
                          {change.toLocaleString("fr-FR", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })} %
                        </span>
                      </span>
                      <span aria-hidden="true" className="text-amber-400">
                        {open ? "▴" : "▾"}
                      </span>
                    </span>
                  </button>

                  {open && <QuoteHistory quote={q} />}
                </div>
              );
            })}

            {!filtered.length && (
              <p className="p-6 text-center text-muted-foreground">
                Aucune carte trouvée.
              </p>
            )}
          </div>

          {limit < filtered.length && (
            <Button
              variant="glass"
              className="w-full"
              onClick={() => setLimit(n => n + 50)}
            >
              Afficher plus de cartes
            </Button>
          )}
        </>
      )}
    </section>
  );
}
