/**
 * Validation of an A2UI v1.0 message stream against a catalog.
 *
 * Two layers: every message is checked against the envelope and catalog
 * schemas, then the stream is checked for what a schema cannot see: the surface
 * lifecycle and the integrity of each surface's component tree.
 *
 * Unknown is not a pass: anything that cannot be verified (a catalog this
 * validator was not given) is reported as `unknown`, never silently accepted.
 */
import type { ValidationFinding } from "@/domain/types";
import { collectChildRefs, type ChildRefs } from "./child-refs";
import { createMessageValidator, type A2uiCatalog, type JsonObject } from "./schemas";

export interface ValidateOptions {
  /**
   * The stream is the whole conversation (default). Pass `false` for a prefix
   * of a stream: dangling references and a missing root are then expected.
   */
  readonly complete?: boolean;
}

export interface ValidationReport {
  readonly valid: boolean;
  readonly findings: readonly ValidationFinding[];
}

interface SurfaceState {
  /** Components by id, in arrival order; later batches replace earlier ones. */
  readonly components: Map<string, JsonObject>;
  /** The surface names a catalog this validator was not given, so its tree is not checked. */
  unverified: boolean;
}

const MAX_SCHEMA_ERRORS_SHOWN = 5;

const isObject = (v: unknown): v is JsonObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function make(
  ruleId: string,
  result: ValidationFinding["result"],
  severity: ValidationFinding["severity"],
  target: string,
  message: string,
): ValidationFinding {
  return { id: `${ruleId}:${target}`, ruleId, result, severity, message, componentIds: [], target };
}

const failed = (ruleId: string, target: string, message: string): ValidationFinding =>
  make(ruleId, "failed", "error", target, message);

function schemaFinding(
  index: number,
  errors: readonly { path: string; message: string }[],
): ValidationFinding {
  const shown = errors
    .slice(0, MAX_SCHEMA_ERRORS_SHOWN)
    .map((e) => `${e.path || "/"}: ${e.message}`)
    .join("; ");
  const more =
    errors.length > MAX_SCHEMA_ERRORS_SHOWN
      ? ` (+${errors.length - MAX_SCHEMA_ERRORS_SHOWN} more)`
      : "";
  return failed(
    "a2ui.message.schema",
    `messages[${index}]`,
    `Message does not match the A2UI schema: ${shown}${more}`,
  );
}

function surfaceIdOf(body: unknown): string | null {
  return isObject(body) && typeof body["surfaceId"] === "string" ? body["surfaceId"] : null;
}

interface Run {
  readonly catalog: A2uiCatalog;
  readonly surfaces: Map<string, SurfaceState>;
  /** Surfaces deleted during the stream: their trees are still checked, as they were when deleted. */
  readonly closed: Array<{ readonly surfaceId: string; readonly state: SurfaceState }>;
  readonly findings: ValidationFinding[];
}

const expectedCatalogId = (run: Run): string | undefined =>
  run.catalog.catalogId ?? run.catalog.$id;

interface CatalogOverride {
  readonly catalogId: string;
  readonly kind: "component" | "function";
}

/**
 * Catalog ids that components (`@catalogId`) and function calls (`catalogId`)
 * select explicitly, other than the one this stream is validated against.
 * A component is only recognised as a direct element of `root` when `root` is
 * a component batch: the same keys deeper down are ordinary prop data. Function
 * calls cannot be told from data without the schema, so they are found anywhere
 * (a spurious warning, never a pass). Iterative: nesting depth is attacker-controlled.
 */
function foreignCatalogs(
  root: unknown,
  expected: string | undefined,
  componentBatch: boolean,
): CatalogOverride[] {
  const found = new Map<string, CatalogOverride>();
  const top = componentBatch && Array.isArray(root) ? new Set<unknown>(root) : new Set<unknown>();
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const value = stack.pop();
    if (Array.isArray(value)) {
      // One by one: spreading an attacker-sized array into push() overflows the argument limit.
      for (const item of value) stack.push(item);
    } else if (isObject(value)) {
      const component = value["@catalogId"];
      const call = value["catalogId"];
      if (
        top.has(value) &&
        typeof component === "string" &&
        typeof value["component"] === "string" &&
        component !== expected
      ) {
        found.set(`component:${component}`, { catalogId: component, kind: "component" });
      }
      if (typeof call === "string" && typeof value["@call"] === "string" && call !== expected) {
        found.set(`function:${call}`, { catalogId: call, kind: "function" });
      }
      for (const item of Object.values(value)) stack.push(item);
    }
  }
  return [...found.values()];
}

/** Reports overrides that point at a catalog this validator was not given. Returns true if a component was affected. */
function noteOverrides(run: Run, index: number, value: unknown, componentBatch = false): boolean {
  const overrides = foreignCatalogs(value, expectedCatalogId(run), componentBatch);
  for (const o of overrides) {
    run.findings.push(
      make(
        "a2ui.catalog.override",
        "unknown",
        "warning",
        `messages[${index}]:${o.kind}:${o.catalogId}`,
        `A ${o.kind} in message ${index} selects catalog ${o.catalogId}, which this stream was not validated against; it could not be verified.`,
      ),
    );
  }
  return overrides.some((o) => o.kind === "component");
}

