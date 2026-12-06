import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ComponentContract } from "@/domain/types";
import { buildCatalog } from "./catalog";
import { collectChildRefs } from "./child-refs";
import { BASIC_CATALOG, COMMON_TYPES_URL } from "./schemas";
import { validateA2uiMessages } from "./validate";

const EXAMPLES_DIR = path.resolve(__dirname, "../../test/fixtures/a2ui/basic-examples");
const examples = readdirSync(EXAMPLES_DIR)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map(
    (f) =>
      JSON.parse(readFileSync(path.join(EXAMPLES_DIR, f), "utf8")) as {
        name: string;
        messages: unknown[];
      },
  );

interface JsonObjectLike {
  readonly $defs: Record<string, unknown>;
  readonly components: Record<string, unknown>;
  readonly [key: string]: unknown;
}

const CATALOG_ID = "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";
const create = (surfaceId = "s1", catalogId: string = CATALOG_ID) => ({
  version: "1.0",
  createSurface: { surfaceId, catalogId },
});
const update = (surfaceId: string, components: Array<Record<string, unknown>>) => ({
  version: "1.0",
  updateComponents: { surfaceId, components },
});
const text = (id: string, t = "hi") => ({ id, component: "Text", text: t });
const column = (id: string, children: unknown) => ({ id, component: "Column", children });

const run = (messages: unknown[], opts?: { complete?: boolean }) =>
  validateA2uiMessages(messages, BASIC_CATALOG, opts);
const ruleIds = (messages: unknown[], opts?: { complete?: boolean }) =>
  run(messages, opts).findings.map((f) => f.ruleId);

/** The 30,000-component chains take seconds; the 5 s default flakes under parallel load. */
const HEAVY_TEST_TIMEOUT_MS = 20_000;

describe("validateA2uiMessages: official examples", () => {
  it.each(examples.map((e) => [e.name, e] as const))("reports nothing for %s", (_n, ex) => {
    const report = run(ex.messages);
    expect(report.findings).toEqual([]);
    expect(report.valid).toBe(true);
  });
});

describe("validateA2uiMessages: envelope", () => {
  it("reports a schema failure with the message index as target", () => {
    const report = run([create(), update("s1", [{ id: "root", component: "NoSuch" }])]);
    const f = report.findings.find((x) => x.ruleId === "a2ui.message.schema");
    expect(f).toMatchObject({ result: "failed", severity: "error", target: "messages[1]" });
    expect(report.valid).toBe(false);
  });

  it("reports non-object messages instead of throwing", () => {
    expect(ruleIds([null, 42, "x"])).toEqual([
      "a2ui.message.schema",
      "a2ui.message.schema",
      "a2ui.message.schema",
    ]);
  });

  it("accepts an empty stream", () => {
    expect(run([])).toEqual({ valid: true, findings: [] });
  });
});

describe("validateA2uiMessages: surface lifecycle", () => {
  it("rejects updateComponents before createSurface", () => {
    expect(ruleIds([update("s1", [text("root")])])).toContain("a2ui.surface.unknown");
  });

  it("rejects updateDataModel before createSurface", () => {
    const m = { version: "1.0", updateDataModel: { surfaceId: "s1", value: { a: 1 } } };
    expect(ruleIds([m])).toContain("a2ui.surface.unknown");
  });

  it("rejects a duplicate createSurface", () => {
    expect(ruleIds([create(), create()])).toContain("a2ui.surface.duplicate");
  });

  it("rejects updates after deleteSurface", () => {
    const del = { version: "1.0", deleteSurface: { surfaceId: "s1" } };
    expect(ruleIds([create(), del, update("s1", [text("root")])])).toContain(
      "a2ui.surface.unknown",
    );
  });

  it("allows recreating a surface after it was deleted", () => {
    const del = { version: "1.0", deleteSurface: { surfaceId: "s1" } };
    expect(
      run([create(), update("s1", [text("root")]), del, create(), update("s1", [text("root")])])
        .findings,
    ).toEqual([]);
  });

  it("flags a catalog the validator was not given as unknown, not passed", () => {
    const report = run([
      create("s1", "https://elsewhere.test/catalog.json"),
      update("s1", [text("root")]),
    ]);
    const f = report.findings.find((x) => x.ruleId === "a2ui.surface.catalog-mismatch");
    expect(f).toMatchObject({ result: "unknown", severity: "warning" });
    expect(report.valid).toBe(false);
  });

  it("checks each surface independently", () => {
    const report = run([
      create("a"),
      create("b"),
      update("a", [text("root")]),
      update("b", [column("root", ["ghost"])]),
    ]);
    expect(report.findings).toHaveLength(1);
    expect(report.findings[0]).toMatchObject({
      ruleId: "a2ui.tree.dangling-child",
      target: "b/root#ghost",
    });
  });
});

