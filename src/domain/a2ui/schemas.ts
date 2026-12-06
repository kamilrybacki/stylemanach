/**
 * Loading and wiring of the vendored A2UI v1.0 JSON Schemas.
 *
 * The runtime validator is `@cfworker/json-schema` (no `eval` / `new Function`),
 * because the app deploys to a Cloudflare Worker. cfworker only resolves `$ref`
 * pointers into `$defs`, while A2UI catalogs keep their definitions under the
 * top-level `components` / `functions` maps, so catalogs are flattened at load
 * time (see {@link flattenCatalog}).
 */
import { Validator } from "@cfworker/json-schema";
import agentToRenderer from "./schemas/v1_0/agent_to_renderer.json";
import basicCatalog from "./schemas/v1_0/catalogs/basic/catalog.json";
import catalogDefinition from "./schemas/v1_0/catalog_definition.json";
import commonTypes from "./schemas/v1_0/common_types.json";

export const A2UI_VERSION = "1.0" as const;

export const SPEC_BASE_URL = "https://a2ui.org/specification/v1_0";
export const COMMON_TYPES_URL = `${SPEC_BASE_URL}/common_types.json`;
/** The id the envelope's relative `catalog.json#/...` refs resolve to. */
export const ENVELOPE_CATALOG_URL = `${SPEC_BASE_URL}/catalog.json`;

export type JsonObject = Record<string, unknown>;

export interface A2uiCatalog extends JsonObject {
  $id?: string;
  catalogId?: string;
  protocolVersion?: string;
  instructions?: string;
  components?: Record<string, JsonObject>;
  functions?: Record<string, JsonObject>;
  $defs?: Record<string, JsonObject>;
}

export const ENVELOPE_SCHEMA = agentToRenderer as unknown as JsonObject;
export const COMMON_TYPES_SCHEMA = commonTypes as unknown as JsonObject;
export const CATALOG_DEFINITION_SCHEMA = catalogDefinition as unknown as JsonObject;
export const BASIC_CATALOG = basicCatalog as unknown as A2uiCatalog;

const LOCAL_REF = /^#\/(components|functions)\/([^/]+)(.*)$/s;

/** `section/name` → the `$defs` key the definition is moved to. */
type DefNames = ReadonlyMap<string, string>;

function rewriteRef(ref: string, names: DefNames): string {
  const match = LOCAL_REF.exec(ref);
  if (!match) return ref;
  const [, section = "", name = "", rest = ""] = match;
  const target = names.get(`${section}/${name}`);
  return target === undefined ? ref : `#/$defs/${target}${rest}`;
}

function rewriteRefs(node: unknown, names: DefNames): unknown {
  if (Array.isArray(node)) return node.map((item) => rewriteRefs(item, names));
  if (node === null || typeof node !== "object") return node;
  return Object.fromEntries(
    Object.entries(node).map(([key, value]) => [
      key,
      key === "$ref" && typeof value === "string"
        ? rewriteRef(value, names)
        : rewriteRefs(value, names),
    ]),
  );
}

/**
 * Picks a `$defs` key per component/function that never collides with an
 * existing `$defs` entry (nor with another allocated key): `components__X`,
 * then `components__X_`, `components__X__`, ...
 */
function allocateDefNames(catalog: A2uiCatalog): Map<string, string> {
  const taken = new Set(Object.keys(catalog.$defs ?? {}));
  const names = new Map<string, string>();
  for (const section of ["components", "functions"] as const) {
    for (const name of Object.keys(catalog[section] ?? {})) {
      let key = `${section}__${name}`;
      while (taken.has(key)) key += "_";
      taken.add(key);
      names.set(`${section}/${name}`, key);
    }
  }
  return names;
}

/**
 * Returns a copy of `catalog` where `components.X` / `functions.X` live in
 * `$defs.components__X` / `$defs.functions__X` (a trailing `_` is added when
 * that key is already used by an existing `$defs` entry, which is preserved)
 * and every local `$ref` points at the new location. The input is never mutated.
 */
export function flattenCatalog(catalog: A2uiCatalog): JsonObject {
  const names = allocateDefNames(catalog);
  const rewritten = rewriteRefs(catalog, names) as A2uiCatalog;
  const defs: Record<string, unknown> = { ...rewritten.$defs };
  for (const section of ["components", "functions"] as const) {
    for (const [name, schema] of Object.entries(rewritten[section] ?? {})) {
      const key = names.get(`${section}/${name}`);
      if (key !== undefined) defs[key] = schema;
    }
  }
  return { ...rewritten, $defs: defs };
}

export interface SchemaError {
  /** JSON pointer into the validated message. */
  readonly path: string;
  readonly keyword: string;
  readonly message: string;
}

export interface SchemaValidationResult {
  readonly valid: boolean;
  readonly errors: readonly SchemaError[];
}

export type MessageValidator = (message: unknown) => SchemaValidationResult;

/**
 * Builds a validator for A2UI server-to-client messages whose components and
 * functions are resolved against `catalog`.
 */
export function createMessageValidator(catalog: A2uiCatalog): MessageValidator {
  const validator = new Validator(ENVELOPE_SCHEMA as never, "2020-12", false);
  validator.addSchema(COMMON_TYPES_SCHEMA as never, COMMON_TYPES_URL);
  validator.addSchema(
    { ...flattenCatalog(catalog), $id: ENVELOPE_CATALOG_URL } as never,
    ENVELOPE_CATALOG_URL,
  );
  return (message) => {
    const result = validator.validate(message);
    return {
      valid: result.valid,
      errors: result.valid
        ? []
        : result.errors.map((e) => ({
            path: e.instanceLocation.replace(/^#/, ""),
            keyword: e.keyword,
            message: e.error,
          })),
    };
  };
}
