const RELOAD_KEY = "zenkai_chunk_recovery_v2";
const COOLDOWN = 120_000;

type RecoveryEnvironment = {
  location: {
    pathname: string;
    search: string;
    hash: string;
    reload: () => void;
  };
  navigator: { onLine: boolean };
  sessionStorage: Pick<Storage, "getItem" | "setItem">;
};

export function isChunkLoadError(error: unknown): boolean {
  return /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(
    String(error)
  );
}

export function tryChunkRecovery(
  error: unknown,
  env?: RecoveryEnvironment,
  now = Date.now(),
  manual = false,
): boolean {
  if (!isChunkLoadError(error)) return false;

  if (!env) {
    if (typeof window === "undefined") return false;
    env = window;
  }

  try {
    if (!env.navigator.onLine) return false;

    const { pathname, search, hash } = env.location;

    if (/^\/auth(?:\/|$)/.test(pathname)) return false;

    if (new URLSearchParams(search).has("code")) return false;

    if (/(access_token|refresh_token|error_description)=/i.test(hash)) {
      return false;
    }

    const stored = env.sessionStorage.getItem(RELOAD_KEY);

    if (stored !== null) {
      const previous = Number(stored);

      if (!Number.isFinite(previous) || (!manual && now - previous < COOLDOWN)) {
        return false;
      }
    }

    env.sessionStorage.setItem(RELOAD_KEY, String(now));
    env.location.reload();

    return true;
  } catch {
    return false;
  }
}

export function installChunkRecovery(): () => void {
  const onPreload = (event: Event) => {
    tryChunkRecovery(
      (event as Event & { payload?: unknown }).payload
    );
  };

  const onError = (event: ErrorEvent) => {
    tryChunkRecovery(event.error ?? event.message);
  };

  const onRejection = (event: PromiseRejectionEvent) => {
    tryChunkRecovery(event.reason);
  };

  window.addEventListener("vite:preloadError", onPreload);
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);

  return () => {
    window.removeEventListener("vite:preloadError", onPreload);
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
}
