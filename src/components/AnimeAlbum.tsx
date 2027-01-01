import { playZenkaiSound } from "@/lib/sfx";
import { searchKey, createCatalogueSearch } from "@/lib/catalogue-search";
import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
const beta2 = import.meta.env.MODE === "beta2";
const useAlbumQuests = beta2 ? (_id: string | null) => ({state: null, error: false}) : useQuests;
const albumSchema = z.array(z.object({series: z.string(), total_cards: z.number().int().nonnegative(), owned_cards: z.number().int().nonnegative(), completed: z.boolean(), claimed: z.boolean()}));
function useOnlineAlbum(userId: string | null) {
  const qc = useQueryClient();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const online = useQuery({ queryKey: ["beta2-albums", userId], enabled: beta2 && !!userId,
    queryFn: async () => {
      const {data,error} = await getBeta2Client().rpc("album_state");
      if (error) throw error;
      return albumSchema.parse(data);
    } });
  async function claimOnline(series: string) {
    if (!userId || lock.current || online.isError || !online.data?.some(item => item.series === series && item.completed && !item.claimed)) return;
    lock.current = true; setBusy(true);
    try {
      const current = await getBeta2Client().auth.getSession();
      if (current.error || current.data.session?.user.id !== userId) throw new Error("Session indisponible");
      const result = await getBeta2Client().rpc("claim_album", {_series: series});
      if (result.error) throw result.error;
      toast.success("Récompense d'album réclamée !");
        playZenkaiSound("coin");
    } catch { toast.error("Récompense non confirmée."); }
    finally {
      void Promise.all(["beta2-albums", "game", "profile", "beta2-missions", "beta2-notifications"].map(key => qc.invalidateQueries({queryKey:[key]})));
      lock.current = false; setBusy(false);
    }
  }
  const availableCount = online.isError ? 0 : (online.data?.filter(item => item.completed && !item.claimed && item.total_cards > 0).length ?? 0);
  async function claimAllOnline() {
    if (!userId || lock.current || !availableCount) return;
    lock.current = true; setBusy(true);
    try {
      const current = await getBeta2Client().auth.getSession();
      if (current.error || current.data.session?.user.id !== userId) throw new Error("Session indisponible");
      const result = await getBeta2Client().rpc("claim_all_albums");
      if (result.error) throw result.error;
      const reward = z.object({claimed_count: z.number().int().nonnegative(), zen: z.number().int().nonnegative(), xp: z.number().int().nonnegative()}).parse(result.data);
      toast.success(reward.claimed_count ? `${reward.claimed_count} albums réclamés · +${reward.zen.toLocaleString("fr-FR")} Zen · +${reward.xp.toLocaleString("fr-FR")} XP (hors bonus de niveaux)` : "Aucune récompense restante.");
      if (reward.claimed_count) playZenkaiSound("coin");
    } catch { toast.error("Réclamation groupée non confirmée. Vérifie les albums après actualisation."); }
    finally {
      try {
        await Promise.all(["beta2-albums", "game", "profile", "beta2-missions", "beta2-notifications"].map(key => qc.invalidateQueries({queryKey:[key]})));
      } finally { lock.current = false; setBusy(false); }
    }
  }
  return { online, busy, claimOnline, availableCount, claimAllOnline };
}
const useAlbumRemote = beta2 ? useOnlineAlbum : (_id: string | null) => ({online: {data: undefined, isError: false}, busy: false, availableCount: 0, claimAllOnline: async () => {}, claimOnline: async (_series: string) => {}});
import { Gift, Lock } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { notificationScope } from "@/lib/notifications";
import { notifyGameSuccess } from "@/lib/game-notify";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ZoomableCollectionCard } from "@/components/CardZoom";
import { useQuests } from "@/hooks/use-quests";
import { isTranscendanceCatalogCard, rarityRank, RARITY, type Card } from "@/lib/cards";
import { claimAlbum } from "@/lib/quests";

const AlbumCard = memo(ZoomableCollectionCard);

type Copy = { card_id: string; transcended: boolean; customTranscendance?: boolean | undefined };

