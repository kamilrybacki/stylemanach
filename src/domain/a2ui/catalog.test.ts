import { readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import type {
  ComponentContract,
  ContractProp,
  DesignPrinciple,
  Lifecycle,
  ValidationRule,
} from "@/domain/types";
import { COMPONENTS } from "@/services/demo/fixtures/components";
import { PRINCIPLES } from "@/services/demo/fixtures/foundations";
import { RULES } from "@/services/demo/fixtures/validation";
import { buildCatalog, type CatalogInput } from "./catalog";
import { COMMON_TYPES_URL, createMessageValidator } from "./schemas";

const SCHEMA_DIR = path.resolve(__dirname, "schemas/v1_0");
const readSchema = (f: string) => JSON.parse(readFileSync(path.join(SCHEMA_DIR, f), "utf8"));

const PROJECT = { id: "halden-monitor", name: "Halden Monitor" };
const COMMON = `${COMMON_TYPES_URL}#/$defs`;

const prop = (name: string, type: string, required = false, def?: string): ContractProp => ({
  name,
  type,
  required,
  description: `${name} description`,
  ...(def ? { default: def } : {}),
});

function contract(
  name: string,
  over: Partial<ComponentContract> & { props?: ContractProp[] } = {},
): ComponentContract {
  return {
    id: `cmp.${name.toLowerCase()}`,
    projectId: PROJECT.id,
    name,
    category: "Test",
    lifecycle: "stable" satisfies Lifecycle,
    version: "1.0.0",
    summary: `${name} summary.`,
    contractRevision: "r14",
    variants: [],
    states: [],
    props: [],
    tokenIds: [],
    behaviour: [],
    decisionIds: [],
    history: [],
    updatedAt: "2026-11-18T16:00:00Z",
    ...over,
  };
}

const input = (
  contracts: ComponentContract[],
  extra: Partial<CatalogInput> = {},
): CatalogInput => ({
  project: PROJECT,
  contracts,
  ...extra,
});

const components = (result: ReturnType<typeof buildCatalog>) =>
  result.catalog.components as Record<string, Record<string, unknown>>;
const propsOf = (result: ReturnType<typeof buildCatalog>, name: string) =>
  (components(result)[name]!["properties"] ?? {}) as Record<string, Record<string, unknown>>;

describe("buildCatalog: lifecycle selection", () => {
  const all = [
    contract("Stable"),
    contract("Experimental", { lifecycle: "experimental" }),
    contract("Deprecated", { lifecycle: "deprecated" }),
    contract("Draft", { lifecycle: "draft" }),
  ];

  it("exports stable and deprecated contracts by default, never draft or experimental", () => {
    const result = buildCatalog(input(all));
    expect(result.exported).toEqual(["Deprecated", "Stable"]);
    const skipped = result.findings.filter((f) => f.ruleId === "a2ui.export.lifecycle-skipped");
    expect(skipped.map((f) => f.componentIds[0]).sort()).toEqual(["cmp.draft", "cmp.experimental"]);
  });

  it("includes experimental contracts only on request, and still never draft", () => {
    const result = buildCatalog(input(all, { includeExperimental: true }));
    expect(result.exported).toEqual(["Deprecated", "Experimental", "Stable"]);
    expect(result.exported).not.toContain("Draft");
  });

  it("flags deprecated components in their description", () => {
    const result = buildCatalog(input(all));
    expect(components(result)["Deprecated"]!["description"]).toMatch(/deprecated/i);
    expect(components(result)["Stable"]!["description"]).not.toMatch(/deprecated/i);
  });
});

describe("buildCatalog: component names", () => {
  it("skips a component with an invalid name and reports an error finding", () => {
    const result = buildCatalog(input([contract("status-badge"), contract("Ok")]));
    expect(result.exported).toEqual(["Ok"]);
    const finding = result.findings.find((f) => f.ruleId === "a2ui.export.invalid-name");
    expect(finding).toMatchObject({
      result: "failed",
      severity: "error",
      componentIds: ["cmp.status-badge"],
    });
  });

  it("skips a blank component name and still exports a valid sibling", () => {
    const result = buildCatalog(input([contract("   ", { id: "cmp.blank" }), contract("Button")]));
    expect(result.exported).toEqual(["Button"]);
    const findings = result.findings.filter((f) => f.ruleId === "a2ui.export.invalid-name");
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      result: "failed",
      severity: "error",
      componentIds: ["cmp.blank"],
    });
  });

  it("skips a padded component name and still exports a valid sibling", () => {
    const result = buildCatalog(
      input([contract(" Button ", { id: "cmp.padded" }), contract("Button")]),
    );
    expect(result.exported).toEqual(["Button"]);
    const findings = result.findings.filter((f) => f.ruleId === "a2ui.export.invalid-name");
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      result: "failed",
      severity: "error",
      componentIds: ["cmp.padded"],
    });
  });

  it("skips the reserved name Surface", () => {
    const result = buildCatalog(input([contract("Surface")]));
    expect(result.exported).toEqual([]);
    expect(result.findings.some((f) => f.ruleId === "a2ui.export.invalid-name")).toBe(true);
  });

  it("reports duplicate names instead of silently overwriting", () => {
    const a = contract("Same", { id: "cmp.a" });
    const b = contract("Same", { id: "cmp.b" });
    const result = buildCatalog(input([a, b]));
    expect(result.exported).toEqual([]);
    const dup = result.findings.filter((f) => f.ruleId === "a2ui.export.duplicate-name");
    expect(dup).toHaveLength(2);
  });
});

