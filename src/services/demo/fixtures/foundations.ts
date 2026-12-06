import type { BrandIdentity, DesignPrinciple, DesignToken, TypographyValue } from "@/domain/types";
import { HALDEN_ID, KESTREL_ID, specimen } from "./shared";

const tok = (
  id: string,
  family: DesignToken["family"],
  value: DesignToken["value"],
  description: string,
  projectId = HALDEN_ID,
): DesignToken => ({ id, projectId, family, value, description });
const type = (
  fontSize: string,
  fontWeight: number,
  lineHeight: string,
  letterSpacing = "0",
  fontFamily = "Inter",
): TypographyValue => ({ fontFamily, fontSize, fontWeight, lineHeight, letterSpacing });

export const TOKENS: DesignToken[] = [
  tok("color.surface.app", "color", "#F3F5F6", "Application background behind panels."),
  tok("color.surface.panel", "color", "#FFFFFF", "Panels, tables and dialogs."),
  tok("color.surface.chrome", "color", "#17212B", "Sidebar and mobile header."),
  tok("color.text.primary", "color", "#17212B", "Body text and values."),
  tok("color.text.secondary", "color", "#5B6875", "Labels and supporting text."),
  tok("color.border.default", "color", "#DCE1E5", "Panel outlines and row separators."),
  tok(
    "color.action.primary",
    "color",
    "#0E7A6C",
    "Primary actions and the active navigation item.",
  ),
  tok("color.action.primary-hover", "color", "#0A5F54", "Hover and pressed primary actions."),
  tok("color.status.critical", "color", "#B3261E", "Critical alarms. Never used for decoration."),
  tok("color.status.critical-surface", "color", "#FBE4E1", "Surface behind critical status."),
  tok("color.status.warning", "color", "#9A5B00", "Warnings."),
  tok("color.status.warning-surface", "color", "#FBEFD5", "Surface behind warning status."),
  tok("color.status.ok", "color", "#2E7D4F", "Running and resolved."),
  tok("color.status.info", "color", "#2C5FA8", "Notices and focus."),
  tok(
    "type.display",
    "typography",
    type("44px", 700, "1.1", "-0.02em"),
    "Sign-in and sheet titles.",
  ),
  tok("type.title", "typography", type("26px", 700, "1.2", "-0.01em"), "Page titles."),
  tok("type.metric", "typography", type("30px", 700, "1.1", "-0.01em"), "Values in metric cards."),
  tok("type.heading", "typography", type("16px", 600, "1.3"), "Panel and dialog headings."),
  tok("type.body", "typography", type("13px", 400, "1.45"), "Tables and body text."),
  tok(
    "type.label",
    "typography",
    type("11px", 600, "1.3", "0.01em"),
    "Field labels and column headers.",
  ),
  tok(
    "type.code",
    "typography",
    type("11.5px", 400, "1.4", "0", "IBM Plex Mono"),
    "Tags, timestamps and readings.",
  ),
  tok("space.1", "spacing", "4px", "Hairline gaps inside controls."),
  tok("space.2", "spacing", "8px", "Between an icon and its label."),
  tok("space.3", "spacing", "12px", "Control padding."),
  tok("space.4", "spacing", "16px", "Panel padding and gaps between panels."),
  tok("space.6", "spacing", "24px", "Between form rows."),
  tok("space.8", "spacing", "32px", "Page margins."),
  tok("space.12", "spacing", "48px", "Between page sections."),
  tok("space.16", "spacing", "64px", "Sheet margins."),
  tok("radius.none", "radius", "0px", "Tables, charts and layout regions."),
  tok("radius.control", "radius", "4px", "Buttons, inputs, panels and badges."),
  tok("radius.overlay", "radius", "6px", "Dialogs."),
  tok("elevation.flat", "elevation", "none", "Everything that is not an overlay."),
  tok(
    "elevation.overlay",
    "elevation",
    "2px 6px 0 0 rgba(11, 18, 24, 0.18)",
    "Dialogs above the scrim.",
  ),
  tok("elevation.focus", "elevation", "0 0 0 3px #DEE9F7", "Focus ring of fields."),
  tok("border.default", "border", "1px solid #DCE1E5", "Panel and field outline."),
  tok("border.emphasis", "border", "1.5px solid #B3261E", "Outline of fields in error."),
];

export const BRAND: BrandIdentity = {
  projectId: HALDEN_ID,
  name: "Halden",
  statement: "Monitoring for plants that cannot stop.",
  direction:
    "Halden looks like well-kept instrumentation: flat panels, one teal for action, and colour reserved for the state of the plant. Nothing on screen competes with an alarm.",
  tone: ["Calm", "Exact", "Plain-spoken", "Unhurried"],
  logos: [
    {
      id: "logo.primary",
      label: "Primary lockup",
      usage: "Light surfaces. Minimum width 96 px.",
      media: specimen("brand/logo-primary"),
    },
    {
      id: "logo.inverse",
      label: "Inverse lockup",
      usage: "Chrome surface only.",
      media: specimen("brand/logo-inverse"),
    },
    {
      id: "logo.mark",
      label: "Mark",
      usage: "Favicons and the mobile header.",
      media: specimen("brand/logo-mark"),
    },
    { id: "logo.mono", label: "One-colour lockup", usage: "Engraving and single-colour print." },
  ],
  motifs: [
    {
      id: "motif.signal",
      label: "Signal line",
      description: "A single trend line over ruled chrome. Used on sign-in and empty dashboards.",
      media: specimen("brand/motif-signal"),
    },
    {
      id: "motif.square",
      label: "The square",
      description:
        "The mark repeated as a row of squares; one is filled. Used for progress and pagination.",
      media: specimen("brand/motif-square"),
    },
  ],
  iconography: {
    summary:
      "Outlined icons on a 16 px grid with a 1.5 px stroke. Icons never appear without a label in navigation.",
    rules: [
      "1.5 px stroke, square caps",
      "16 px grid, 2 px padding",
      "No filled icons except status glyphs",
      "Status glyphs are shape-coded: triangle, diamond, dot, ring",
    ],
    media: specimen("brand/icons"),
  },
  layout: [
    {
      title: "Shell",
      description: "224 px sidebar, 56 px top bar. Content starts 32 px from both.",
    },
    {
      title: "Panels",
      description: "Content lives in outlined panels separated by 16 px. Panels never nest.",
    },
    {
      title: "Tables first",
      description: "Lists of plant objects are tables with a fixed header, not card grids.",
    },
    {
      title: "One alert position",
      description: "Alerts appear in one row directly under the top bar.",
    },
  ],
  geometry: [
    { title: "4 px base", description: "Every dimension and gap is a multiple of 4 px." },
    {
      title: "Control radius 4 px",
      description: "Controls and panels share one radius; overlays use 6 px.",
    },
    {
      title: "Rectangular data",
      description: "Charts, tables and separators have square corners.",
    },
  ],
};

