import type { ProposeComponentInput } from "@/domain/foundation-input";
import { component, prop, state } from "../component-helpers";

/**
 * Splicedock components, read from the admin primitives (ui.ts) and the docs stylesheet on
 * origin/main (v5.0.0). Each is a proposal for a human to approve; none is an approved contract.
 * Token ids refer only to the Splicedock token set.
 */

const ADMIN_FRAME = [
  "color.surface.raised.dark",
  "color.border.strong.dark",
  "radius.none",
  "radius.cut",
  "elevation.hard.dark",
];
const DOCS_FRAME = [
  "color.surface.raised.light",
  "color.border.strong.light",
  "radius.none",
  "radius.cut",
  "border.strong",
  "elevation.hard.light",
];

export const SPLICEDOCK_COMPONENTS: readonly ProposeComponentInput[] = [
  component({
    name: "Panel",
    category: "Admin surface",
    summary:
      "The admin content container: a clipped-corner card with a header strip and a padded body.",
    motivation:
      "Every admin page is built from panels; the header strip, the primary-colour corner triangle and the 14px body are repeated in the source primitive and should be one contract.",
    variants: [
      {
        name: "With link",
        description: "A mono uppercase primary-colour link on the right of the header.",
      },
    ],
    states: [
      state("Default", "Header strip on the overlay fill, body on the raised fill.", true),
      state("Empty", "The body shows a muted one-line message, never a blank panel."),
    ],
    props: [
      prop("title", "string", "Header text, mono 12px uppercase with wide tracking, muted.", true),
      prop("link", "{ label: string; href: string }", "Optional header link."),
    ],
    tokenIds: [
      ...ADMIN_FRAME,
      "color.surface.overlay.dark",
      "color.text.muted.dark",
      "color.accent.fill",
      "spacing.panel-pad",
      "typography.label",
    ],
    behaviour: [
      "The header has a bottom rule in color.border.strong.dark.",
      "A 12px triangle in the accent colour marks the top-right corner.",
    ],
  }),
  component({
    name: "Tag",
    category: "Admin status",
    summary: "Inline status label: bordered, mono 11px uppercase, coloured by tone.",
    motivation:
      "Status is shown as a tag with text; the tone map (allow, deny, pending, expired…) is repeated in the source and must stay a single contract.",
    variants: [
      { name: "Success", description: "allow, approved, consumed, healthy." },
      { name: "Danger", description: "deny, rejected, failed, down." },
      { name: "Warning", description: "approval, pending, reserved, degraded." },
      { name: "Faint", description: "expired." },
      { name: "Neutral", description: "Everything else." },
    ],
    states: [state("Default", "Border and text in the tone colour at 60% border strength.", true)],
    props: [
      prop("label", "string", "The status text; a tag is never colour alone.", true),
      prop(
        "tone",
        "'success' | 'danger' | 'warning' | 'faint' | 'neutral'",
        "Colour tone.",
        false,
        "neutral",
      ),
    ],
    tokenIds: [
      "color.status.success.dark",
      "color.status.danger.dark",
      "color.status.warning.dark",
      "color.text.faint.dark",
      "color.text.muted.dark",
      "color.border.strong.dark",
      "radius.none",
      "border.hairline",
      "typography.label",
    ],
    behaviour: ["The label is mandatory so status never relies on colour alone."],
  }),
  component({
    name: "KPI card",
    category: "Admin data",
    summary: "A single metric: a faint label, a large tabular value, an optional hint.",
    motivation: "Dashboards repeat the label, value and hint trio with an accent top rule.",
    variants: [
      { name: "Default", description: "Value in the primary text colour." },
      { name: "Deny", description: "Value in the danger colour." },
      { name: "Warn", description: "Value in the warning colour." },
    ],
    states: [state("Default", "Accent 2px top rule over a raised card.", true)],
    props: [
      prop("label", "string", "Mono 11px uppercase, faint.", true),
      prop("value", "string | number", "Bold 30px, tabular numerals.", true),
      prop("hint", "string", "Optional muted line under the value."),
      prop("tone", "'default' | 'deny' | 'warn'", "Value colour.", false, "default"),
    ],
    tokenIds: [
      ...ADMIN_FRAME,
      "color.accent.fill",
      "color.text.faint.dark",
      "color.text.muted.dark",
      "color.status.danger.dark",
      "color.status.warning.dark",
      "spacing.panel-pad",
      "typography.kpi-value",
      "typography.label",
    ],
    behaviour: ["Numbers use tabular figures so columns of cards align."],
  }),
  component({
    name: "Button",
    category: "Admin action",
    summary: "Admin button: mono uppercase label with four emphasis levels.",
    motivation: "The four button styles and their hover colours are repeated across admin pages.",
    variants: [
      { name: "Primary", description: "Accent fill with ink text; hover at 85% opacity." },
      { name: "Outline", description: "Strong border; hover fills with the overlay colour." },
      { name: "Ghost", description: "No border; muted text that becomes primary on hover." },
      { name: "Danger", description: "Danger border and text; hover tints the background at 10%." },
    ],
    states: [
      state("Default", "Resting.", true),
      state("Hover", "Per-variant hover colour.", true),
      state("Focus", "2px accent outline with a 2px offset.", true),
      state("Disabled", "40% opacity, no pointer events.", true),
    ],
    props: [
      prop("label", "string", "Button text.", true),
      prop("variant", "'primary' | 'outline' | 'ghost' | 'danger'", "Emphasis.", false, "outline"),
      prop("disabled", "boolean", "Disables the button.", false, "false"),
    ],
    tokenIds: [
      "color.accent.fill",
      "color.accent.ink",
      "color.border.strong.dark",
      "color.surface.overlay.dark",
      "color.text.muted.dark",
      "color.text.primary.dark",
      "color.status.danger.dark",
      "color.focus.ring.dark",
      "radius.none",
      "typography.button",
    ],
    behaviour: ["One primary button per view."],
  }),
  component({
    name: "Page head",
    category: "Admin layout",
    summary: "Title, muted sub line and an action area at the top of an admin page.",
    motivation: "Every admin page opens with the same title/sub/action block.",
    variants: [],
    states: [state("Default", "Title left, action right; stacks on narrow screens.", true)],
    props: [
      prop("title", "string", "Bold, 30px (36px from the sm breakpoint), tight tracking.", true),
      prop("sub", "string", "Muted description."),
      prop("action", "node", "Optional button or link group on the right."),
    ],
    tokenIds: [
      "color.text.primary.dark",
      "color.text.muted.dark",
      "typography.heading",
      "typography.admin-body",
    ],
    behaviour: ["The title is the page's only h1."],
  }),
  component({
    name: "Sparkline",
    category: "Admin data",
    summary: "A 64px tall bar strip showing a short series with no axes.",
    motivation: "Trend glimpses are drawn as accent bars; the minimum height rule is easy to lose.",
    variants: [],
    states: [
      state("Default", "Bars in the accent colour at 70% opacity.", true),
      state("Empty", "No bars; the strip shows nothing rather than a flat line."),
    ],
    props: [prop("values", "number[]", "Series, scaled to the strip's height.", true)],
    tokenIds: ["color.chart.series-1.dark", "color.accent.fill", "radius.none"],
    behaviour: [
      "Each bar is at least 4% tall so a zero is still visible.",
      "A text summary must sit next to it.",
    ],
  }),
  component({
    name: "Info hint",
    category: "Admin help",
    summary: "A 16px square help button that opens a small tooltip with an explanation.",
    motivation: "Inline explanations use a tiny square trigger and a popover with a hard shadow.",
    variants: [],
    states: [
      state("Closed", "Square 16px button, faint text and strong border.", true),
      state("Open", "Popover with a hard shadow, at most 22rem wide.", true),
      state("Focus", "2px accent outline.", true),
    ],
    props: [prop("text", "string", "Tooltip content.", true)],
    tokenIds: [
      "color.surface.overlay.dark",
      "color.border.strong.dark",
      "color.text.faint.dark",
      "color.accent.fill",
      "color.focus.ring.dark",
      "radius.none",
      "elevation.hard.dark",
      "typography.label",
    ],
    behaviour: ["Opens on hover and on keyboard focus, closes on Escape."],
  }),
  component({
    name: "Docs card",
    category: "Docs surface",
    summary: "The docs content card: a 2px ink border, a hard shadow and a clipped corner.",
    motivation:
      "Cards, notes and terminals share the border, shadow and cut; the hover lift and inverse variant are repeated.",
    variants: [
      { name: "Default", description: "Surface background, hover #E5E5E5." },
      { name: "Inverse", description: "Ink background with white text; hover #202020." },
    ],
    states: [
      state("Default", "Resting with a 4px hard shadow.", true),
      state("Hover", "Moves (-2px, -2px) and the shadow grows to 6px; off under reduced motion."),
      state("Focus", "3px ink outline with a 4px offset.", true),
    ],
    props: [
      prop("label", "string", "Mono 12px uppercase, muted."),
      prop("title", "string", "Heading, 28px bold.", true),
      prop("body", "string", "Mono 15px text."),
      prop("inverse", "boolean", "Inverse variant.", false, "false"),
    ],
    tokenIds: [
      ...DOCS_FRAME,
      "color.surface.hover.light",
      "color.surface.inverse.light",
      "color.text.primary.light",
      "color.text.muted.light",
      "color.focus.ring.light",
      "elevation.hard-lift.light",
      "spacing.card-pad",
      "spacing.grid-gap",
    ],
    behaviour: ["Motion is disabled under prefers-reduced-motion."],
  }),
  component({
    name: "Docs note",
    category: "Docs surface",
    summary: "A callout with a bold mono lead-in underlined by a 4px accent rule.",
    motivation: "Warnings and tips in docs use the card frame with an accent-underlined lead.",
    variants: [],
    states: [state("Default", "Card frame, padding 22px 25px.", true)],
    props: [
      prop("lead", "string", "Bold mono 16px, underlined with a 4px accent rule.", true),
      prop("body", "string", "Note text.", true),
    ],
    tokenIds: [
      ...DOCS_FRAME,
      "color.accent.fill",
      "color.text.primary.light",
      "typography.docs-body",
    ],
    behaviour: [],
  }),
  component({
    name: "Terminal",
    category: "Docs code",
    summary: "A code sample with an ink caption bar and a copy button.",
    motivation:
      "Code blocks in docs have a caption, a mono body and a copy control with their own hover colour.",
    variants: [],
    states: [
      state("Default", "Ink caption with white text; code on the surface colour.", true),
      state("Copied", "The copy button confirms in text; it is not colour alone."),
      state("Hover", "The copy button fills with the accent."),
    ],
    props: [
      prop("caption", "string", "Mono 12px bold caption.", true),
      prop("code", "string", "Preformatted body, mono 13px.", true),
    ],
    tokenIds: [
      ...DOCS_FRAME,
      "color.surface.inverse.light",
      "color.text.primary.light",
      "color.accent.fill",
      "typography.code",
    ],
    behaviour: ["The copy button is keyboard reachable."],
  }),
  component({
    name: "Driver tabs",
    category: "Docs navigation",
    summary:
      "A row of square tabs on a 2px ink rule; the selected tab is inverted with an accent shadow.",
    motivation:
      "Docs switch between drivers or variants with a tab row that has its own selected style.",
    variants: [],
    states: [
      state("Default", "1px ink border, mono 13px bold.", true),
      state("Hover", "Accent background."),
      state("Selected", "Ink background, surface text and a 3px accent offset shadow.", true),
      state("Focus", "3px ink outline with a 4px offset.", true),
    ],
    props: [
      prop("tabs", "{ id: string; label: string }[]", "Tab definitions.", true),
      prop("selected", "string", "Id of the selected tab.", true),
    ],
    tokenIds: [
      "color.surface.raised.light",
      "color.surface.inverse.light",
      "color.border.strong.light",
      "color.accent.fill",
      "color.focus.ring.light",
      "radius.none",
      "elevation.accent-offset.light",
      "typography.tab",
    ],
    behaviour: ["Uses aria-selected; arrow keys move between tabs."],
  }),
  component({
    name: "Lifecycle diagram",
    category: "Docs diagram",
    summary: "Lanes of numbered steps joined by arrows, with highlighted and end-state variants.",
    motivation:
      "The lifecycle page draws lanes (2px ink border) of steps; counters, arrows and the highlight are source details to keep as one contract. Counters and arrows are not tokens.",
    variants: [
      { name: "Lane", description: "Surface background with a hard shadow." },
      { name: "Ends", description: "Ink background with accent-coloured items." },
    ],
    states: [
      state("Default", "Steps on the canvas colour with an ink numbered badge.", true),
      state("Hit", "A step on the accent background."),
    ],
    props: [
      prop(
        "lanes",
        "{ title: string; steps: { title: string; note?: string }[] }[]",
        "Lane data.",
        true,
      ),
    ],
    tokenIds: [
      "color.surface.raised.light",
      "color.surface.inverse.light",
      "color.surface.canvas.light",
      "color.border.strong.light",
      "color.accent.fill",
      "elevation.hard.light",
      "typography.label",
      "typography.code",
    ],
    behaviour: ["Steps wrap on narrow screens; arrows between steps are decorative."],
  }),
  component({
    name: "Docs sidebar",
    category: "Docs navigation",
    summary:
      "A sticky 280px navigation column; the current page is inverted with an accent shadow.",
    motivation: "Docs navigation has a sticky column, an aria-current style and a muted note.",
    variants: [],
    states: [
      state("Default", "Mono 13px links with 11px 10px padding.", true),
      state(
        "Current",
        "Ink background, white text, a 3px accent shadow and an accent number.",
        true,
      ),
      state("Hover", "Accent background."),
    ],
    props: [
      prop("items", "{ id: string; label: string; href: string }[]", "Navigation entries.", true),
      prop("current", "string", "Id of the current page.", true),
    ],
    tokenIds: [
      "color.surface.inverse.light",
      "color.border.default.light",
      "color.text.muted.light",
      "color.accent.fill",
      "elevation.accent-offset.light",
      "spacing.docs-sidebar-width",
      "typography.tab",
    ],
    behaviour: ["Collapses to a menu on mobile (not captured as tokens)."],
  }),
];
