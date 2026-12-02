import { useEffect, useState } from "react";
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

export function useProfileAvatar(cards: Parameters<typeof profileCards>[0] | undefined) {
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
