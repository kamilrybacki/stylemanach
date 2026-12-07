import type { DefineFoundationsInput } from "@/domain/foundation-input";
import { HOLM_TOKENS } from "./tokens";

/**
 * Holm's brand, principles, rules and decision, from design/brand/BRAND.md, design/AGENTS.md and
 * ADR-038 on origin/main. Everything that is not a token family (the gold sheen gradient, the page
 * wall glow, glass blur, motion, breakpoints, fluid type) is written down in the brand record so it
 * is not lost, even though it cannot be a token.
 */

const brand: NonNullable<DefineFoundationsInput["brand"]> = {
  name: "Holm",
  statement:
    "Ink on paper, one gold signal. Holm reads industrial data and answers calmly; it never decides, judges or guarantees.",
  direction:
    "Flat, quiet and technical. Surfaces are neutral paper or ink, text is Space Grotesk in sentence case, and ids, codes and dates are Space Mono. Gold is the only signal colour and means 'chosen by you'. Cards, popovers, dialogs, the header and the sidebar are glass with a bright 1px rim and an inner top highlight; where blur is off or unsupported they are opaque. The product runs offline: no CDN, external fonts, analytics or remote images.",
  tone: [
    "calm",
    "direct",
    "technical",
    "sentence case",
    "no AI magic",
    "no emoji",
    "Holm never decides",
  ],
  logos: [
    {
      id: "lockup",
      label: "Lockup (symbol and wordmark)",
      usage:
        "Files in design/brand/logo/ (light and dark). Never re-typeset, stretched or recoloured. Clear space 24 units, minimum 20px tall.",
    },
    {
      id: "symbol",
      label: "Symbol (gold square)",
      usage:
        "Minimum 24px. Below that use the favicon. The square stays square: it never takes a radius.",
    },
    {
      id: "favicon",
      label: "Favicon and icon",
      usage:
        "Smallest sizes only (holm-favicon, holm-favicon-dark, holm-icon). Taken from the files, never redrawn.",
    },
  ],
  motifs: [
    {
      id: "wall",
      label: "Page wall",
      description:
        "A radial gold glow behind the page (--wall, one light and one dark version). It is a gradient, so it cannot be a token; it is used only on the page background.",
    },
    {
      id: "sheen",
      label: "Gold sheen",
      description:
        "The primary action fills with --accent-sheen, linear-gradient(180deg, #D4B66A, #C6A553), with ink text, a thin ink rim and a soft gold lift. One gold action per view.",
    },
    {
      id: "glass",
      label: "Glass",
      description:
        "Glass uses a backdrop filter of blur(24px) saturate(1.4) over color.surface.glass, a bright 1px rim (color.border.card-edge) and an inner top highlight. Under .no-blur or without support it falls back to color.surface.raised.",
    },
  ],
  iconography: {
    summary:
      "Plain, functional icons that always accompany a status label. No sparkles, brains, mascots or emoji.",
    rules: [
      "A status is shown with colour, a text label and an icon together; colour is never the only signal.",
      "Icons are never decoration.",
      "The mascot file in design/brand is not part of the UI.",
    ],
  },
  layout: [
    {
      title: "Breakpoints",
      description:
        "Layout steps at 768px, 1024px, 1280px and 1920px. Gutter, card padding, gaps, header height and sidebar width all grow at these steps (see the spacing.* tokens).",
    },
    {
      title: "Fluid type",
      description:
        "Larger text sizes are fluid: --t-h1 clamp(30px, 24px + 1.6vw, 40px); --t-sm clamp(14px, 13.6px + .12vw, 15px); --t-md clamp(16px, 15.4px + .2vw, 17px); --t-lg clamp(18px, 16.8px + .4vw, 20px); --t-xl clamp(20px, 18px + .9vw, 24px); --t-2xl clamp(24px, 21px + 1.2vw, 32px). Tokens store the minimum size.",
    },
    {
      title: "Reading measure",
      description: "Running text is capped at 68ch (72ch from 1920px).",
    },
  ],
  geometry: [
    {
      title: "Radii",
      description:
        "Controls 12px, cards 20px, dialogs and drawers 24px, tags 8px, the primary action and selections are pills (999px). The logo square has no radius.",
    },
    {
      title: "Flat surfaces",
      description:
        "Depth comes from glass and a single soft shadow per surface (elevation.card, elevation.pop); there are no stacked decorative shadows.",
    },
    {
      title: "Touch targets",
      description:
        "Controls are 44px tall by default (WCAG 2.2 AA target size), 40px for a fine pointer from 768px, 48px from 1920px.",
    },
  ],
};

