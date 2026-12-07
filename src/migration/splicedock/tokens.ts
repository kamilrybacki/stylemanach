import type { TokenInput } from "@/domain/foundation-input";
import { colour, css, modeColour, typography } from "../token-helpers";

/**
 * Splicedock's design tokens, unified from two surfaces on origin/main (v5.0.0):
 *  - the admin UI (dark, src/services/admin/adapters/fastify/web/admin.input.css), whose colours are
 *    authored in oklch; each is converted to hex (none is gamut-clipped) and the original oklch stays
 *    in the description;
 *  - the docs site (light, docs/web/style.css), authored in hex.
 * Admin is the `.dark` mode and docs the `.light` mode. Where only one surface has a colour the token
 * exists in that mode only: no value is invented for the other one. The two accent greens
 * (admin oklch(0.86 0.08 118) ≈ #CCD99D, docs #C9D99A) are unified to the authored docs hex.
 */

const SANS = "'Space Grotesk', sans-serif";
const MONO = "'Space Mono', monospace";

const surfaces: TokenInput[] = [
  ...modeColour(
    "color.surface.canvas",
    {
      light: "#F2F2F2",
      dark: "#0C0C0C",
      lightNote: "Docs --canvas #F2F2F2.",
      darkNote: "Admin --background oklch(0.155 0 0).",
    },
    "Page background.",
  ),
  ...modeColour(
    "color.surface.raised",
    {
      light: "#FFFFFF",
      dark: "#171717",
      lightNote: "Docs --surface #FFF.",
      darkNote: "Admin --card and --sidebar oklch(0.205 0 0).",
    },
    "Card, panel and input surface.",
  ),
  colour(
    "color.surface.overlay.dark",
    "#1F1F1F",
    "Panel header, popover, secondary button hover and muted fill. Dark mode only. Admin --popover, --secondary and --muted oklch(0.24 0 0).",
  ),
  colour(
    "color.surface.hover.light",
    "#E5E5E5",
    "Card hover and the code chip background (#E4E4E4 in the source, merged here). Light mode only. Docs .card:hover #e5e5e5.",
  ),
  colour(
    "color.surface.inverse.light",
    "#0D0D0D",
    "Inverse card, table header, active nav item and terminal caption: ink fill with white text. Light mode only. Docs --ink #0D0D0D.",
  ),
];

const text: TokenInput[] = [
  ...modeColour(
    "color.text.primary",
    {
      light: "#0D0D0D",
      dark: "#F2F2F2",
      lightNote: "Docs --ink #0D0D0D.",
      darkNote: "Admin --foreground oklch(0.96 0 0).",
    },
    "Body text.",
  ),
  ...modeColour(
    "color.text.muted",
    {
      light: "#595959",
      dark: "#B7B8B0",
      lightNote: "Docs --muted #595959.",
      darkNote: "Admin --muted-foreground oklch(0.78 0.012 110).",
    },
    "Secondary text, labels and descriptions.",
  ),
  colour(
    "color.text.faint.dark",
    "#9C9C92",
    "Placeholders, KPI labels and expired tags. Dark mode only. Admin --faint oklch(0.69 0.015 110).",
  ),
];

const borders: TokenInput[] = [
  ...modeColour(
    "color.border.default",
    {
      light: "#B3B3B3",
      dark: "#383833",
      lightNote: "Docs --hairline #B3B3B3.",
      darkNote: "Admin --border, --input and --sidebar-border oklch(0.34 0.01 110).",
    },
    "Hairline rule and table cell border.",
  ),
  ...modeColour(
    "color.border.strong",
    {
      light: "#0D0D0D",
      dark: "#646457",
      lightNote: "Docs 2px ink borders (--ink #0D0D0D).",
      darkNote: "Admin --border-strong oklch(0.5 0.02 110).",
    },
    "Panel, card and control outline.",
  ),
];

