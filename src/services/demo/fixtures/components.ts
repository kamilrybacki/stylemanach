import {
  COVERAGE_DIMENSIONS,
  type ArtifactEvidence,
  type ComponentContract,
  type ComponentState,
  type ComponentVariant,
  type ContractProp,
  type CoverageCell,
  type CoverageDimension,
  type CoverageStatus,
  type Lifecycle,
} from "@/domain/types";
import { CODE_AGENT, CONTRACT, HALDEN_ID, MARTA, OSKAR, day, specimen } from "./shared";

const CODE: Record<string, CoverageStatus> = {
  M: "missing",
  D: "declared",
  V: "verified",
  I: "invalid",
  S: "stale",
  N: "not-applicable",
};
const REF: Record<CoverageDimension, (slug: string, state: string) => string> = {
  specification: (slug, state) => `contract://cmp.${slug}#/states/${state}`,
  design: (slug, state) => `specimen://cmp.${slug}/${state}`,
  implementation: (slug, state) =>
    `git://halden/monitor-web@c41d9e0/src/ui/${slug}.stories.tsx#${state}`,
  test: (slug, state) => `ci://halden/monitor-web/runs/8812#${slug}.${state}`,
};
const MISSING: Record<CoverageDimension, string> = {
  specification: "A state definition in the component contract.",
  design: "A registered visual reference for this state.",
  implementation: "An implementation reference, such as a story or a source location.",
  test: "A passing test run that exercises this state.",
};
const DECLARED: Record<CoverageDimension, string> = {
  specification: "Approval of the state definition through a proposal.",
  design: "Review of the visual reference against the contract.",
  implementation: "Verification of the implementation against the design reference.",
  test: "An executed test run; the test is declared but has not run.",
};

export const COMPONENT_EVIDENCE: ArtifactEvidence[] = [];

interface StateDef {
  name: string;
  description: string;
  /** Four letters: specification, design, implementation, test. M D V I S N. */
  cov: string;
  optional?: boolean;
  variants?: string[];
  notes?: Partial<Record<CoverageDimension, string>>;
}

function buildState(slug: string, def: StateDef): ComponentState {
  const key = def.name.toLowerCase().replace(/\s+/g, "-");
  const coverage = {} as Record<CoverageDimension, CoverageCell>;
  COVERAGE_DIMENSIONS.forEach((dimension, i) => {
    const status = CODE[def.cov[i] ?? "M"] ?? "missing";
    const cell: CoverageCell = { status, evidenceIds: [] };
    const note = def.notes?.[dimension];
    if (status === "missing") cell.missing = [MISSING[dimension]];
    else if (status === "not-applicable") cell.reason = note ?? "Not applicable to this state.";
    else {
      if (status === "declared") cell.missing = [DECLARED[dimension]];
      if (note) cell.reason = note;
      const id = `EV-${slug}-${key}-${dimension.slice(0, 4)}`;
      COMPONENT_EVIDENCE.push({
        id,
        projectId: HALDEN_ID,
        kind: dimension,
        title: `${dimension[0]?.toUpperCase()}${dimension.slice(1)} reference: ${def.name}`,
        ref: REF[dimension](slug, key),
        status: status === "stale" ? "stale" : status === "invalid" ? "invalid" : "current",
        capturedAt: day(status === "stale" ? "2026-10-06" : "2026-11-18", "13:20"),
        contractRevision: status === "stale" ? "r12" : CONTRACT,
        componentId: `cmp.${slug}`,
        stateId: `cmp.${slug}/state.${key}`,
        provenance: "demonstration",
        ...(note ? { note } : {}),
      });
      cell.evidenceIds = [id];
    }
    coverage[dimension] = cell;
  });
  const hasDesign =
    coverage.design.status !== "missing" && coverage.design.status !== "not-applicable";
  return {
    id: `cmp.${slug}/state.${key}`,
    name: def.name,
    description: def.description,
    required: !def.optional,
    variantIds: (def.variants ?? []).map((v) => `cmp.${slug}/variant.${v}`),
    coverage,
    ...(hasDesign ? { specimen: specimen(`${slug}/${key}`) } : {}),
  };
}