function onCreate(run: Run, index: number, body: JsonObject): void {
  const surfaceId = surfaceIdOf(body);
  if (surfaceId === null) return;
  // Spec choice: createSurface after deleteSurface is allowed (the surface is gone from
  // `run.surfaces`); only a second create while the surface exists is a duplicate.
  if (run.surfaces.has(surfaceId)) {
    run.findings.push(
      failed(
        "a2ui.surface.duplicate",
        `${surfaceId}@messages[${index}]`,
        `Surface "${surfaceId}" already exists.`,
      ),
    );
    return;
  }
  const state: SurfaceState = { components: new Map(), unverified: false };
  run.surfaces.set(surfaceId, state);
  const expected = expectedCatalogId(run);
  if (typeof body["catalogId"] === "string" && body["catalogId"] !== expected) {
    state.unverified = true;
    run.findings.push(
      make(
        "a2ui.surface.catalog-mismatch",
        "unknown",
        "warning",
        surfaceId,
        `Surface "${surfaceId}" uses catalog ${body["catalogId"]}, but this stream was validated against ${expected ?? "an unnamed catalog"}; its components could not be verified.`,
      ),
    );
  }
  if (Array.isArray(body["components"])) {
    addComponents(run, index, surfaceId, state, body["components"], "createSurface");
  }
}

function requireSurface(run: Run, index: number, kind: string, body: unknown): SurfaceState | null {
  const surfaceId = surfaceIdOf(body);
  if (surfaceId === null) return null;
  const state = run.surfaces.get(surfaceId);
  if (!state) {
    run.findings.push(
      failed(
        "a2ui.surface.unknown",
        `${surfaceId}@messages[${index}]`,
        `${kind} refers to surface "${surfaceId}", which was never created or has been deleted.`,
      ),
    );
    return null;
  }
  return state;
}

function addComponents(
  run: Run,
  index: number,
  surfaceId: string,
  state: SurfaceState,
  batch: readonly unknown[],
  kind: string,
): void {
  if (noteOverrides(run, index, batch, true)) state.unverified = true;
  const seen = new Set<string>();
  const reported = new Set<string>();
  for (const component of batch) {
    if (!isObject(component) || typeof component["id"] !== "string") continue;
    const id = component["id"];
    // One finding per id and batch: finding ids must stay unique (they are React keys).
    if (seen.has(id) && !reported.has(id)) {
      reported.add(id);
      run.findings.push(
        failed(
          "a2ui.tree.duplicate-id",
          `${surfaceId}#${id}@messages[${index}]`,
          `Component id "${id}" appears more than once in one ${kind}.`,
        ),
      );
    }
    seen.add(id);
    state.components.set(id, component);
  }
}

function onComponents(run: Run, index: number, body: JsonObject): void {
  const state = requireSurface(run, index, "updateComponents", body);
  const batch = body["components"];
  const surfaceId = surfaceIdOf(body);
  if (!state || surfaceId === null || !Array.isArray(batch)) return;
  addComponents(run, index, surfaceId, state, batch, "updateComponents");
}

function onMessage(run: Run, index: number, message: JsonObject): void {
  const create = message["createSurface"];
  const update = message["updateComponents"];
  const data = message["updateDataModel"];
  const remove = message["deleteSurface"];
  const call = message["callRendererFunction"];
  if (isObject(create)) onCreate(run, index, create);
  else if (isObject(update)) onComponents(run, index, update);
  else if (isObject(data)) requireSurface(run, index, "updateDataModel", data);
  else if (isObject(remove)) onDelete(run, index, remove);
  else if (isObject(call)) onRendererCall(run, index, call);
}

function onDelete(run: Run, index: number, body: JsonObject): void {
  const state = requireSurface(run, index, "deleteSurface", body);
  const surfaceId = surfaceIdOf(body);
  if (!state || surfaceId === null) return;
  run.closed.push({ surfaceId, state });
  run.surfaces.delete(surfaceId);
}

/** `surfaceId` is optional here; when given, it must name a live surface. */
function onRendererCall(run: Run, index: number, body: JsonObject): void {
  if (body["surfaceId"] !== undefined) requireSurface(run, index, "callRendererFunction", body);
  noteOverrides(run, index, body["callFunction"]);
}

const NO_REFS: ChildRefs = { ids: [], possible: [], unsupported: false };

function refsOf(run: Run, component: JsonObject): ChildRefs {
  const name = component["component"];
  const components = run.catalog.components;
  const schema =
    typeof name === "string" && components && Object.hasOwn(components, name)
      ? components[name]
      : undefined;
  return schema ? collectChildRefs(schema, component, run.catalog) : NO_REFS;
}

