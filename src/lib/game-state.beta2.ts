import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { createInitialFlight } from "./game-state-flight";

async function requestGameState() {
  return await getBeta2Client().rpc("game_state");
}

const run = createInitialFlight<Awaited<ReturnType<typeof requestGameState>>>();

export async function readBeta2GameState(userId: string, initial = false) {
  const client = getBeta2Client();
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  if (!data.session || data.session.user.id !== userId) {
    throw new Error("Session Beta2 invalide.");
  }
  return run(data.session.access_token, initial, requestGameState);
}
