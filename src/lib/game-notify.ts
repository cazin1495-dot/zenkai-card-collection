import { toast } from "sonner";
import {
  addNotification,
  type NotificationCategory,
  type NotificationDestination,
} from "./notifications";

function publish(
  kind: "success" | "info",
  scope: string | null,
  category: NotificationCategory,
  message: string,
  options?: Parameters<typeof toast.success>[1],
  destination?: NotificationDestination,
) {
  if (scope && category === "marche") {
    try {
      const item = addNotification(scope, category, message, destination);

      // Preserve custom toast actions unless a destination replaces them.
      if (!options || destination) return item.id;
    } catch {
      // Preserve immediate feedback when notification storage fails.
    }
  }

  return options === undefined
    ? toast[kind](message)
    : toast[kind](message, options);
}

export function notifyGameSuccess(
  scope: string | null,
  category: NotificationCategory,
  message: string,
  options?: Parameters<typeof toast.success>[1],
  destination?: NotificationDestination,
) {
  return publish("success", scope, category, message, options, destination);
}

export function notifyGameInfo(
  scope: string | null,
  category: NotificationCategory,
  message: string,
  options?: Parameters<typeof toast.info>[1],
  destination?: NotificationDestination,
) {
  return publish("info", scope, category, message, options, destination);
}