const principles: NonNullable<DefineFoundationsInput["principles"]> = [
  {
    id: "holm.one-signal",
    title: "Ink on paper, one gold signal",
    description:
      "Surfaces and text are neutral ink and paper. Gold is the only signal colour: a fill for the primary action, the selection and the logo square, with ink text on it. A view has at most one gold primary action.",
    rationale:
      "Gold means 'chosen by you'. If it also meant a warning or decoration it would stop meaning that.",
    scope: "All Holm interfaces",
    verification: "human-review",
    ruleIds: ["holm.gold-text-is-ink", "holm.one-gold-action"],
    decisionIds: [],
  },
  {
    id: "holm.status-is-state",
    title: "Status colour is for state, never decoration",
    description:
      "Success, warning, danger, budget and info colours mark state only. Each is always paired with a text label and an icon. Warning is indigo, not yellow, so it never reads as gold.",
    rationale:
      "State must survive colour blindness and grayscale printing, and must not be confused with the gold signal.",
    scope: "All Holm interfaces",
    verification: "human-review",
    ruleIds: ["holm.status-has-label", "holm.warning-is-indigo"],
    decisionIds: [],
  },
  {
    id: "holm.type-roles",
    title: "Space Grotesk for text, Space Mono for ids",
    description:
      "Text is Space Grotesk in sentence case. Ids, codes, dates and small labels are Space Mono; uppercase only through CSS, never typed.",
    rationale:
      "Two faces with fixed roles keep the interface quiet and machine values recognisable.",
    scope: "All Holm interfaces",
    verification: "deterministic",
    ruleIds: ["holm.fonts-offline"],
    decisionIds: [],
  },
  {
    id: "holm.voice",
    title: "Calm, direct, technical; Holm never decides",
    description:
      "Copy is calm, direct and technical. Holm never decides, judges or guarantees. There is no 'AI magic' and no sparkles, brains, mascots or emoji. Outcomes read 'Answer ready', 'Needs a person' and \"Can't answer this one\".",
    rationale:
      "The product informs people who make safety-relevant decisions; it must not sound as if it makes them.",
    scope: "All Holm copy",
    verification: "human-review",
    ruleIds: ["holm.outcome-labels"],
    decisionIds: ["holm.adr-038"],
  },
  {
    id: "holm.no-data-is-not-normal",
    title: "'No data' is not 'in norm'",
    description:
      "A lost link, stale data, loading and an empty stream are distinct states with their own tag and wording. None of them is shown as normal. A data-link problem is not a process problem.",
    rationale: "Unknown is not a pass: reporting 'no data' as 'in norm' would invent assurance.",
    scope: "Panel and every view that shows stream state",
    verification: "human-review",
    ruleIds: ["holm.states-are-distinct"],
    decisionIds: [],
  },
  {
    id: "holm.offline-accessible",
    title: "Offline only, WCAG 2.2 AA",
    description:
      "The interface works offline: no CDN, external fonts, analytics or remote images. It meets WCAG 2.2 AA, including focus visibility and target size.",
    rationale:
      "Holm runs on industrial sites that may have no outside network, and is used by everyone on the floor.",
    scope: "All Holm interfaces",
    verification: "deterministic",
    ruleIds: ["holm.no-remote-assets", "holm.focus-visible"],
    decisionIds: [],
  },
];

