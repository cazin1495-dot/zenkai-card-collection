import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { gameQuery } from "@/lib/game";
import { useEffect, useState } from "react";
import { getPlayerXp, levelProgress } from "@/lib/level";

function useLegacyLevel() {
  const [xp, setXp] = useState<number | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const refresh = () => {
      try { setXp(getPlayerXp()); setError(false); }
      catch { setXp(null); setError(true); }
    };
    refresh();
    window.addEventListener("zenkai:guest-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => { window.removeEventListener("zenkai:guest-updated", refresh); window.removeEventListener("storage", refresh); };
  }, []);
  return { xp, error, ...(xp === null ? { level: null, progress: null, required: null } : levelProgress(xp)) };
}


function useOnlineLevel() {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";

  const game = useQuery({
    ...gameQuery(userId),
    enabled: !!userId,
  });

  if (!game.data || game.isError) {
    return {
      xp: null,
      level: null,
      progress: null,
      required: null,
      error: game.isError,
    };
  }

  const computed = levelProgress(game.data.xp);
  const matches = computed.level === game.data.level;

  return {
    xp: game.data.xp,
    level: game.data.level,
    progress: matches ? computed.progress : null,
    required: matches ? computed.required : null,
    error: false,
  };
}

export const useLevel =
  import.meta.env.MODE === "beta2"
    ? useOnlineLevel
    : useLegacyLevel;
