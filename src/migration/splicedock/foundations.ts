import type { DefineFoundationsInput } from "@/domain/foundation-input";
import { SPLICEDOCK_TOKENS } from "./tokens";

/**
 * Splicedock's brand, principles, rules and one decision. Splicedock has two surfaces on origin/main
 * (v5.0.0): the admin UI (dark) and the docs site (light). They share one visual language: square,
 * hard-edged, mono labels, one acid-green accent, a clipped corner. This record unifies them; what
 * cannot be a token (the clipped corner, dotted texture, motion, icons, logo assets) is written down
 * in the brand so it is not lost.
 */

const brand: NonNullable<DefineFoundationsInput["brand"]> = {
  name: "Splicedock",
  statement:
    "Hard edges, ink and one acid-green signal. Splicedock is an operator's tool: it shows what happened and what is allowed, plainly.",
  direction:
    "Square and flat. Nothing has a radius and nothing blurs: depth is a hard offset shadow in ink or black. Text is Space Grotesk; labels, ids, code and navigation are Space Mono, often uppercase with wide tracking. The admin UI is dark (near-black canvas, grey rules) and the docs site is light (paper canvas, 2px ink rules); both use the same acid-green accent for the active marker, the primary action and the chart's first series. Status colours (green allow, yellow pending, red deny, violet info) are used only on the dark admin and always with a text label.",
  tone: ["plain", "operator-first", "technical", "terse", "no marketing", "no emoji"],
  logos: [
    {
      id: "mark",
      label: "Splicedock mark",
      usage:
        "Square 36px mark with a strong border in the admin header and docs topbar. Taken from the repository assets, never redrawn or given a radius.",
    },
  ],
  motifs: [
    {
      id: "cut-corner",
      label: "Clipped corner",
      description:
        "Cards, notes, terminals and panels lose a 12px corner (admin .sd-cut clip-path, docs --cut). The admin panel marks it with a small primary-colour triangle at the top right. It is a clip-path, so it cannot be a token; the size is token radius.cut.",
    },
    {
      id: "dots",
      label: "Dotted texture",
      description:
        "A radial-dot background on a 18px grid (admin .sd-dots) behind empty and hero areas. A gradient, so not a token.",
    },
    {
      id: "motion",
      label: "Motion",
      description:
        "Cards and flow items lift by (-2px, -2px) with the shadow growing to 6px (150ms); sd-grow 1s on progress; sd-pulse 1.6s on live markers; a scan on the terminal caption. All of it is off under prefers-reduced-motion (the pulse is repeated 3 times instead of looping).",
    },
    {
      id: "icons",
      label: "Icons",
      description:
        "Admin uses inline lucide icons at 14px (size-3.5) beside a text label. The docs site uses text glyphs (arrows, [x]) and no icon set.",
    },
  ],
  iconography: {
    summary: "Small inline lucide icons in the admin only; never the sole carrier of meaning.",
    rules: [
      "14px beside a label; never alone for a status.",
      "Stroke icons only; no filled or coloured icons.",
    ],
  },
  layout: [
    {
      title: "Admin shell",
      description:
        "Sidebar plus a content column; page head with a 30/36px title, a muted sub line and the action on the right; content is a grid of panels and KPI cards with 14px padding.",
    },
    {
      title: "Docs shell",
      description:
        "A sticky 280px sidebar and a main column of at most 1000px, 58px apart, inside a 1600px page with 40px side padding. The topbar is sticky with a 2px ink rule.",
    },
  ],
  geometry: [
    {
      title: "Everything is square",
      description:
        "Radius is 0 everywhere. Borders are 1px (admin) or 2px ink (docs). The only non-rectangular shape is the 12px clipped corner.",
    },
    {
      title: "Hard shadow",
      description:
        "Offset shadows with no blur: 3px black on the dark admin, 4px ink on light docs (6px on hover).",
    },
  ],
};

const principles: NonNullable<DefineFoundationsInput["principles"]> = [
  {
    id: "splicedock.hard-edges",
    title: "Hard edges, no blur",
    description:
      "Surfaces are square. Depth comes from a hard offset shadow and a 1–2px rule, never from a radius, a blur or a soft shadow. The single decorative shape is the 12px clipped corner.",
    rationale:
      "A flat, hard-edged tool reads as an instrument, and the same shape language ties the admin and the docs together.",
    scope: "All Splicedock surfaces",
    verification: "deterministic",
    ruleIds: ["splicedock.no-radius", "splicedock.hard-shadow-only"],
    decisionIds: ["splicedock.one-system"],
  },
  {
    id: "splicedock.one-accent",
    title: "One acid-green accent",
    description:
      "color.accent.fill marks what is active or primary: the current nav item, the primary action, the first chart series. Status colours are separate and are not used decoratively.",
    rationale: "One accent keeps the active thing findable in both a dark and a light surface.",
    scope: "All Splicedock surfaces",
    verification: "human-review",
    ruleIds: ["splicedock.accent-text-is-ink"],
    decisionIds: ["splicedock.one-system"],
  },
  {
    id: "splicedock.status-needs-text",
    title: "Status is never colour alone",
    description:
      "allow, deny, pending, degraded and the like always carry a text label (a tag). Colour only reinforces it.",
    rationale: "Operators read status quickly and some are colour-blind; unknown is not a pass.",
    scope: "Tags, KPI values, tables in the admin",
    verification: "human-review",
    ruleIds: ["splicedock.status-has-label"],
    decisionIds: [],
  },
  {
    id: "splicedock.focus-visible",
    title: "Focus is always visible",
    description:
      "Keyboard focus draws a solid outline offset from the control: 2px accent on the dark admin, 3px ink on the light docs.",
    rationale: "Both surfaces are keyboard-driven tools.",
    scope: "All interactive elements",
    verification: "deterministic",
    ruleIds: ["splicedock.focus-ring"],
    decisionIds: [],
  },
];

