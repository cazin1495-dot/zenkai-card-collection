import { CompactProfileAvatar } from "@/components/CompactProfileAvatar";
import { friendProfileQuery, type FriendProfile } from "@/lib/friend-profile.beta2";
import { savedProfileBanner } from "@/lib/profile-appearance";
import { cardArt } from "@/lib/cards";
import type { CSSProperties } from "react";
import { useProfileAvatar } from "@/hooks/use-profile-avatar";
import { useSubscriptionUsernameColor } from "@/hooks/use-subscription-username-color";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, RefreshCw, Search, UserMinus, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { notifyGameSuccess } from "@/lib/game-notify";
import { notificationScope, FRIENDSHIPS_UPDATED_EVENT } from "@/lib/notifications";
import { respondBeta2FriendRequest } from "@/lib/notifications.beta2";
import { Button } from "@/components/ui/button";
import { FriendProfileDialog } from "@/components/FriendProfileDialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { usePlayerProfileUsername } from "@/hooks/use-player-profile-username";
import { cardsQuery } from "@/lib/queries";
import { useZenkaiPlus } from "@/hooks/use-zenkai-plus";
import { plusAvatarImage, getSubscriptionTier, canUseSubscriptionAvatar } from "@/lib/subscription";
import { PlusAvatar, PlusBadge } from "@/components/ZenkaiPlus";
import { acceptFriendRequest, cancelBeta2FriendRequest, friendshipsKey, friendshipsQuery, removeFriendship, sendFriendRequest, splitFriendships, type Friendship } from "@/lib/friendships";