describe("buildCatalog: props", () => {
  const withProps = (props: ContractProp[]) => buildCatalog(input([contract("Widget", { props })]));

  it("maps primitive prop types to dynamic common types", () => {
    const result = withProps([
      prop("label", "string", true),
      prop("count", "number"),
      prop("busy", "boolean"),
    ]);
    expect(propsOf(result, "Widget")["label"]).toMatchObject({ $ref: `${COMMON}/DynamicString` });
    expect(propsOf(result, "Widget")["count"]).toMatchObject({ $ref: `${COMMON}/DynamicNumber` });
    expect(propsOf(result, "Widget")["busy"]).toMatchObject({ $ref: `${COMMON}/DynamicBoolean` });
  });

  it("maps ReactNode to a Child reference and () => void to an Action", () => {
    const result = withProps([prop("content", "ReactNode"), prop("onPress", "() => void")]);
    expect(propsOf(result, "Widget")["content"]).toMatchObject({ $ref: `${COMMON}/Child` });
    expect(propsOf(result, "Widget")["onPress"]).toMatchObject({ $ref: `${COMMON}/Action` });
  });

  it("maps a string-literal union to an inline enum", () => {
    const result = withProps([prop("tone", '"info" | "warn" | "critical"')]);
    expect(propsOf(result, "Widget")["tone"]).toMatchObject({
      type: "string",
      enum: ["info", "warn", "critical"],
    });
  });

  it("lists required props, always including component", () => {
    const result = withProps([prop("label", "string", true), prop("busy", "boolean")]);
    expect(components(result)["Widget"]!["required"]).toEqual(["component", "label"]);
  });

  it("records the contract default in the prop description", () => {
    const result = withProps([prop("busy", "boolean", false, "false")]);
    expect(propsOf(result, "Widget")["busy"]!["description"]).toMatch(/default.*false/i);
  });

  it.each(["Row[]", "number | null", "IconName", "Duration", "ButtonProps", "Column[]"])(
    "does not invent a schema for the unmappable type %s",
    (type) => {
      const result = withProps([prop("thing", type, true)]);
      expect(propsOf(result, "Widget")["thing"]).toBeUndefined();
      expect(components(result)["Widget"]!["required"]).not.toContain("thing");
      expect(result.findings).toContainEqual(
        expect.objectContaining({
          ruleId: "a2ui.export.unmapped-type",
          result: "unknown",
          severity: "warning",
          componentIds: ["cmp.widget"],
          actual: type,
        }),
      );
    },
  );

  it("rejects props that collide with envelope fields", () => {
    const result = withProps([
      prop("id", "string"),
      prop("component", "string"),
      prop("@x", "string"),
    ]);
    expect(Object.keys(propsOf(result, "Widget"))).toEqual(["component"]);
    expect(result.findings.filter((f) => f.ruleId === "a2ui.export.reserved-prop")).toHaveLength(3);
  });
});