const rules: NonNullable<DefineFoundationsInput["rules"]> = [
  {
    id: "splicedock.no-radius",
    description: "No element has a border radius; use radius.none.",
    severity: "error",
    scope: "All surfaces",
    parameters: { radius: "radius.none" },
    requiredCapabilities: [],
    principleId: "splicedock.hard-edges",
    remediation: "Remove the border radius.",
  },
  {
    id: "splicedock.hard-shadow-only",
    description: "Shadows are hard offsets with no blur: elevation.hard.* tokens only.",
    severity: "error",
    scope: "All surfaces",
    parameters: { maxBlur: 0 },
    requiredCapabilities: [],
    principleId: "splicedock.hard-edges",
    remediation: "Replace the soft shadow with elevation.hard.dark or elevation.hard.light.",
  },
  {
    id: "splicedock.accent-text-is-ink",
    description: "Text and icons on a color.accent.fill background use color.accent.ink.",
    severity: "error",
    scope: "Any element with an accent fill",
    parameters: { foreground: "color.accent.ink", background: "color.accent.fill" },
    requiredCapabilities: [],
    principleId: "splicedock.one-accent",
    remediation: "Set the foreground to color.accent.ink.",
  },
  {
    id: "splicedock.status-has-label",
    description: "A status colour is always shown with a text label.",
    severity: "error",
    scope: "Tags, KPI cards, tables",
    parameters: { requires: ["label"] },
    requiredCapabilities: [],
    principleId: "splicedock.status-needs-text",
    remediation: "Add the text label next to the colour.",
  },
  {
    id: "splicedock.focus-ring",
    description:
      "Interactive elements show a solid focus outline: color.focus.ring.dark (2px, offset 2px) on admin, color.focus.ring.light (3px, offset 4px) on docs.",
    severity: "error",
    scope: "All interactive elements",
    parameters: { adminWidthPx: 2, adminOffsetPx: 2, docsWidthPx: 3, docsOffsetPx: 4 },
    requiredCapabilities: [],
    principleId: "splicedock.focus-visible",
    remediation: "Add a focus-visible outline using the focus ring token for the surface.",
  },
  {
    id: "splicedock.reduced-motion",
    description: "Every animation is disabled or reduced under prefers-reduced-motion.",
    severity: "warning",
    scope: "Cards, flows, progress, live markers",
    parameters: { media: "prefers-reduced-motion" },
    requiredCapabilities: [],
    principleId: "splicedock.hard-edges",
    remediation: "Wrap the animation in a no-preference media query.",
  },
];

const decisions: NonNullable<DefineFoundationsInput["decisions"]> = [
  {
    id: "splicedock.one-system",
    title: "Admin and docs are one design system in two modes",
    status: "proposed",
    date: "2026-12-07",
    authors: ["Design system migration"],
    context:
      "Splicedock has an admin UI (dark, authored in oklch, from a Lovable export) and a docs site (light, authored in hex). They already share fonts, square geometry, mono labels and an acid-green accent, but defined the values twice.",
    decision:
      "Treat them as one project. Admin is the dark mode and docs the light mode of one token set. The accent is unified to the authored docs hex #C9D99A (admin oklch(0.86 0.08 118) ≈ #CCD99D). A colour that exists in only one surface is defined in that mode only.",
    rationale:
      "One set of tokens removes the duplication; not inventing values for the missing mode keeps the source of truth honest (no light success/warning/info, no dark inverse surface).",
    alternatives: [
      {
        title: "Two projects",
        outcome:
          "Rejected: the surfaces share almost every non-colour value and the accent, so tokens would be duplicated.",
      },
    ],
    consequences: [
      "Light and dark values are sibling tokens (.light / .dark).",
      "Some tokens exist in one mode only until the other surface needs them.",
      "The accent shifts by under 2% lightness in the admin.",
    ],
    principleIds: ["splicedock.hard-edges", "splicedock.one-accent"],
  },
];

export const SPLICEDOCK_FOUNDATIONS: DefineFoundationsInput = {
  brand,
  tokens: [...SPLICEDOCK_TOKENS],
  principles,
  rules,
  decisions,
};
