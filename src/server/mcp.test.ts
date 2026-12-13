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

  it("answers ping and lists the tools", async () => {
    const ping = await serveMcp(post(rpc("ping")), service);
    expect(((await ping.json()) as any).result).toEqual({});
    const list = await serveMcp(post(rpc("tools/list")), service);
    const names = ((await list.json()) as any).result.tools.map((t: { name: string }) => t.name);
    expect(names).toEqual([
      "list_projects",
      "create_project",
      "get_a2ui_catalog",
      "validate_a2ui_messages",
      "get_style_guide",
      "list_design_gaps",
      "define_design_element",
      "define_foundations",
      "propose_component",
    ]);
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
    const unknown = await serveMcp(post(rpc("prompts/list")), service);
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

  it("create_project makes an empty r0 project and returns its identity", async () => {
    const { body } = await call("create_project", {
      name: "MCP Probe Plant",
      description: "Made by an agent",
    });
    expect(body.result.isError).toBeUndefined();
    expect(JSON.parse(body.result.content[0].text)).toEqual({
      id: "mcp-probe-plant",
      name: "MCP Probe Plant",
      contractRevision: "r0",
    });
    const listed = await call("list_projects", {});
    const ids = JSON.parse(listed.body.result.content[0].text).map((p: { id: string }) => p.id);
    expect(ids).toContain("mcp-probe-plant");
  });

  it("create_project reports a taken name as a tool error, not a protocol error", async () => {
    const { body } = await call("create_project", { name: PROJECT });
    expect(body.error).toBeUndefined();
    expect(body.result.isError).toBe(true);
    expect(body.result.content[0].text).toContain("already exists");
  });

  it("create_project rejects missing or mistyped arguments as invalid params", async () => {
    expect((await call("create_project", {})).body.error.code).toBe(-32602);
    expect((await call("create_project", { name: 3 })).body.error.code).toBe(-32602);
    expect((await call("create_project", { name: "x".repeat(81) })).body.error.code).toBe(-32602);
    expect((await call("create_project", { name: "   " })).body.error.code).toBe(-32602);
    expect(
      (await call("create_project", { name: "Fine", description: "d".repeat(201) })).body.error
        .code,
    ).toBe(-32602);
    expect((await call("create_project", { name: "Extra", colour: "red" })).body.error.code).toBe(
      -32602,
    );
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
        create: () => Promise.reject(new Error("secret internals")),
      },
      a2ui: service.a2ui,
      designSystem: service.designSystem,
      foundations: service.foundations,
      components: service.components,
    };
    const res = await serveMcp(post(rpc("tools/call", { name: "list_projects" })), broken);
    const raw = await res.text();
    expect(raw).not.toContain("secret internals");
    expect(JSON.parse(raw).result.isError).toBe(true);
    spy.mockRestore();
  });
});

