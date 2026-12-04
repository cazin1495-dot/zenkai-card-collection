import { useEffect, useState } from "react";
import { getGuestState } from "@/lib/guest-collection";
import { getShowcaseCapacity } from "@/lib/profile-cosmetics";

export function readProfileRewards() {
  const rewards = getGuestState().levelRewards;
  const extraShowcaseSlots = rewards?.showcaseSlots ?? 0;

  return {
    unlockedCosmetics: rewards?.cosmetics ?? [],
    extraShowcaseSlots,
    showcaseCapacity: getShowcaseCapacity(extraShowcaseSlots),
  };
}

export function useProfileRewards() {
  const [rewards, setRewards] = useState<
    ReturnType<typeof readProfileRewards> | null
  >(null);

  const [error, setError] = useState(false);

  useEffect(() => {
    function refresh() {
      try {
        setRewards(readProfileRewards());
        setError(false);
      } catch {
        setRewards(null);
        setError(true);
      }
    }

    refresh();

    window.addEventListener("zenkai:guest-updated", refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener("zenkai:guest-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return { rewards, error };
}
