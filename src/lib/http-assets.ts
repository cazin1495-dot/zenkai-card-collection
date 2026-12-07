// Only called after the hosting layer has tried its static assets.
// A missing build asset must never become an authentication page.
export function missingBuildAsset(request: Request): Response | undefined {
  const { pathname } = new URL(request.url);
  if (
    (request.method !== "GET" && request.method !== "HEAD") ||
    !pathname.startsWith("/assets/")
  ) return undefined;

  return new Response(request.method === "HEAD" ? null : "Asset not found", {
    status: 404,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

// Always fetch fresh HTML (and navigation redirects) after a release.
// Static hashed assets and non-HTML API responses keep their own policies.
export function preventPageCaching(request: Request, response: Response): Response {
  if (request.method !== "GET" && request.method !== "HEAD") return response;
  const html = /^text\/html(?:;|$)/i.test(response.headers.get("content-type") ?? "");
  const redirect = response.status >= 300 && response.status < 400 &&
    response.headers.has("location");
  if (!html && !redirect) return response;

  const headers = new Headers(response.headers);
  headers.set("cache-control", "no-store");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
