/**
 * A2UI v1.0 catalog export.
 *
 * Turns a project's `ComponentContract[]` into a catalog document that
 * conforms to `catalog_definition.json`. The export is deterministic and
 * content-addressed: the same contracts always produce the same bytes and the
 * same `catalogId`, and any change to exported content changes the id.
 *
 * Contract states (hover, focus, ...) are renderer-owned, so they are described
 * in the component description and never become agent-settable props.
 */
import type {
  ComponentContract,
  ContractProp,
  DesignPrinciple,
  ValidationFinding,
  ValidationRule,
} from "@/domain/types";
import { fnv1a64 } from "./hash";
import { componentNameProblem } from "./names";
import { mapPropType } from "./prop-types";
import { A2UI_VERSION, type A2uiCatalog, type JsonObject } from "./schemas";

export const DEFAULT_CATALOG_BASE_URL = "https://catalogs.design-standardization.example";

const JSON_SCHEMA_2020_12 = "https://json-schema.org/draft/2020-12/schema";
const MATCH_NOTHING: JsonObject = { not: {} };
const ENVELOPE_PROPS: readonly string[] = ["id", "component"];

export interface CatalogInput {
  readonly project: { readonly id: string; readonly name: string };
  readonly contracts: readonly ComponentContract[];
  readonly principles?: readonly DesignPrinciple[];
  readonly rules?: readonly ValidationRule[];
  readonly baseUrl?: string;
  /** Experimental contracts are exported only on request. Draft contracts never are. */
  readonly includeExperimental?: boolean;
}

export interface CatalogResult {
  readonly catalog: A2uiCatalog;
  readonly findings: readonly ValidationFinding[];
  /** Exported component names, sorted. */
  readonly exported: readonly string[];
}

const finding = (
  ruleId: string,
  result: ValidationFinding["result"],
  severity: ValidationFinding["severity"],
  contract: ComponentContract,
  message: string,
  extra: Partial<ValidationFinding> & { key?: string } = {},
): ValidationFinding => {
  const { key, ...rest } = extra;
  return {
    id: `${ruleId}:${contract.id}${key ? `:${key}` : ""}`,
    ruleId,
    result,
    severity,
    message,
    componentIds: [contract.id],
    ...rest,
  };
};

const byNameThenId = (a: ComponentContract, b: ComponentContract): number =>
  a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

function isExportable(contract: ComponentContract, includeExperimental: boolean): boolean {
  if (contract.lifecycle === "stable" || contract.lifecycle === "deprecated") return true;
  return contract.lifecycle === "experimental" && includeExperimental;
}

/** Selects what to export and reports the rest; invalid and duplicate names are errors, never renamed. */
function selectContracts(
  contracts: readonly ComponentContract[],
  includeExperimental: boolean,
): { selected: ComponentContract[]; findings: ValidationFinding[] } {
  const findings: ValidationFinding[] = [];
  const candidates: ComponentContract[] = [];
  for (const c of [...contracts].sort(byNameThenId)) {
    if (!isExportable(c, includeExperimental)) {
      findings.push(
        finding(
          "a2ui.export.lifecycle-skipped",
          "not-applicable",
          "info",
          c,
          `${c.name} is ${c.lifecycle} and is not part of the exported catalog.`,
        ),
      );
      continue;
    }
    const problem = componentNameProblem(c.name);
    if (problem) {
      findings.push(
        finding(
          "a2ui.export.invalid-name",
          "failed",
          "error",
          c,
          `${problem}; ${c.id} was not exported.`,
          {
            target: c.name,
          },
        ),
      );
      continue;
    }
    candidates.push(c);
  }
  const counts = new Map<string, number>();
  for (const c of candidates) counts.set(c.name, (counts.get(c.name) ?? 0) + 1);
  const selected: ComponentContract[] = [];
  for (const c of candidates) {
    if ((counts.get(c.name) ?? 0) > 1) {
      findings.push(
        finding(
          "a2ui.export.duplicate-name",
          "failed",
          "error",
          c,
          `More than one contract is named ${c.name}; none of them was exported.`,
          { target: c.name },
        ),
      );
    } else {
      selected.push(c);
    }
  }
  return { selected, findings };
}

function variantValue(variant: ComponentContract["variants"][number]): string {
  const dotted = variant.id.split("variant.").pop();
  const slug = dotted && dotted !== variant.id ? dotted : variant.name.toLowerCase();
  return slug.trim();
}

function propSchema(prop: ContractProp, schema: JsonObject): JsonObject {
  const parts = [prop.description.trim()];
  if (prop.default !== undefined) parts.push(`Default: ${prop.default}.`);
  const description = parts.filter(Boolean).join(" ");
  return description ? { ...schema, description } : schema;
}

interface BuiltComponent {
  readonly schema: JsonObject;
  readonly findings: ValidationFinding[];
}