export function AnimeAlbum({
  cards,
  copies,
  userId,
}: {
  cards: Card[];
  copies: readonly Copy[];
  userId: string | null;
}) {
  const { session, guest } = useAuth();
  const notificationsScope = notificationScope(session?.user.id ?? null, guest);
  const { state, error } = useAlbumQuests(userId);
  const { online, busy, claimOnline, availableCount, claimAllOnline } = useAlbumRemote(userId);
  const [selectedSeries, setSelectedSeries] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const albumListRef = useRef<HTMLDivElement>(null);
  const returnPosition = useRef<{
    series: string;
    viewportTop: number;
    scrollY: number;
  } | null>(null);

  // Restore after React has remounted the album list, not while the detail is visible.
  useLayoutEffect(() => {
    if (selectedSeries !== null) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    if (!returnPosition.current || !albumListRef.current) return;
    const position = returnPosition.current;
    returnPosition.current = null;
    const button = Array.from(albumListRef.current.querySelectorAll<HTMLButtonElement>("button[data-album-series]"))
      .find(item => item.dataset["albumSeries"] === position.series);
    button?.focus({ preventScroll: true });
    const top = button
      ? window.scrollY + button.getBoundingClientRect().top - position.viewportTop
      : position.scrollY;
    window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
  }, [selectedSeries]);
  const groups = useMemo(() => {
    const result = new Map<string, Card[]>();
    const ids = new Map<string, Set<string>>();
    for (const card of cards) {
      const series = card.series?.trim();
      if (!series) continue;
      const group = result.get(series) ?? [];
      const seen = ids.get(series) ?? new Set<string>();
      if (!seen.has(card.id)) { group.push(card); seen.add(card.id); }
      result.set(series, group);
      ids.set(series, seen);
    }
    for (const group of result.values()) group.sort((a, b) => rarityRank(isTranscendanceCatalogCard(a) ? "transcendance" : a.rarity) - rarityRank(isTranscendanceCatalogCard(b) ? "transcendance" : b.rarity));
    return result;
  }, [cards]);
  const owned = useMemo(() => {
    const result = new Map<string, Copy>();
    for (const copy of copies) {
      const existing = result.get(copy.card_id);
      if (!existing || copy.transcended || copy.customTranscendance) result.set(copy.card_id, copy);
    }
    return result;
  }, [copies]);
  const selectedGroup = selectedSeries ? groups.get(selectedSeries) : undefined;
  const filteredGroups = useMemo(() => {
    const term = searchKey(search);
    const matchesSearch = createCatalogueSearch(term, groups.keys());
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b, "fr"))
      .filter(([series]) => matchesSearch(series));
  }, [groups, search]);
  const count = selectedGroup?.filter((card) => owned.has(card.id)).length ?? 0;
  const onlineAlbum = online.data?.find(album => album.series === selectedSeries);
  const completed = beta2 ? !!onlineAlbum?.completed : !!selectedGroup && count === selectedGroup.length;
  const claimed = beta2 ? onlineAlbum?.claimed : selectedSeries !== null && state?.albums.includes(selectedSeries);
  return (
    <div className="mt-6 space-y-6">
      <p className="text-sm text-muted-foreground">
        {beta2 ? "Les albums et leurs récompenses sont synchronisés avec ton compte." : "Albums calculés à partir du catalogue chargé et de la collection affichée. Les cartes sans série sont exclues. Certaines exclusivités ne sont pas encore obtenables en ligne."}
      </p>
      {(beta2 ? online.isError : error) && (
        <p role="alert" className="text-destructive">
          {beta2 ? "Récompenses serveur indisponibles." : "Récompenses locales indisponibles : vérifie le stockage du navigateur."}
        </p>
      )}
      {!selectedGroup && (
        <>
          {beta2 && userId && (
            <Button type="button" variant="hero" className="w-full sm:w-auto" disabled={busy || !availableCount} onClick={() => void claimAllOnline()}>
              <Gift aria-hidden className="mr-2 size-4" />
              {busy ? "Réclamation en cours…" : `Tout réclamer (${availableCount})`}
            </Button>
          )}
          <Input
            type="search"
            aria-label="Rechercher un anime"
            placeholder="Rechercher un anime…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div ref={albumListRef} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filteredGroups.map(([series, group]) => {
              const count = group.filter((card) => owned.has(card.id)).length;
              const remote = online.data?.find(album => album.series === series);
              const rewardClaimed = beta2 ? !online.isError && remote?.claimed === true : !error && state?.albums.includes(series) === true;
              const rewardAvailable = beta2 ? !online.isError && remote?.completed === true && remote.claimed === false : !error && !!state && count === group.length && !rewardClaimed;
              return (
                <button
                  key={series}
                  type="button"
                  data-album-series={series}
                  onClick={(event) => {
                    returnPosition.current = {
                      series,
                      viewportTop: event.currentTarget.getBoundingClientRect().top,
                      scrollY: window.scrollY,
                    };
                    setSelectedSeries(series);
                  }}
                  className={`min-h-24 rounded-2xl border bg-gradient-to-br to-surface p-4 text-left transition-colors focus-visible:outline focus-visible:outline-2 ${rewardAvailable ? "border-green-400 from-green-950/60 hover:border-green-300 focus-visible:outline-green-400" : "border-amber-400/25 from-violet-950/40 hover:border-amber-400 focus-visible:outline-amber-400"}` }
                >
                  <span className={`block font-bold ${rewardAvailable ? "text-green-300" : "text-amber-300"}`}>{series}</span>
                  <span className="mt-2 block text-sm text-muted-foreground">
                    {count} / {group.length} cartes débloquées
                  </span>
                  {rewardAvailable && <span className="mt-2 block text-xs font-semibold text-green-300">Récompense disponible !</span>}
                  {rewardClaimed && <span className="mt-2 block text-xs text-muted-foreground">Récompense réclamée</span>}
                </button>
              );
            })}
          </div>
          {!groups.size ? (
            <p className="text-muted-foreground">Aucune série disponible dans le catalogue.</p>
          ) : (
            !filteredGroups.length && (
              <p className="text-muted-foreground">Aucun anime ne correspond à la recherche.</p>
            )
          )}
        </>
      )}
      {selectedSeries && selectedGroup && (
        <>
          <Button type="button" variant="ghost" onClick={() => setSelectedSeries(null)}>
            ← Retour à la liste des animes
          </Button>
          <section className="rounded-2xl border border-amber-400/25 bg-gradient-to-br from-violet-950/40 to-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="text-lg font-black text-amber-300">{selectedSeries}</h2>
              <p className="text-sm">
                {count} / {selectedGroup.length} cartes débloquées
              </p>
            </div>
            <div
              role="progressbar"
              aria-label={`Progression ${selectedSeries}`}
              aria-valuemin={0}
              aria-valuemax={selectedGroup.length}
              aria-valuenow={count}
              className="mt-3 h-2 overflow-hidden rounded-full bg-black/50"
            >
              <div
                className="h-full bg-gradient-to-r from-violet-500 via-amber-400 to-yellow-200 shadow-[0_0_12px_#fbbf24]"
                style={{ width: `${(count / selectedGroup.length) * 100}%` }}
              />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5 lg:grid-cols-8">
              {selectedGroup.map((card) => {
                const copy = owned.get(card.id);
                const custom = isTranscendanceCatalogCard(card);
                const rarity = custom ? "transcendance" : card.rarity;
                return (
                  <div key={card.id} className="min-w-0">
                    {copy ? (
                      <AlbumCard
                        card={card}
                        transcended={copy.transcended}
                        customTranscendance={copy.customTranscendance || custom}
                      />
                    ) : (
                      <div
                        className={`relative aspect-[2/3] overflow-hidden rounded-xl border border-white/10 ${card.image_scale ? "bg-neutral-950" : "bg-black"}`}
                      >
                        {card.image_url && (
                          <img
                            src={card.image_url}
                            alt=""
                            loading="lazy"
                            className="h-full w-full object-cover grayscale brightness-[0.3]"
                            style={{
                              objectPosition: card.image_position ?? "center top",
                              transform: card.image_scale
                                ? `scale(${card.image_scale})`
                                : undefined,
                            }}
                          />
                        )}
                        <Lock
                          aria-hidden
                          className="absolute left-1/2 top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 text-white/80"
                        />
                      </div>
                    )}
                    <p className="mt-1 truncate text-xs font-semibold">{card.name}</p>
                    <p className={`text-[10px] ${RARITY[rarity].text}`}>
                      {RARITY[rarity].label}
                      {!copy && " · Verrouillée"}
                    </p>
                  </div>
                );
              })}
            </div>
            <Button
              className="mt-4 h-auto whitespace-normal text-left"
              variant={completed && !claimed ? "hero" : "glass"}
              disabled={busy || (beta2 ? online.isError || !onlineAlbum : !state) || !completed || !!claimed}
              onClick={() => {
                if (beta2) { void claimOnline(selectedSeries); return; }
                try {
                  claimAlbum(userId, selectedSeries, cards, copies);
                  notifyGameSuccess(notificationsScope, "collection", `Album terminé ! +500 Zen locaux · Titre Maître ${selectedSeries}`);
                } catch (reason) {
                  toast.error(
                    reason instanceof Error ? reason.message : "Récompense indisponible.",
                  );
                }
              }}
            >
              {claimed
                ? `Réclamée · Titre Maître ${selectedSeries}`
                : `Réclamer la récompense 100 % (+500 Zen & Titre Maître ${selectedSeries})`}
            </Button>
          </section>
        </>
      )}
    </div>
  );
}
