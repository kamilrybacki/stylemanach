import type {
  FindingResult,
  ValidationFinding,
  ValidationRule,
  ValidationRun,
} from "@/domain/types";
import { HALDEN_ID, day } from "./shared";

const rule = (
  id: string,
  severity: ValidationRule["severity"],
  description: string,
  scope: string,
  parameters: ValidationRule["parameters"],
  requiredCapabilities: string[],
  principleId: string | undefined,
  remediation: string,
  revision: string,
): ValidationRule => ({
  id,
  projectId: HALDEN_ID,
  severity,
  description,
  scope,
  parameters,
  requiredCapabilities,
  remediation,
  revision,
  ...(principleId ? { principleId } : {}),
});

export const RULES: ValidationRule[] = [
  rule(
    "rule.color.contrast-min",
    "error",
    "Every text node meets the minimum contrast ratio against its effective background.",
    "All artifacts with text nodes",
    { minRatio: 4.5, largeTextMinRatio: 3, largeTextFrom: "18px" },
    ["text-nodes", "computed-colors"],
    "PRN-001",
    "Use a text token with sufficient contrast on the surface token, or change the surface.",
    "3",
  ),
  rule(
    "rule.token.color-resolved",
    "error",
    "Every fill, stroke and text colour resolves to a registered colour token.",
    "All structured artifacts",
    { allowTransparent: true, tolerance: 0 },
    ["computed-colors"],
    "PRN-002",
    "Replace the literal value with the nearest semantic token or propose a new token.",
    "2",
  ),
  rule(
    "rule.spacing.scale",
    "warning",
    "Gaps between sibling elements are steps of the spacing scale.",
    "Layout containers",
    {
      base: "4px",
      allowed: [
        "space.1",
        "space.2",
        "space.3",
        "space.4",
        "space.6",
        "space.8",
        "space.12",
        "space.16",
      ],
    },
    ["layout-geometry"],
    "PRN-002",
    "Snap the gap to the nearest spacing token.",
    "4",
  ),
  rule(
    "rule.type.scale",
    "warning",
    "Text nodes use a registered typography token.",
    "All artifacts with text nodes",
    { allowScaleInSpecimens: true },
    ["text-nodes"],
    "PRN-002",
    "Apply one of the registered type tokens.",
    "1",
  ),
  rule(
    "rule.component.registered",
    "error",
    "Every component instance resolves to a registered component contract.",
    "Artifacts with component instances",
    { allowDeprecated: false },
    ["component-instances"],
    "PRN-003",
    "Use a registered component, or open a proposal for a new component.",
    "2",
  ),
  rule(
    "rule.state.declared",
    "error",
    "Every component instance is in a state declared by its contract.",
    "Artifacts with component instances",
    { includeOptionalStates: true },
    ["component-instances"],
    "PRN-003",
    "Use a declared state, or open a proposal for a new state.",
    "2",
  ),
  rule(
    "rule.data.required-states",
    "error",
    "A data surface without rows renders its declared empty, loading or error state.",
    "DataTable, MetricCard",
    { components: ["cmp.data-table", "cmp.metric-card"] },
    ["component-instances", "node-tree"],
    "PRN-003",
    "Render the declared state instead of an empty container.",
    "1",
  ),
  rule(
    "rule.status.redundant-encoding",
    "error",
    "Status is carried by shape or text in addition to colour.",
    "StatusBadge, Alert",
    { require: ["glyph", "label"] },
    ["component-instances", "node-tree"],
    "PRN-001",
    "Add the status glyph and a text label.",
    "2",
  ),
  rule(
    "rule.touch-target.min",
    "error",
    "Interactive elements are at least the minimum touch size on touch viewports.",
    "Viewports up to 600 px wide",
    { minWidth: "44px", minHeight: "44px", maxViewport: "600px" },
    ["layout-geometry", "viewport"],
    "PRN-006",
    "Increase the control height or its hit area to 44 px.",
    "1",
  ),
];