/** Ids that close a cycle. Iterative: a long chain of components must not overflow the stack. */
function findCycle(graph: ReadonlyMap<string, readonly string[]>): string[] {
  const state = new Map<string, "open" | "done">();
  const cyclic = new Set<string>();
  for (const start of graph.keys()) {
    if (state.has(start)) continue;
    state.set(start, "open");
    const stack: Array<{ id: string; next: number }> = [{ id: start, next: 0 }];
    while (stack.length > 0) {
      const frame = stack[stack.length - 1] as { id: string; next: number };
      const children = graph.get(frame.id) ?? [];
      if (frame.next >= children.length) {
        state.set(frame.id, "done");
        stack.pop();
        continue;
      }
      const child = children[frame.next] as string;
      frame.next += 1;
      if (!graph.has(child)) continue;
      const s = state.get(child);
      if (s === "open") cyclic.add(child);
      else if (s === undefined) {
        state.set(child, "open");
        stack.push({ id: child, next: 0 });
      }
    }
  }
  return [...cyclic];
}

function checkTree(run: Run, surfaceId: string, state: SurfaceState): void {
  if (state.unverified) return;
  if (!state.components.has("root")) {
    run.findings.push(
      failed(
        "a2ui.tree.missing-root",
        surfaceId,
        `Surface "${surfaceId}" has no component with id "root".`,
      ),
    );
  }
  const graph = new Map<string, readonly string[]>();
  const possibleGraph = new Map<string, readonly string[]>();
  for (const [id, component] of state.components) {
    const refs = refsOf(run, component);
    graph.set(id, refs.ids);
    possibleGraph.set(id, [...refs.ids, ...refs.possible]);
    for (const ref of refs.ids) {
      if (state.components.has(ref)) continue;
      run.findings.push(
        failed(
          "a2ui.tree.dangling-child",
          `${surfaceId}/${id}#${ref}`,
          `Component "${id}" on surface "${surfaceId}" refers to "${ref}", which does not exist.`,
        ),
      );
    }
    for (const ref of refs.possible) {
      if (state.components.has(ref)) continue;
      run.findings.push(
        make(
          "a2ui.tree.uncertain-child",
          "unknown",
          "warning",
          `${surfaceId}/${id}#${ref}`,
          `Component "${id}" on surface "${surfaceId}" may refer to "${ref}", which does not exist; the catalog schema does not let this be decided.`,
        ),
      );
    }
    if (refs.unsupported) {
      run.findings.push(
        make(
          "a2ui.tree.unsupported-schema",
          "unknown",
          "warning",
          `${surfaceId}/${id}`,
          `Component "${id}" on surface "${surfaceId}" uses a catalog schema keyword that child-reference checking does not follow, so its children could not be fully verified.`,
        ),
      );
    }
  }
  const firmCycle = findCycle(graph);
  for (const id of firmCycle) {
    run.findings.push(
      failed(
        "a2ui.tree.cycle",
        `${surfaceId}/${id}`,
        `Component "${id}" on surface "${surfaceId}" is part of a reference cycle.`,
      ),
    );
  }
  const firm = new Set(firmCycle);
  for (const id of findCycle(possibleGraph)) {
    if (firm.has(id)) continue;
    run.findings.push(
      make(
        "a2ui.tree.uncertain-cycle",
        "unknown",
        "warning",
        `${surfaceId}/${id}`,
        `Component "${id}" on surface "${surfaceId}" may be part of a reference cycle through references the catalog schema does not let this decide.`,
      ),
    );
  }
}

function unusable(target: string, error: unknown): ValidationFinding {
  const reason = error instanceof Error ? error.message : String(error);
  return make(
    "a2ui.catalog.unusable",
    "unknown",
    "error",
    target,
    `The catalog could not be applied, so this could not be verified: ${reason}`,
  );
}

/**
 * Validates `messages` against `catalog`. Never throws on malformed input.
 * `valid` is true only when nothing failed and nothing is unknown: a stream
 * that could not be fully verified is not a pass.
 */
export function validateA2uiMessages(
  messages: readonly unknown[],
  catalog: A2uiCatalog,
  options: ValidateOptions = {},
): ValidationReport {
  let validateSchema: ReturnType<typeof createMessageValidator>;
  try {
    validateSchema = createMessageValidator(catalog);
  } catch (error: unknown) {
    return { valid: false, findings: [unusable("catalog", error)] };
  }
  const run: Run = { catalog, surfaces: new Map(), closed: [], findings: [] };
  messages.forEach((message, index) => {
    try {
      const result = validateSchema(message);
      if (!result.valid) run.findings.push(schemaFinding(index, result.errors));
    } catch (error: unknown) {
      run.findings.push(unusable(`messages[${index}]`, error));
    }
    if (!isObject(message)) return;
    try {
      onMessage(run, index, message);
    } catch (error: unknown) {
      run.findings.push(unusable(`messages[${index}]`, error));
    }
  });
  if (options.complete ?? true) {
    const trees = [
      ...run.closed,
      ...[...run.surfaces].map(([surfaceId, state]) => ({ surfaceId, state })),
    ];
    for (const { surfaceId, state } of trees) {
      try {
        checkTree(run, surfaceId, state);
      } catch (error: unknown) {
        run.findings.push(unusable(`surface:${surfaceId}`, error));
      }
    }
  }
  return {
    valid: run.findings.every((f) => f.result === "not-applicable" || f.result === "passed"),
    findings: run.findings,
  };
}
