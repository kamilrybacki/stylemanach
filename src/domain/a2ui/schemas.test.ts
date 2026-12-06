import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import {
  A2UI_VERSION,
  BASIC_CATALOG,
  COMMON_TYPES_URL,
  createMessageValidator,
  flattenCatalog,
} from "./schemas";

const SCHEMA_DIR = path.resolve(__dirname, "schemas/v1_0");
const EXAMPLES_DIR = path.resolve(__dirname, "../../test/fixtures/a2ui/basic-examples");

interface Example {
  name: string;
  messages: Array<Record<string, unknown>>;
}

const examples: Example[] = readdirSync(EXAMPLES_DIR)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => JSON.parse(readFileSync(path.join(EXAMPLES_DIR, f), "utf8")) as Example);

const sha256 = (file: string): string =>
  createHash("sha256")
    .update(readFileSync(path.join(SCHEMA_DIR, file)))
    .digest("hex");

describe("vendored A2UI v1.0 schemas", () => {
  it("match the hashes recorded in PROVENANCE.md", () => {
    const provenance = readFileSync(path.join(SCHEMA_DIR, "PROVENANCE.md"), "utf8");
    for (const file of [
      "agent_to_renderer.json",
      "common_types.json",
      "catalog_definition.json",
      "catalogs/basic/catalog.json",
    ]) {
      expect(provenance, file).toContain(sha256(file));
    }
  });

  it("pins protocol version 1.0", () => {
    expect(A2UI_VERSION).toBe("1.0");
    expect(BASIC_CATALOG.protocolVersion).toBe("1.0");
  });
});

describe("flattenCatalog", () => {
  it("moves components and functions into $defs and rewrites local refs", () => {
    const flat = flattenCatalog(BASIC_CATALOG);
    const defs = flat["$defs"] as Record<string, unknown>;
    expect(defs["components__Button"]).toBeDefined();
    expect(defs["functions__required"]).toBeDefined();
    expect(JSON.stringify(flat)).not.toMatch(/"#\/(components|functions)\//);
  });

  it("keeps existing $defs whose names collide with generated keys", () => {
    const catalog = {
      ...BASIC_CATALOG,
      $defs: {
        ...BASIC_CATALOG.$defs,
        components__Text: { type: "string" },
        functions__required: { type: "number" },
      },
    };
    const defs = flattenCatalog(catalog)["$defs"] as Record<string, unknown>;
    expect(defs["components__Text"]).toEqual({ type: "string" });
    expect(defs["functions__required"]).toEqual({ type: "number" });
    expect(defs["components__Text_"]).toEqual(BASIC_CATALOG.components?.["Text"]);
    expect(defs["functions__required_"]).toEqual(BASIC_CATALOG.functions?.["required"]);
  });

  it("points component refs at the relocated definition on collision", () => {
    const catalog = {
      ...BASIC_CATALOG,
      $defs: { ...BASIC_CATALOG.$defs, components__Text: { type: "string" } },
    };
    const validate = createMessageValidator(catalog);
    const result = validate({
      version: "1.0",
      updateComponents: {
        surfaceId: "s",
        components: [{ id: "root", component: "Text", text: "hello" }],
      },
    });
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it("does not mutate its input", () => {
    const before = JSON.stringify(BASIC_CATALOG);
    flattenCatalog(BASIC_CATALOG);
    expect(JSON.stringify(BASIC_CATALOG)).toBe(before);
  });
});

describe("message validation against the basic catalog", () => {
  const validate = createMessageValidator(BASIC_CATALOG);

  it("has the 43 official examples available", () => {
    expect(examples).toHaveLength(43);
  });

  it.each(examples.map((e) => [e.name, e] as const))("accepts official example %s", (_n, ex) => {
    ex.messages.forEach((message, i) => {
      const result = validate(message);
      expect(result.errors, `message ${i}`).toEqual([]);
      expect(result.valid).toBe(true);
    });
  });

  const base = examples.flatMap((e) => e.messages).find((m) => "updateComponents" in m);

  it("rejects a message without version", () => {
    const { version: _v, ...rest } = structuredClone(base!);
    expect(validate(rest).valid).toBe(false);
  });

  it("rejects an unknown component type", () => {
    const m = structuredClone(base!) as {
      updateComponents: { components: Array<Record<string, unknown>> };
    };
    m.updateComponents.components[0]!["component"] = "NoSuchComponent";
    expect(validate(m).valid).toBe(false);
  });

  it("rejects an unexpected extra key on the envelope", () => {
    expect(validate({ ...structuredClone(base!), bogus: true }).valid).toBe(false);
  });

  it("agrees with an ajv oracle on every example and every mutation", () => {
    const ajv = new Ajv2020({ strict: false, allErrors: false });
    addFormats(ajv);
    const read = (f: string) => JSON.parse(readFileSync(path.join(SCHEMA_DIR, f), "utf8"));
    ajv.addSchema(read("common_types.json"), COMMON_TYPES_URL);
    ajv.addSchema(
      {
        ...structuredClone(BASIC_CATALOG),
        $id: "https://a2ui.org/specification/v1_0/catalog.json",
      },
      "https://a2ui.org/specification/v1_0/catalog.json",
    );
    const oracle = ajv.compile(read("agent_to_renderer.json"));
    const all = examples.flatMap((e) => e.messages);
    const mutate = (m: Record<string, unknown>) => ({ ...m, bogus: 1 });
    for (const m of [...all, ...all.map(mutate)]) {
      expect(validate(m).valid).toBe(oracle(m));
    }
  });
});
