import { getZenkaiAuth } from "./auth-client";

type CallbackResult = "none" | "confirmed" | "failed";

let pending: Promise<CallbackResult> | undefined;

export function completeBeta2EmailCallback(): Promise<CallbackResult> {
  if (
    import.meta.env.MODE !== "beta2" ||
    typeof window === "undefined"
  ) {
    return Promise.resolve("none");
  }

  if (pending) return pending;

  const url = new URL(window.location.href);

  if (url.pathname !== "/auth") {
    return Promise.resolve("none");
  }

  const code = url.searchParams.get("code");
  const fragment = new URLSearchParams(url.hash.slice(1));

  const invalid =
    url.searchParams.has("error") ||
    url.searchParams.has("error_code") ||
    fragment.has("error") ||
    fragment.has("error_code") ||
    fragment.has("access_token") ||
    fragment.has("refresh_token");

  if (!code && !invalid) {
    return Promise.resolve("none");
  }

  window.history.replaceState(
    window.history.state,
    "",
    url.pathname
  );

  pending = Promise.resolve().then<CallbackResult>(async () => {
    if (invalid || !code) return "failed";

    try {
      const { data, error } =
        await getZenkaiAuth().exchangeCodeForSession(code);

      return !error && data.session
        ? "confirmed"
        : "failed";
    } catch {
      return "failed";
    }
  }).finally(() => {
    pending = undefined;
  });

  return pending;
}