describe("validateA2uiMessages: component tree", () => {
  it("rejects duplicate ids inside one updateComponents", () => {
    expect(ruleIds([create(), update("s1", [text("root"), text("root")])])).toContain(
      "a2ui.tree.duplicate-id",
    );
  });

  it("lets a later batch replace a component with the same id", () => {
    const report = run([
      create(),
      update("s1", [text("root", "a")]),
      update("s1", [text("root", "b")]),
    ]);
    expect(report.findings).toEqual([]);
  });

  it("requires a root component", () => {
    expect(ruleIds([create(), update("s1", [text("a")])])).toContain("a2ui.tree.missing-root");
  });

  it("finds dangling single and list child references", () => {
    const messages = [
      create(),
      update("s1", [
        { id: "root", component: "Card", child: "nope" },
        column("col", ["missing-1"]),
      ]),
    ];
    const targets = run(messages)
      .findings.filter((f) => f.ruleId === "a2ui.tree.dangling-child")
      .map((f) => f.target);
    expect(targets.sort()).toEqual(["s1/col#missing-1", "s1/root#nope"]);
  });

  it("finds a dangling template componentId", () => {
    const messages = [
      create(),
      update("s1", [column("root", { path: "/items", componentId: "tpl" })]),
    ];
    expect(ruleIds(messages)).toContain("a2ui.tree.dangling-child");
  });

  it("accepts a template whose componentId exists", () => {
    const messages = [
      create(),
      update("s1", [column("root", { path: "/items", componentId: "tpl" }), text("tpl")]),
    ];
    expect(run(messages).findings).toEqual([]);
  });

  it("finds cycles", () => {
    const messages = [create(), update("s1", [column("root", ["a"]), column("a", ["root"])])];
    expect(ruleIds(messages)).toContain("a2ui.tree.cycle");
  });

  it("allows a child to be referenced from two parents", () => {
    const messages = [
      create(),
      update("s1", [column("root", ["a", "b"]), column("a", ["c"]), column("b", ["c"]), text("c")]),
    ];
    expect(run(messages).findings).toEqual([]);
  });

  it("tolerates dangling refs and a missing root when the stream is not complete", () => {
    const messages = [create(), update("s1", [column("a", ["later"])])];
    expect(run(messages, { complete: false }).findings).toEqual([]);
  });

  it("accepts references resolved by a later batch", () => {
    const messages = [
      create(),
      update("s1", [column("root", ["late"])]),
      update("s1", [text("late")]),
    ];
    expect(run(messages).findings).toEqual([]);
  });
});