export function FriendsPage() {
  const { session, guest } = useAuth();
  const userId = session?.user.id ?? "";
  const usernameStatus = usePlayerProfileUsername();
  const queryClient = useQueryClient();
  const cards = useQuery(cardsQuery);
  const profileAvatar = useProfileAvatar(cards.data);
  const plus = useZenkaiPlus();
  const usernameColor = useSubscriptionUsernameColor();
  const friendships = useQuery({ ...friendshipsQuery(userId), enabled: !!session, refetchInterval: 60_000 });
  const [username, setUsername] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const lists = splitFriendships(friendships.data ?? [], userId);
  useEffect(() => {
    if (import.meta.env.MODE !== "beta2" || !userId) return;

    const update = () => {
      void queryClient.invalidateQueries({
        queryKey: friendshipsKey(userId),
      });
    };

    window.addEventListener(FRIENDSHIPS_UPDATED_EVENT, update);
    return () => {
      window.removeEventListener(FRIENDSHIPS_UPDATED_EVENT, update);
    };
  }, [queryClient, userId]);

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: friendshipsKey(userId) });
    if (import.meta.env.MODE === "beta2") {
      await queryClient.invalidateQueries({ queryKey: ["beta2-friend-profile", userId] });
    }
  }
  async function send() {
    if (!session || pending || !username.trim()) return;
    setPending("send");
    try { const player = await sendFriendRequest(userId, username); setUsername(""); await refresh(); notifyGameSuccess(notificationScope(session?.user.id ?? null, guest), "social", `Demande envoyée à ${player.username}.`); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Impossible d’envoyer la demande."); }
    finally { setPending(null); }
  }
  async function act(row: Friendship, action: "accept" | "refuse" | "cancel" | "remove") {
    if (!session || pending) return;
    setPending(row.id);
    try {
      if (import.meta.env.MODE === "beta2" &&
          (action === "accept" || action === "refuse")) {
        await respondBeta2FriendRequest(userId, row.id, action === "accept");
      } else if (import.meta.env.MODE === "beta2" && action === "cancel") {
        await cancelBeta2FriendRequest(row.id, userId);
      } else if (action === "accept") {
        await acceptFriendRequest(row.id, userId);
      } else {
        await removeFriendship(row.id);
      }

      if (import.meta.env.MODE === "beta2") {
        window.dispatchEvent(new Event(FRIENDSHIPS_UPDATED_EVENT));
      }
      await refresh();
      notifyGameSuccess(notificationScope(session?.user.id ?? null, guest), "social", action === "accept" ? "Demande acceptée. Votre amitié est enregistrée." : action === "refuse" ? "Demande refusée." : action === "cancel" ? "Demande annulée." : "Ami retiré.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Action impossible. Réessaie."); await refresh(); }
    finally { setPending(null); }
  }
  function name(row: Friendship) { return row.requester_id === userId ? row.addressee_username : row.requester_username; }
  return <div className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6">
    <p className="game-eyebrow"><Users className="size-4" /> COMMUNAUTÉ ZENKAI</p>
    <div className="mt-3 flex items-center justify-between gap-3"><h1 className="text-3xl font-black sm:text-4xl">Amis</h1>{session && <Button variant="ghost" size="icon" aria-label="Actualiser les amis" title="Actualiser les amis" onClick={refresh} disabled={!!pending || friendships.isFetching}><RefreshCw className="size-4" /></Button>}</div>
    {(session || guest) && plus.state?.active && !plus.error && <div className="mt-6 flex items-center gap-3 rounded-md border border-primary/30 bg-surface p-4"><PlusAvatar image={plusAvatarImage(canUseSubscriptionAvatar(plus.state.avatar, getSubscriptionTier(plus.state)) ? plus.state.avatar : null, cards.data ?? []) ?? profileAvatar ?? cards.data?.find(card => card.id === "al-246")?.image_url} name="Ton avatar" active /><span style={{ color: usernameColor }} className="font-bold">{guest ? "Invité local" : usernameStatus.username ?? (usernameStatus.isError ? "Pseudo indisponible" : "Choisir un pseudo")}</span><PlusBadge tier={getSubscriptionTier(plus.state)} /></div>}
    {!session ? <div className="mt-8 border-t border-border pt-6"><p className="text-sm text-muted-foreground">Connecte-toi pour envoyer et recevoir des demandes d’amis.</p><Button variant="hero" className="mt-4" asChild><Link to="/auth">Connexion</Link></Button></div> : <>
      <form onSubmit={event => { event.preventDefault(); void send(); }} className="mt-6 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="friend-search" className="sr-only">Rechercher un joueur par pseudo</label>
        <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-accent" /><Input id="friend-search" placeholder="Pseudo du joueur…" value={username} maxLength={100} onChange={event => setUsername(event.target.value)} className="border-border bg-surface pl-10" disabled={pending === "send"} /></div>
        <Button type="submit" variant="hero" disabled={!!pending || !username.trim()}><UserPlus className="size-4" />{pending === "send" ? "Envoi…" : "Envoyer une demande"}</Button>
      </form>
      {friendships.isError && <div role="alert" className="mt-5 flex items-center gap-3 text-sm text-destructive">Impossible de charger les demandes d’amis.<Button variant="glass" size="sm" onClick={refresh}>Réessayer</Button></div>}
      {friendships.isLoading && <p role="status" className="mt-5 text-sm text-muted-foreground">Chargement des amis…</p>}
      <section aria-label="Demandes reçues" className="mt-8 border-t border-border pt-6">
        <h2 className="text-xl font-bold">Demandes reçues ({lists.received.length})</h2>
        {!friendships.isLoading && !friendships.isError && !lists.received.length && <p className="mt-4 text-sm text-muted-foreground">Aucune demande reçue.</p>}
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{lists.received.map(row => <article key={row.id} className="rounded-md border border-border bg-surface p-4"><PlayerName username={name(row)} avatarUrl={row.other_avatar_url ?? null} /><div className="mt-4 flex flex-wrap gap-2"><Button variant="hero" size="sm" disabled={!!pending} onClick={() => act(row, "accept")} aria-label={`Accepter ${name(row)}`}><Check className="size-4" />Accepter</Button><Button variant="glass" size="sm" disabled={!!pending} onClick={() => act(row, "refuse")} aria-label={`Refuser ${name(row)}`}><X className="size-4" />Refuser</Button></div></article>)}</div>
      </section>
      <section aria-label="Mes amis" className="mt-8 border-t border-border pt-6"><h2 className="text-xl font-bold">Mes amis ({lists.accepted.length})</h2>{!friendships.isLoading && !friendships.isError && !lists.accepted.length && <p className="mt-4 text-sm text-muted-foreground">Tu n’as pas encore d’amis.</p>}<div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{lists.accepted.map(row => {
      const props = {
        username: name(row),
        avatarUrl: row.other_avatar_url ?? null,
        viewerId: userId,
        friendId: row.requester_id === userId ? row.addressee_id : row.requester_id,
        pending: !!pending,
        onRemove: () => { if (window.confirm(`Retirer ${name(row)} de tes amis ?`)) void act(row, "remove"); },
      };
      return import.meta.env.MODE === "beta2"
        ? <OnlineAcceptedFriendCard key={row.id} {...props} />
        : <AcceptedFriendCard key={row.id} {...props} />;
    })}</div></section>
      <section aria-label="Demandes envoyées" className="mt-8 border-t border-border pt-6"><h2 className="text-xl font-bold">Demandes envoyées ({lists.sent.length})</h2>{!friendships.isLoading && !friendships.isError && !lists.sent.length && <p className="mt-4 text-sm text-muted-foreground">Aucune demande en attente.</p>}<div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{lists.sent.map(row => <article key={row.id} className="rounded-md border border-border bg-surface p-4"><PlayerName username={name(row)} avatarUrl={row.other_avatar_url ?? null} /><div className="mt-4 flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">En attente</span><Button variant="glass" size="sm" disabled={!!pending} onClick={() => act(row, "cancel")} aria-label={`Annuler la demande à ${name(row)}`}><X className="size-4" />Annuler</Button></div></article>)}</div></section>
    </>}
  </div>;
}

