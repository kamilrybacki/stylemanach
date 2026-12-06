/* eslint-disable @typescript-eslint/no-explicit-any -- JSON-RPC replies are inspected loosely in tests */
import { describe, expect, it, vi } from "vitest";
import { MAX_BODY_CHARS, serveMcp } from "@/server/mcp";
import { service } from "@/services";

const PROJECT = "halden-monitor";
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const rpc = (method: string, params?: unknown, id: number | string = 1) => ({
  jsonrpc: "2.0",
  id,
  method,
  ...(params === undefined ? {} : { params }),
});
interface Rpc {
  result?: any;
  error?: any;
}
const call = async (name: string, args: unknown) => {
  const res = await serveMcp(post(rpc("tools/call", { name, arguments: args })), service);
  return { status: res.status, body: (await res.json()) as any };
};

describe("MCP protocol", () => {
  it("negotiates a supported protocol version and advertises tools", async () => {
    const res = await serveMcp(
      post(rpc("initialize", { protocolVersion: "2025-03-26", capabilities: {} })),
      service,
    );
    const body = (await res.json()) as any;
    expect(body.result.protocolVersion).toBe("2025-03-26");
    expect(body.result.capabilities.tools).toBeDefined();
    expect(body.result.serverInfo.name).toBe("design-lifecycle-engine");
  });

  it("falls back to the latest version for an unknown one", async () => {
    const res = await serveMcp(post(rpc("initialize", { protocolVersion: "1999-01-01" })), service);
    expect(((await res.json()) as any).result.protocolVersion).toBe("2025-06-18");
  });

  it("answers ping and lists the three tools", async () => {
    const ping = await serveMcp(post(rpc("ping")), service);
    expect(((await ping.json()) as any).result).toEqual({});
    const list = await serveMcp(post(rpc("tools/list")), service);
    const names = ((await list.json()) as any).result.tools.map((t: { name: string }) => t.name);
    expect(names).toEqual(["list_projects", "get_a2ui_catalog", "validate_a2ui_messages"]);
  });

  it("returns 202 and no body for a notification", async () => {
    const res = await serveMcp(
      post({ jsonrpc: "2.0", method: "notifications/initialized" }),
      service,
    );
    expect(res.status).toBe(202);
    expect(await res.text()).toBe("");
  });

  it("handles a batch and drops notifications from the reply", async () => {
    const res = await serveMcp(
      post([
        rpc("ping", undefined, 1),
        { jsonrpc: "2.0", method: "notifications/x" },
        rpc("ping", undefined, 2),
      ]),
      service,
    );
    const body = (await res.json()) as { id: number }[];
    expect(body.map((r) => r.id)).toEqual([1, 2]);
  });

  it("rejects bad JSON, bad requests and unknown methods with JSON-RPC errors", async () => {
    const bad = await serveMcp(post("{nope"), service);
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as any).error.code).toBe(-32700);
    const invalid = await serveMcp(post({ hello: "world" }), service);
    expect(((await invalid.json()) as any).error.code).toBe(-32600);
    const unknown = await serveMcp(post(rpc("resources/list")), service);
    expect(((await unknown.json()) as any).error.code).toBe(-32601);
    const empty = await serveMcp(post([]), service);
    expect(empty.status).toBe(400);
  });

  it("refuses an oversized body", async () => {
    const res = await serveMcp(post("x".repeat(MAX_BODY_CHARS + 1)), service);
    expect(res.status).toBe(413);
  });

  it("refuses a foreign Origin and allows a same-origin or absent one", async () => {
    const foreign = await serveMcp(post(rpc("ping"), { origin: "http://evil.example" }), service);
    expect(foreign.status).toBe(403);
    const same = await serveMcp(
      post(rpc("ping"), { origin: "http://localhost", host: "localhost" }),
      service,
    );
    expect(same.status).toBe(200);
  });
});

describe("MCP tools", () => {
  it("list_projects returns ids and names", async () => {
    const { body } = await call("list_projects", {});
    const projects = JSON.parse(body.result.content[0].text) as { id: string }[];
    expect(projects.map((p) => p.id)).toContain(PROJECT);
  });

  it("get_a2ui_catalog returns the exported catalog and a summary", async () => {
    const { body } = await call("get_a2ui_catalog", { projectId: PROJECT });
    const exported = await service.a2ui.exportCatalog(PROJECT, { includeExperimental: false });
    expect(JSON.parse(body.result.content[0].text)).toEqual(exported.catalog);
    expect(body.result.content[1].text).toContain(
      `${exported.exported.length} component(s) exported`,
    );
    expect(body.result.isError).toBeUndefined();
  });

  it("get_a2ui_catalog reports an unknown project as a tool error, not a protocol error", async () => {
    const { body } = await call("get_a2ui_catalog", { projectId: "nope" });
    expect(body.error).toBeUndefined();
    expect(body.result.isError).toBe(true);
    expect(body.result.content[0].text).toContain("nope");
  });

  it("rejects missing or mistyped arguments and unknown tools as invalid params", async () => {
    expect((await call("get_a2ui_catalog", {})).body.error.code).toBe(-32602);
    expect((await call("get_a2ui_catalog", { projectId: 3 })).body.error.code).toBe(-32602);
    expect((await call("validate_a2ui_messages", { projectId: PROJECT })).body.error.code).toBe(
      -32602,
    );
    expect((await call("nope", {})).body.error.code).toBe(-32602);
    const noName = await serveMcp(post(rpc("tools/call", {})), service);
    expect(((await noName.json()) as any).error.code).toBe(-32602);
  });

  it("validate_a2ui_messages agrees with the service, for valid and invalid streams", async () => {
    const { catalog } = await service.a2ui.exportCatalog(PROJECT);
    const catalogId = catalog.catalogId ?? catalog.$id;
    const prefix = [{ version: "1.0", createSurface: { surfaceId: "s1", catalogId } }];
    const ok = await call("validate_a2ui_messages", {
      projectId: PROJECT,
      messages: prefix,
      complete: false,
    });
    expect(JSON.parse(ok.body.result.content[0].text).valid).toBe(true);

    const wrong = await call("validate_a2ui_messages", {
      projectId: PROJECT,
      messages: [{ version: "v1.0", createSurface: { surfaceId: "s1", catalogId } }],
    });
    expect(JSON.parse(wrong.body.result.content[0].text).valid).toBe(false);
  });

  it("hides internals when a tool throws unexpectedly", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const broken = {
      projects: {
        list: () => Promise.reject(new Error("secret internals")),
        get: () => Promise.resolve(null),
      },
      a2ui: service.a2ui,
    };
    const res = await serveMcp(post(rpc("tools/call", { name: "list_projects" })), broken);
    const raw = await res.text();
    expect(raw).not.toContain("secret internals");
    expect(JSON.parse(raw).result.isError).toBe(true);
    spy.mockRestore();
  });
});
