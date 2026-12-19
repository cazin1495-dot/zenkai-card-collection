import { useMarketLockedCopies } from "@/lib/market-locked-copies";
import { resolveCardIllustration } from "@/components/AnimeCard";
import { createCatalogueSearch } from "@/lib/catalogue-search";
import { useMarketQuoteIndex, marketQuoteKey } from "@/lib/market-quotes";
import { getMarketReferencePrice } from "@/lib/market-reference";
import { isEventExclusiveCardId } from "@/lib/event-card-policy";
import { Card, getCardMarketPrice, isTranscendanceCatalogCard } from "@/lib/cards";

import { useCallback, useId, useMemo, useRef, useState } from "react";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { publishBeta2Sale, publishBeta2Auction } from "@/lib/market.beta2";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getGuestCollection, getGuestState, type GuestOwnedRow } from "@/lib/guest-collection";
import { AUCTION_DURATIONS, AUCTION_PRICE_SUGGESTIONS, initializeGuestMarket, listGuestCopy, type MarketListing } from "@/lib/guest-market";

type Props = {
  cards: Card[];
  copies: GuestOwnedRow[];
  initialCopyId?: string;
  initialKind?: "fixed" | "auction";
  onClose: () => void;
  onlineUserId?: string | undefined;
  onOnlinePublished?: ((listing: Pick<MarketListing, "kind" | "cardName">) => void) | undefined;
  onPublished: (listing: MarketListing) => void;
};

// Separate variants for display: never combine copies with different form flags.
function saleFormKey(copy: GuestOwnedRow) {
  return JSON.stringify([copy.card_id, !!copy.transcended, !!copy.customTranscendance]);
}

function sameForm(a: GuestOwnedRow, b: GuestOwnedRow) {
  return a.card_id === b.card_id &&
    (a.transcended || !!a.customTranscendance) === (b.transcended || !!b.customTranscendance);
}

