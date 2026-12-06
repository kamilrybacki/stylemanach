import { describe, expect, it } from "vitest";
import { catalogPath } from "@/domain/a2ui/endpoint";
import { serveCatalog } from "@/server/a2ui-catalog-http";
import { service } from "@/services";

const PROJECT = "halden-monitor";
const get = (url: string, headers?: Record<string, string>) =>
  new Request(`http://localhost${url}`, { headers: headers ?? {} });

describe("serveCatalog", () => {
  it("returns the catalog as JSON with a content-derived entity tag", async () => {
    const res = await serveCatalog(get(catalogPath(PROJECT)), PROJECT, service);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(res.headers.get("cache-control")).toBe("no-cache");
    const body = (await res.json()) as { catalogId?: string };
    expect(body.catalogId).toBeTruthy();
    expect(res.headers.get("etag")).toBe(`"${body.catalogId}"`);
  });

  it("serves the same catalog the service exports", async () => {
    const res = await serveCatalog(get(catalogPath(PROJECT)), PROJECT, service);
    const exported = await service.a2ui.exportCatalog(PROJECT, { includeExperimental: false });
    expect(await res.json()).toEqual(exported.catalog);
  });

  it("answers 304 when the entity tag still matches, and 200 when it does not", async () => {
    const first = await serveCatalog(get(catalogPath(PROJECT)), PROJECT, service);
    const etag = first.headers.get("etag") ?? "";
    const same = await serveCatalog(
      get(catalogPath(PROJECT), { "if-none-match": etag }),
      PROJECT,
      service,
    );
    expect(same.status).toBe(304);
    expect(await same.text()).toBe("");
    const weak = await serveCatalog(
      get(catalogPath(PROJECT), { "if-none-match": `W/${etag}` }),
      PROJECT,
      service,
    );
    expect(weak.status).toBe(304);
    const other = await serveCatalog(
      get(catalogPath(PROJECT), { "if-none-match": '"stale"' }),
      PROJECT,
      service,
    );
    expect(other.status).toBe(200);
  });

  it("includes experimental components only when asked", async () => {
    const stable = await serveCatalog(get(catalogPath(PROJECT)), PROJECT, service);
    const all = await serveCatalog(get(catalogPath(PROJECT, true)), PROJECT, service);
    const expectedAll = await service.a2ui.exportCatalog(PROJECT, { includeExperimental: true });
    expect(await all.json()).toEqual(expectedAll.catalog);
    expect(stable.headers.get("etag")).toBeTruthy();
  });

  it("returns 404 JSON for an unknown project", async () => {
    const res = await serveCatalog(get(catalogPath("nope")), "nope", service);
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("not-found");
  });

  it("returns a generic 500 without leaking the cause", async () => {
    const broken = {
      a2ui: {
        exportCatalog: () => Promise.reject(new Error("secret internals")),
        validateMessages: () => Promise.reject(new Error("unused")),
      },
    };
    const res = await serveCatalog(get(catalogPath(PROJECT)), PROJECT, broken);
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("secret internals");
  });
});

describe("catalogPath", () => {
  it("encodes the project id and appends the experimental flag", () => {
    expect(catalogPath("a b")).toBe("/api/p/a%20b/a2ui/catalog.json");
    expect(catalogPath("x", true)).toBe("/api/p/x/a2ui/catalog.json?experimental=1");
  });
});