const variant = (
  slug: string,
  key: string,
  name: string,
  description: string,
  hasSpecimen = true,
): ComponentVariant => ({
  id: `cmp.${slug}/variant.${key}`,
  name,
  description,
  ...(hasSpecimen ? { specimen: specimen(`${slug}/v-${key}`) } : {}),
});
const prop = (
  name: string,
  type: string,
  required: boolean,
  description: string,
  def?: string,
): ContractProp => ({ name, type, required, description, ...(def ? { default: def } : {}) });

function component(def: {
  slug: string;
  name: string;
  category: string;
  lifecycle: Lifecycle;
  version: string;
  summary: string;
  updated: string;
  noSpecimen?: boolean;
  variants: ComponentVariant[];
  states: StateDef[];
  props: ContractProp[];
  tokens: string[];
  behaviour: string[];
  decisions?: string[];
  history: ComponentContract["history"];
}): ComponentContract {
  return {
    id: `cmp.${def.slug}`,
    projectId: HALDEN_ID,
    name: def.name,
    category: def.category,
    lifecycle: def.lifecycle,
    version: def.version,
    summary: def.summary,
    contractRevision: CONTRACT,
    variants: def.variants,
    states: def.states.map((s) => buildState(def.slug, s)),
    props: def.props,
    tokenIds: def.tokens,
    behaviour: def.behaviour,
    decisionIds: def.decisions ?? [],
    history: def.history,
    updatedAt: day(def.updated, "16:00"),
    ...(def.noSpecimen ? {} : { specimen: specimen(`${def.slug}/main`) }),
  };
}