describe("buildCatalog: hardening", () => {
  const withProps = (props: ContractProp[]) => buildCatalog(input([contract("Widget", { props })]));

  it("maps ReactNode[] to a child list", () => {
    const result = withProps([prop("items", "ReactNode[]")]);
    expect(propsOf(result, "Widget")["items"]).toMatchObject({ $ref: `${COMMON}/ChildList` });
  });

  it("does not map prototype member names to a schema", () => {
    const result = withProps([prop("a", "constructor"), prop("b", "toString")]);
    expect(Object.keys(propsOf(result, "Widget"))).toEqual(["component"]);
    expect(result.findings.filter((f) => f.ruleId === "a2ui.export.unmapped-type")).toHaveLength(2);
  });

  it("rejects a __proto__ prop instead of corrupting the schema", () => {
    const result = withProps([prop("__proto__", "string", true)]);
    expect(Object.keys(propsOf(result, "Widget"))).toEqual(["component"]);
    expect(result.findings.map((f) => f.ruleId)).toContain("a2ui.export.reserved-prop");
    expect(components(result)["Widget"]!["required"]).toEqual(["component"]);
  });

  it("rejects a __proto__ component name", () => {
    const result = buildCatalog(input([contract("__proto__")]));
    expect(result.exported).toEqual([]);
    expect(result.findings.map((f) => f.ruleId)).toContain("a2ui.export.invalid-name");
  });

  it("keeps the first of two props with the same name and reports the rest", () => {
    const result = withProps([prop("title", "string", true), prop("title", "number", true)]);
    expect(propsOf(result, "Widget")["title"]).toMatchObject({ $ref: `${COMMON}/DynamicString` });
    expect(components(result)["Widget"]!["required"]).toEqual(["component", "title"]);
    expect(result.findings.map((f) => f.ruleId)).toContain("a2ui.export.duplicate-prop");
  });

  it("encodes a revision with special characters in the catalog id", () => {
    const result = buildCatalog(input([contract("A", { contractRevision: "r1/../x?y#z" })]));
    const id = result.catalog.catalogId as string;
    const segments = new URL(id).pathname.split("/");
    expect(segments).toHaveLength(4);
    expect(decodeURIComponent(segments[2] ?? "")).toMatch(/^r1\/\.\.\/x\?y#z-/);
  });

  it("changes the catalog id when a contract changes", () => {
    const a = buildCatalog(input([contract("A", { props: [prop("x", "string")] })]));
    const b = buildCatalog(input([contract("A", { props: [prop("x", "number")] })]));
    expect(a.catalog.catalogId).not.toBe(b.catalog.catalogId);
  });

  it("lets a variant enum yield to an explicit variant prop", () => {
    const result = buildCatalog(
      input([
        contract("V", {
          props: [prop("variant", "string")],
          variants: [{ id: "variant.a", name: "A", description: "" }],
        }),
      ]),
    );
    expect(propsOf(result, "V")["variant"]).toMatchObject({ $ref: `${COMMON}/DynamicString` });
  });
});

describe("buildCatalog: variants and states", () => {
  const variants = [
    { id: "cmp.widget/variant.primary", name: "Primary", description: "Main." },
    { id: "cmp.widget/variant.danger", name: "Danger", description: "Destructive." },
  ];
  const states = [
    {
      id: "cmp.widget/state.hover",
      name: "Hover",
      description: "Pointer over.",
      required: true,
      variantIds: [],
      coverage: {} as never,
    },
  ];

  it("turns variants into a variant enum", () => {
    const result = buildCatalog(input([contract("Widget", { variants })]));
    expect(propsOf(result, "Widget")["variant"]).toMatchObject({
      type: "string",
      enum: ["primary", "danger"],
    });
  });

  it("lets an explicit variant prop win over the variants list", () => {
    const result = buildCatalog(
      input([contract("Widget", { variants, props: [prop("variant", '"a" | "b"')] })]),
    );
    expect(propsOf(result, "Widget")["variant"]!["enum"]).toEqual(["a", "b"]);
  });

  it("never exposes states as agent-settable props", () => {
    const result = buildCatalog(input([contract("Widget", { states })]));
    expect(Object.keys(propsOf(result, "Widget"))).toEqual(["component"]);
    expect(components(result)["Widget"]!["description"]).toMatch(/renderer-owned/i);
    expect(components(result)["Widget"]!["description"]).toContain("Hover");
  });
});

describe("buildCatalog: catalog shape", () => {
  it("has the A2UI catalog envelope fields", () => {
    const { catalog } = buildCatalog(input([contract("Widget")]));
    expect(catalog).toMatchObject({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      protocolVersion: "1.0",
    });
    expect(catalog.$id).toBe(catalog.catalogId);
    expect(catalog.catalogId).toMatch(
      /^https:\/\/.+\/halden-monitor\/r14-[0-9a-f]{16}\/catalog\.json$/,
    );
    const defs = catalog.$defs as Record<string, Record<string, unknown>>;
    expect(defs["anyComponent"]!["oneOf"]).toEqual([{ $ref: "#/components/Widget" }]);
    expect(defs["anyFunction"]).toEqual({ not: {} });
    expect(catalog.functions).toEqual({});
  });

  it("uses a match-nothing anyComponent when nothing is exported", () => {
    const { catalog } = buildCatalog(input([contract("Draft", { lifecycle: "draft" })]));
    const defs = catalog.$defs as Record<string, unknown>;
    expect(defs["anyComponent"]).toEqual({ not: {} });
  });

  it("honours a custom base URL", () => {
    const { catalog } = buildCatalog(input([contract("W")], { baseUrl: "https://x.test/c/" }));
    expect(catalog.catalogId).toMatch(/^https:\/\/x\.test\/c\/halden-monitor\//);
  });

  it("builds instructions from principles and validation rules", () => {
    const principles: DesignPrinciple[] = [
      {
        id: "p1",
        projectId: PROJECT.id,
        title: "One primary action",
        description: "Each panel has one primary button.",
        rationale: "Focus.",
        scope: "panel",
        verification: "automated" as never,
        ruleIds: ["r1"],
        decisionIds: [],
      },
    ];
    const rules: ValidationRule[] = [
      {
        id: "r1",
        projectId: PROJECT.id,
        description: "Use at most one primary Button per panel.",
        severity: "error",
        scope: "panel",
        parameters: {},
        requiredCapabilities: [],
        principleId: "p1",
        remediation: "Demote extra buttons.",
        revision: "1",
      },
    ];
    const { catalog } = buildCatalog(input([contract("Widget")], { principles, rules }));
    expect(catalog.instructions).toContain("One primary action");
    expect(catalog.instructions).toContain("Use at most one primary Button per panel.");
  });
});

describe("buildCatalog: determinism", () => {
  const set = [
    contract("Beta", { props: [prop("b", "string"), prop("a", "boolean")] }),
    contract("Alpha", { props: [prop("z", "number")] }),
  ];

  it("is byte-identical for the same input", () => {
    expect(JSON.stringify(buildCatalog(input(set)).catalog)).toBe(
      JSON.stringify(buildCatalog(input(set)).catalog),
    );
  });

  it("does not depend on input order", () => {
    const forward = JSON.stringify(buildCatalog(input(set)).catalog);
    const reversed = JSON.stringify(buildCatalog(input([...set].reverse())).catalog);
    expect(reversed).toBe(forward);
  });

  it("emits components in sorted order", () => {
    expect(Object.keys(buildCatalog(input(set)).catalog.components ?? {})).toEqual([
      "Alpha",
      "Beta",
    ]);
  });

  it("changes the catalog id when exported content changes", () => {
    const changed = [set[0]!, contract("Alpha", { props: [prop("z", "string")] })];
    expect(buildCatalog(input(changed)).catalog.catalogId).not.toBe(
      buildCatalog(input(set)).catalog.catalogId,
    );
  });

  it("does not mutate its input", () => {
    const before = JSON.stringify(set);
    buildCatalog(input(set));
    expect(JSON.stringify(set)).toBe(before);
  });

  it("labels mixed contract revisions", () => {
    const mixed = [contract("A"), contract("B", { contractRevision: "r13" })];
    expect(buildCatalog(input(mixed)).catalog.catalogId).toMatch(/\/mixed-[0-9a-f]{16}\//);
  });
});

describe("exported catalogs conform to catalog_definition.json", () => {
  const ajv = new Ajv2020({ strict: false });
  addFormats(ajv);
  ajv.addSchema(readSchema("common_types.json"), COMMON_TYPES_URL);
  const conforms = ajv.compile(readSchema("catalog_definition.json"));

  const check = (catalog: unknown) => {
    const ok = conforms(catalog);
    expect(conforms.errors ?? [], JSON.stringify(conforms.errors)).toEqual([]);
    expect(ok).toBe(true);
  };

  it("holds for the demo project contracts, principles and rules", () => {
    const halden = COMPONENTS.filter((c) => c.projectId === PROJECT.id);
    const result = buildCatalog(
      input(halden, {
        principles: PRINCIPLES.filter((p) => p.projectId === PROJECT.id),
        rules: RULES.filter((r) => r.projectId === PROJECT.id),
      }),
    );
    check(result.catalog);
    expect(result.exported).toContain("Button");
    expect(result.exported).not.toContain("DataTable");
    const unmapped = result.findings.filter((f) => f.ruleId === "a2ui.export.unmapped-type");
    expect(unmapped.map((f) => f.actual)).toEqual(
      expect.arrayContaining(["number | null", "IconName"]),
    );
    expect(unmapped.some((f) => f.actual === "Row[]")).toBe(false);
  });

  it("holds for an empty export", () => {
    check(buildCatalog(input([])).catalog);
  });

  it("compiles under its own $id without any relative-ref rewriting", () => {
    const { catalog } = buildCatalog(
      input([
        contract("Panel", {
          props: [
            prop("title", "string", true),
            prop("body", "ReactNode"),
            prop("rows", "ReactNode[]"),
          ],
        }),
      ]),
    );
    const standalone = new Ajv2020({ strict: false });
    addFormats(standalone);
    standalone.addSchema(readSchema("common_types.json"), COMMON_TYPES_URL);
    expect(() => standalone.compile(catalog as object)).not.toThrow();
  });

  it("holds for every type mapping", () => {
    check(
      buildCatalog(
        input([
          contract("Everything", {
            variants: [{ id: "cmp.everything/variant.a", name: "A", description: "" }],
            props: [
              prop("s", "string", true),
              prop("n", "number"),
              prop("b", "boolean"),
              prop("e", '"x" | "y"'),
              prop("c", "ReactNode"),
              prop("f", "() => void"),
            ],
          }),
        ]),
      ).catalog,
    );
  });
});

describe("round trip: messages validate against the exported catalog", () => {
  const { catalog } = buildCatalog(
    input([
      contract("Greeting", {
        variants: [
          { id: "cmp.greeting/variant.loud", name: "Loud", description: "" },
          { id: "cmp.greeting/variant.quiet", name: "Quiet", description: "" },
        ],
        props: [prop("text", "string", true), prop("onTap", "() => void")],
      }),
    ]),
  );
  const validate = createMessageValidator(catalog);
  const catalogId = catalog.catalogId as string;
  const message = (component: Record<string, unknown>) => ({
    version: "1.0",
    updateComponents: { surfaceId: "s1", components: [{ id: "root", ...component }] },
  });

  it("accepts a valid component", () => {
    const result = validate(message({ component: "Greeting", text: "Hello", variant: "loud" }));
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it("accepts data bindings for dynamic props", () => {
    expect(validate(message({ component: "Greeting", text: { "@path": "/name" } })).valid).toBe(
      true,
    );
  });

  it("rejects a missing required prop", () => {
    expect(validate(message({ component: "Greeting" })).valid).toBe(false);
  });

  it("rejects a variant outside the enum", () => {
    expect(validate(message({ component: "Greeting", text: "x", variant: "shouting" })).valid).toBe(
      false,
    );
  });

  it("rejects an unknown prop", () => {
    expect(validate(message({ component: "Greeting", text: "x", colour: "red" })).valid).toBe(
      false,
    );
  });

  it("rejects a component the catalog does not define", () => {
    expect(validate(message({ component: "Button", text: "x" })).valid).toBe(false);
  });

  it("accepts createSurface naming the exported catalog", () => {
    const result = validate({
      version: "1.0",
      createSurface: { surfaceId: "s1", catalogId },
    });
    expect(result.errors).toEqual([]);
  });
});