const rules: NonNullable<DefineFoundationsInput["rules"]> = [
  {
    id: "holm.gold-text-is-ink",
    description:
      "Text and icons on a gold fill use color.accent.ink (#0D0D0D), never white or gold.",
    severity: "error",
    scope: "Any element with a color.accent.fill background",
    parameters: { foreground: "color.accent.ink", background: "color.accent.fill" },
    requiredCapabilities: [],
    principleId: "holm.one-signal",
    remediation: "Set the foreground to color.accent.ink.",
  },
  {
    id: "holm.one-gold-action",
    description: "A view has at most one gold primary action.",
    severity: "warning",
    scope: "Views",
    parameters: { maxPerView: 1 },
    requiredCapabilities: [],
    principleId: "holm.one-signal",
    remediation: "Keep one primary action; make the others secondary.",
  },
  {
    id: "holm.status-has-label",
    description: "A status colour is always shown with a text label and an icon.",
    severity: "error",
    scope: "Tags, banners, state panels",
    parameters: { requires: ["label", "icon"] },
    requiredCapabilities: [],
    principleId: "holm.status-is-state",
    remediation: "Add the text label and icon next to the colour.",
  },
  {
    id: "holm.warning-is-indigo",
    description:
      "Warning uses the indigo color.status.warning.* tokens; yellow or gold are not warning colours.",
    severity: "error",
    scope: "All warning states",
    parameters: { tokens: ["color.status.warning.text.light", "color.status.warning.text.dark"] },
    requiredCapabilities: [],
    principleId: "holm.status-is-state",
    remediation: "Use the color.status.warning.* tokens.",
  },
  {
    id: "holm.fonts-offline",
    description:
      "Only Space Grotesk and Space Mono (both SIL OFL) are used, loaded from local files.",
    severity: "error",
    scope: "All text",
    parameters: { families: ["Space Grotesk", "Space Mono"] },
    requiredCapabilities: [],
    principleId: "holm.type-roles",
    remediation: "Replace other faces with the typography.* tokens.",
  },
  {
    id: "holm.outcome-labels",
    description:
      "Outcomes are labelled exactly 'Answer ready', 'Needs a person' or \"Can't answer this one\".",
    severity: "warning",
    scope: "Answer cards",
    parameters: { labels: ["Answer ready", "Needs a person", "Can't answer this one"] },
    requiredCapabilities: [],
    principleId: "holm.voice",
    remediation: "Use one of the three outcome labels.",
  },
  {
    id: "holm.states-are-distinct",
    description:
      "Learning, link lost, stale, loading, empty (no streams), empty (no events) and read-only are separate states with their own wording; 'no data' is never shown as 'in norm'.",
    severity: "error",
    scope: "Panel state component",
    parameters: {
      states: [
        "Learning",
        "Link lost",
        "Stale",
        "Loading",
        "Empty streams",
        "Empty events",
        "Read only",
      ],
    },
    requiredCapabilities: [],
    principleId: "holm.no-data-is-not-normal",
    remediation: "Give the missing state its own tag and text.",
  },
  {
    id: "holm.no-remote-assets",
    description: "No CDN, remote font, analytics script or remote image is referenced.",
    severity: "error",
    scope: "All shipped UI",
    parameters: { forbidden: ["cdn", "remote-font", "analytics", "remote-image"] },
    requiredCapabilities: ["static-analysis"],
    principleId: "holm.offline-accessible",
    remediation: "Bundle the asset locally.",
  },
  {
    id: "holm.focus-visible",
    description: "Every interactive element shows a visible focus ring using color.focus.ring.",
    severity: "error",
    scope: "Interactive elements",
    parameters: { token: "color.focus.ring" },
    requiredCapabilities: [],
    principleId: "holm.offline-accessible",
    remediation: "Restore the focus outline.",
  },
];

const decisions: NonNullable<DefineFoundationsInput["decisions"]> = [
  {
    id: "holm.adr-038",
    title: "Product name Holm",
    status: "accepted",
    date: "2026-10-17",
    authors: ["Kamil Rybacki"],
    context:
      "The product had a provisional internal name (Inkluz). Public marketing, launch and trademark filing still require clearance of the name by qualified counsel.",
    decision:
      "The product is Holm, by Holmline. New text, docs and UI say Holm. 'Inkluz' stays only in historical records and frozen wire ids.",
    rationale:
      "One name everywhere; a hard cut with no alias layer, since there are no users to migrate.",
    alternatives: [
      { title: "Keep Inkluz", outcome: "Rejected: provisional internal name." },
      {
        title: "Alias layer for one release",
        outcome: "Rejected: a second naming surface with no users to migrate.",
      },
    ],
    consequences: [
      "New copy never uses 'Inkluz'.",
      "No public launch until the name is cleared.",
      "Design tokens change only through a separate task with maintainer review.",
    ],
    principleIds: ["holm.voice"],
  },
];

export const HOLM_FOUNDATIONS: DefineFoundationsInput = {
  brand,
  tokens: [...HOLM_TOKENS],
  principles,
  rules,
  decisions,
};