export const COMPONENTS: ComponentContract[] = [
  component({
    slug: "button",
    name: "Button",
    category: "Actions",
    lifecycle: "stable",
    version: "2.3.0",
    updated: "2026-11-18",
    summary: "Triggers one action. One primary button per panel.",
    variants: [
      variant("button", "primary", "Primary", "The single main action of a panel."),
      variant("button", "secondary", "Secondary", "Supporting actions and filters."),
      variant("button", "danger", "Danger", "Actions that hide or remove plant information."),
    ],
    states: [
      { name: "Default", description: "Resting state.", cov: "VVVV" },
      { name: "Hover", description: "Pointer over the control.", cov: "VVVV" },
      { name: "Focus", description: "Keyboard focus with a 2 px outer ring.", cov: "VVVV" },
      { name: "Active", description: "Pressed.", cov: "VVVD" },
      { name: "Disabled", description: "Unavailable; not focusable.", cov: "VVVV" },
      {
        name: "Loading",
        description: "Action in progress; label stays visible.",
        cov: "VVVS",
        notes: {
          test: "Test evidence was captured against contract r12. The spinner placement changed in r13.",
        },
      },
    ],
    props: [
      prop("variant", '"primary" | "secondary" | "danger"', false, "Visual weight.", '"primary"'),
      prop("label", "string", true, "Visible text. Icon-only buttons are not allowed."),
      prop("loading", "boolean", false, "Shows the spinner and blocks repeat activation.", "false"),
      prop("disabled", "boolean", false, "Removes the control from the tab order.", "false"),
    ],
    tokens: [
      "color.action.primary",
      "color.action.primary-hover",
      "color.status.critical",
      "radius.control",
      "type.label",
    ],
    behaviour: [
      "Minimum height 32 px on desktop, 44 px on touch viewports.",
      "Loading keeps the width of the default state.",
      "Danger actions open a confirm Dialog.",
    ],
    decisions: ["DDR-011"],
    history: [
      {
        version: "2.3.0",
        date: day("2026-11-18"),
        author: MARTA,
        note: "Spinner moves before the label; label stays visible.",
      },
      {
        version: "2.2.0",
        date: day("2026-10-06"),
        author: OSKAR,
        note: "Adds the danger variant.",
      },
      {
        version: "2.0.0",
        date: day("2026-09-10"),
        author: MARTA,
        note: "Removes icon-only buttons.",
      },
    ],
  }),
  component({
    slug: "text-input",
    name: "TextInput",
    category: "Forms",
    lifecycle: "stable",
    version: "1.4.0",
    updated: "2026-11-14",
    summary: "Single-line text or numeric entry with a persistent label.",
    variants: [
      variant("text-input", "default", "Default", "Free text."),
      variant("text-input", "unit", "With unit", "Numeric value with an engineering unit."),
    ],
    states: [
      { name: "Default", description: "Empty with placeholder.", cov: "VVVV" },
      { name: "Focus", description: "Caret visible, focus ring.", cov: "VVVV" },
      { name: "Filled", description: "Holds a value.", cov: "VVVV" },
      { name: "Error", description: "Invalid value with a message under the field.", cov: "VVVV" },
      { name: "Disabled", description: "Not editable, not submitted.", cov: "VVVD" },
      {
        name: "Read-only",
        description: "Not editable, value is submitted and selectable.",
        cov: "DMDM",
      },
    ],
    props: [
      prop("label", "string", true, "Always visible above the field."),
      prop("unit", "string", false, "Engineering unit shown in a fixed slot."),
      prop("error", "string", false, "Message that replaces the help text."),
      prop("readOnly", "boolean", false, "Value stays selectable.", "false"),
    ],
    tokens: [
      "color.border.default",
      "color.status.critical",
      "border.emphasis",
      "elevation.focus",
      "type.label",
      "type.body",
    ],
    behaviour: [
      "The label never becomes a placeholder.",
      "Error text states how to fix the value.",
    ],
    history: [
      {
        version: "1.4.0",
        date: day("2026-11-14"),
        author: CODE_AGENT,
        note: "Declares the read-only state. Design reference outstanding.",
      },
      { version: "1.3.0", date: day("2026-10-01"), author: MARTA, note: "Adds the unit slot." },
    ],
  }),
  component({
    slug: "data-table",
    name: "DataTable",
    category: "Data display",
    lifecycle: "draft",
    version: "0.9.0",
    updated: "2026-11-20",
    summary: "Paginated table of plant objects with a fixed header.",
    variants: [
      variant("data-table", "comfortable", "Comfortable", "40 px rows.", false),
      variant("data-table", "selectable", "Selectable", "Rows with a selection highlight.", false),
    ],
    states: [
      { name: "Default", description: "Rows present.", cov: "VVVV" },
      { name: "Loading", description: "Skeleton rows under a stable header.", cov: "VVVD" },
      {
        name: "Empty",
        description: "No rows for the current query, with a way back.",
        cov: "VVVV",
      },
      {
        name: "Error",
        description: "Inline error panel with retry.",
        cov: "VVIM",
        notes: {
          implementation:
            "The implementation shows a toast instead of the inline error panel required by the contract.",
        },
      },
      { name: "Filtered", description: "Active filters summarised above the header.", cov: "VVDM" },
      { name: "Permission denied", description: "The user may not read these rows.", cov: "DMMM" },
    ],
    props: [
      prop("columns", "Column[]", true, "Ordered column definitions."),
      prop("rows", "Row[]", true, "Current page of rows."),
      prop(
        "state",
        '"default" | "loading" | "empty" | "error" | "filtered" | "permission-denied"',
        false,
        "Declared state.",
        '"default"',
      ),
      prop("pageSize", "number", false, "Rows per page.", "15"),
    ],
    tokens: [
      "color.surface.panel",
      "color.surface.app",
      "color.border.default",
      "type.body",
      "type.label",
      "radius.none",
    ],
    behaviour: [
      "Paginates; never scrolls infinitely (DDR-009).",
      "The header stays visible in every state.",
      "Empty and error states offer one action.",
    ],
    decisions: ["DDR-009"],
    history: [
      { version: "0.9.0", date: day("2026-11-20"), author: MARTA, note: "Adds selection." },
      {
        version: "0.8.0",
        date: day("2026-11-02"),
        author: CODE_AGENT,
        note: "Declares permission-denied.",
      },
      { version: "0.5.0", date: day("2026-09-20"), author: MARTA, note: "First draft." },
    ],
  }),
  component({
    slug: "status-badge",
    name: "StatusBadge",
    category: "Status",
    lifecycle: "stable",
    version: "1.1.0",
    updated: "2026-10-22",
    summary: "States the condition of a plant object with a glyph, a word and a colour.",
    variants: [
      variant("status-badge", "ok", "OK", "Running or resolved."),
      variant("status-badge", "warning", "Warning", "Needs attention."),
      variant("status-badge", "critical", "Critical", "Needs action now."),
      variant("status-badge", "offline", "Offline", "No signal."),
    ],
    states: [
      { name: "Default", description: "Static badge.", cov: "VVVV" },
      {
        name: "Live",
        description: "Ring around the glyph while the condition is active and unacknowledged.",
        cov: "VVVV",
        variants: ["critical"],
      },
    ],
    props: [
      prop(
        "status",
        '"ok" | "warning" | "critical" | "offline" | "info"',
        true,
        "Semantic status.",
      ),
      prop("label", "string", true, "Word shown next to the glyph."),
      prop("live", "boolean", false, "Marks an active, unacknowledged condition.", "false"),
    ],
    tokens: [
      "color.status.critical",
      "color.status.critical-surface",
      "color.status.warning",
      "color.status.warning-surface",
      "color.status.ok",
      "color.status.info",
      "type.label",
    ],
    behaviour: ["Glyph shape is fixed per status.", "The label is never omitted."],
    decisions: ["DDR-004", "DDR-003"],
    history: [
      { version: "1.1.0", date: day("2026-10-22"), author: MARTA, note: "Adds the live state." },
      {
        version: "1.0.0",
        date: day("2026-09-12"),
        author: MARTA,
        note: "Shape-coded glyphs (DDR-004).",
      },
    ],
  }),
  component({
    slug: "alert",
    name: "Alert",
    category: "Feedback",
    lifecycle: "stable",
    version: "1.2.0",
    updated: "2026-11-09",
    summary: "One-row message directly under the top bar.",
    variants: [
      variant("alert", "info", "Info", "Neutral notices."),
      variant("alert", "warning", "Warning", "Conditions that may degrade."),
      variant("alert", "critical", "Critical", "Open critical alarms."),
    ],
    states: [
      { name: "Default", description: "Message only.", cov: "VVVV" },
      {
        name: "Dismissible",
        description: "Can be closed by the user.",
        cov: "VVVV",
        variants: ["info", "warning"],
      },
      { name: "With action", description: "Carries one secondary button.", cov: "VVVV" },
      {
        name: "Collapsed",
        description: "Several alerts summarised into one row.",
        cov: "DMMM",
        optional: true,
      },
    ],
    props: [
      prop("tone", '"info" | "warning" | "critical"', true, "Severity."),
      prop("title", "string", true, "Subject of the message."),
      prop("action", "ButtonProps", false, "One secondary action."),
      prop("dismissible", "boolean", false, "Not allowed for critical.", "false"),
    ],
    tokens: [
      "color.status.critical",
      "color.status.critical-surface",
      "color.status.warning",
      "color.status.warning-surface",
      "color.status.info",
    ],
    behaviour: [
      "Critical alerts cannot be dismissed, only acknowledged.",
      "At most one alert row is visible; further alerts collapse.",
    ],
    decisions: ["DDR-011", "DDR-002"],
    history: [
      {
        version: "1.2.0",
        date: day("2026-11-09"),
        author: OSKAR,
        note: "Declares the optional collapsed state.",
      },
      {
        version: "1.0.0",
        date: day("2026-09-25"),
        author: MARTA,
        note: "Replaces alarm toasts (DDR-002).",
      },
    ],
  }),
  component({
    slug: "metric-card",
    name: "MetricCard",
    category: "Data display",
    lifecycle: "stable",
    version: "1.0.0",
    updated: "2026-10-30",
    summary: "One number with its label and context.",
    variants: [
      variant("metric-card", "default", "Default", "Label, value, unit and context line.", false),
    ],
    states: [
      { name: "Default", description: "Current value.", cov: "VVVV" },
      { name: "Loading", description: "Skeleton for value and context.", cov: "VVVV" },
      { name: "Stale", description: "Value older than its freshness limit.", cov: "VVVD" },
      { name: "No data", description: "The signal has never reported.", cov: "DMMM" },
    ],
    props: [
      prop("label", "string", true, "What is measured."),
      prop("value", "number | null", true, "Null renders the no-data state."),
      prop("unit", "string", false, "Engineering unit."),
      prop("freshness", "Duration", false, "Age after which the value is stale.", '"5m"'),
    ],
    tokens: [
      "color.surface.panel",
      "color.text.primary",
      "color.text.secondary",
      "type.metric",
      "type.label",
      "space.4",
    ],
    behaviour: [
      "The card never changes size between states.",
      "Colour is not used to signal limits (pending CP-031).",
    ],
    history: [
      {
        version: "1.0.0",
        date: day("2026-10-30"),
        author: MARTA,
        note: "Adds stale; declares no-data.",
      },
      { version: "0.8.0", date: day("2026-09-14"), author: MARTA, note: "First version." },
    ],
  }),
  component({
    slug: "dialog",
    name: "Dialog",
    category: "Overlays",
    lifecycle: "experimental",
    version: "0.6.0",
    updated: "2026-11-12",
    summary: "Modal surface for one short task or one confirmation.",
    variants: [
      variant("dialog", "form", "Form", "Collects a few fields.", false),
      variant("dialog", "confirm", "Confirm", "Confirms a danger action.", false),
    ],
    states: [
      { name: "Open", description: "Visible above the scrim.", cov: "VVDM" },
      {
        name: "Confirm",
        description: "Destructive confirmation with a danger button.",
        cov: "VVDM",
        variants: ["confirm"],
      },
      { name: "Loading", description: "Submission in progress; actions blocked.", cov: "DMMM" },
    ],
    props: [
      prop("title", "string", true, "States the task or the question."),
      prop("primaryAction", "ButtonProps", true, "Right-most button."),
      prop("onClose", "() => void", true, "Escape, scrim and close button."),
    ],
    tokens: ["color.surface.panel", "elevation.overlay", "radius.overlay", "type.heading"],
    behaviour: [
      "Focus moves into the dialog and returns on close.",
      "Never opens a second dialog.",
    ],
    decisions: ["DDR-011"],
    history: [
      {
        version: "0.6.0",
        date: day("2026-11-12"),
        author: OSKAR,
        note: "Adds the confirm variant.",
      },
      {
        version: "0.4.0",
        date: day("2026-10-14"),
        author: OSKAR,
        note: "First experimental version.",
      },
    ],
  }),
  component({
    slug: "navigation-item",
    name: "NavigationItem",
    category: "Navigation",
    lifecycle: "stable",
    version: "1.3.0",
    updated: "2026-10-18",
    summary: "One destination in the persistent sidebar.",
    variants: [variant("navigation-item", "default", "Default", "Icon and label.", false)],
    states: [
      { name: "Default", description: "Resting.", cov: "VVVV" },
      { name: "Hover", description: "Pointer over the item.", cov: "VVVV" },
      { name: "Active", description: "Current destination.", cov: "VVVV" },
      { name: "Focus", description: "Keyboard focus ring.", cov: "VVVV" },
      {
        name: "Disabled",
        description: "Destination unavailable for the user's role.",
        cov: "VVVN",
        notes: { test: "Disabled items are not interactive; no behavioural test applies." },
      },
      { name: "Collapsed", description: "Icon only, when the sidebar is collapsed.", cov: "VVVV" },
    ],
    props: [
      prop("label", "string", true, "Destination name."),
      prop("icon", "IconName", true, "16 px outlined icon."),
      prop("active", "boolean", false, "Marks the current destination.", "false"),
    ],
    tokens: ["color.surface.chrome", "color.action.primary", "radius.control", "type.body"],
    behaviour: ["Exactly one item is active.", "Collapsed items expose the label as a tooltip."],
    decisions: ["DDR-007"],
    history: [
      { version: "1.3.0", date: day("2026-10-18"), author: MARTA, note: "Adds collapsed." },
      {
        version: "1.0.0",
        date: day("2026-09-11"),
        author: MARTA,
        note: "Sidebar navigation (DDR-007).",
      },
    ],
  }),
  component({
    slug: "toolbar",
    name: "Toolbar",
    category: "Layout",
    lifecycle: "draft",
    version: "0.1.0",
    updated: "2026-11-27",
    noSpecimen: true,
    summary:
      "Row of filters and actions above a table. Declared from recurring use; not designed as a component yet.",
    variants: [],
    states: [{ name: "Default", description: "Filters left, actions right.", cov: "DMMM" }],
    props: [
      prop("filters", "ReactNode", false, "Left-aligned controls."),
      prop("actions", "ReactNode", false, "Right-aligned buttons."),
    ],
    tokens: ["space.3", "space.4"],
    behaviour: ["Holds at most one primary button."],
    history: [
      {
        version: "0.1.0",
        date: day("2026-11-27"),
        author: CODE_AGENT,
        note: "Declared after three artifacts repeated the same row.",
      },
    ],
  }),
];