type AcceptedFriendProps = {
  username: string;
  avatarUrl: string | null;
  viewerId: string;
  friendId: string;
  pending: boolean;
  onRemove: () => void;
};

function OnlineAcceptedFriendCard(props: AcceptedFriendProps) {
  // Reuse the same query key as the full friend dialog. No extra SQL or public profile access.
  const query = useQuery({
    ...friendProfileQuery(props.viewerId, props.friendId),
    staleTime: 30_000,
    refetchInterval: 300_000,
  });
  return <AcceptedFriendCard {...props} online appearance={query.isError ? undefined : query.data} />;
}

function AcceptedFriendCard({ username, avatarUrl, viewerId, friendId, pending, onRemove, online, appearance }: AcceptedFriendProps & {
  online?: boolean;
  appearance?: FriendProfile | undefined;
}) {
  const banner = appearance ? savedProfileBanner(appearance.banner, appearance.equipped_cosmetics.banner, appearance.effective_level, appearance.custom_banner) : undefined;
  const image = appearance?.avatar_card_id
    ? cardArt({ id: appearance.avatar_card_id, image_url: appearance.avatar_url ?? "" }, appearance.avatar_transcended) || null
    : appearance ? appearance.avatar_url : avatarUrl;
  return (
    <article className={`min-w-0 rounded-md border border-border p-4 ${banner ? `friend-appearance-card ${banner.className}` : "bg-surface"}`}
      style={banner?.gradient ? { "--profile-banner-gradient": banner.gradient } as CSSProperties : undefined}>
      {banner?.pattern && banner.pattern !== "none" && <span aria-hidden="true" className={`profile-banner-pattern profile-banner-pattern-${banner.pattern}`} />}
      {banner && <span aria-hidden="true" className="friend-appearance-scrim" />}
      <div className="relative z-10 flex min-w-0 items-center gap-2">
        <PlayerName username={username} avatarUrl={image} appearance={appearance}
          profile={online ? { viewerId, friendId } : undefined} />
        <Button variant="ghost" size="icon" className={`shrink-0 max-sm:min-h-11 max-sm:min-w-11 ${banner ? "bg-slate-950/45 text-white hover:bg-slate-950/70 hover:text-white" : ""}`} aria-label={`Retirer ${username}`} title={`Retirer ${username}`} disabled={pending} onClick={onRemove}>
          <UserMinus className="size-4" />
        </Button>
      </div>
      <Button variant="glass" className={`relative z-10 mt-4 max-sm:min-h-11 ${banner ? "border-white/30 bg-slate-950/65 text-white hover:bg-slate-950/80 hover:text-white" : ""}`} asChild>
        <Link to="/echanges" search={{ friendId }}>Échanger</Link>
      </Button>
    </article>
  );
}

function FriendAvatar({
  username,
  avatarUrl,
}: {
  username: string;
  avatarUrl: string | null;
}) {
  const [imageError, setImageError] = useState(false);

  return (
    <span
      aria-hidden
      className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border border-primary/40 bg-primary/10 text-lg font-black text-primary"
    >
      {avatarUrl && !imageError ? (
        <img
          src={avatarUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
          onError={() => setImageError(true)}
        />
      ) : (
        username.trim().charAt(0).toUpperCase() || "?"
      )}
    </span>
  );
}

function PlayerName({
  username,
  avatarUrl,
  profile,
  appearance,
}: {
  username: string;
  avatarUrl: string | null;
  appearance?: FriendProfile | undefined;
  profile?: {
    viewerId: string;
    friendId: string;
  } | undefined;
}) {
  const content = (
    <>
      {appearance ? <CompactProfileAvatar size="friend" image={avatarUrl} username={username}
        frame={appearance.avatar_frame} equippedFrame={appearance.equipped_cosmetics.frame} level={appearance.effective_level} /> : <FriendAvatar
        key={avatarUrl ?? ""}
        username={username}
        avatarUrl={avatarUrl}
      />}
      <span className={`min-w-0 break-words font-bold ${appearance ? "friend-appearance-name text-white" : ""}`}>
        {username}
      </span>
    </>
  );

  if (profile) {
    return (
      <FriendProfileDialog
        key={`${profile.viewerId}:${profile.friendId}`}
        viewerId={profile.viewerId}
        friendId={profile.friendId}
        username={username}
        trigger={
          <button
            type="button"
            aria-label={`Voir le profil de ${username}`}
            title={`Voir le profil de ${username}`}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left transition-colors hover:text-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {content}
          </button>
        }
      />
    );
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      {content}
    </div>
  );
}
