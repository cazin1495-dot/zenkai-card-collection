import { useEffect, useState } from "react";
import { useZenkaiPlus } from "@/hooks/use-zenkai-plus";
import { getSubscriptionTier } from "@/lib/subscription";
import { getPlayerProfile, PLAYER_PROFILE_UPDATED } from "@/lib/player-profile";
import { USERNAME_COLORS } from "@/lib/subscription-profile";

export function useSubscriptionUsernameColor() {
  const plus = useZenkaiPlus();
  const [color, setColor] = useState<string>();

  useEffect(() => {
    const refresh = () => {
      try {
        const profile = getPlayerProfile();
        setColor(USERNAME_COLORS.find(
          item => item.id === profile.usernameColor
        )?.color);
      } catch {
        setColor(undefined);
      }
    };

    refresh();
    window.addEventListener(PLAYER_PROFILE_UPDATED, refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener(PLAYER_PROFILE_UPDATED, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return !plus.error && getSubscriptionTier(plus.state) === "ultimate"
    ? color
    : undefined;
}