function buildProps(contract: ComponentContract): {
  properties: Record<string, JsonObject>;
  required: string[];
  findings: ValidationFinding[];
} {
  const properties: Record<string, JsonObject> = {};
  const required: string[] = [];
  const findings: ValidationFinding[] = [];
  for (const prop of contract.props) {
    if (Object.hasOwn(properties, prop.name)) {
      findings.push(
        finding(
          "a2ui.export.duplicate-prop",
          "failed",
          "error",
          contract,
          `Prop "${prop.name}" of ${contract.name} is declared more than once; only the first was exported.`,
          { target: prop.name, key: prop.name },
        ),
      );
      continue;
    }
    if (
      ENVELOPE_PROPS.includes(prop.name) ||
      prop.name === "__proto__" ||
      prop.name.startsWith("@")
    ) {
      findings.push(
        finding(
          "a2ui.export.reserved-prop",
          "failed",
          "error",
          contract,
          `Prop "${prop.name}" of ${contract.name} collides with an A2UI envelope field or is not a safe property name; it was omitted.`,
          { target: prop.name, key: prop.name },
        ),
      );
      continue;
    }
    const mapped = mapPropType(prop.type);
    if (!mapped) {
      findings.push(
        finding(
          "a2ui.export.unmapped-type",
          "unknown",
          "warning",
          contract,
          `Prop "${prop.name}" of ${contract.name} has type ${prop.type}, which has no A2UI equivalent; it was omitted.`,
          { target: prop.name, actual: prop.type, key: prop.name },
        ),
      );
      continue;
    }
    properties[prop.name] = propSchema(prop, mapped);
    if (prop.required) required.push(prop.name);
  }
  if (!("variant" in properties) && contract.variants.length > 0) {
    const values = [...new Set(contract.variants.map(variantValue))];
    properties["variant"] = {
      type: "string",
      enum: values,
      description: contract.variants
        .map((v) => `${variantValue(v)}: ${v.description}`.trim())
        .join(" "),
    };
  }
  return { properties, required, findings };
}

function describeComponent(contract: ComponentContract): string {
  const parts = [contract.summary.trim()];
  if (contract.lifecycle === "deprecated") {
    parts.push("Deprecated: avoid in new surfaces.");
  }
  if (contract.states.length > 0) {
    const names = contract.states.map((s) => s.name).join(", ");
    parts.push(`Renderer-owned states (not settable by agents): ${names}.`);
  }
  return parts.filter(Boolean).join(" ");
}

function buildComponent(contract: ComponentContract): BuiltComponent {
  const { properties, required, findings } = buildProps(contract);
  return {
    findings,
    schema: {
      type: "object",
      description: describeComponent(contract),
      properties: { component: { const: contract.name }, ...properties },
      required: ["component", ...required],
    },
  };
}

function buildInstructions(
  principles: readonly DesignPrinciple[],
  rules: readonly ValidationRule[],
): string {
  const lines: string[] = [];
  const sortedPrinciples = [...principles].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const sortedRules = [...rules].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (sortedPrinciples.length > 0) {
    lines.push("Design principles:");
    for (const p of sortedPrinciples) lines.push(`- ${p.title}: ${p.description}`);
  }
  if (sortedRules.length > 0) {
    lines.push("Rules:");
    for (const r of sortedRules) {
      lines.push(`- ${r.description}${r.remediation ? ` (${r.remediation})` : ""}`);
    }
  }
  return lines.join("\n");
}

function revisionLabel(contracts: readonly ComponentContract[]): string {
  const revisions = new Set(contracts.map((c) => c.contractRevision));
  const only = revisions.size === 1 ? [...revisions][0] : undefined;
  return only ?? "mixed";
}

function trimSlashes(url: string): string {
  return url.replace(/\/+$/, "");
}

/** Builds the A2UI catalog for a project's contracts. Never mutates its input. */
export function buildCatalog(input: CatalogInput): CatalogResult {
  const { selected, findings: selectionFindings } = selectContracts(
    input.contracts,
    input.includeExperimental ?? false,
  );
  const components: Record<string, JsonObject> = {};
  const findings = [...selectionFindings];
  for (const contract of selected) {
    const built = buildComponent(contract);
    components[contract.name] = built.schema;
    findings.push(...built.findings);
  }
  const names = Object.keys(components);

  const body = {
    $schema: JSON_SCHEMA_2020_12,
    protocolVersion: A2UI_VERSION,
    title: `${input.project.name} component catalog`,
    description: `Components of ${input.project.name} that an agent may place on an A2UI surface.`,
    instructions: buildInstructions(input.principles ?? [], input.rules ?? []),
    components,
    functions: {},
    $defs: {
      anyComponent:
        names.length > 0
          ? { oneOf: names.map((n) => ({ $ref: `#/components/${n}` })) }
          : MATCH_NOTHING,
      anyFunction: MATCH_NOTHING,
    },
  };

  const hash = fnv1a64(JSON.stringify(body));
  const base = trimSlashes(input.baseUrl ?? DEFAULT_CATALOG_BASE_URL);
  const catalogId = `${base}/${encodeURIComponent(input.project.id)}/${encodeURIComponent(revisionLabel(selected.length > 0 ? selected : input.contracts))}-${hash}/catalog.json`;

  return {
    catalog: { $id: catalogId, catalogId, ...body } as A2uiCatalog,
    findings,
    exported: names,
  };
}