const accent: TokenInput[] = [
  colour(
    "color.accent.fill",
    "#C9D99A",
    "The one accent, an acid green, the same in both modes. Used for the active marker, selection, primary action and chart series. Unified from docs --acid #c9d99a (authored) and admin --primary oklch(0.86 0.08 118) ≈ #CCD99D; the docs hex wins because it is the authored value.",
  ),
  colour(
    "color.accent.ink",
    "#0D0D0D",
    "Text and icons on the accent fill. Docs --ink #0D0D0D; admin --primary-foreground oklch(0.155 0 0) ≈ #0C0C0C.",
  ),
  colour(
    "color.accent.soft.dark",
    "#272E1B",
    "Subtle accent tint for selected rows and the sidebar hover. Dark mode only. Admin --accent and --sidebar-accent oklch(0.29 0.035 125).",
  ),
  colour(
    "color.focus.ring.dark",
    "#C9D99A",
    "Admin focus outline, 2px with a 2px offset. Dark mode only. Admin --ring oklch(0.86 0.08 118) ≈ #CCD99D, unified with the accent.",
  ),
  colour(
    "color.focus.ring.light",
    "#0D0D0D",
    "Docs focus outline, 3px solid ink with a 4px offset. Light mode only. Docs a:focus-visible outline.",
  ),
];

const status: TokenInput[] = [
  colour(
    "color.status.danger.dark",
    "#F96F70",
    "Deny, rejected, failed and down. Admin --destructive oklch(0.71 0.17 22).",
  ),
  colour("color.status.danger.light", "#B3261E", "Deny. Docs --deny #B3261E."),
  colour(
    "color.status.danger.on.dark",
    "#0C0C0C",
    "Text on a danger fill. Admin --destructive-foreground oklch(0.155 0 0).",
  ),
  colour(
    "color.status.success.dark",
    "#68C36D",
    "Allow, approved, consumed and healthy. Admin --success oklch(0.74 0.15 145).",
  ),
  colour(
    "color.status.warning.dark",
    "#F4CE23",
    "Approval, pending, reserved and degraded. Admin --warning oklch(0.86 0.17 95).",
  ),
  colour("color.status.info.dark", "#A98CF4", "Informational. Admin --info oklch(0.71 0.15 295)."),
];

const chart: TokenInput[] = [
  colour(
    "color.chart.series-1.dark",
    "#C9D99A",
    "First chart series: the accent. Admin --chart-1 oklch(0.86 0.08 118) ≈ #CCD99D.",
  ),
  colour(
    "color.chart.series-2.dark",
    "#F96F70",
    "Second chart series. Admin --chart-2 oklch(0.71 0.17 22).",
  ),
  colour(
    "color.chart.series-3.dark",
    "#68C36D",
    "Third chart series. Admin --chart-3 oklch(0.74 0.15 145).",
  ),
  colour(
    "color.chart.series-4.dark",
    "#F4CE23",
    "Fourth chart series. Admin --chart-4 oklch(0.86 0.17 95).",
  ),
  colour(
    "color.chart.series-5.dark",
    "#A98CF4",
    "Fifth chart series. Admin --chart-5 oklch(0.71 0.15 295).",
  ),
];

