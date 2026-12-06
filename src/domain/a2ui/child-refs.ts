/**
 * Finds the component ids a component refers to, driven by the catalog schema
 * rather than by property names: a property is a child reference when its
 * schema `$ref`s one of the child types of `common_types.json`, directly or
 * through local aliases in the catalog (`#/$defs/...`, `#/components/...`).
 *
 * The walk is an approximation of JSON Schema, so it reports how sure it is:
 * - `ids`: references found through branches that provably apply to the value;
 * - `possible`: references found only through branches whose applicability could
 *   not be decided (an unresolvable `$ref`, a `format`, a `not`, ...);
 * - `unsupported`: the schema has a child-bearing applicator the walk does not
 *   follow (`contains`, `unevaluated*`, `not`, `propertyNames`, ...).
 * Callers must not treat `possible` / `unsupported` as a pass or as a failure.
 */
import type { JsonObject } from "./schemas";

/** Value is one component id. */
const SINGLE_REFS: readonly string[] = ["ComponentId", "Child", "ChildComponentId"];
/** Value is an array of ids, or a template `{componentId, path}`. */
const LIST_REFS: readonly string[] = [
  "ChildList",
  "TemplateChildList",
  "ChildrenItem",
  "TemplateItem",
];
/** The catalog sections a local `$ref` may point into. */
const LOCAL_ROOTS: readonly string[] = ["$defs", "components", "functions"];
/** Applicators that may hold a child type but are not followed. */
const UNSUPPORTED_KEYS: readonly string[] = [
  "contains",
  "not",
  "propertyNames",
  "unevaluatedProperties",
  "unevaluatedItems",
  "additionalItems",
  "contentSchema",
];
/** Max schema nesting examined by {@link applies}; deeper levels are undecided. */
const APPLIES_DEPTH = 8;
/** Max schema nesting scanned by {@link mentionsChild}; deeper levels count as a hit. */
const SCAN_DEPTH = 32;
/** Longest string tested against a catalog `pattern`: bounds regex work on attacker input. */
const PATTERN_INPUT_MAX = 4096;

export interface ChildRefs {
  readonly ids: readonly string[];
  readonly possible: readonly string[];
  readonly unsupported: boolean;
}

const isObject = (v: unknown): v is JsonObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const isPrimitive = (v: unknown): boolean => v === null || typeof v !== "object";

function refKind(ref: string): "single" | "list" | null {
  const name = ref.split("/").pop() ?? "";
  if (SINGLE_REFS.includes(name)) return "single";
  if (LIST_REFS.includes(name)) return "list";
  return null;
}

/** Resolves `#/<section>/<name>...` inside the catalog; undefined when it is not a local, existing target. */
function resolveLocal(catalog: unknown, ref: string): unknown {
  if (!ref.startsWith("#/")) return undefined;
  const parts = ref
    .slice(2)
    .split("/")
    .map((p) => p.replace(/~1/g, "/").replace(/~0/g, "~"));
  if (!LOCAL_ROOTS.includes(parts[0] ?? "")) return undefined;
  let node: unknown = catalog;
  for (const part of parts) {
    if (!isObject(node) || !Object.hasOwn(node, part)) return undefined;
    node = node[part];
  }
  return node;
}

function listRefs(value: unknown, out: Set<string>): void {
  if (Array.isArray(value)) {
    for (const v of value) if (typeof v === "string") out.add(v);
  } else if (isObject(value) && typeof value["componentId"] === "string") {
    out.add(value["componentId"]);
  }
}

/** Patterns longer than this are not evaluated. */
const PATTERN_MAX = 128;
/** Longest string tested against a catalog `pattern`. */
const PATTERN_TEST_INPUT_MAX = 256;
/** A group, or a backreference, followed by (or holding) a repetition: the ReDoS shapes. */
const RISKY_PATTERN = /\\[1-9k]|\)[*+?{]|\|.*[*+{]|[*+}]\)?[*+{]|\([^)]*[*+{][^)]*\)/;

/**
 * `undefined` when the pattern is not a usable regex, looks able to backtrack
 * catastrophically, or the input is long. Catalogs are trusted input (the
 * message validator evaluates their patterns too); this only keeps the tree
 * checker from being the cheaper place to burn CPU on an attacker's message.
 */
