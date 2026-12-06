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
export const Route = createFileRoute("/echanges")({ component: EchangesPage });
function EchangesPage() {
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
  const [friendId, setFriendId] = useState("");
  const activeFriendId = friends.some(f => f.id === friendId)
    ? friendId
    : friends[0]?.id ?? "";
  const { data: myCopies = [], refetch: refetchMy, isError: myError } = useQuery({ queryKey: ["my-trade-copies", userId], enabled: !!userId, queryFn: async () => beta2
    ? readBeta2Collection(userId ?? "")
    : (await (supabase as any).from("user_cards").select("id,card_id,transcended").eq("user_id", userId)).data ?? [] });
  const { data: friendCopies = [], refetch: refetchFriend, isError: friendError } = useQuery({ queryKey: ["friend-trade-copies", userId, activeFriendId], enabled: !!userId && !!activeFriendId, queryFn: async () => beta2
    ? readBeta2FriendCopies(activeFriendId)
    : (await (supabase as any).rpc("list_friend_user_cards", { _friend_id: activeFriendId })).data ?? [] });
  const { data: offers = [], refetch: refetchOffers, isError: offersError } = useQuery({ queryKey: ["trade-offers", userId], enabled: !!userId, refetchInterval: 8000, queryFn: async () => beta2
    ? readBeta2TradeOffers()
    : (await (supabase as any).rpc("list_trade_offers")).data ?? [] });
  const [selMy, setSelMy] = useState<string[]>([]);
  const [selFriend, setSelFriend] = useState<string[]>([]);
  const [offZen, setOffZen] = useState("0");
  const [reqZen, setReqZen] = useState("0");
  const [busy, setBusy] = useState(false);
  const toggle = (a: string[], id: string, fn: (v: string[]) => void) => fn(a.includes(id) ? a.filter((x) => x !== id) : [...a, id]);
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
    const eligible = (it: any) => {
      const c = cardById.get(it.card_id);
      return !isEventExclusiveCardId(it.card_id) && !it.transcended && !it.custom_transcendence && !!c && !isTranscendanceCatalogCard(c);
    };
    if (selMy.some(id => !myCopies.some((it: any) => it.id === id && eligible(it))) ||
        selFriend.some(id => !friendCopies.some((it: any) => it.id === id && eligible(it)))) {
      toast.error("Les cartes événementielles, Transcendance ou indisponibles ne sont pas échangeables.");
      return;
    }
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
    {offers.length > 0 && <div className="grid gap-3 md:grid-cols-2">{offers.map((o: any) => { const inc = o.receiver_id === userId; return (<div key={o.id} className="space-y-2 rounded-lg border bg-card p-4 text-xs"><div className="flex justify-between font-semibold"><span>{inc ? `De ${o.sender_username}` : `À ${o.receiver_username}`}</span><span className="uppercase text-primary">{o.status === "accepted" ? "Transféré ✓" : o.status}</span></div><div className="grid grid-cols-2 gap-2"><div><p className="font-semibold text-primary">{inc ? `${o.sender_username} donne :` : "Tu donnes :"}</p>{o.offered_coins > 0 && <p className="font-bold text-amber-400">{o.offered_coins} Zen</p>}{(o.offered_cards ?? []).map((c: any) => <p key={c.id}>• {cardById.get(c.card_id)?.name ?? c.card_id}</p>)}</div><div><p className="font-semibold text-emerald-400">{inc ? "Tu donnes :" : `${o.receiver_username} donne :`}</p>{o.requested_coins > 0 && <p className="font-bold text-amber-400">{o.requested_coins} Zen</p>}{(o.requested_cards ?? []).map((c: any) => <p key={c.id}>• {cardById.get(c.card_id)?.name ?? c.card_id}</p>)}</div></div>{o.status === "pending" && <div className="flex justify-end gap-2">{inc ? <><Button size="sm" variant="outline" disabled={busy} onClick={() => cancelOffer(o.id)}><X className="size-3.5" /> Refuser</Button><Button size="sm" disabled={busy} onClick={() => acceptOffer(o.id)}><Check className="size-3.5" /> Accepter</Button></> : <Button size="sm" variant="outline" disabled={busy} onClick={() => cancelOffer(o.id)}>Annuler</Button>}</div>}</div>); })}</div>}
    {friends.length === 0 ? <div className="rounded-xl border bg-card p-8 text-center"><Users className="mx-auto size-8 text-muted-foreground" /><p className="mt-2 font-semibold">Ajoute un ami sur l’onglet Amis pour échanger !</p><Button asChild className="mt-3"><Link to="/friends">Aller sur Amis</Link></Button></div> : (<div className="space-y-4 rounded-xl border bg-card p-5"><div className="flex items-center gap-2"><span className="text-sm font-semibold">Ami :</span><select value={activeFriendId} onChange={(e) => { setFriendId(e.target.value); setSelFriend([]); }} className="rounded border bg-background px-3 py-1.5 text-sm">{friends.map((f: any) => <option key={f.id} value={f.id}>{f.username}</option>)}</select></div><div className="grid gap-4 lg:grid-cols-2"><div className="space-y-2 rounded-lg border p-3"><p className="text-sm font-semibold text-primary">1. Ce que tu donnes ({selMy.length})</p><div className="flex items-center gap-2 text-xs"><Coins className="size-4 text-amber-400" /> Zen : <Input type="number" min={0} value={offZen} onChange={(e) => setOffZen(e.target.value)} className="h-8 w-28" /></div><div className="grid max-h-72 grid-cols-2 gap-1.5 overflow-y-auto">{myCopies.filter((it: any) => { const c = cardById.get(it.card_id); return !isEventExclusiveCardId(it.card_id) && !it.transcended && !it.custom_transcendence && !!c && !isTranscendanceCatalogCard(c); }).map((it: any) => { const c = cardById.get(it.card_id); return <button type="button" key={it.id} onClick={() => toggle(selMy, it.id, setSelMy)} className={`flex items-center gap-2 rounded border p-1.5 text-left text-xs ${selMy.includes(it.id) ? "border-primary bg-primary/15" : ""}`}>{c?.image_url && <img src={c.image_url} className="size-8 rounded object-cover" />}<span className="truncate font-medium">{c?.name ?? it.card_id}</span></button>; })}</div></div><div className="space-y-2 rounded-lg border p-3"><p className="text-sm font-semibold text-emerald-400">2. Ce que tu demandes ({selFriend.length})</p><div className="flex items-center gap-2 text-xs"><Coins className="size-4 text-amber-400" /> Zen : <Input type="number" min={0} value={reqZen} onChange={(e) => setReqZen(e.target.value)} className="h-8 w-28" /></div><div className="grid max-h-72 grid-cols-2 gap-1.5 overflow-y-auto">{friendCopies.filter((it: any) => { const c = cardById.get(it.card_id); return !isEventExclusiveCardId(it.card_id) && !it.transcended && !it.custom_transcendence && !!c && !isTranscendanceCatalogCard(c); }).map((it: any) => { const c = cardById.get(it.card_id); return <button type="button" key={it.id} onClick={() => toggle(selFriend, it.id, setSelFriend)} className={`flex items-center gap-2 rounded border p-1.5 text-left text-xs ${selFriend.includes(it.id) ? "border-emerald-400 bg-emerald-500/15" : ""}`}>{c?.image_url && <img src={c.image_url} className="size-8 rounded object-cover" />}<span className="truncate font-medium">{c?.name ?? it.card_id}</span></button>; })}</div></div></div><Button disabled={busy || (beta2 && (friendsError || myError || friendError || offersError))} onClick={sendOffer} className="rounded-full"><Send className="mr-1.5 size-4" /> Envoyer la proposition</Button></div>)}
  </div>);
}
