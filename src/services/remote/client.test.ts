import { describe, expect, it } from "vitest";
import { serveRpc } from "@/server/rpc";
import { ServiceError } from "@/services/adapter";
import { createDemoService } from "@/services/demo/demo-service";
import { createRemoteService } from "./client";

/** A fetch that hands the request straight to the server handler. */
function wired(service = createDemoService()) {
  const seen: { url: string; body: unknown }[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    seen.push({ url, body: JSON.parse(String(init?.body)) });
    return serveRpc(new Request(`http://app.test${url}`, init), service);
  }) as typeof fetch;
  return { fetchImpl, seen, service };
}

describe("remote service", () => {
  it("reads through the RPC route", async () => {
    const { fetchImpl, seen } = wired();
    const remote = createRemoteService({ fetch: fetchImpl });
    expect((await remote.projects.list()).length).toBeGreaterThan(0);
    expect(seen[0]).toEqual({ url: "/api/rpc", body: { method: "projects.list", args: [] } });
  });

  it("writes reach the server's service", async () => {
    const { fetchImpl, service } = wired();
    const remote = createRemoteService({ fetch: fetchImpl });
    await remote.designSystem.defineElement(
      "halden-monitor",
      { slotId: "html:dialog", look: "A plate." },
      { name: "UI", kind: "human" },
    );
    expect(await service.designSystem.specs("halden-monitor")).toHaveLength(1);
    expect(await remote.designSystem.specs("halden-monitor")).toHaveLength(1);
  });

  it("rebuilds a ServiceError with its code", async () => {
    const remote = createRemoteService({ fetch: wired().fetchImpl });
    const error = await remote.a2ui.exportCatalog("no-such-project").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceError);
    expect((error as ServiceError).code).toBe("not-found");
  });

  it("reports an unreachable server and a server failure without a ServiceError", async () => {
    const down = createRemoteService({
      fetch: (async () => {
        throw new TypeError("fetch failed");
      }) as typeof fetch,
    });
    const unreachable = await down.projects.list().catch((e: unknown) => e);
    expect(unreachable).toBeInstanceOf(Error);
    expect(unreachable).not.toBeInstanceOf(ServiceError);

    const broken = createRemoteService({
      fetch: (async () =>
        new Response("<html>bad gateway</html>", { status: 502 })) as typeof fetch,
    });
    const failure = await broken.projects.list().catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(ServiceError);
  });
});