describe("MCP design-system tools", () => {
  const payload = (r: { body: any }) => JSON.parse(r.body.result.content[0].text);

  it("get_style_guide returns the shared vocabulary", async () => {
    const guide = payload(await call("get_style_guide", {}));
    expect(guide.colourTokens).toContain("paper");
    expect(guide.flat).toBe(true);
    expect(guide.lookChecks.forbidden.source).toContain("shadows?");
    expect(guide.states).toContain("focus");
    expect(guide.rules.length).toBeGreaterThan(0);
  });

  it("get_style_guide(projectId) returns the project's own tokens and rules", async () => {
    const guide = payload(await call("get_style_guide", { projectId: PROJECT }));
    expect(guide.source).toBe("project-foundations");
    expect(guide.colourTokens).toContain("color.surface.panel");
    expect(guide.colourTokens).not.toContain("plate");
    expect(guide.tokenVars["color.surface.panel"]).toBe("var(--color-surface-panel)");
    expect(guide.fontTokens).toContain("type.body");
    expect(Object.keys(guide.tokenValues).sort()).toEqual(
      [...guide.colourTokens, ...guide.fontTokens].sort(),
    );
    expect(typeof guide.tokenValues["color.surface.panel"]).toBe("string");
    expect(guide.flat).toBe(false);
    expect(guide.lookChecks.forbidden).toBeNull();
    expect(new RegExp(guide.lookChecks.colourLiteral.source, "i").test("#fff")).toBe(true);
    expect(guide.cssProperties["background-color"]).toBeDefined();
    expect(guide.rules.length).toBeGreaterThan(0);
  });

  it("get_style_guide falls back to the engine guide for a project without tokens", async () => {
    const { id } = JSON.parse(
      (await call("create_project", { name: "Empty Guide Project" })).body.result.content[0].text,
    );
    const guide = payload(await call("get_style_guide", { projectId: id }));
    expect(guide.source).toBe("engine");
    expect(guide.colourTokens).toContain("paper");
    expect(guide.note).toMatch(/engine/);
  });

  it("get_style_guide refuses an unknown project instead of returning the global guide", async () => {
    const res = await call("get_style_guide", { projectId: "no-such-project" });
    expect(res.body.result.isError).toBe(true);
    expect(res.body.result.content[0].text).toMatch(/no-such-project/);
  });

  it("list_design_gaps reports progress, honours group and limit", async () => {
    const all = payload(await call("list_design_gaps", { projectId: PROJECT }));
    expect(all.progress.total).toBeGreaterThan(0);
    expect(typeof all.rank).toBe("string");
    expect(all.next.length).toBeLessThanOrEqual(10);
    const forms = payload(
      await call("list_design_gaps", { projectId: PROJECT, group: "tabular", limit: 2 }),
    );
    expect(forms.next).toHaveLength(2);
    expect(forms.next.every((s: { set: string }) => s.set === "Tables")).toBe(true);
  });

  it("define_design_element sketches, then completes and unlocks an element", async () => {
    const before = payload(await call("list_design_gaps", { projectId: PROJECT }));
    const sketch = payload(
      await call("define_design_element", {
        projectId: PROJECT,
        slotId: "html:dialog",
        look: "A square plate over the page, bounded by a strong rule.",
      }),
    );
    expect(sketch.slot).toMatchObject({ status: "sketched", missing: ["tokens", "states"] });
    const done = payload(
      await call("define_design_element", {
        projectId: PROJECT,
        slotId: "html:dialog",
        tokens: ["color.surface.panel", "color.border.default"],
        states: ["focus"],
        css: { default: { "background-color": "var(--color-surface-panel)" } },
      }),
    );
    expect(done.slot).toMatchObject({ status: "unlocked", missing: [] });
    expect(done.slot.current.look).toContain("square plate");
    expect(done.slot.current.css).toEqual({
      default: { "background-color": "var(--color-surface-panel)" },
    });
    expect(done.progress.unlocked).toBe(before.progress.unlocked + 1);
  });

  it("refuses forbidden looks on a flat project (no foundations tokens)", async () => {
    const { id } = JSON.parse(
      (await call("create_project", { name: "Flat Look Project" })).body.result.content[0].text,
    );
    const { body } = await call("define_design_element", {
      projectId: id,
      slotId: "html:meter",
      look: "Rounded with a soft shadow.",
    });
    expect(body.result.isError).toBe(true);
  });

  it("refuses unknown tokens, bad css and built elements as tool errors", async () => {
    const cases = [
      { slotId: "html:meter", tokens: ["hotpink"] },
      { slotId: "html:meter", tokens: ["plate"] },
      { slotId: "html:meter", css: { default: { color: "#ff0000" } } },
      { slotId: "html:meter", css: { default: { color: "var(--paper)" } } },
      { slotId: "html:meter", css: { default: { position: "fixed" } } },
      { slotId: "html:button", look: "Another button." },
      { slotId: "html:nope", look: "x" },
    ];
    for (const c of cases) {
      const { body } = await call("define_design_element", { projectId: PROJECT, ...c });
      expect(body.error).toBeUndefined();
      expect(body.result.isError).toBe(true);
    }
    const unknown = await call("define_design_element", {
      projectId: "nope",
      slotId: "html:meter",
      look: "A flat bar.",
    });
    expect(unknown.body.result.isError).toBe(true);
  });

  it("rejects mistyped arguments as invalid params", async () => {
    expect((await call("list_design_gaps", {})).body.error.code).toBe(-32602);
    expect(
      (await call("list_design_gaps", { projectId: PROJECT, group: "nope" })).body.error.code,
    ).toBe(-32602);
    expect((await call("list_design_gaps", { projectId: PROJECT, limit: 0 })).body.error.code).toBe(
      -32602,
    );
    expect((await call("define_design_element", { projectId: PROJECT })).body.error.code).toBe(
      -32602,
    );
  });
});