const SEVERITY = Object.fromEntries(RULES.map((r) => [r.id, r.severity]));
const PASS_TEXT: Record<string, string> = {
  "rule.color.contrast-min": "All text nodes meet 4.5:1.",
  "rule.token.color-resolved": "All colours resolve to registered tokens.",
  "rule.spacing.scale": "All sibling gaps are on the spacing scale.",
  "rule.type.scale": "All text nodes use registered type tokens.",
  "rule.component.registered": "All component instances resolve to registered contracts.",
  "rule.state.declared": "All component instances are in declared states.",
  "rule.data.required-states": "Data surfaces render declared states.",
  "rule.status.redundant-encoding": "Every status carries a glyph and a label.",
  "rule.touch-target.min": "Viewport is wider than 600 px.",
};

type Override = Partial<Omit<ValidationFinding, "id" | "ruleId" | "severity">> & {
  result: FindingResult;
  message: string;
};

function run(
  id: string,
  artifactId: string,
  rev: number,
  date: string,
  contractRevision: string,
  capabilities: string[],
  overrides: Record<string, Override> = {},
  extra: (Override & { ruleId: string })[] = [],
): ValidationRun {
  const findings = RULES.map((r, i): ValidationFinding => {
    const base = {
      id: `${id}/F${String(i + 1).padStart(2, "0")}`,
      ruleId: r.id,
      severity: SEVERITY[r.id] ?? "error",
      componentIds: [],
    };
    const o = overrides[r.id];
    if (o) return { ...base, ...o };
    if (r.id === "rule.touch-target.min")
      return { ...base, result: "not-applicable", message: PASS_TEXT[r.id] ?? "" };
    return { ...base, result: "passed", message: PASS_TEXT[r.id] ?? "Check passed." };
  });
  extra.forEach((e, i) =>
    findings.push({
      id: `${id}/F${String(RULES.length + i + 1).padStart(2, "0")}`,
      severity: SEVERITY[e.ruleId] ?? "error",
      componentIds: [],
      ...e,
    }),
  );
  return {
    id,
    projectId: HALDEN_ID,
    artifactId,
    revisionId: `${artifactId}@r${rev}`,
    contractRevision,
    executedAt: day(date, "10:42"),
    engine: "dle-validator 0.9.2",
    inputCapabilities: capabilities,
    findings,
    provenance: "demonstration",
  };
}

const FULL = [
  "node-tree",
  "text-nodes",
  "computed-colors",
  "layout-geometry",
  "component-instances",
  "viewport",
];

