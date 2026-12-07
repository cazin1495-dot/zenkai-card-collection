import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import type { Database } from "@/integrations/supabase/types.beta2";
import { isDaiBanner } from "./dai-banners";
type Json = Database["public"]["Functions"]["game_state"]["Returns"];
type DaiDatabase = Database & { public: { Functions: { dai_banner_state: { Args: Record<PropertyKey, never>; Returns: Json } } } };
export const daiBannerStateQuery = (userId: string) => queryOptions({
  queryKey: ["beta2-dai-banners", userId] as const,
  queryFn: async () => {
    const client = getBeta2Client() as unknown as SupabaseClient<DaiDatabase>;
    const { data: session, error: sessionError } = await client.auth.getSession();
    if (!userId || sessionError || session.session?.user.id !== userId) throw new Error("Session indisponible.");
    const { data, error } = await client.rpc("dai_banner_state");
    if (error) throw error;
    return z.array(z.string().refine(isDaiBanner)).max(4).parse(data);
  },
  staleTime: 30_000,
  retry: false,
});