describe("MCP foundation write tools", () => {
  const payload = (r: { body: any }) => JSON.parse(r.body.result.content[0].text);
  const make = async (name: string) =>
    payload(await call("create_project", { name })) as { id: string };
  const token = {
    id: "color.accent.gold",
    family: "color",
    value: "#C6A553",
    description: "Gold accent.",
  };
  const component = {
    name: "Card",
    category: "surface",
    summary: "A flat surface that groups content.",
    motivation: "Groups related content.",
    variants: [],
    states: [{ name: "default", description: "Resting.", required: true }],
    props: [],
    tokenIds: [token.id],
    behaviour: [],
  };

  it("define_foundations writes tokens, and repeating it is a no-op", async () => {
    const { id } = await make("MCP Foundations A");
    const first = await call("define_foundations", { projectId: id, tokens: [token] });
    expect(first.body.error).toBeUndefined();
    expect(payload(first).tokens.map((t: { id: string }) => t.id)).toEqual([token.id]);
    const again = await call("define_foundations", { projectId: id, tokens: [token] });
    expect(again.body.result.isError).toBeUndefined();
  });

  it("define_foundations reports a conflicting value as a tool error", async () => {
    const { id } = await make("MCP Foundations B");
    await call("define_foundations", { projectId: id, tokens: [token] });
    const clash = await call("define_foundations", {
      projectId: id,
      tokens: [{ ...token, value: "#000000" }],
    });
    expect(clash.body.error).toBeUndefined();
    expect(clash.body.result.isError).toBe(true);
  });

  it("define_foundations rejects bad arguments as invalid params and unknown projects as tool errors", async () => {
    const { id } = await make("MCP Foundations C");
    expect((await call("define_foundations", {})).body.error.code).toBe(-32602);
    const oklch = { ...token, value: "oklch(0.86 0.08 118)" };
    expect(
      (await call("define_foundations", { projectId: id, tokens: [oklch] })).body.error.code,
    ).toBe(-32602);
    const unknown = await call("define_foundations", { projectId: "nope", tokens: [token] });
    expect(unknown.body.result.isError).toBe(true);
  });

  it("propose_component opens a proposal attributed to the MCP agent and never approves it", async () => {
    const { id } = await make("MCP Foundations D");
    await call("define_foundations", { projectId: id, tokens: [token] });
    const proposed = payload(await call("propose_component", { projectId: id, ...component }));
    expect(proposed).toMatchObject({ status: "open", type: "new-component" });
    const proposals = await service.proposals.list(id);
    expect(proposals).toHaveLength(1);
    expect(proposals[0]?.author).toMatchObject({ kind: "agent" });
    expect((await service.components.list(id)).some((c) => c.name === "Card")).toBe(false);
  });

  it("propose_component refuses an author supplied by the caller and unknown tokens", async () => {
    const { id } = await make("MCP Foundations E");
    const forged = await call("propose_component", {
      projectId: id,
      ...component,
      author: { name: "Kamil", kind: "human" },
    });
    expect(forged.body.error.code).toBe(-32602);
    const dangling = await call("propose_component", { projectId: id, ...component });
    expect(dangling.body.result.isError).toBe(true);
  });

  it("offers no tool that decides a proposal", async () => {
    const list = await serveMcp(post(rpc("tools/list")), service);
    const names = ((await list.json()) as any).result.tools.map((t: { name: string }) => t.name);
    expect(names.filter((n: string) => /review|approve|decide/.test(n))).toEqual([]);
  });
});
