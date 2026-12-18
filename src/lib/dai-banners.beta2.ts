import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import type { Database } from "@/integrations/supabase/types.beta2";
import { isExclusiveBanner } from "./dai-banners";
type Json = Database["public"]["Functions"]["game_state"]["Returns"];
type DaiDatabase = Database & { public: { Functions: { exclusive_banner_state_v6: { Args: Record<PropertyKey, never>; Returns: Json } } } };
export const daiBannerStateQuery = (userId: string) => queryOptions({
  queryKey: ["beta2-exclusive-banners-v6", userId] as const,
  queryFn: async () => {
    const client = getBeta2Client() as unknown as SupabaseClient<DaiDatabase>;
    const { data: session, error: sessionError } = await client.auth.getSession();
    if (!userId || sessionError || session.session?.user.id !== userId) throw new Error("Session indisponible.");
    const { data, error } = await client.rpc("exclusive_banner_state_v6");
    if (error) throw error;
    return z.array(z.string().refine(isExclusiveBanner)).max(10).parse(data);
  },
  staleTime: 30_000,
  retry: false,
});