describe("validateA2uiMessages: hardening", () => {
  it("reads components inlined in createSurface", () => {
    const inline = {
      version: "1.0",
      createSurface: {
        surfaceId: "s1",
        catalogId: CATALOG_ID,
        components: [column("root", ["ghost"])],
      },
    };
    const report = run([inline]);
    expect(report.findings.map((f) => f.ruleId)).toEqual(["a2ui.tree.dangling-child"]);
    expect(
      run([{ ...inline, createSurface: { ...inline.createSurface, components: [text("root")] } }])
        .findings,
    ).toEqual([]);
  });

  it("flags duplicate ids inlined in createSurface", () => {
    const inline = {
      version: "1.0",
      createSurface: {
        surfaceId: "s1",
        catalogId: CATALOG_ID,
        components: [text("root"), text("root")],
      },
    };
    expect(ruleIds([inline])).toContain("a2ui.tree.duplicate-id");
  });

  it(
    "survives a very long component chain",
    () => {
      const n = 30_000;
      const chain = Array.from({ length: n }, (_, i) =>
        i === n - 1 ? text(`c${i}`) : column(i === 0 ? "root" : `c${i}`, [`c${i + 1}`]),
      );
      expect(run([create(), update("s1", chain)]).findings).toEqual([]);
    },
    HEAVY_TEST_TIMEOUT_MS,
  );

  it(
    "reports a cycle in a long chain without overflowing",
    () => {
      const n = 30_000;
      const chain = Array.from({ length: n }, (_, i) =>
        column(i === 0 ? "root" : `c${i}`, [i === n - 1 ? "root" : `c${i + 1}`]),
      );
      expect(ruleIds([create(), update("s1", chain)])).toContain("a2ui.tree.cycle");
    },
    HEAVY_TEST_TIMEOUT_MS,
  );

  it("reports an unusable catalog as unknown instead of throwing", () => {
    const bad = {
      ...BASIC_CATALOG,
      components: { Broken: { $ref: "#/nowhere/Missing" } },
    } as typeof BASIC_CATALOG;
    const report = validateA2uiMessages([create(), update("s1", [text("root")])], bad);
    expect(report.valid).toBe(false);
    expect(report.findings.length).toBeGreaterThan(0);
    expect(report.findings.every((f) => f.result === "unknown" || f.result === "failed")).toBe(
      true,
    );
  });

  it("keeps identical findings on different surfaces distinct", () => {
    const report = run([
      create("a"),
      create("b"),
      update("a", [column("root", ["ghost"])]),
      update("b", [column("root", ["ghost"])]),
    ]);
    const ids = report.findings.map((f) => f.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
});

describe("collectChildRefs", () => {
  const schemaOf = (name: string) => BASIC_CATALOG.components![name]!;
  const refs = (name: string, value: Record<string, unknown>) =>
    [...collectChildRefs(schemaOf(name), value, BASIC_CATALOG).ids].sort();

  it("reads single child references", () => {
    expect(refs("Card", { id: "x", component: "Card", child: "c" })).toEqual(["c"]);
  });

  it("reads child lists and templates", () => {
    expect(refs("Column", { id: "x", component: "Column", children: ["a", "b"] })).toEqual([
      "a",
      "b",
    ]);
    expect(
      refs("Column", { id: "x", component: "Column", children: { path: "/p", componentId: "t" } }),
    ).toEqual(["t"]);
  });

  it("reads references nested in array items", () => {
    expect(
      refs("Tabs", {
        id: "x",
        component: "Tabs",
        tabs: [
          { title: "A", child: "a" },
          { title: "B", child: "b" },
        ],
      }),
    ).toEqual(["a", "b"]);
  });

  it("ignores plain strings that are not references", () => {
    expect(refs("Text", { id: "x", component: "Text", text: "child" })).toEqual([]);
  });
});

describe("validateA2uiMessages: exported catalogs", () => {
  const contract = (name: string, props: ComponentContract["props"]): ComponentContract => ({
    id: `cmp.${name.toLowerCase()}`,
    projectId: "p",
    name,
    category: "x",
    lifecycle: "stable",
    version: "1.0.0",
    summary: "s",
    contractRevision: "r1",
    variants: [],
    states: [],
    props,
    tokenIds: [],
    behaviour: [],
    decisionIds: [],
    history: [],
    updatedAt: "2026-12-01T00:00:00Z",
  });
  const { catalog } = buildCatalog({
    project: { id: "p", name: "P" },
    contracts: [
      contract("Panel", [{ name: "content", type: "ReactNode", required: true, description: "" }]),
      contract("Label", [{ name: "text", type: "string", required: true, description: "" }]),
    ],
  });
  const id = catalog.catalogId as string;
  const check = (components: Array<Record<string, unknown>>) =>
    validateA2uiMessages([create("s", id), update("s", components)], catalog);

  it("validates a surface built from the project's own components", () => {
    const report = check([
      { id: "root", component: "Panel", content: "l" },
      { id: "l", component: "Label", text: "hi" },
    ]);
    expect(report).toEqual({ valid: true, findings: [] });
  });

  it("follows child references declared by the exported contracts", () => {
    const report = check([{ id: "root", component: "Panel", content: "ghost" }]);
    expect(report.findings.map((f) => f.ruleId)).toEqual(["a2ui.tree.dangling-child"]);
  });

  it("rejects components outside the project catalog", () => {
    const report = check([{ id: "root", component: "Text", text: "x" }]);
    expect(report.valid).toBe(false);
  });
});

describe("validateA2uiMessages: Astra review regressions", () => {
  const del = (surfaceId: string) => ({ version: "1.0", deleteSurface: { surfaceId } });
  const call = (callFunction: Record<string, unknown>, surfaceId?: string) => ({
    version: "1.0",
    callRendererFunction: {
      ...(surfaceId === undefined ? {} : { surfaceId }),
      functionCallId: "f",
      callFunction,
    },
  });
  const required = (catalogId: string) => ({
    "@call": "required",
    catalogId,
    args: { value: "x" },
  });

  it("still reports a broken tree after its surface is deleted", () => {
    const messages = [create("s"), update("s", [column("root", ["ghost"])]), del("s")];
    expect(ruleIds(messages)).toContain("a2ui.tree.dangling-child");
    expect(run(messages).valid).toBe(false);
  });

  it("reports cycles and missing roots of deleted surfaces", () => {
    const cyclic = [
      create("c"),
      update("c", [column("root", ["a"]), column("a", ["root"])]),
      del("c"),
    ];
    expect(ruleIds(cyclic)).toContain("a2ui.tree.cycle");
    expect(ruleIds([create("m"), update("m", [text("t")]), del("m")])).toContain(
      "a2ui.tree.missing-root",
    );
  });

  it("does not check deleted surfaces of a stream prefix", () => {
    const messages = [create("s"), update("s", [column("root", ["ghost"])]), del("s")];
    expect(ruleIds(messages, { complete: false })).toEqual([]);
  });

  it("requires the surface named by callRendererFunction to exist", () => {
    const fn = required(CATALOG_ID);
    expect(ruleIds([call(fn, "missing")])).toContain("a2ui.surface.unknown");
    expect(ruleIds([create("s"), update("s", [text("root")]), call(fn, "s")])).toEqual([]);
    expect(ruleIds([call(fn)])).toEqual([]);
    expect(ruleIds([create("s"), del("s"), call(fn, "s")])).toContain("a2ui.surface.unknown");
  });

  it("does not treat a function call into an unknown catalog as verified", () => {
    const report = run([call(required("https://unknown.test/catalog.json"))]);
    expect(report.valid).toBe(false);
    expect(report.findings.map((f) => [f.ruleId, f.result])).toEqual([
      ["a2ui.catalog.override", "unknown"],
    ]);
  });

  it("finds nested function and component catalog overrides, and skips the surface tree", () => {
    const report = run([
      create("s"),
      update("s", [
        { id: "root", component: "Text", text: required("https://other.test/c.json") },
        { id: "x", component: "Text", "@catalogId": "https://third.test/c.json", text: "y" },
        column("bad", ["ghost"]),
      ]),
    ]);
    const kinds = report.findings.filter((f) => f.ruleId === "a2ui.catalog.override");
    expect(kinds).toHaveLength(2);
    expect(report.findings.map((f) => f.ruleId)).not.toContain("a2ui.tree.dangling-child");
    expect(report.valid).toBe(false);
  });

  it("walks deeply nested values without overflowing the stack", () => {
    let nested: unknown = required(CATALOG_ID);
    for (let i = 0; i < 20000; i++) nested = { wrap: nested };
    expect(() =>
      run([create("s"), update("s", [{ id: "root", component: "Text", text: nested }])]),
    ).not.toThrow();
  });
  it("does not throw on a very wide malformed message", () => {
    const wide = Array<number>(150000).fill(0);
    expect(() =>
      run([create("s"), update("s", [{ id: "root", component: "Text", text: "x", extra: wide }])]),
    ).not.toThrow();
  });
});

describe("validateA2uiMessages: catalog $ref aliases of child types", () => {
  const base = BASIC_CATALOG as unknown as JsonObjectLike & {
    readonly components: Record<string, JsonObjectLike>;
  };
  const withAlias = (): typeof BASIC_CATALOG => {
    const card = base.components["Card"] as JsonObjectLike & { readonly properties: object };
    return {
      ...base,
      $defs: {
        ...base.$defs,
        CustomChild: { $ref: "common_types.json#/$defs/Child" },
        Hop: { $ref: "#/$defs/CustomChild" },
      },
      components: {
        ...base.components,
        Card: { ...card, properties: { ...card.properties, child: { $ref: "#/$defs/Hop" } } },
      },
    } as unknown as typeof BASIC_CATALOG;
  };
  const runAlias = (messages: unknown[]) => validateA2uiMessages(messages, withAlias());

  it("finds a dangling child through an alias chain", () => {
    const report = runAlias([
      create("s"),
      update("s", [{ id: "root", component: "Card", child: "ghost" }]),
    ]);
    expect(report.findings.map((f) => f.ruleId)).toContain("a2ui.tree.dangling-child");
  });

  it("finds a cycle through an alias", () => {
    const report = runAlias([
      create("s"),
      update("s", [
        { id: "root", component: "Card", child: "b" },
        { id: "b", component: "Card", child: "root" },
      ]),
    ]);
    expect(report.findings.map((f) => f.ruleId)).toContain("a2ui.tree.cycle");
  });

  it("survives a self-referencing alias", () => {
    const base = BASIC_CATALOG as unknown as JsonObjectLike;
    const catalog = {
      ...base,
      $defs: { ...base.$defs, Loop: { $ref: "#/$defs/Loop" } },
      components: {
        ...base.components,
        Card: {
          type: "object",
          properties: { component: { const: "Card" }, child: { $ref: "#/$defs/Loop" } },
        },
      },
    } as unknown as typeof BASIC_CATALOG;
    expect(() =>
      validateA2uiMessages(
        [create("s"), update("s", [{ id: "root", component: "Card", child: "x" }])],
        catalog,
      ),
    ).not.toThrow();
  });
});

describe("validateA2uiMessages: discriminated alternatives", () => {
  const base = BASIC_CATALOG as unknown as JsonObjectLike;
  const catalog = {
    ...base,
    components: {
      ...base.components,
      Card: {
        type: "object",
        properties: {
          component: { const: "Card" },
          child: {
            oneOf: [
              {
                type: "object",
                properties: { kind: { const: "literal" }, value: { type: "string" } },
                required: ["kind", "value"],
              },
              {
                type: "object",
                properties: {
                  kind: { const: "child" },
                  value: { $ref: "common_types.json#/$defs/Child" },
                },
                required: ["kind", "value"],
              },
            ],
          },
        },
      },
    },
  } as unknown as typeof BASIC_CATALOG;
  const run = (child: unknown) =>
    validateA2uiMessages(
      [create("s"), update("s", [{ id: "root", component: "Card", child }])],
      catalog,
    );

  it("does not read the value of a literal branch as a child id", () => {
    const report = run({ kind: "literal", value: "hello" });
    expect(report.findings.map((f) => f.ruleId)).not.toContain("a2ui.tree.dangling-child");
    expect(report.valid).toBe(true);
  });

  it("still reads the value of the matching child branch", () => {
    const report = run({ kind: "child", value: "ghost" });
    expect(report.findings.map((f) => f.ruleId)).toContain("a2ui.tree.dangling-child");
  });
});

describe("validateA2uiMessages: child references through schema applicators", () => {
  const base = BASIC_CATALOG as unknown as JsonObjectLike;
  const CHILD = { $ref: "common_types.json#/$defs/Child" };
  const withCard = (child: unknown) =>
    ({
      ...base,
      components: {
        ...base.components,
        Card: { type: "object", properties: { component: { const: "Card" }, child } },
      },
    }) as unknown as typeof BASIC_CATALOG;
  const check = (child: unknown, value: unknown) =>
    validateA2uiMessages(
      [create("s"), update("s", [{ id: "root", component: "Card", child: value }])],
      withCard(child),
    );
  const ids = (report: ReturnType<typeof check>) => report.findings.map((f) => f.ruleId);

  it("follows prefixItems by position", () => {
    const report = check({ type: "array", prefixItems: [CHILD] }, ["ghost"]);
    expect(ids(report)).toContain("a2ui.tree.dangling-child");
  });

  it("follows additionalProperties for unclaimed keys", () => {
    const report = check({ type: "object", additionalProperties: CHILD }, { slot: "ghost" });
    expect(ids(report)).toContain("a2ui.tree.dangling-child");
  });

  it("follows patternProperties", () => {
    const report = check(
      { type: "object", patternProperties: { "^slot": CHILD } },
      { slotA: "ghost" },
    );
    expect(ids(report)).toContain("a2ui.tree.dangling-child");
  });

  describe("pattern-discriminated alternatives", () => {
    const schema = {
      oneOf: [
        {
          type: "object",
          properties: { value: { type: "string", pattern: "^lit:" } },
          required: ["value"],
        },
        {
          type: "object",
          properties: { value: { allOf: [CHILD, { pattern: "^id-" }] } },
          required: ["value"],
        },
      ],
    };

    it("does not read the value of a non-matching branch", () => {
      const report = check(schema, { value: "lit:hello" });
      expect(ids(report)).not.toContain("a2ui.tree.dangling-child");
      expect(report.valid).toBe(true);
    });

    it("still reads the value of the matching branch", () => {
      const report = check(schema, { value: "id-ghost" });
      expect(ids(report)).toContain("a2ui.tree.dangling-child");
    });
  });

  it("reports unknown, not failed, when a branch cannot be decided", () => {
    const schema = {
      anyOf: [
        {
          type: "object",
          properties: { value: { allOf: [CHILD, { pattern: "^id-" }] } },
          required: ["value"],
        },
        { type: "object", properties: { kind: { const: "none" } }, required: ["kind"] },
      ],
    };
    // Longer than the regex input cap, so the pattern is never evaluated.
    const report = check(schema, { value: `id-${"x".repeat(5000)}` });
    expect(ids(report)).not.toContain("a2ui.tree.dangling-child");
    expect(ids(report)).toContain("a2ui.tree.uncertain-child");
    expect(report.valid).toBe(false);
  });

  it("reports unknown when a child-bearing applicator is not followed", () => {
    const report = check({ type: "array", contains: CHILD }, ["ghost"]);
    expect(ids(report)).not.toContain("a2ui.tree.dangling-child");
    expect(ids(report)).toContain("a2ui.tree.unsupported-schema");
    expect(report.valid).toBe(false);
  });
});

describe("validateA2uiMessages: conditional else and uncertain cycles", () => {
  const base = BASIC_CATALOG as unknown as JsonObjectLike;
  const CHILD = { $ref: "common_types.json#/$defs/Child" };
  const check = (child: unknown, value: unknown, extra: Array<Record<string, unknown>> = []) =>
    validateA2uiMessages(
      [create("s"), update("s", [{ id: "root", component: "Card", child: value }, ...extra])],
      {
        ...base,
        components: {
          ...base.components,
          Card: { type: "object", properties: { component: { const: "Card" }, child } },
        },
      } as unknown as typeof BASIC_CATALOG,
    );
  const ids = (report: ReturnType<typeof check>) => report.findings.map((f) => f.ruleId);

  it("follows the else branch when the if condition does not hold", () => {
    const schema = { if: { const: "literal" }, then: { type: "string" }, else: CHILD };
    expect(ids(check(schema, "ghost"))).toContain("a2ui.tree.dangling-child");
  });

  it("does not follow the else branch when the if condition holds", () => {
    const schema = { if: { const: "literal" }, then: { type: "string" }, else: CHILD };
    expect(ids(check(schema, "literal"))).not.toContain("a2ui.tree.dangling-child");
  });

  it("reports an uncertain self-cycle instead of passing", () => {
    const schema = { anyOf: [{ allOf: [CHILD, { format: "regex" }] }] };
    const report = check(schema, "root");
    expect(ids(report)).not.toContain("a2ui.tree.cycle");
    expect(ids(report)).toContain("a2ui.tree.uncertain-cycle");
    expect(report.valid).toBe(false);
  });
});

describe("validateA2uiMessages: oneOf exclusivity and hostile patterns", () => {
  const base = BASIC_CATALOG as unknown as JsonObjectLike;
  const CHILD = { $ref: "common_types.json#/$defs/Child" };
  const check = (child: unknown, value: unknown) =>
    validateA2uiMessages(
      [create("s"), update("s", [{ id: "root", component: "Card", child: value }])],
      {
        ...base,
        components: {
          ...base.components,
          Card: { type: "object", properties: { component: { const: "Card" }, child } },
        },
      } as unknown as typeof BASIC_CATALOG,
    );
  const ids = (report: ReturnType<typeof check>) => report.findings.map((f) => f.ruleId);

  it("treats a oneOf condition matched by two branches as not holding", () => {
    const schema = {
      if: { oneOf: [{ type: "string" }, { const: "ghost" }] },
      then: { type: "string" },
      else: CHILD,
    };
    expect(ids(check(schema, "ghost"))).toContain("a2ui.tree.dangling-child");
  });

  it("evaluates a catalog pattern that is safe", () => {
    const schema = { if: { pattern: "^lit-" }, then: { type: "string" }, else: CHILD };
    expect(ids(check(schema, "lit-1"))).not.toContain("a2ui.tree.dangling-child");
    expect(ids(check(schema, "ghost"))).toContain("a2ui.tree.dangling-child");
  });

  it("does not run a catastrophic pattern against an attacker string", () => {
    // Called directly: the message validator evaluates catalog patterns too (trusted input).
    const schema = {
      type: "object",
      properties: {
        child: { if: { pattern: "^(a+)+$" }, then: { type: "string" }, else: CHILD },
      },
    };
    const hostile = `${"a".repeat(40)}!`;
    const started = performance.now();
    const refs = collectChildRefs(schema, { child: hostile }, BASIC_CATALOG);
    expect(performance.now() - started).toBeLessThan(500);
    expect(refs.ids).toEqual([]);
    expect(refs.possible).toEqual([hostile]);
  });
});

describe("validateA2uiMessages: undecidable property patterns and rootless surfaces", () => {
  const base = BASIC_CATALOG as unknown as JsonObjectLike;
  const CHILD = { $ref: `${COMMON_TYPES_URL}#/$defs/Child` };

  it("applies additionalProperties softly beside an undecidable pattern", () => {
    const schema = {
      type: "object",
      properties: {
        slots: {
          type: "object",
          patternProperties: { "^(x)+$": { type: "string" } },
          additionalProperties: CHILD,
        },
      },
    };
    const refs = collectChildRefs(schema, { slots: { slot: "ghost" } }, BASIC_CATALOG);
    expect(refs.ids).toEqual([]);
    expect(refs.possible).toEqual(["ghost"]);
  });

  it("applies additionalProperties firmly when every pattern is decided", () => {
    const schema = {
      type: "object",
      properties: {
        slots: {
          type: "object",
          patternProperties: { "^x-": { type: "string" } },
          additionalProperties: CHILD,
        },
      },
    };
    const refs = collectChildRefs(schema, { slots: { slot: "ghost", "x-a": "t" } }, BASIC_CATALOG);
    expect(refs.ids).toEqual(["ghost"]);
  });

  it("fails a complete stream whose surface never received components", () => {
    const messages = [create("s")];
    expect(ruleIds(messages)).toContain("a2ui.tree.missing-root");
    expect(run(messages).valid).toBe(false);
    expect(run(messages, { complete: false }).findings).toEqual([]);
  });

  it("selects else when a ChildList condition fails on non-string elements", () => {
    const schema = {
      type: "object",
      properties: {
        v: {
          if: { $ref: `${COMMON_TYPES_URL}#/$defs/ChildList` },
          then: {},
          else: { prefixItems: [CHILD, {}] },
        },
      },
    };
    expect(collectChildRefs(schema, { v: ["ghost", 1] }, BASIC_CATALOG).ids).toEqual(["ghost"]);
    expect(collectChildRefs(schema, { v: ["ghost", "b"] }, BASIC_CATALOG).ids).toEqual([]);
    expect(collectChildRefs(schema, { v: { componentId: "a" } }, BASIC_CATALOG).ids).toEqual([]);
  });

  it("does not read catalog-like keys inside plain prop data as component overrides", () => {
    const catalog = {
      ...(BASIC_CATALOG as unknown as JsonObjectLike),
      components: {
        ...(BASIC_CATALOG as unknown as { components: Record<string, unknown> }).components,
        Card: {
          type: "object",
          properties: {
            component: { const: "Card" },
            data: { type: "object", additionalProperties: true },
            child: CHILD,
          },
        },
      },
    } as unknown as typeof BASIC_CATALOG;
    const report = validateA2uiMessages(
      [
        create("s"),
        update("s", [
          {
            id: "root",
            component: "Card",
            child: "ghost",
            data: { component: "just-data", "@catalogId": "other" },
          },
        ]),
      ],
      catalog,
    );
    const ids = report.findings.map((f) => f.ruleId);
    expect(ids).not.toContain("a2ui.catalog.override");
    expect(ids).toContain("a2ui.tree.dangling-child");
  });
  it("does not treat a component's own id property as a child reference", () => {
    const catalog = {
      ...(BASIC_CATALOG as unknown as JsonObjectLike),
      components: {
        ...(BASIC_CATALOG as unknown as { components: Record<string, unknown> }).components,
        Card: {
          type: "object",
          properties: {
            id: { $ref: `${COMMON_TYPES_URL}#/$defs/ComponentId` },
            component: { const: "Card" },
            child: CHILD,
          },
        },
      },
    } as unknown as typeof BASIC_CATALOG;
    const report = validateA2uiMessages(
      [
        create("s"),
        update("s", [
          { id: "root", component: "Card", child: "t" },
          { id: "t", component: "Text", text: "x" },
        ]),
      ],
      catalog,
    );
    expect(report.valid).toBe(true);
  });

  it("recognises a child type by name even when the catalog bundles its own definition", () => {
    const schema = {
      type: "object",
      properties: { children: { $ref: "#/$defs/ChildList" } },
    };
    const catalog = {
      $defs: {
        ComponentId: { type: "string" },
        ChildList: { type: "array", items: { $ref: "#/$defs/ComponentId" } },
      },
    };
    expect(collectChildRefs(schema, { children: ["nope"] }, catalog).ids).toEqual(["nope"]);
  });

  it("reports a repeated duplicate id once per batch, so finding ids stay unique", () => {
    const report = validateA2uiMessages(
      [
        create("s"),
        update("s", [
          { id: "root", component: "Text", text: "a" },
          { id: "root", component: "Text", text: "b" },
          { id: "root", component: "Text", text: "c" },
        ]),
      ],
      BASIC_CATALOG,
    );
    const dups = report.findings.filter((f) => f.ruleId === "a2ui.tree.duplicate-id");
    expect(dups).toHaveLength(1);
    const ids = report.findings.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
