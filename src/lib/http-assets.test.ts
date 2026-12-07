import { describe, expect, it } from "vitest";
import { missingBuildAsset, preventPageCaching } from "./http-assets";

const request = (path: string, method = "GET") =>
  new Request("https://zenkai.example" + path, { method });

describe("missing build assets", () => {
  it("returns a real non-cacheable 404, never an auth redirect", async () => {
    const response = missingBuildAsset(request("/assets/old-chunk.js?v=1"))!;
    expect(response.status).toBe(404);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toContain("text/plain");
    expect(await response.text()).toBe("Asset not found");
  });

  it("does not return a body for HEAD", async () => {
    const response = missingBuildAsset(request("/assets/old.css", "HEAD"))!;
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("");
  });

  it.each(["/", "/auth", "/collection", "/market", "/assets-other/a.js"])(
    "leaves navigation %s to the normal handler", (path) => {
      expect(missingBuildAsset(request(path))).toBeUndefined();
    },
  );

  it("does not intercept POST requests", () => {
    expect(missingBuildAsset(request("/assets/a.js", "POST"))).toBeUndefined();
  });
});

describe("HTML version freshness", () => {
  it("preserves body and response headers while preventing HTML caching", async () => {
    const original = new Response("<html>page</html>", {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300", "x-test": "keep" },
    });
    const response = preventPageCaching(request("/"), original);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-test")).toBe("keep");
    expect(await response.text()).toBe("<html>page</html>");
  });

  it("keeps authentication redirects and cookies intact", () => {
    const original = new Response(null, {
      status: 307,
      headers: { location: "/auth", "set-cookie": "test=1; HttpOnly" },
    });
    const response = preventPageCaching(request("/restricted"), original);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("/auth");
    expect(response.headers.get("set-cookie")).toBe("test=1; HttpOnly");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it.each(["text/javascript", "application/json", "text/css"])(
    "does not modify %s responses", (type) => {
      const original = new Response("test", { headers: { "content-type": type } });
      expect(preventPageCaching(request("/test"), original)).toBe(original);
    },
  );

  it("does not change POST responses", () => {
    const original = new Response("test", { headers: { "content-type": "text/html" } });
    expect(preventPageCaching(request("/auth", "POST"), original)).toBe(original);
  });
});