export function MarketSaleDialog({
  cards,
  copies,
  initialCopyId = "",
  initialKind = "fixed",
  onClose,
  onPublished, onlineUserId, onOnlinePublished,
}: Props) {
  const queryClient = useQueryClient();
  const beta2 = import.meta.env.MODE === "beta2";
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const quotes = useMarketQuoteIndex();
  const locked = useMarketLockedCopies(
    onlineUserId ?? "", beta2
  );
  const availabilityReady = !beta2 || (
    !!onlineUserId && locked.isSuccess && !locked.isError
  );

  const byId = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const selectable = useMemo(() => {
    if (!availabilityReady) return [];

    return copies.filter(copy =>
      byId.has(copy.card_id) && byId.get(copy.card_id)?.rarity !== "secrete" &&
      !isEventExclusiveCardId(copy.card_id) &&
      (!beta2 || !locked.data?.has(copy.id))
    );
  }, [copies, byId, beta2, availabilityReady, locked.data]);
  const copyGroups = useMemo(() => {
    const groups = new Map<string, GuestOwnedRow[]>();
    for (const copy of selectable) {
      const key = saleFormKey(copy);
      const group = groups.get(key);
      if (group) group.push(copy);
      else groups.set(key, [copy]);
    }
    return groups;
  }, [selectable]);

  const saleRarity = useCallback((copy: GuestOwnedRow, card: Card) => {
    return copy.transcended ||
      copy.customTranscendance ||
      isTranscendanceCatalogCard(card)
      ? "transcendance" : card.rarity;
  }, []);

  const selectableById = useMemo(
    () => new Map(selectable.map(copy => [copy.id, copy])),
    [selectable]
  );

  const suggestedPrices = useCallback((id: string, mode: "fixed" | "auction") => {
    const copy = selectableById.get(id);
    const card = copy ? byId.get(copy.card_id) : undefined;
    if (!card || !copy) return { price: "", buyout: "" };

    const quote = quotes.data?.get(
      marketQuoteKey(
        card,
        copy.transcended,
        copy.customTranscendance,
      )
    );

    if (quote) {
      const current = quote.current_price;

      return {
        price: String(mode === "auction"
          ? Math.max(1, Math.round(current * 0.8))
          : current),
        buyout: String(Math.ceil(current * 1.2)),
      };
    }

    const rarity = copy.transcended || copy.customTranscendance || isTranscendanceCatalogCard(card)
      ? "transcendance" : card.rarity;
    if (rarity === "duo" || rarity === "transcendance") {
      const reference = getMarketReferencePrice(card, {
        catalog: cards,
        transcended: rarity === "transcendance",
      });

      if (reference === null) {
        return { price: "", buyout: "" };
      }

      return {
        price: String(mode === "auction"
          ? Math.max(1, Math.round(reference * 0.8))
          : reference),
        buyout: String(Math.ceil(reference * 1.2)),
      };
    }

    const suggestion = AUCTION_PRICE_SUGGESTIONS[rarity];
    return {
      price: String(mode === "auction" ? suggestion.start : getCardMarketPrice({ ...card, rarity })),
      buyout: String(suggestion.buyout),
    };
  }, [selectableById, byId, quotes.data, cards]);
  const [requestedCopyId, setCopyId] = useState(initialCopyId);
  const requestedCopy = copies.find(copy => copy.id === requestedCopyId);
  const copyId = selectableById.has(requestedCopyId)
    ? requestedCopyId
    : requestedCopy
      ? copyGroups.get(saleFormKey(requestedCopy))?.[0]?.id ?? requestedCopyId
      : requestedCopyId;
  const [kind, setKind] = useState<"fixed" | "auction">(initialKind);
  const [manualPrice, setPrice] = useState<string | null>(null);
  const [manualBuyout, setBuyoutPrice] = useState<string | null>(null);

  const suggestions = suggestedPrices(copyId, kind);
  const price = manualPrice ?? suggestions.price;
  const buyoutPrice = manualBuyout ?? suggestions.buyout;
  const pickerId = useId();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [doublesOnly, setDoublesOnly] = useState(false);
  const [pickerRarity, setPickerRarity] = useState("all");
  const [pickerSort, setPickerSort] = useState("name");
  const [pickerLimit, setPickerLimit] = useState(30);
  const [duration, setDuration] = useState("1440");
  const selected = selectable.find((copy) => copy.id === copyId);
  const [quantity, setQuantity] = useState(1);
  const availableCopies = selected ? (copyGroups.get(saleFormKey(selected)) ?? []) : [];
  const saleQuantity = kind === "fixed" ? Math.min(quantity, Math.max(1, availableCopies.length)) : 1;
  const saleCopies = selected ? [selected, ...availableCopies.filter(copy => copy.id !== selected.id)].slice(0, saleQuantity) : [];
  const last = selected && selectable.filter(copy => sameForm(copy, selected)).length <= saleQuantity;

  async function publish() {
    if (lock.current || !availabilityReady || !selected || saleCopies.length !== saleQuantity || medianPrice <= 0) return;
    if (beta2) {
      if (!onlineUserId || !selected || !selectedCard) return;
      const amount = Number(price);
      const buyout = kind === "auction" && buyoutPrice.trim() ? Number(buyoutPrice) : null;
      if (!Number.isSafeInteger(amount) || amount <= 0 ||
          (buyout !== null && (!Number.isSafeInteger(buyout) || buyout <= amount))) {
        toast.error("Prix invalide."); return;
      }
      if (last && !window.confirm(`C'est ton dernier exemplaire de ${selectedCard.name}. Le mettre en vente ?`)) return;
      lock.current = true; setBusy(true);
      let published = 0;
      try {
        const current = await getBeta2Client().auth.getSession();
        if (current.error || current.data.session?.user.id !== onlineUserId) throw new Error("Session indisponible");
        for (const copy of saleCopies) {
          if (kind === "fixed") await publishBeta2Sale(onlineUserId, copy.id, amount, Number(duration));
          else await publishBeta2Auction(onlineUserId, copy.id, amount, Number(duration), buyout);
          published++;
        }
        onOnlinePublished?.({ kind, cardName: saleQuantity > 1 ? `${saleQuantity} exemplaires de ${selectedCard.name}` : selectedCard.name });
        onClose();
      } catch {
        toast.error(`${published}/${saleQuantity} publication(s) confirmée(s). Vérifie tes annonces avant de réessayer.`);
        onClose();
      }
      finally {
        void Promise.all(["collection", "game", "profile", "beta2-market", "beta2-recycle-quote", "beta2-notifications", "beta2-albums", "beta2-missions"].map(key => queryClient.invalidateQueries({queryKey: [key]})));
        lock.current = false; setBusy(false);
      }
      return;
    }
    let published = 0;
    try {
      const current = getGuestCollection();
      const copy = current.find((item) => item.id === copyId);
      const card = copy ? byId.get(copy.card_id) : undefined;
      if (!copy || !card) throw new Error("Cette copie n'est plus disponible.");
      if (card.rarity === "secrete") throw new Error("Cette carte secrete ne peut pas etre vendue.");
      if (isEventExclusiveCardId(copy.card_id)) {
        throw new Error("Cette carte evenementielle ne peut pas etre vendue.");
      }
      const amount = Number(price);
      if (!Number.isSafeInteger(amount) || amount <= 0)
        throw new Error("Le prix doit être un nombre entier positif.");
      const buyout = kind === "auction" && buyoutPrice.trim() !== "" ? Number(buyoutPrice) : null;
      if (buyout !== null && (!Number.isSafeInteger(buyout) || buyout <= amount))
        throw new Error("Le prix d'achat immédiat doit être un entier supérieur au prix de départ.");
      if (!saleCopies.every(item => current.some(row => row.id === item.id && saleFormKey(row) === saleFormKey(copy)))) throw new Error("Certains exemplaires ne sont plus disponibles.");
      const isLast = current.filter((item) => sameForm(item, copy)).length <= saleQuantity;
      if (
        isLast &&
        !window.confirm(`C'est ton dernier exemplaire de ${card.name}. Le mettre en vente ?`)
      )
        return;
      if (getGuestState().market === undefined) initializeGuestMarket(cards);
      const officialQuote = quotes.data?.get(
        marketQuoteKey(
          card,
          copy.transcended,
          copy.customTranscendance,
        )
      )?.current_price ?? null;

      for (const item of saleCopies) {
        const listing = listGuestCopy(
          item.id, card, kind, amount,
          Number(duration), Date.now(),
          buyout, cards, officialQuote
        );
        published++;
        onPublished(listing);
      }
      void queryClient.invalidateQueries({ queryKey: ["guest-collection"] });
      onClose();
    } catch (reason) {
      if (published > 0) onClose();
      toast.error(reason instanceof Error ? reason.message : "Publication impossible.");
      void queryClient.invalidateQueries({ queryKey: ["guest-collection"] });
    }
  }

  const selectedCard = selected ? byId.get(selected.card_id) : undefined;

  const selectedArt = selected && selectedCard
    ? resolveCardIllustration(
        selectedCard,
        selected.transcended,
        selected.customTranscendance
      )
    : "";

  const selectedQuote = selected && selectedCard
    ? quotes.data?.get(
        marketQuoteKey(
          selectedCard,
          selected.transcended,
          selected.customTranscendance,
        )
      )
    : undefined;

  const sellableCount = selected ? (copyGroups.get(saleFormKey(selected))?.length ?? 0) : 0;
  const medianPrice = selected ? Number(suggestedPrices(selected.id, "fixed").price) : 0;

  const pickerRows = useMemo(() => {
    if (!pickerOpen) return [];

    const matches = createCatalogueSearch(
      pickerSearch, cards.map(card => card.series ?? "")
    );

    const rows = Array.from(copyGroups.values()).flatMap(group => {
      // Preserve the selected physical copy when its group is reopened.
      const copy = group.find(item => item.id === copyId) ?? group[0];
      if (!copy) return [];
      const card = byId.get(copy.card_id);
      if (!card) return [];
      const rarity = saleRarity(copy, card);
      const count = group.length;

      if (doublesOnly && count < 2) return [];
      if (pickerRarity !== "all" && rarity !== pickerRarity) return [];
      if (!matches(card.series ?? "", card.name, card.title)) return [];

      const reference = Number(suggestedPrices(copy.id, "fixed").price);

      return [{ copy, card, rarity, count, reference }];
    });

    return rows.sort((a, b) => {
      if (pickerSort !== "name") {
        if (a.reference <= 0 && b.reference > 0) return 1;
        if (b.reference <= 0 && a.reference > 0) return -1;
        const diff = pickerSort === "price-desc"
          ? b.reference - a.reference
          : a.reference - b.reference;
        if (diff) return diff;
      }
      return a.card.name.localeCompare(b.card.name, "fr");
    });
  }, [pickerOpen, pickerSearch, cards, copyGroups, byId, copyId,
      doublesOnly, pickerRarity, pickerSort, suggestedPrices, saleRarity]);


  return (
    <Dialog open onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()} className="max-h-[92vh] max-w-md overflow-y-auto border-white/10 bg-[#12151e] p-5 text-white max-sm:max-h-[88dvh] max-sm:w-[calc(100%_-_1.5rem)] max-sm:gap-3 max-sm:rounded-2xl max-sm:p-3">
        <DialogHeader className="text-left max-sm:pr-7">
          <DialogTitle className="text-xl font-extrabold tracking-tight text-white">Mettre en vente</DialogTitle>
          <DialogDescription className="text-sm text-zinc-400">
            Choisissez le personnage à lister, le mode de vente et le prix en Zen.
            {selected && (
              <span className="mt-1 block text-amber-400">
                {selectedQuote
                  ? "Suggestions basées sur la cote officielle."
                  : "Suggestions basées sur une estimation locale."}
              </span>
            )}

          </DialogDescription>
        </DialogHeader>

        {beta2 && !availabilityReady && (
          <p role="status" className="rounded-lg border border-amber-500/30 p-3 text-xs text-amber-300">
            {locked.isError
              ? "Disponibilité des cartes non vérifiée. Réessaie après actualisation."
              : "Vérification des exemplaires déjà engagés..."}
          </p>
        )}

        {beta2 && availabilityReady && (
          <p className="text-xs text-zinc-400">
            Les quantités excluent les annonces actives connues.
            La disponibilité finale est vérifiée par le serveur.
          </p>
        )}

        {/* Sélecteur de personnage sans aucun code chiffré (uniquement si aucun personnage pré-sélectionné) */}
        {initialCopyId && availabilityReady && !selected && (
          <p role="status" className="rounded-lg border border-amber-500/30 p-3 text-xs text-amber-300">
            Aucun exemplaire disponible de cette carte. Verifie tes annonces actives ou actualise ta collection.
          </p>
        )}

        {!initialCopyId && (
          <div className="relative">
            <span className="mb-1.5 block text-xs font-medium text-zinc-400">
              Personnage sélectionné
            </span>
            <button
              type="button"
              onClick={() => setPickerOpen((prev) => !prev)}
              className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-[#191d28] px-3.5 py-2.5 text-left text-sm font-semibold text-white transition hover:border-amber-500/60"
            >
              <span className="truncate">
                {selectedCard ? `${selectedCard.name} · ${selected ? saleRarity(selected, selectedCard) : selectedCard.rarity}` : "Choisir un personnage"}
              </span>
              <span className="ml-2 text-xs text-zinc-400">{pickerOpen ? "▲" : "▼"}</span>
            </button>

            {pickerOpen && (
              <div className="mt-2 space-y-2 rounded-xl border border-white/10 bg-[#191d28] p-2">
                <Input
                  aria-label="Rechercher une carte à vendre"
                  placeholder="Personnage ou animé..."
                  value={pickerSearch}
                  onChange={event => {
                    setPickerSearch(event.target.value);
                    setPickerLimit(30);
                  }}
                />

                <label className="flex items-center gap-2 py-1 text-xs">
                  <input
                    type="checkbox"
                    checked={doublesOnly}
                    onChange={event => {
                      setDoublesOnly(event.target.checked);
                      setPickerLimit(30);
                    }}
                  />
                  Doubles uniquement
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Filtrer par rareté"
                    value={pickerRarity}
                    onChange={event => {
                      setPickerRarity(event.target.value);
                      setPickerLimit(30);
                    }}
                    className="min-w-0 rounded-lg border border-white/10 bg-[#12151e] p-2 text-sm"
                  >
                    <option value="all">Toutes les raretés</option>
                    <option value="commune">Commune</option>
                    <option value="non_commune">Peu commune</option>
                    <option value="rare">Rare</option>
                    <option value="epique">Épique</option>
                    <option value="legendaire">Légendaire</option>
                    <option value="mythique">Mythique</option>
                    <option value="duo">Duo</option>
                    <option value="transcendance">Transcendance</option>
                  </select>

                  <select
                    aria-label="Trier les cartes"
                    value={pickerSort}
                    onChange={event => {
                      setPickerSort(event.target.value);
                      setPickerLimit(30);
                    }}
                    className="min-w-0 rounded-lg border border-white/10 bg-[#12151e] p-2 text-sm"
                  >
                    <option value="name">Nom A-Z</option>
                    <option value="price-desc">Valeur décroissante</option>
                    <option value="price-asc">Valeur croissante</option>
                  </select>
                </div>

                <p className="text-xs text-zinc-400">
                  {pickerRows.length} carte(s) correspondant aux filtres
                </p>

                <div className="max-h-[36dvh] space-y-1 overflow-y-auto overscroll-contain">
                  {pickerRows.slice(0, pickerLimit).map(({copy, card, rarity, count, reference}) => {
                    const art = resolveCardIllustration(
                      card,
                      copy.transcended,
                      copy.customTranscendance
                    );

                    return (
                    <button
                      key={copy.id}
                      type="button"
                      aria-label={`${card.name} · ${rarity}${count > 1 ? ` (${count} copies)` : ""}`}
                      aria-describedby={`${pickerId}-${copy.id}-series ${pickerId}-${copy.id}-count ${pickerId}-${copy.id}-reference`}
                      disabled={busy}
                      onClick={() => {
                        setCopyId(copy.id);
                        setQuantity(1);
                        setPrice(null);
                        setBuyoutPrice(null);
                        setPickerOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl border border-white/5 p-2 text-left transition ${
                        copy.id === copyId
                          ? "bg-amber-500/20 text-amber-300"
                          : "text-zinc-200 hover:bg-white/5"
                      }`}
                    >
                      <span className="relative shrink-0">
                        {art ? (
                          <img
                            src={art}
                            alt={card.name}
                            loading="lazy"
                            decoding="async"
                            className="h-20 w-14 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <span className="flex h-20 w-14 shrink-0 items-center justify-center rounded-lg bg-black/20 text-xs">
                            Carte
                          </span>
                        )}

                        {count > 1 && (
                          <span aria-hidden="true" className="absolute -right-1 -top-1 rounded-full border border-emerald-400/50 bg-[#12151e] px-1.5 py-0.5 text-xs font-extrabold text-emerald-300 shadow-sm">
                            ×{count}
                          </span>
                        )}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold">{card.name}</span>
                        <span id={`${pickerId}-${copy.id}-series`} className="block text-xs text-zinc-400">{card.series}</span>
                        <span className="block text-xs text-amber-400">{rarity}</span>
                        <span id={`${pickerId}-${copy.id}-count`} className={`block text-xs ${count > 1 ? "text-emerald-400" : "text-orange-300"}`}>
                          {count} exemplaire(s) · {Math.max(0, count - 1)} double(s)
                        </span>
                      </span>

                      <span id={`${pickerId}-${copy.id}-reference`} className="shrink-0 text-right">
                        <span className="block text-sm font-bold text-amber-400">
                          {reference > 0 ? `${reference.toLocaleString("fr-FR")} Zen` : "Indisponible"}
                        </span>
                        <span className="block text-[10px] text-zinc-400">Valeur indicative</span>
                      </span>
                    </button>
                    );
                  })}

                  {pickerRows.length === 0 && (
                    <p className="py-5 text-center text-xs text-zinc-400">
                      Aucune carte ne correspond aux filtres.
                    </p>
                  )}

                  {pickerRows.length > pickerLimit && (
                    <Button
                      type="button"
                      variant="glass"
                      className="w-full"
                      onClick={() => setPickerLimit(limit => limit + 30)}
                    >
                      Afficher plus de cartes
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Carte aperçu style Kyara : miniature + nom + rareté + copies vendables */}
        {selected && selectedCard && (
          <div className="flex items-center gap-3.5 rounded-2xl border border-white/10 bg-[#181c27] p-3">
            {selectedArt ? (
              <img loading="lazy" decoding="async"
                src={selectedArt}
                alt={selectedCard.name}
                className="h-20 w-14 shrink-0 rounded-lg border border-white/10 object-cover shadow-md"
              />
            ) : (
              <span className="flex h-20 w-14 shrink-0 items-center justify-center rounded-lg bg-black/20 text-xs">
                Carte
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-base font-extrabold text-white">{selectedCard.name}</div>
              <p className="text-xs text-zinc-400">{selectedCard.series}</p>
              <p className="mt-1 text-sm font-bold text-amber-400">
                {medianPrice > 0 ? `${medianPrice.toLocaleString("fr-FR")} Zen` : "Valeur indisponible"}
              </p>
              <p className="text-xs text-emerald-400">
                {Math.max(0, sellableCount - 1)} double(s)
              </p>
              <div className="mt-0.5 text-xs font-semibold text-amber-400">
                {saleRarity(selected, selectedCard)} · {sellableCount} copie{sellableCount > 1 ? "s" : ""} vendable{sellableCount > 1 ? "s" : ""}
              </div>
            </div>
          </div>
        )}

        {/* Encart Médiane style Kyara */}
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#181c27] px-3.5 py-2.5">
          <span className="text-xs font-medium text-zinc-400">{selected && selectedCard &&
            ["duo", "transcendance"].includes(
              saleRarity(selected, selectedCard)
            ) ? "Prix de référence" : "Médiane"}</span>
          <button
            type="button"
            disabled={busy}
            onClick={() => medianPrice > 0 && setPrice(String(medianPrice))}
            className="text-sm font-extrabold text-amber-400 hover:underline"
          >
            {medianPrice > 0 ? `${medianPrice} ◆` : "—"}
          </button>
        </div>

        {/* Sélecteur Prix fixe / Enchère style Kyara */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              if (lock.current) return;
              setKind("fixed");
              if (copyId) setPrice(suggestedPrices(copyId, "fixed").price);
            }}
            className={`rounded-xl border py-2.5 text-sm font-bold transition ${
              kind === "fixed"
                ? "border-amber-500/80 bg-amber-500/15 text-amber-300"
                : "border-white/10 bg-[#181c27] text-zinc-400 hover:text-white"
            }`}
          >
            Prix fixe
          </button>
          <button
            type="button"
            onClick={() => {
              if (lock.current) return;
              setKind("auction");
              setQuantity(1);
              if (copyId) {
                const s = suggestedPrices(copyId, "auction");
                setPrice(s.price);
                setBuyoutPrice(s.buyout);
              }
            }}
            className={`rounded-xl border py-2.5 text-sm font-bold transition ${
              kind === "auction"
                ? "border-amber-500/80 bg-amber-500/15 text-amber-300"
                : "border-white/10 bg-[#181c27] text-zinc-400 hover:text-white"
            }`}
          >
            Enchère
          </button>
        </div>

        {kind === "fixed" && selected && sellableCount > 1 && (
          <div className="space-y-2 rounded-xl border border-white/10 bg-[#181c27] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Quantité à vendre</span>
              <div className="flex items-center gap-3">
                <Button type="button" variant="glass" aria-label="Diminuer la quantité" disabled={busy || saleQuantity <= 1} onClick={() => setQuantity(saleQuantity - 1)}>-</Button>
                <span className="font-bold" aria-live="polite">{saleQuantity}</span>
                <Button type="button" variant="glass" aria-label="Augmenter la quantité" disabled={busy || saleQuantity >= sellableCount} onClick={() => setQuantity(saleQuantity + 1)}>+</Button>
              </div>
            </div>
            <p className="text-xs text-zinc-400">{sellableCount - saleQuantity} exemplaire(s) encore disponible(s)</p>
            <p className="text-sm font-bold text-amber-400">Total potentiel : {(BigInt(Number.isSafeInteger(Number(price)) && Number(price) > 0 ? Number(price) : 0) * BigInt(saleQuantity)).toLocaleString("fr-FR")} Zen</p>
          </div>
        )}

        {/* Champ Prix de vente */}
        <div>
          <label htmlFor="sale-price" className="mb-1.5 block text-xs font-medium text-zinc-400">
            {kind === "fixed" ? "Prix de vente unitaire (◆)" : "Mise de départ (◆)"}
          </label>
                   <input
            id="sale-price"
            type="number"
            min={1}
            value={price}
             disabled={busy}
            onChange={(event) => setPrice(event.target.value)}
            placeholder="Ex. 525"
            className="w-full rounded-xl border border-white/10 bg-[#191d28] px-3.5 py-2.5 text-base font-bold text-white outline-none focus:border-amber-500"
          />
          <p className="mt-1.5 text-xs text-zinc-500">
            Meilleur ordre d'achat : Aucun ordre d'achat actif
          </p>
        </div>

        {kind === "auction" && (
          <div>
              <label htmlFor="sale-buyout" className="mb-1.5 block text-xs font-medium text-zinc-400">Achat immédiat (optionnel)</label>
                       <input
              id="sale-buyout"
              type="number"
              min={1}
              value={buyoutPrice}
               disabled={busy}
              onChange={(event) => setBuyoutPrice(event.target.value)}
              placeholder="Ex. 900"
              className="w-full rounded-xl border border-white/10 bg-[#191d28] px-3.5 py-2.5 text-sm font-semibold text-white outline-none max-sm:text-base focus:border-amber-500"
            />
          </div>
        )}

        {/* Durée 12 h / 24 h / 48 h */}
        <div>
          <span className="mb-1.5 block text-xs font-medium text-zinc-400">Durée</span>
          <div className="grid grid-cols-3 gap-2">
            {[
                           { value: "60", label: "1 h" },
              { value: "360", label: "6 h" },
              { value: "720", label: "12 h" },
              { value: "1440", label: "24 h" },
              { value: "2880", label: "48 h" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={busy}
                 onClick={() => setDuration(opt.value)}
                className={`rounded-xl border py-2 text-sm font-bold transition max-sm:min-h-11 ${
                  duration === opt.value
                    ? "border-amber-500/80 bg-amber-500/15 text-amber-300"
                    : "border-white/10 bg-[#181c27] text-zinc-400 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {selected && medianPrice <= 0 && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            Prix de référence indisponible.
            Cette carte ne peut pas encore être mise en vente.
          </p>
        )}

        {last && (
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            Attention : dernier exemplaire de ce personnage dans votre collection.
          </p>
        )}

                {/* Gros bouton orange style Kyara */}
        <Button
          variant="hero"
          className="mt-1 w-full rounded-xl py-5 text-sm font-extrabold max-sm:min-h-12"
          disabled={busy || !selected || !price || medianPrice <= 0}
          onClick={publish}
        >
          {busy ? "Publication en cours..." : saleQuantity > 1 ? `Mettre en vente ${saleQuantity} exemplaires` : "Mettre en vente"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