export const RUNS: ValidationRun[] = [
  run(
    "RUN-0145",
    "ART-002",
    3,
    "2026-11-30",
    "r14",
    FULL,
    {
      "rule.component.registered": {
        result: "failed",
        message:
          "3 instances of “Sparkline” do not resolve to a registered component contract. The first instance is located.",
        target: "/content/signals/tile[0]/Sparkline",
        expected: "a registered contract id",
        actual: "Sparkline (unregistered)",
        componentIds: [],
        remediation: "Use a registered component, or open a proposal for a new component.",
        region: { x: 272, y: 616, width: 211, height: 40 },
        suggestsProposal: { type: "new-component", subject: "Sparkline" },
      },
      "rule.state.declared": {
        result: "unknown",
        message: "State declarations could not be evaluated for 4 unregistered instances.",
      },
    },
    [
      {
        ruleId: "rule.component.registered",
        result: "failed",
        message: "1 instance of “Tabs” does not resolve to a registered component contract.",
        target: "/content/header/Tabs",
        expected: "a registered contract id",
        actual: "Tabs (unregistered)",
        remediation: "Use a registered component, or open a proposal for a new component.",
        region: { x: 252, y: 144, width: 376, height: 30 },
        suggestsProposal: { type: "new-component", subject: "Tabs" },
      },
    ],
  ),
  run("RUN-0142", "ART-001", 3, "2026-11-28", "r14", FULL, {
    "rule.state.declared": {
      result: "failed",
      message:
        "MetricCard is rendered in state “breached”, which cmp.metric-card@1.0.0 does not declare.",
      target: "/content/metrics/MetricCard[3]",
      expected: "default | loading | stale | no-data",
      actual: "breached",
      componentIds: ["cmp.metric-card"],
      remediation: "Use a declared state, or open a proposal for a new state.",
      region: { x: 1132, y: 136, width: 276, height: 104 },
      suggestsProposal: { type: "new-state", subject: "breached", componentId: "cmp.metric-card" },
    },
    "rule.color.contrast-min": {
      result: "passed",
      message: "All text nodes meet 4.5:1. Lowest ratio 4.75:1 on StatusBadge warning.",
      componentIds: ["cmp.status-badge"],
    },
  }),
  run("RUN-0140", "ART-010", 1, "2026-11-26", "r14", FULL, {
    "rule.type.scale": {
      result: "not-applicable",
      message: "Specimen sheets may scale type; rule parameter allowScaleInSpecimens is true.",
    },
  }),
  run("RUN-0138", "ART-005", 2, "2026-11-24", "r13", FULL, {
    "rule.spacing.scale": {
      result: "failed",
      message: "Gap between field rows 3 and 4 is not a step of the spacing scale.",
      target: "/content/form/row[3]",
      expected: "24px (space.6)",
      actual: "26px",
      componentIds: ["cmp.text-input"],
      remediation: "Snap the gap to the nearest spacing token.",
      region: { x: 280, y: 344, width: 320, height: 26 },
    },
  }),
  run("RUN-0135", "ART-009", 1, "2026-11-21", "r13", FULL, {
    "rule.touch-target.min": {
      result: "failed",
      message:
        "3 Button instances are smaller than the minimum touch target. The first instance is located.",
      target: "/content/alarms/row[0]/Button",
      expected: "at least 44 × 44 px",
      actual: "56 × 28 px",
      componentIds: ["cmp.button"],
      remediation: "Increase the control height or its hit area to 44 px.",
      region: { x: 302, y: 558, width: 56, height: 28 },
    },
  }),
  run("RUN-0131", "ART-004", 3, "2026-11-19", "r13", FULL),
  run("RUN-0126", "ART-007", 2, "2026-11-12", "r13", FULL, {
    "rule.color.contrast-min": {
      result: "unknown",
      message:
        "Text under the dialog scrim needs composited colours. The submission did not provide capability “composited-colors”.",
      componentIds: ["cmp.dialog"],
    },
  }),
  run("RUN-0121", "ART-008", 1, "2026-11-05", "r12", FULL, {
    "rule.data.required-states": {
      result: "passed",
      message: "DataTable with zero rows renders the declared “empty” state.",
      componentIds: ["cmp.data-table"],
    },
  }),
  run("RUN-0117", "ART-003", 2, "2026-10-28", "r12", FULL),
  run("RUN-0112", "ART-006", 1, "2026-10-08", "r11", FULL, {
    "rule.status.redundant-encoding": {
      result: "not-applicable",
      message: "Artifact contains no status components.",
    },
    "rule.data.required-states": {
      result: "not-applicable",
      message: "Artifact contains no data surfaces.",
    },
  }),
  run("RUN-0109", "ART-002", 2, "2026-10-20", "r11", FULL),
  run("RUN-0104", "ART-004", 2, "2026-10-12", "r11", FULL),
  run("RUN-0101", "ART-001", 2, "2026-10-02", "r11", FULL),
  run("RUN-0098", "ART-011", 1, "2026-09-03", "r9", ["node-tree", "layout-geometry"], {
    "rule.color.contrast-min": {
      result: "unknown",
      message: "Wireframe submission has no computed colours or text nodes.",
    },
    "rule.token.color-resolved": {
      result: "unknown",
      message: "Wireframe submission has no computed colours.",
    },
    "rule.type.scale": { result: "unknown", message: "Wireframe submission has no text nodes." },
    "rule.component.registered": {
      result: "unknown",
      message: "Wireframe submission has no component instances.",
    },
    "rule.state.declared": {
      result: "not-applicable",
      message: "No component instances to evaluate.",
    },
    "rule.data.required-states": {
      result: "not-applicable",
      message: "No component instances to evaluate.",
    },
    "rule.status.redundant-encoding": {
      result: "not-applicable",
      message: "No component instances to evaluate.",
    },
  }),
];
