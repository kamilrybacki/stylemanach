import { describe, expect, it } from "vitest";
import { createDemoService } from "@/services/demo/demo-service";
import { serveRpc } from "./rpc";

const URL_ = "http://app.test/api/rpc";
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request(URL_, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("service RPC", () => {
  it("calls a listed method and returns its result", async () => {
    const res = await serveRpc(post({ method: "projects.list", args: [] }), createDemoService());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: true; result: unknown[] };
    expect(body.ok).toBe(true);
    expect(body.result.length).toBeGreaterThan(0);
  });

  it("passes arguments through, writes included", async () => {
    const service = createDemoService();
    const write = await serveRpc(
      post({
        method: "designSystem.defineElement",
        args: [
          "halden-monitor",
          { slotId: "html:dialog", look: "A plate." },
          { name: "UI", kind: "human" },
        ],
      }),
      service,
    );
    expect(write.status).toBe(200);
    expect(await service.designSystem.specs("halden-monitor")).toHaveLength(1);
  });

  it("creates a project over RPC and answers 200 with the new project", async () => {
    const res = await serveRpc(
      post({ method: "projects.create", args: [{ name: "RPC Plant" }] }),
      createDemoService(),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: true;
      result: { id: string; contractRevision: string };
    };
    expect(body.result).toMatchObject({ id: "rpc-plant", contractRevision: "r0" });
  });

  it("answers 409 for a taken project name and 400 for an invalid one", async () => {
    const taken = await serveRpc(
      post({ method: "projects.create", args: [{ name: "Halden Monitor" }] }),
      createDemoService(),
    );
    expect(taken.status).toBe(409);
    const invalid = await serveRpc(
      post({ method: "projects.create", args: [{ name: "   " }] }),
      createDemoService(),
    );
    expect(invalid.status).toBe(400);
  });

  it("writes foundations over RPC, and maps invalid input to 400 and a clash to 409", async () => {
    const service = createDemoService();
    const token = {
      id: "color.accent.gold",
      family: "color",
      value: "#C6A553",
      description: "Gold.",
    };
    const ok = await serveRpc(
      post({ method: "foundations.define", args: ["halden-monitor", { tokens: [token] }] }),
      service,
    );
    expect(ok.status).toBe(200);
    const bad = await serveRpc(
      post({
        method: "foundations.define",
        args: ["halden-monitor", { tokens: [{ ...token, value: "oklch(0.5 0.1 100)" }] }],
      }),
      service,
    );
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ ok: false, error: { code: "invalid" } });
    const clash = await serveRpc(
      post({
        method: "foundations.define",
        args: ["halden-monitor", { tokens: [{ ...token, value: "#000000" }] }],
      }),
      service,
    );
    expect(clash.status).toBe(409);
  });

  it("opens a component proposal over RPC", async () => {
    const service = createDemoService();
    const res = await serveRpc(
      post({
        method: "components.proposeComponent",
        args: [
          "halden-monitor",
          {
            name: "Plate",
            category: "surface",
            summary: "A flat plate.",
            motivation: "Groups content.",
            variants: [],
            states: [{ name: "default", description: "Resting.", required: true }],
            props: [],
            tokenIds: [],
            behaviour: [],
            author: { name: "UI", kind: "human" },
          },
        ],
      }),
      service,
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, result: { status: "open" } });
    const garbage = await serveRpc(
      post({ method: "components.proposeComponent", args: ["halden-monitor", 7] }),
      service,
    );
    expect(garbage.status).toBe(400);
  });

  it("refuses a method that is not listed", async () => {
    for (const method of ["constructor", "__proto__", "projects.nope", "toString", 5]) {
      const res = await serveRpc(post({ method, args: [] }), createDemoService());
      expect(res.status, String(method)).toBe(400);
    }
  });

  it("maps service errors to a status and keeps the code", async () => {
    const res = await serveRpc(
      post({ method: "a2ui.exportCatalog", args: ["no-such-project"] }),
      createDemoService(),
    );
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ ok: false, error: { code: "not-found" } });
    const invalid = await serveRpc(
      post({
        method: "designSystem.defineElement",
        args: ["halden-monitor", { slotId: "html:dialog", css: { default: { color: "#ff0000" } } }],
      }),
      createDemoService(),
    );
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ ok: false, error: { code: "invalid" } });
  });

  it("does not leak the message of an unexpected error", async () => {
    const service = createDemoService();
    service.projects.list = async () => {
      throw new Error("password=hunter2 at db.internal:5432");
    };
    const res = await serveRpc(post({ method: "projects.list", args: [] }), service);
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("hunter2");
  });

  it("refuses a body that is not JSON, not an object, or has the wrong args", async () => {
    const svc = createDemoService();
    expect((await serveRpc(post("{nope"), svc)).status).toBe(400);
    expect((await serveRpc(post([1]), svc)).status).toBe(400);
    expect((await serveRpc(post({ method: "projects.list", args: "x" }), svc)).status).toBe(400);
  });

  it("refuses requests a web form or another origin could send", async () => {
    const svc = createDemoService();
    const form = new Request(URL_, {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: JSON.stringify({ method: "projects.list", args: [] }),
    });
    expect((await serveRpc(form, svc)).status).toBe(415);
    const foreign = post({ method: "projects.list", args: [] }, { origin: "http://evil.test" });
    expect((await serveRpc(foreign, svc)).status).toBe(403);
    const same = post({ method: "projects.list", args: [] }, { origin: "http://app.test" });
    expect((await serveRpc(same, svc)).status).toBe(200);
  });

  it("refuses a body over the limit", async () => {
    const big = post({ method: "projects.list", args: ["x".repeat(2_100_000)] });
    expect((await serveRpc(big, createDemoService())).status).toBe(413);
  });
});
