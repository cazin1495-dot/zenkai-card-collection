import { z } from "zod";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import type { GameNotification } from "./notifications";

const category = z.enum(["progression", "missions", "social", "echanges", "marche", "collection", "plus", "evenements", "systeme"]);
const destination = z.enum(["/eveil", "/collection", "/friends", "/echanges", "/market", "/market#encheres"]);
const rowSchema = z.object({
  id: z.string().uuid(), category, message: z.string(),
  created_at: z.string().optional(), createdAt: z.number().optional(),
  read: z.boolean().optional(), is_read: z.boolean().optional(),
  read_at: z.string().nullable().optional(), destination: z.string().nullable().optional(),
});
export async function notificationClient(userId: string) {
  const client = getBeta2Client();
  const current = await client.auth.getSession();
  if (current.error || current.data.session?.user.id !== userId) throw new Error("Session indisponible");
  return client;
}
export async function readBeta2Notifications(userId: string): Promise<GameNotification[]> {
  const client = await notificationClient(userId);
  const {data,error} = await client.rpc("list_game_notifications", {_category:"marche"});
  if (error) throw error;
  return z.array(rowSchema).parse(data).map(row => {
    const createdAt = row.createdAt ?? Date.parse(row.created_at ?? "");
    const read = row.read ?? row.is_read ?? (row.read_at === undefined ? undefined : row.read_at !== null);
    if (!Number.isFinite(createdAt) || read === undefined) throw new Error("Notification invalide");
    const target = destination.safeParse(row.destination);
    return { id:row.id, category:row.category, message:row.message, createdAt, read, ...(target.success ? {destination:target.data} : {}) };
  });
}
export async function changeBeta2Notification(userId: string, action: "read"|"all"|"remove"|"clear", id?: string) {
  const client = await notificationClient(userId);
  const result = action === "all" ? await client.rpc("mark_all_game_notifications_read", {_category:"marche"}) :
    action === "clear" ? await client.rpc("clear_game_notifications", {_category:"marche"}) :
    action === "read" && id ? await client.rpc("mark_game_notification_read", {_notification_id:id}) :
    action === "remove" && id ? await client.rpc("remove_game_notification", {_notification_id:id}) : null;
  if (!result || result.error) throw new Error("Notification non modifiée");
}