const principle = (
  id: string,
  title: string,
  description: string,
  rationale: string,
  scope: string,
  verification: DesignPrinciple["verification"],
  ruleIds: string[],
  decisionIds: string[],
  projectId = HALDEN_ID,
): DesignPrinciple => ({
  id,
  projectId,
  title,
  description,
  rationale,
  scope,
  verification,
  ruleIds,
  decisionIds,
});

export const PRINCIPLES: DesignPrinciple[] = [
  principle(
    "PRN-001",
    "Status is never colour alone",
    "Every status is carried by a shape and a word as well as a colour, at readable contrast.",
    "Control rooms use tinted glass, night modes and worn monitors. One in twelve operators has reduced colour vision.",
    "All status and feedback components",
    "deterministic",
    ["rule.status.redundant-encoding", "rule.color.contrast-min"],
    ["DDR-004", "DDR-003"],
  ),
  principle(
    "PRN-002",
    "Tokens over literals",
    "Colour, type and spacing come from registered tokens. A value that is not a token is a proposal, not a design.",
    "Agents and people produce consistent screens only when the vocabulary is closed.",
    "All structured artifacts",
    "deterministic",
    ["rule.token.color-resolved", "rule.spacing.scale", "rule.type.scale"],
    ["DDR-001"],
  ),
  principle(
    "PRN-003",
    "Every surface declares its states",
    "A component is used only in states its contract declares. Data surfaces declare loading, empty and error.",
    "Undeclared states are where implementations diverge and where operators meet blank panels.",
    "All component instances",
    "deterministic",
    ["rule.component.registered", "rule.state.declared", "rule.data.required-states"],
    ["DDR-009"],
  ),
  principle(
    "PRN-006",
    "Operable with gloves",
    "On touch viewports every control can be hit with a gloved finger.",
    "Supervisors use the mobile view on the plant floor.",
    "Viewports up to 600 px",
    "deterministic",
    ["rule.touch-target.min"],
    ["DDR-011"],
  ),
  principle(
    "PRN-004",
    "Alarms outrank everything",
    "When a critical alarm is open, nothing else on the screen is more prominent than it.",
    "The cost of a missed alarm is physical. Prominence is a judgement about the whole composition.",
    "Screens that can show alarms",
    "human-review",
    [],
    ["DDR-004", "DDR-011"],
  ),
  principle(
    "PRN-005",
    "Dense, but calm",
    "Prefer more rows over more decoration. Keep the idle screen quiet so that change is visible.",
    "Operators watch the same screen for a shift; novelty should come from the plant.",
    "Whole product",
    "advisory",
    [],
    [],
  ),
];

export const KESTREL_TOKENS: DesignToken[] = [
  tok("color.surface.base", "color", "#FFFFFF", "Default surface.", KESTREL_ID),
  tok("color.text.primary", "color", "#1B1B1B", "Body text.", KESTREL_ID),
  tok("color.action.primary", "color", "#C2410C", "Primary actions.", KESTREL_ID),
  tok("space.2", "spacing", "8px", "Base gap.", KESTREL_ID),
  tok("space.4", "spacing", "16px", "Screen padding.", KESTREL_ID),
  tok("type.body", "typography", type("16px", 400, "1.5"), "Body text on mobile.", KESTREL_ID),
];

export const KESTREL_BRAND: BrandIdentity = {
  projectId: KESTREL_ID,
  name: "Kestrel",
  statement: "Field inspections without paperwork.",
  direction: "Direction is not settled. The project has a working palette and two principles.",
  tone: ["Direct", "Sturdy"],
  logos: [],
  motifs: [],
  iconography: { summary: "Not defined yet.", rules: [] },
  layout: [],
  geometry: [],
};

export const KESTREL_PRINCIPLES: DesignPrinciple[] = [
  principle(
    "PRN-001",
    "One hand, one thumb",
    "Every primary action is reachable with the thumb of the hand holding the device.",
    "Inspectors hold a ladder, a torch or a railing with the other hand.",
    "All screens",
    "human-review",
    [],
    [],
    KESTREL_ID,
  ),
  principle(
    "PRN-002",
    "Works offline first",
    "A screen is designed for the offline case before the connected one.",
    "Most inspection sites have no coverage.",
    "All screens",
    "advisory",
    [],
    [],
    KESTREL_ID,
  ),
];
