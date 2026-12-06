import { z } from "zod";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import type { GameNotification } from "./notifications";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types.beta2";

type Json = Database["public"]["Functions"]["game_state"]["Returns"];

type NotificationDatabase = Database & {
  public: {
    Functions: {
      list_bell_notifications: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      change_bell_notifications: {
        Args: { _action: "all" | "clear" };
        Returns: undefined;
      };
      respond_friend_request: {
        Args: {
          _friendship_id: string;
          _accept: boolean;
        };
        Returns: undefined;
      };
    };
  };
};

const category = z.enum(["progression", "missions", "social", "echanges", "marche", "collection", "plus", "evenements", "systeme"]);
const destination = z.enum(["/eveil", "/collection", "/friends", "/echanges", "/market", "/market#encheres"]);
const rowSchema = z.object({
  id: z.string().uuid(), category, message: z.string(),
  created_at: z.string().optional(), createdAt: z.number().optional(),
  read: z.boolean().optional(), is_read: z.boolean().optional(),
  read_at: z.string().nullable().optional(), destination: z.string().nullable().optional(),
  friendshipId: z.string().uuid().optional(),
  friendshipStatus: z.enum(["pending", "accepted", "unavailable"]).optional(),
  requesterName: z.string().optional(),
  requesterAvatarUrl: z.string().optional(),
});
export async function notificationClient(userId: string) {
  const client = getBeta2Client() as unknown as
    SupabaseClient<NotificationDatabase>;
  const current = await client.auth.getSession();
  if (current.error || current.data.session?.user.id !== userId) throw new Error("Session indisponible");
  return client;
}
export async function readBeta2Notifications(userId: string): Promise<GameNotification[]> {
  const client = await notificationClient(userId);
  const {data,error} = await client.rpc("list_bell_notifications");
  if (error) throw error;
  return z.array(rowSchema).parse(data).map(row => {
    const createdAt = row.createdAt ?? Date.parse(row.created_at ?? "");
    const read = row.read ?? row.is_read ?? (row.read_at === undefined ? undefined : row.read_at !== null);
    if (!Number.isFinite(createdAt) || read === undefined) throw new Error("Notification invalide");
    const target = destination.safeParse(row.destination);
    return {
      id: row.id,
      category: row.category,
      message: row.message,
      createdAt,
      read,
      ...(target.success ? { destination: target.data } : {}),
      ...(row.friendshipStatus ? { friendshipStatus: row.friendshipStatus } : {}),
      ...(row.friendshipStatus === "pending" && row.friendshipId
        ? {
            friendshipId: row.friendshipId,
            ...(row.requesterName !== undefined
              ? { requesterName: row.requesterName }
              : {}),
            ...(row.requesterAvatarUrl !== undefined
              ? { requesterAvatarUrl: row.requesterAvatarUrl }
              : {}),
          }
        : {}),
    };
  });
}
export async function changeBeta2Notification(userId: string, action: "read"|"all"|"remove"|"clear", id?: string) {
  const client = await notificationClient(userId);
  const result = action === "all" ? await client.rpc("change_bell_notifications", {_action:"all"}) :
    action === "clear" ? await client.rpc("change_bell_notifications", {_action:"clear"}) :
    action === "read" && id ? await client.rpc("mark_game_notification_read", {_notification_id:id}) :
    action === "remove" && id ? await client.rpc("remove_game_notification", {_notification_id:id}) : null;
  if (!result || result.error) throw new Error("Notification non modifiée");
}

export async function respondBeta2FriendRequest(
  userId: string,
  friendshipId: string,
  accept: boolean,
): Promise<void> {
  const client = await notificationClient(userId);
  const id = z.string().uuid().parse(friendshipId);

  const { error } = await client.rpc("respond_friend_request", {
    _friendship_id: id,
    _accept: accept,
  });

  if (error) {
    throw new Error(error.message || "Impossible de traiter la demande.");
  }
}
