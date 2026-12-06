import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { collectionQuery } from "@/lib/queries";
import { profileSettingsQuery } from "@/lib/profile-settings.beta2";
import { useEffect, useMemo, useState } from "react";
import { getGuestCollection } from "@/lib/guest-collection";
import {
  getPlayerProfile,
  profileCards,
  profilePortrait,
  PLAYER_PROFILE_UPDATED,
} from "@/lib/player-profile";
import {
  CUSTOM_TRANSCENDANCE_CARDS,
  customTranscendanceAsCard,
} from "@/lib/transcendance-cards";

function useLegacyProfileAvatar(cards: Parameters<typeof profileCards>[0] | undefined) {
  const [image, setImage] = useState<string | undefined>();

  useEffect(() => {
    const refresh = () => {
      try {
        const profile = getPlayerProfile();
        const copies = getGuestCollection();
        const allCards = [
          ...(cards ?? []),
          ...CUSTOM_TRANSCENDANCE_CARDS.map(customTranscendanceAsCard),
        ];
        const owned = profileCards(allCards, copies);
        const selected = allCards.find(card =>
          card.id === profile.avatarCardId &&
          (card.rarity === "legendaire" ||
            copies.some(copy => copy.card_id === card.id))
        );
        const item = selected
          ? owned.find(item => item.card.id === selected.id) ??
            { card: selected, copy: { card_id: selected.id, transcended: false } }
          : owned[0];

        setImage(item ? profilePortrait(item).src ?? undefined : undefined);
      } catch {
        setImage(undefined);
      }
    };

    refresh();
    window.addEventListener(PLAYER_PROFILE_UPDATED, refresh);
    window.addEventListener("zenkai:guest-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(PLAYER_PROFILE_UPDATED, refresh);
      window.removeEventListener("zenkai:guest-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [cards]);

  return image;
}


function useOnlineProfileAvatar(
  cards: Parameters<typeof profileCards>[0] | undefined
) {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";

  const settings = useQuery({
    ...profileSettingsQuery(userId),
    enabled: !!userId,
  });

  const collection = useQuery({
    ...collectionQuery(userId),
    enabled: !!userId,
  });

  const owned = useMemo(() => cards && collection.data ? profileCards(cards, collection.data) : [], [cards, collection.data]);
  if (!cards || !settings.data || !collection.data ||
      settings.isError || collection.isError) {
    return undefined;
  }

  const selected = cards.find(card =>
    card.id === settings.data.avatarCardId &&
    (card.rarity === "legendaire" ||
      owned.some(item => item.card.id === card.id))
  );

  const item = selected
    ? owned.find(item => item.card.id === selected.id) ??
      {
        card: selected,
        copy: {
          card_id: selected.id,
          transcended: false,
        },
      }
    : owned[0];

  return item ? profilePortrait(item).src ?? undefined : undefined;
}

export const useProfileAvatar =
  import.meta.env.MODE === "beta2"
    ? useOnlineProfileAvatar
    : useLegacyProfileAvatar;