function matches(pattern: string, input: string): boolean | undefined {
  if (input.length > PATTERN_TEST_INPUT_MAX || pattern.length > PATTERN_MAX) return undefined;
  if (RISKY_PATTERN.test(pattern)) return undefined;
  try {
    return new RegExp(pattern, "u").test(input);
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------
// Applicability: could `value` satisfy `schema`?
// ---------------------------------------------------------------------------

/** "no": provably not; "yes": provably so; "maybe": could not be decided. */
type Fit = "no" | "yes" | "maybe";

const both = (a: Fit, b: Fit): Fit =>
  a === "no" || b === "no" ? "no" : a === "maybe" || b === "maybe" ? "maybe" : "yes";

function hasType(type: unknown, value: unknown): boolean {
  if (Array.isArray(type)) return type.some((t) => hasType(t, value));
  switch (type) {
    case "string":
      return typeof value === "string";
    case "number":
      return typeof value === "number";
    case "integer":
      return Number.isInteger(value);
    case "boolean":
      return typeof value === "boolean";
    case "null":
      return value === null;
    case "array":
      return Array.isArray(value);
    case "object":
      return isObject(value);
    default:
      return true;
  }
}

/** Keywords this module does not evaluate, by the kind of value they constrain. */
function undecidedKeys(value: unknown): readonly string[] {
  const always = ["not", "if", "contentSchema"];
  if (Array.isArray(value)) {
    return [
      ...always,
      "contains",
      "uniqueItems",
      "minItems",
      "maxItems",
      "prefixItems",
      "items",
      "unevaluatedItems",
    ];
  }
  if (isObject(value)) {
    return [
      ...always,
      "patternProperties",
      "propertyNames",
      "minProperties",
      "maxProperties",
      "dependentRequired",
      "dependentSchemas",
      "unevaluatedProperties",
    ];
  }
  if (typeof value === "string") return [...always, "format", "contentEncoding"];
  if (typeof value === "number") return [...always, "multipleOf"];
  return always;
}

/** `ChildList`: an array of id strings, or exactly `{componentId: string, path: string}`. */
function listFit(value: unknown): Fit {
  if (Array.isArray(value)) return value.every((item) => typeof item === "string") ? "yes" : "no";
  if (!isObject(value)) return "no";
  const keys = Object.keys(value);
  const exact =
    typeof value["componentId"] === "string" &&
    typeof value["path"] === "string" &&
    keys.every((k) => k === "componentId" || k === "path");
  return exact ? "yes" : "no";
}

function refFit(ctx: Context, ref: string, value: unknown, depth: number): Fit {
  const target = resolveLocal(ctx.catalog, ref);
  if (target !== undefined) return applies(ctx, target, value, depth + 1);
  const kind = refKind(ref);
  if (kind === "single") return typeof value === "string" ? "yes" : "no";
  if (kind === "list") {
    if (ref.endsWith("/ChildList")) return listFit(value);
    // Other list-like names are not defined by the spec: stay conservative.
    return Array.isArray(value) || (isObject(value) && typeof value["componentId"] === "string")
      ? "maybe"
      : "no";
  }
  return "maybe";
}

function scalarFit(schema: JsonObject, value: unknown): Fit {
  let fit: Fit = "yes";
  if ("const" in schema) {
    const c = schema["const"];
    if (isPrimitive(c) && isPrimitive(value)) fit = both(fit, c === value ? "yes" : "no");
    else fit = both(fit, isPrimitive(c) !== isPrimitive(value) ? "no" : "maybe");
  }
  const options = schema["enum"];
  if (Array.isArray(options)) {
    if (isPrimitive(value)) fit = both(fit, options.includes(value) ? "yes" : "no");
    else fit = both(fit, options.every(isPrimitive) ? "no" : "maybe");
  }
  if (typeof value === "string") fit = both(fit, stringFit(schema, value));
  if (typeof value === "number") fit = both(fit, numberFit(schema, value));
  return fit;
}

function stringFit(schema: JsonObject, value: string): Fit {
  const pattern = schema["pattern"];
  if (typeof pattern === "string") {
    const hit = matches(pattern, value);
    if (hit === false) return "no";
    if (hit === undefined) return "maybe";
  }
  const min = schema["minLength"];
  const max = schema["maxLength"];
  if (typeof min === "number" || typeof max === "number") {
    const length = value.length <= PATTERN_INPUT_MAX ? [...value].length : undefined;
    if (length === undefined) return "maybe";
    if (typeof min === "number" && length < min) return "no";
    if (typeof max === "number" && length > max) return "no";
  }
  return "yes";
}

function numberFit(schema: JsonObject, value: number): Fit {
  const below = (limit: unknown, strict: boolean): boolean =>
    typeof limit === "number" && (strict ? value <= limit : value < limit);
  const above = (limit: unknown, strict: boolean): boolean =>
    typeof limit === "number" && (strict ? value >= limit : value > limit);
  const out =
    below(schema["minimum"], false) ||
    below(schema["exclusiveMinimum"], true) ||
    above(schema["maximum"], false) ||
    above(schema["exclusiveMaximum"], true);
  return out ? "no" : "yes";
}

function objectFit(ctx: Context, schema: JsonObject, value: JsonObject, depth: number): Fit {
  let fit: Fit = "yes";
  const required = schema["required"];
  if (Array.isArray(required)) {
    for (const name of required) {
      if (typeof name === "string" && !Object.hasOwn(value, name)) return "no";
    }
  }
  const properties = schema["properties"];
  if (isObject(properties)) {
    for (const [name, sub] of Object.entries(properties)) {
      if (Object.hasOwn(value, name)) fit = both(fit, applies(ctx, sub, value[name], depth + 1));
    }
  }
  const extra = schema["additionalProperties"];
  if (extra === false && schema["patternProperties"] === undefined) {
    const known = isObject(properties) ? properties : {};
    if (Object.keys(value).some((key) => !Object.hasOwn(known, key))) return "no";
  } else if (extra !== undefined && extra !== true) {
    fit = both(fit, "maybe");
  }
  return fit;
}

/** `anyOf` / `oneOf`: `exactlyOne` makes a second matching branch a failure. */
function combine(
  ctx: Context,
  branches: unknown,
  value: unknown,
  depth: number,
  exactlyOne = false,
): Fit {
  if (!Array.isArray(branches) || branches.length === 0) return "yes";
  const fits = branches.map((b) => applies(ctx, b, value, depth + 1));
  const yes = fits.filter((f) => f === "yes").length;
  const maybe = fits.filter((f) => f === "maybe").length;
  if (!exactlyOne) return yes > 0 ? "yes" : maybe === 0 ? "no" : "maybe";
  if (yes > 1) return "no";
  if (yes === 1) return maybe === 0 ? "yes" : "maybe";
  return maybe === 0 ? "no" : "maybe";
}

function applies(ctx: Context, schema: unknown, value: unknown, depth = 0): Fit {
  if (schema === true) return "yes";
  if (schema === false) return "no";
  if (!isObject(schema) || depth > APPLIES_DEPTH) return "maybe";
  let fit: Fit = "yes";
  const ref = schema["$ref"];
  if (typeof ref === "string") fit = both(fit, refFit(ctx, ref, value, depth));
  if (schema["type"] !== undefined && !hasType(schema["type"], value)) return "no";
  fit = both(fit, scalarFit(schema, value));
  if (isObject(value)) fit = both(fit, objectFit(ctx, schema, value, depth));
  const allOf = schema["allOf"];
  if (Array.isArray(allOf)) {
    for (const b of allOf) fit = both(fit, applies(ctx, b, value, depth + 1));
  }
  fit = both(fit, combine(ctx, schema["anyOf"], value, depth));
  fit = both(fit, combine(ctx, schema["oneOf"], value, depth, true));
  if (fit !== "no" && undecidedKeys(value).some((key) => key in schema)) fit = "maybe";
  return fit;
}

// ---------------------------------------------------------------------------
// The walk
// ---------------------------------------------------------------------------

interface Context {
  readonly catalog: unknown;
  readonly firm: Set<string>;
  readonly possible: Set<string>;
  readonly flags: { unsupported: boolean };
  /** True inside a branch whose applicability is undecided: ids go to `possible`. */
  readonly soft: boolean;
  /** Schemas being resolved for the current value: guards `A = {$ref: A}` loops. */
  readonly active: Set<unknown>;
}

const sink = (ctx: Context): Set<string> => (ctx.soft ? ctx.possible : ctx.firm);

/** Follows `$ref`. Returns true when the reference was a child type and has been fully handled. */
function followRef(ctx: Context, ref: string, value: unknown): boolean {
  // A child type is recognised by name even when the catalog bundles its own
  // definition: a local `$defs.ChildList` is still a list of component ids.
  const kind = refKind(ref);
  if (kind === "single") {
    if (typeof value === "string") sink(ctx).add(value);
    return true;
  }
  if (kind === "list") {
    listRefs(value, sink(ctx));
    return true;
  }
  const target = resolveLocal(ctx.catalog, ref);
  if (target === undefined || ctx.active.has(target)) return false;
  ctx.active.add(target);
  try {
    walk(ctx, target, value);
  } finally {
    ctx.active.delete(target);
  }
  return false;
}

/** Whether `node` (or a local schema it `$ref`s) mentions a child type. */
function mentionsChild(ctx: Context, node: unknown, seen: Set<unknown>, depth = 0): boolean {
  if (depth > SCAN_DEPTH) return true;
  if (Array.isArray(node)) return node.some((n) => mentionsChild(ctx, n, seen, depth + 1));
  if (!isObject(node)) return false;
  const ref = node["$ref"];
  if (typeof ref === "string") {
    const target = resolveLocal(ctx.catalog, ref);
    if (target === undefined) {
      if (refKind(ref) !== null) return true;
    } else if (!seen.has(target)) {
      seen.add(target);
      if (mentionsChild(ctx, target, seen, depth + 1)) return true;
    }
  }
  return Object.values(node).some((n) => mentionsChild(ctx, n, seen, depth + 1));
}

/** Walks `branch` firmly or softly, or not at all, depending on how well it fits. */
function walkBranch(ctx: Context, branch: unknown, value: unknown, fit: Fit): void {
  if (fit === "no") return;
  walk(fit === "yes" ? ctx : { ...ctx, soft: true }, branch, value);
}

function walkCombinators(ctx: Context, schema: JsonObject, value: unknown): void {
  const allOf = schema["allOf"];
  if (Array.isArray(allOf)) for (const b of allOf) walk(ctx, b, value);
  for (const key of ["anyOf", "oneOf"] as const) {
    const branches = schema[key];
    if (!Array.isArray(branches)) continue;
    for (const b of branches) walkBranch(ctx, b, value, applies(ctx, b, value));
  }
  const test = schema["if"];
  if (test !== undefined) {
    const fit = applies(ctx, test, value);
    if (fit !== "no") walkBranch(ctx, schema["then"], value, fit);
    if (fit !== "yes") walkBranch(ctx, schema["else"], value, fit === "no" ? "yes" : "maybe");
  }
  const dependent = schema["dependentSchemas"];
  if (isObject(dependent) && isObject(value)) {
    for (const [key, sub] of Object.entries(dependent)) {
      if (Object.hasOwn(value, key)) walk(ctx, sub, value);
    }
  }
}

function walkObject(ctx: Context, schema: JsonObject, value: JsonObject): void {
  const properties = isObject(schema["properties"]) ? schema["properties"] : {};
  const patterns = isObject(schema["patternProperties"]) ? schema["patternProperties"] : {};
  const extra = schema["additionalProperties"];
  for (const key of Object.keys(value)) {
    let claimed = Object.hasOwn(properties, key);
    let undecided = false;
    if (claimed) descend(ctx, properties[key], value[key]);
    for (const [pattern, sub] of Object.entries(patterns)) {
      const hit = matches(pattern, key);
      if (hit === false) continue;
      if (hit === undefined) undecided = true;
      else claimed = true;
      descend(hit === undefined ? { ...ctx, soft: true } : ctx, sub, value[key]);
    }
    // An undecidable pattern may or may not claim the key: `additionalProperties` applies softly.
    if (!claimed && isObject(extra))
      descend(undecided ? { ...ctx, soft: true } : ctx, extra, value[key]);
  }
}

function walkArray(ctx: Context, schema: JsonObject, value: readonly unknown[]): void {
  const items = schema["items"];
  const prefix = Array.isArray(schema["prefixItems"])
    ? schema["prefixItems"]
    : Array.isArray(items)
      ? items
      : [];
  const limit = Math.min(prefix.length, value.length);
  for (let i = 0; i < limit; i++) descend(ctx, prefix[i], value[i]);
  if (isObject(items)) {
    for (let i = prefix.length; i < value.length; i++) descend(ctx, items, value[i]);
  }
}

function walk(ctx: Context, schema: unknown, value: unknown): void {
  if (!isObject(schema)) return;
  const ref = schema["$ref"];
  if (typeof ref === "string" && followRef(ctx, ref, value)) return;
  walkCombinators(ctx, schema, value);
  if (isObject(value)) walkObject(ctx, schema, value);
  else if (Array.isArray(value)) walkArray(ctx, schema, value);
  for (const key of UNSUPPORTED_KEYS) {
    if (key in schema && mentionsChild(ctx, schema[key], new Set())) ctx.flags.unsupported = true;
  }
}

/** A step into a smaller value: the alias guard starts afresh. */
function descend(ctx: Context, schema: unknown, value: unknown): void {
  walk({ ...ctx, active: new Set() }, schema, value);
}

/** The component without its own envelope `id`, which names it rather than pointing at a child. */
function ownProps(component: JsonObject): JsonObject {
  return Object.fromEntries(Object.entries(component).filter(([key]) => key !== "id"));
}

/**
 * Ids referenced by `component`, as declared by `componentSchema`. Child types
 * are recognised by `$ref` name (how the basic catalog and exported catalogs
 * spell them); local `$ref`s into `catalog` are resolved first, so an alias of
 * a child type is still a child type.
 */
export function collectChildRefs(
  componentSchema: JsonObject,
  component: JsonObject,
  catalog: unknown,
): ChildRefs {
  const ctx: Context = {
    catalog,
    firm: new Set(),
    possible: new Set(),
    flags: { unsupported: false },
    soft: false,
    active: new Set([componentSchema]),
  };
  walk(ctx, componentSchema, ownProps(component));
  return {
    ids: [...ctx.firm],
    possible: [...ctx.possible].filter((id) => !ctx.firm.has(id)),
    unsupported: ctx.flags.unsupported,
  };
}
