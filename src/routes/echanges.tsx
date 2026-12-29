import { useMarketLockedCopies } from "@/lib/market-locked-copies";
import { useMarketQuoteIndex } from "@/lib/market-quotes";
import {
  TradeCardPicker,
  tradeCopyAllowed,
  tradeCopyKind,
  tradeCopyKey,
  tradeCopyRarity,
  tradeCompatibility,
  type TradeCopy,
  tradeCopyCounts,
  tradeReference,
  tradeSideTotal,
  tradeLastCards,
} from "@/components/TradeCardPicker";
import {
  readBeta2TradeOffers,
  readBeta2FriendCopies,
  sendBeta2Trade,
  acceptBeta2Trade,
  cancelBeta2Trade,
} from "@/lib/trades.beta2";
import { readBeta2Collection } from "@/lib/player-data.beta2";
import { friendshipsQuery } from "@/lib/friendships";
import { isEventExclusiveCardId } from "@/lib/event-card-policy";
import { useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Check, Coins, Send, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { cardsQuery } from "@/lib/queries";
import { gameQuery } from "@/lib/game";
import { isTranscendanceCatalogCard, type Card } from "@/lib/cards";
export const Route = createFileRoute("/echanges")({ validateSearch: (search: Record<string, unknown>): { friendId?: string } => (typeof search["friendId"] === "string" ? { friendId: search["friendId"] } : {}), component: EchangesPage });
function EchangesPage() {
  const { friendId: requestedFriendId } = Route.useSearch();
  return <EchangesContent key={requestedFriendId ?? ""} requestedFriendId={requestedFriendId} />;
}
function EchangesContent({ requestedFriendId }: { requestedFriendId: string | undefined }) {
  const beta2 = import.meta.env.MODE === "beta2";
  const actionLock = useRef(false);
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const qc = useQueryClient();
  const { data: catalog = [] } = useQuery(cardsQuery);
  const { data: gameState } = useQuery({ ...gameQuery(userId ?? ""), enabled: !!userId });
  const cardById = useMemo(() => new Map(catalog.map((c: Card) => [c.id, c])), [catalog]);
  const { data: friendships = [], isError: friendsError } =
    useQuery({
      ...friendshipsQuery(userId ?? ""),
      enabled: !!userId,
    });
  const friends = useMemo(() => !userId ? [] : friendships.filter((f: any) => f.status === "accepted").map((f: any) => f.requester_id === userId ? { id: f.addressee_id, username: f.addressee_username } : { id: f.requester_id, username: f.requester_username }), [friendships, userId]);
  const [friendId, setFriendId] = useState(requestedFriendId ?? "");
  const activeFriendId = friends.some(f => f.id === friendId)
    ? friendId
    : friendId ? "" : friends[0]?.id ?? "";
  const { data: myCopies = [], refetch: refetchMy, isError: myError } = useQuery({ queryKey: ["my-trade-copies", userId], enabled: !!userId, queryFn: async () => beta2
    ? readBeta2Collection(userId ?? "")
    : (await (supabase as any).from("user_cards").select("id,card_id,transcended").eq("user_id", userId)).data ?? [] });
  const { data: friendCopies = [], refetch: refetchFriend, isError: friendError } = useQuery({ queryKey: ["friend-trade-copies", userId, activeFriendId], enabled: !!userId && !!activeFriendId, queryFn: async () => beta2
    ? readBeta2FriendCopies(activeFriendId)
    : (await (supabase as any).rpc("list_friend_user_cards", { _friend_id: activeFriendId })).data ?? [] });
  const { data: offers = [], refetch: refetchOffers, isError: offersError } = useQuery({ queryKey: ["trade-offers", userId], enabled: !!userId, refetchInterval: 30000, queryFn: async () => beta2
    ? readBeta2TradeOffers()
    : (await (supabase as any).rpc("list_trade_offers")).data ?? [] });
  const activeOffers = useMemo(() => offers.filter((offer: { status: string }) => offer.status === "pending"), [offers]);
  const [selMy, setSelMy] = useState<string[]>([]);
  const [selFriend, setSelFriend] = useState<string[]>([]);
  const [offZen, setOffZen] = useState("0");
  const [reqZen, setReqZen] = useState("0");
  const [busy, setBusy] = useState(false);
  const quotes = useMarketQuoteIndex();
  const locked = useMarketLockedCopies(
    userId ?? "", beta2
  );

  const availabilityReady = !beta2 || (
    !!userId && locked.isSuccess && !locked.isError
  );

  const availableMyCopies = useMemo(() => {
    if (!availabilityReady) return [];

    return myCopies.filter((copy: { id: string }) =>
      !beta2 || !locked.data?.has(copy.id)
    );
  }, [myCopies, beta2, availabilityReady, locked.data]);

  const ownCounts = useMemo(
    () => tradeCopyCounts(myCopies, cardById),
    [myCopies, cardById]
  );

  const references = useMemo(() => {
    const result = new Map<string, number | null>();

    for (const copy of [...myCopies, ...friendCopies]) {
      const card = cardById.get(copy.card_id);
      if (!card || !tradeCopyAllowed(copy, card)) continue;

      const key = tradeCopyKey(copy, card);
      if (!result.has(key)) {
        result.set(key, tradeReference(card, catalog, quotes.data, copy));
      }
    }

    for (const offer of activeOffers) {
      for (const snapshot of [
        ...(offer.offered_cards ?? []),
        ...(offer.requested_cards ?? []),
      ]) {
        const card = cardById.get(snapshot.card_id);

        const copy: TradeCopy = { ...snapshot, id: snapshot.id ?? '' };
        if (card && tradeCopyAllowed(copy, card)) {
          const key = tradeCopyKey(copy, card);
          if (!result.has(key)) {
            result.set(key, tradeReference(card, catalog, quotes.data, copy));
          }
        }
      }
    }

    return result;
  }, [myCopies, friendCopies, activeOffers, cardById, catalog, quotes.data]);

  const offeredValue = tradeSideTotal(selMy, availableMyCopies, references, offZen, cardById);
  const requestedValue = tradeSideTotal(selFriend, friendCopies, references, reqZen, cardById);

  const difference = offeredValue !== null && requestedValue !== null
    ? requestedValue - offeredValue : null;

  const lastCards = tradeLastCards(selMy, myCopies, cardById);

  const formatValue = (value: number | null) =>
    value === null ? "Indisponible" : `${value.toLocaleString("fr-FR")} Zen`;
  function snapshotValue(snapshot: Omit<TradeCopy, 'id'>): number | null {
    const card = cardById.get(snapshot.card_id);
    if (!card) return null;
    return references.get(tradeCopyKey({ ...snapshot, id: '' }, card)) ?? null;
  }
  function snapshotName(snapshot: Omit<TradeCopy, 'id'>): string {
    const card = cardById.get(snapshot.card_id);
    if (!card) return snapshot.card_id;
    const rarity = tradeCopyRarity({ ...snapshot, id: '' }, card);
    return card.name + (rarity === 'transcendance' ? ' (Transcendance)' : rarity === 'duo' ? ' (Duo)' : '');
  }
  function snapshotTotal(
    snapshots: Omit<TradeCopy, 'id'>[],
    coins: number
  ): number | null {
    if (!Number.isSafeInteger(coins) || coins < 0) return null;

    let total = coins;

    for (const snapshot of snapshots) {
      const value = snapshotValue(snapshot);
      if (value == null) return null;

      total += value;
      if (!Number.isSafeInteger(total)) return null;
    }

    return total;
  }

  const selectedKinds = (ids: string[], copies: TradeCopy[]) => ids.flatMap(id => {
    const copy = copies.find(item => item.id === id);
    const card = copy && cardById.get(copy.card_id);
    return copy && card ? [tradeCopyKind(copy, card)] : [];
  });
  const myKinds = selectedKinds(selMy, availableMyCopies);
  const friendKinds = selectedKinds(selFriend, friendCopies);
  const allKinds = [...myKinds, ...friendKinds];
  const specialTrade = beta2 && allKinds.some(kind => kind !== 'classic');
  const compatibilityError = beta2 ? tradeCompatibility(myKinds, friendKinds, Number(offZen), Number(reqZen)) : null;
  const toggle = (a: string[], id: string, fn: (v: string[]) => void, copies: TradeCopy[]) => {
    if (a.includes(id)) { fn(a.filter(x => x !== id)); return; }
    const copy = copies.find(item => item.id === id);
    const card = copy && cardById.get(copy.card_id);
    if (!copy || !card || !tradeCopyAllowed(copy, card)) return;
    const kind = tradeCopyKind(copy, card);
    if (beta2 && allKinds.some(existing => existing !== kind)) {
      toast.error('Impossible de melanger les categories de cartes.');
      return;
    }
    if (beta2 && kind !== 'classic') {
      setOffZen('0');
      setReqZen('0');
    }
    fn([...a, id]);
  };
  const sendOffer = async () => {
    if (!userId || actionLock.current) return;

    if (beta2 && (
      friendsError || myError || friendError || offersError ||
      ![offZen, reqZen].every(value =>
        Number.isSafeInteger(Number(value)) &&
        Number(value) >= 0
      )
    )) {
      toast.error("Vérifie les données et les montants de l'échange.");
      return;
    }
    const oZ = Math.max(0, Math.floor(Number(offZen) || 0)), rZ = Math.max(0, Math.floor(Number(reqZen) || 0));
    if (!activeFriendId || (!selMy.length && !selFriend.length && !oZ && !rZ)) { toast.error("Choisis au moins une carte ou des Zen."); return; }
    if (selMy.length && !availabilityReady) {
      toast.error("Disponibilité de tes cartes non vérifiée.");
      return;
    }

    const eligible = (it: any) => {
      const c = cardById.get(it.card_id);
      return beta2 ? tradeCopyAllowed(it, c) : (!isEventExclusiveCardId(it.card_id) && !it.transcended && !it.custom_transcendence && !!c && !isTranscendanceCatalogCard(c));
    };
    if (selMy.some(id => !availableMyCopies.some((it: any) => it.id === id && eligible(it))) ||
        selFriend.some(id => !friendCopies.some((it: any) => it.id === id && eligible(it)))) {
      toast.error('Certaines cartes sont indisponibles ou non echangeables.');
      return;
    }
    if (beta2 && compatibilityError) {
      toast.error(compatibilityError);
      return;
    }
    if (lastCards.length && !window.confirm(
      `Tu proposes ton dernier exemplaire de : ${lastCards.join(", ")}. Continuer ?`
    )) return;

    actionLock.current = true;
    setBusy(true);

    try {
      const payload = {
        _receiver_id: activeFriendId,
        _offered_copy_ids: selMy,
        _requested_copy_ids: selFriend,
        _offered_coins: oZ,
        _requested_coins: rZ,
      };

      if (beta2) {
        await sendBeta2Trade(userId, payload);
      } else {
        const { error } = await (supabase as any)
          .rpc("create_trade_offer", payload);
        if (error) throw error;
      }

      toast.success("Proposition envoyée !");
      setSelMy([]);
      setSelFriend([]);
      setOffZen("0");
      setReqZen("0");
      await refetchOffers();

    } catch (error) {
      toast.error(error instanceof Error
        ? error.message
        : "Proposition non confirmée. Vérifie tes échanges.");
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  };
  const acceptOffer = async (id: string) => {
    if (!userId || actionLock.current) return;
    const offer = offers.find((item: any) => item.id === id);
    if (!offer || [...(offer.offered_cards ?? []), ...(offer.requested_cards ?? [])]
      .some((card: any) => isEventExclusiveCardId(card.card_id))) {
      toast.error("Cet échange contient une carte non échangeable ou est indisponible.");
      return;
    }
    const outgoingCards = offer.requested_cards ?? [];

    const outgoingIds: string[] = outgoingCards
      .map((card: { id?: string; copy_id?: string }) =>
        card.copy_id ?? card.id
      )
      .filter((copyId: unknown): copyId is string =>
        typeof copyId === "string"
      );

    const lastOutgoing = tradeLastCards(
      outgoingIds, myCopies, cardById
    );

    const ownershipUnknown = outgoingCards.length > 0 && (
      myError ||
      outgoingIds.length !== outgoingCards.length ||
      outgoingIds.some(copyId =>
        !myCopies.some((copy: { id: string }) =>
          copy.id === copyId
        )
      )
    );

    if (ownershipUnknown && !window.confirm(
      "Impossible de verifier tous tes exemplaires. Continuer cet echange ?"
    )) return;

    if (lastOutgoing.length > 0 && !window.confirm(
      `Attention : tu cedes ton dernier exemplaire de ${lastOutgoing.join(", ")}. Accepter cet echange ?`
    )) return;

    actionLock.current = true;
    setBusy(true);

    try {
      if (beta2) {
        await acceptBeta2Trade(id);
      } else {
        const { error } = await (supabase as any)
          .rpc("accept_trade_offer", { _offer_id: id });
        if (error) throw error;
      }

      toast.success("Échange accepté !");

      await Promise.all([
        qc.invalidateQueries({ queryKey: gameQuery(userId).queryKey }),
        qc.invalidateQueries({ queryKey: ["collection"] }),
        qc.invalidateQueries({ queryKey: ["profile"] }),
        qc.invalidateQueries({ queryKey: ["beta2-recycle-quote"] }),
        ...(beta2 ? ["beta2-albums", "beta2-missions", "beta2-notifications", "beta2-market"].map(key => qc.invalidateQueries({queryKey: [key]})) : []),
        refetchMy(),
        ...(activeFriendId ? [refetchFriend()] : []),
        refetchOffers(),
      ]);

    } catch {
      toast.error("Échange non confirmé. Actualise tes données.");
      await refetchOffers();
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  };

  const cancelOffer = async (id: string) => {
    if (!userId || actionLock.current) return;

    actionLock.current = true;
    setBusy(true);

    try {
      if (beta2) {
        await cancelBeta2Trade(id);
      } else {
        const { error } = await (supabase as any)
          .rpc("decline_or_cancel_trade_offer", { _offer_id: id });
        if (error) throw error;
      }

      await refetchOffers();
    } catch {
      toast.error("Annulation non confirmée.");
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  };

  if (!userId) return <div className="mx-auto max-w-xl py-16 text-center"><h1 className="text-2xl font-bold">Échanges Cartes &amp; Zen</h1><p className="mt-2 text-muted-foreground">Connecte-toi pour échanger avec tes amis.</p><Button asChild className="mt-4"><Link to="/auth">Se connecter</Link></Button></div>;
  return (<div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="flex items-center gap-2 text-2xl font-bold"><ArrowLeftRight className="size-6 text-primary" /> Échanges Cartes &amp; Zen</h1><span className="flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold"><Coins className="size-4 text-amber-400" /> {(gameState?.coins ?? 0).toLocaleString("fr-FR")} Zen</span></div>
    {beta2 && (friendsError || myError || friendError || offersError) &&
      <p role="alert" className="text-sm text-destructive">
        Données des échanges indisponibles.
      </p>
    }
    {activeOffers.length > 0 && <div className="grid gap-3 md:grid-cols-2">{activeOffers.map((o: any) => { const inc = o.receiver_id === userId; return (<div key={o.id} className="space-y-2 rounded-lg border bg-card p-4 text-xs"><div className="flex justify-between font-semibold"><span>{inc ? `De ${o.sender_username}` : `À ${o.receiver_username}`}</span><span className="uppercase text-primary">{o.status === "accepted" ? "Transféré ✓" : o.status}</span></div><div className="grid grid-cols-2 gap-2"><div><p className="font-semibold text-primary">{inc ? `${o.sender_username} donne :` : "Tu donnes :"}</p>{o.offered_coins > 0 && <p className="font-bold text-amber-400">{o.offered_coins} Zen</p>}{(o.offered_cards ?? []).map((c: any, i: number) => (
      <p key={c.id ?? c.copy_id ?? i}>
        {snapshotName(c)}
        {" · "}
        <span className="text-amber-400">
          {formatValue(snapshotValue(c))}
        </span>
      </p>
    ))}
    <p className="mt-2 border-t pt-2 font-bold">
      Total : {formatValue(snapshotTotal(
        o.offered_cards ?? [], o.offered_coins
      ))}
    </p></div><div><p className="font-semibold text-emerald-400">{inc ? "Tu donnes :" : `${o.receiver_username} donne :`}</p>{o.requested_coins > 0 && <p className="font-bold text-amber-400">{o.requested_coins} Zen</p>}{(o.requested_cards ?? []).map((c: any, i: number) => (
      <p key={c.id ?? c.copy_id ?? i}>
        {snapshotName(c)}
        {" · "}
        <span className="text-amber-400">
          {formatValue(snapshotValue(c))}
        </span>
      </p>
    ))}
    <p className="mt-2 border-t pt-2 font-bold">
      Total : {formatValue(snapshotTotal(
        o.requested_cards ?? [], o.requested_coins
      ))}
    </p></div></div>
    <p className="text-xs text-muted-foreground">
      Valeurs indicatives aux cotes actuelles ou estimations locales.
      Elles peuvent évoluer.
    </p>
    {o.status === "pending" && <div className="flex justify-end gap-2">{inc ? <><Button size="sm" variant="outline" disabled={busy} onClick={() => cancelOffer(o.id)}><X className="size-3.5" /> Refuser</Button><Button size="sm" disabled={busy} onClick={() => acceptOffer(o.id)}><Check className="size-3.5" /> Accepter</Button></> : <Button size="sm" variant="outline" disabled={busy} onClick={() => cancelOffer(o.id)}>Annuler</Button>}</div>}</div>); })}</div>}
    {friends.length === 0 ? <div className="rounded-xl border bg-card p-8 text-center"><Users className="mx-auto size-8 text-muted-foreground" /><p className="mt-2 font-semibold">Ajoute un ami sur l’onglet Amis pour échanger !</p><Button asChild className="mt-3"><Link to="/friends">Aller sur Amis</Link></Button></div> : (<div className="space-y-4 rounded-xl border bg-card p-5"><div className="flex items-center gap-2"><span className="text-sm font-semibold">Ami :</span><select aria-label="Destinataire" value={activeFriendId} onChange={(e) => { setFriendId(e.target.value); setSelFriend([]); }} className="rounded border bg-background px-3 py-1.5 text-sm">{!activeFriendId && <option value="" disabled>Destinataire indisponible - choisir un ami</option>}{friends.map((f: any) => <option key={f.id} value={f.id}>{f.username}</option>)}</select></div><div className="grid gap-4 lg:grid-cols-2"><div className="space-y-2 rounded-lg border p-3"><p className="text-sm font-semibold text-primary">1. Ce que tu donnes ({selMy.length})</p><div className="flex items-center gap-2 text-xs"><Coins className="size-4 text-amber-400" /> Zen : <Input type="number" min={0} disabled={specialTrade || busy} value={offZen} onChange={(e) => setOffZen(e.target.value)} className="h-8 w-28" /></div>
          {beta2 && !availabilityReady && (
            <p role="status" className="text-xs text-amber-400">
              {locked.isError
                ? "Disponibilité de tes cartes non vérifiée."
                : "Vérification des exemplaires engagés..."}
            </p>
          )}

          {selMy.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => setSelMy([])}
            >
              Effacer ma sélection
            </Button>
          )}

          <TradeCardPicker
            copies={availableMyCopies}
            catalog={catalog}
            byId={cardById}
            references={references}
            selected={selMy}
            onToggle={id => toggle(selMy, id, setSelMy, availableMyCopies)}
            busy={busy}
            allowTranscendance={beta2}
            allowedKind={beta2 ? allKinds[0] : undefined}
            side="my"
          />
          </div><div className="space-y-2 rounded-lg border p-3"><p className="text-sm font-semibold text-emerald-400">2. Ce que tu demandes ({selFriend.length})</p><div className="flex items-center gap-2 text-xs"><Coins className="size-4 text-amber-400" /> Zen : <Input type="number" min={0} disabled={specialTrade || busy} value={reqZen} onChange={(e) => setReqZen(e.target.value)} className="h-8 w-28" /></div>
          {selFriend.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => setSelFriend([])}
            >
              Effacer les cartes demandées
            </Button>
          )}

          <TradeCardPicker
            key={activeFriendId}
            copies={friendCopies}
            catalog={catalog}
            byId={cardById}
            references={references}
            selected={selFriend}
            onToggle={id => toggle(selFriend, id, setSelFriend, friendCopies)}
            busy={busy}
            allowTranscendance={beta2}
            allowedKind={beta2 ? allKinds[0] : undefined}
            ownCounts={ownCounts}
            side="friend"
          />
          </div></div>

    <div className="space-y-3 rounded-xl border bg-background/50 p-4">
      <p className="text-sm font-bold">Comparaison des valeurs</p>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Valeur offerte</p>
          <p className="text-lg font-bold text-amber-400">
            {formatValue(offeredValue)}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Valeur reçue</p>
          <p className="text-lg font-bold text-emerald-400">
            {formatValue(requestedValue)}
          </p>
        </div>
      </div>

      <p className={`text-sm font-semibold ${
        difference === null ? "text-muted-foreground"
        : difference > 0 ? "text-emerald-400"
        : difference < 0 ? "text-orange-400"
        : "text-primary"
      }`}>
        {difference === null
          ? "Comparaison indisponible : une valeur est manquante ou invalide."
          : difference === 0
            ? "Valeurs indicatives équilibrées"
            : `Différence indicative : ${difference > 0 ? "+" : ""}${formatValue(difference)}`}
      </p>

      <p className="text-xs text-muted-foreground">
        Les valeurs comprennent les cartes et les Zen ajoutés.
        {quotes.data
          ? " Cotes du marché lorsqu'elles existent, sinon estimations locales."
          : " Estimations locales."}
        {" "}Tu restes libre de négocier.
      </p>
    </div>

    {lastCards.length > 0 && (
      <p role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-400">
        Attention : dernier exemplaire de {lastCards.join(", ")}.
      </p>
    )}

    {compatibilityError && <p role="alert" className="text-sm text-destructive">{compatibilityError}</p>}
    <Button disabled={busy || !!compatibilityError || (selMy.length > 0 && !availabilityReady) || (beta2 && (friendsError || myError || friendError || offersError))} onClick={sendOffer} className="rounded-full"><Send className="mr-1.5 size-4" /> Envoyer la proposition</Button></div>)}
  </div>);
}
