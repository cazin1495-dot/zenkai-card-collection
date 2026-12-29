import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { gameQuery } from "@/lib/game";
import { combineBeta2Missions, readBeta2Achievements } from "@/lib/missions.beta2";

export function useBeta2Missions(userId: string, enabled: boolean, poll = false) {
  const game = useQuery({ ...gameQuery(userId), enabled: enabled && !!userId });
  const achievements = useQuery({
    queryKey: ["beta2-missions", userId],
    queryFn: () => readBeta2Achievements(userId),
    enabled: enabled && !!userId,
    staleTime: 60_000,
    refetchInterval: poll ? 120_000 : false,
  });
  const combined = useMemo(() => {
    if (!game.data || !achievements.data) return { data: undefined, invalid: false };
    try {
      return { data: combineBeta2Missions(game.data, achievements.data), invalid: false };
    } catch {
      return { data: undefined, invalid: true };
    }
  }, [game.data, achievements.data]);
  return {
    data: combined.data,
    isError: game.isError || achievements.isError || combined.invalid,
    refetch: () => Promise.all([game.refetch(), achievements.refetch()]),
  };
}