const shape: TokenInput[] = [
  css(
    "radius",
    "radius.none",
    "0",
    "Everything is square. Admin --radius 0rem; docs border-radius 0 on controls.",
  ),
  css(
    "radius",
    "radius.cut",
    "12px",
    "The clipped top-left corner of cards, notes, terminals and the panel's top-right triangle: 12px. Admin .sd-cut and docs --cut.",
  ),
  css("border", "border.hairline", "1px solid", "Hairline: table cell, tag, control and nav item."),
  css(
    "border",
    "border.strong",
    "2px solid",
    "Docs card, note, terminal, header and lane outline; the admin KPI top rule uses the accent at 2px.",
  ),
  css(
    "elevation",
    "elevation.hard.dark",
    "3px 3px 0 0 #000000",
    "Hard offset shadow, no blur. Admin --shadow-hard oklch(0 0 0).",
  ),
  css(
    "elevation",
    "elevation.hard.light",
    "4px 4px 0 #0D0D0D",
    "Hard offset shadow, no blur. Docs --shadow 4px 4px 0 var(--ink).",
  ),
  css(
    "elevation",
    "elevation.hard-lift.light",
    "6px 6px 0 #0D0D0D",
    "Card hover: the card moves by (-2px, -2px) and the shadow grows to 6px. Docs .card:hover. Disabled under reduced motion.",
  ),
  css(
    "elevation",
    "elevation.accent-offset.light",
    "3px 3px 0 #C9D99A",
    "Accent shadow under the selected tab and the active nav item. Docs .driver-tabs button[aria-selected].",
  ),
  css(
    "spacing",
    "spacing.card-pad",
    "24px",
    "Docs card padding. The admin panel body uses 14px (p-3.5).",
  ),
  css("spacing", "spacing.panel-pad", "14px", "Admin panel and KPI padding (Tailwind p-3.5)."),
  css("spacing", "spacing.grid-gap", "24px", "Docs feature grid gap."),
  css("spacing", "spacing.docs-sidebar-width", "280px", "Docs sticky sidebar width."),
  css("spacing", "spacing.docs-main-width", "1000px", "Docs main column maximum width."),
];

const type: TokenInput[] = [
  typography(
    "typography.admin-body",
    { fontFamily: SANS, fontSize: "14px", fontWeight: 400, lineHeight: "1.5" },
    "Admin body text.",
  ),
  typography(
    "typography.docs-body",
    { fontFamily: SANS, fontSize: "18px", fontWeight: 500, lineHeight: "1.7" },
    "Docs body text.",
  ),
  typography(
    "typography.display",
    {
      fontFamily: SANS,
      fontSize: "34px",
      fontWeight: 700,
      lineHeight: "1.08",
      letterSpacing: "-1.5px",
    },
    "Docs page title. Source fluid size clamp(34px, 3.5vw, 56px); stored at the 34px floor.",
  ),
  typography(
    "typography.heading",
    {
      fontFamily: SANS,
      fontSize: "30px",
      fontWeight: 700,
      lineHeight: "1.2",
      letterSpacing: "-0.4px",
    },
    "Docs section heading, and the admin page head (30px, 36px from the sm breakpoint).",
  ),
  typography(
    "typography.lead",
    { fontFamily: SANS, fontSize: "24px", fontWeight: 500, lineHeight: "1.5" },
    "Docs lead paragraph.",
  ),
  typography(
    "typography.kpi-value",
    { fontFamily: SANS, fontSize: "30px", fontWeight: 700, lineHeight: "36px" },
    "Admin KPI value, tabular numerals.",
  ),
  typography(
    "typography.label",
    {
      fontFamily: MONO,
      fontSize: "11px",
      fontWeight: 400,
      lineHeight: "1.3",
      letterSpacing: "0.14em",
    },
    "Uppercase mono label: tag, KPI label, panel link, site label. Admin uses 0.05em tracking for tags.",
  ),
  typography(
    "typography.button",
    {
      fontFamily: MONO,
      fontSize: "12px",
      fontWeight: 400,
      lineHeight: "16px",
      letterSpacing: "0.025em",
    },
    "Admin button: uppercase mono.",
  ),
  typography(
    "typography.tab",
    { fontFamily: MONO, fontSize: "13px", fontWeight: 700, lineHeight: "1.5" },
    "Docs driver tab and nav link.",
  ),
  typography(
    "typography.code",
    { fontFamily: MONO, fontSize: "13px", fontWeight: 400, lineHeight: "1.7" },
    "Terminal and code text.",
  ),
];

export const SPLICEDOCK_TOKENS: readonly TokenInput[] = [
  ...surfaces,
  ...text,
  ...borders,
  ...accent,
  ...status,
  ...chart,
  ...shape,
  ...type,
];
