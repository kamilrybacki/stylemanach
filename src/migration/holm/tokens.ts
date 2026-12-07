import type { TokenInput } from "@/domain/foundation-input";
import { alphaHex, colour, css, modeColour, typography } from "../token-helpers";

/**
 * Holm's design tokens, from design/design-system/{tokens,theme}.css on origin/main.
 * Source colours are already hex except the rgba() ones, which become 8-digit hex (the alpha is
 * rounded to 1/255); the original rgba() stays in each description. Values that are not a
 * token family here (gradients, blur, the page wall, fluid clamp() sizes) are described in the
 * brand record instead.
 */

const SANS = '"Space Grotesk", ui-sans-serif, system-ui, sans-serif';
const MONO = '"Space Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

/** `#RRGGBB` plus an alpha in 0..1 as an 8-digit hex colour. */
const withAlpha = (hex: string, alpha: number): string => `${hex}${alphaHex(alpha)}`;

const surfaces: TokenInput[] = [
  ...modeColour(
    "color.surface.canvas",
    {
      light: "#F2F2F2",
      dark: "#0F0F0F",
      lightNote: "Source --bg #F2F2F2.",
      darkNote: "Source --bg #0F0F0F.",
    },
    "Page background, behind everything.",
  ),
  ...modeColour(
    "color.surface.raised",
    {
      light: "#FFFFFF",
      dark: "#171717",
      lightNote: "Source --surface #FFFFFF.",
      darkNote: "Source --surface #171717.",
    },
    "Opaque card and panel surface, used where glass blur is off or unsupported.",
  ),
  ...modeColour(
    "color.surface.sunken",
    {
      light: "#EBEBEB",
      dark: "#262626",
      lightNote: "Source --surface-2 #EBEBEB.",
      darkNote: "Source --surface-2 #262626.",
    },
    "Second surface level: the layout 'in norm' state, inputs and wells.",
  ),
  ...modeColour(
    "color.surface.glass",
    {
      light: withAlpha("#FFFFFF", 0.58),
      dark: withAlpha("#FFFFFF", 0.07),
      lightNote: "Source --glass rgba(255,255,255,.58).",
      darkNote: "Source --glass rgba(255,255,255,.07).",
    },
    "Translucent glass for cards, popovers, dialogs, the header and the sidebar. Used with blur(24px) saturate(1.4), a bright 1px rim and an inner top highlight; opaque where blur is off.",
  ),
  ...modeColour(
    "color.surface.glass-subtle",
    {
      light: withAlpha("#FFFFFF", 0.38),
      dark: withAlpha("#FFFFFF", 0.04),
      lightNote: "Source --glass-2 rgba(255,255,255,.38).",
      darkNote: "Source --glass-2 rgba(255,255,255,.04).",
    },
    "Lighter glass for the header over the page wall.",
  ),
  ...modeColour(
    "color.surface.scrim",
    {
      light: withAlpha("#0D0D0D", 0.45),
      dark: withAlpha("#000000", 0.6),
      lightNote: "Source --scrim rgba(13,13,13,.45).",
      darkNote: "Source --scrim rgba(0,0,0,.6).",
    },
    "Backdrop behind dialogs and drawers.",
  ),
];

const text: TokenInput[] = [
  ...modeColour(
    "color.text.primary",
    {
      light: "#0D0D0D",
      dark: "#F2F2F2",
      lightNote: "Source --fg #0D0D0D.",
      darkNote: "Source --fg #F2F2F2.",
    },
    "Body text and headings. Ink on paper.",
  ),
  ...modeColour(
    "color.text.muted",
    {
      light: "#666666",
      dark: "#A6A6A6",
      lightNote: "Source --muted #666666.",
      darkNote: "Source --muted #A6A6A6.",
    },
    "Secondary text, hints and labels.",
  ),
  colour(
    "color.brand.ink",
    "#0D0D0D",
    "Brand ink. Source --brand-ink. The only text colour on gold.",
  ),
];

const accent: TokenInput[] = [
  colour(
    "color.accent.fill",
    "#C6A553",
    "Holm gold, the single signal colour (same in both modes). Source --gold / --accent. It is a fill for the one primary action, the selection and the logo square, and it means 'chosen by you', never a warning.",
  ),
  colour(
    "color.accent.ink",
    "#0D0D0D",
    "Text and icons on a gold fill. Source --accent-ink. Always ink, in both modes.",
  ),
  colour(
    "color.accent.rim",
    withAlpha("#0D0D0D", 0.25),
    "Thin rim on the gold primary action. Source --accent-rim rgba(13,13,13,.25).",
  ),
  ...modeColour(
    "color.accent.soft",
    {
      light: "#F7F2E5",
      dark: "#29241A",
      lightNote: "Source --accent-soft #F7F2E5.",
      darkNote: "Source --accent-soft #29241A.",
    },
    "Soft gold wash behind a selected item.",
  ),
  ...modeColour(
    "color.accent.strong",
    {
      light: "#0D0D0D",
      dark: "#C6A553",
      lightNote: "Source --accent-strong #0D0D0D.",
      darkNote: "Source --accent-strong #C6A553.",
    },
    "Gold as text or line: ink in light mode, gold in dark mode, so it stays legible.",
  ),
  ...modeColour(
    "color.accent.hover-bg",
    {
      light: "#0D0D0D",
      dark: "#F2F2F2",
      lightNote: "Source --accent-hover-bg #0D0D0D.",
      darkNote: "Source --accent-hover-bg #F2F2F2.",
    },
    "Background of the primary action on hover.",
  ),
  ...modeColour(
    "color.accent.hover-fg",
    {
      light: "#C6A553",
      dark: "#0D0D0D",
      lightNote: "Source --accent-hover-fg #C6A553.",
      darkNote: "Source --accent-hover-fg #0D0D0D.",
    },
    "Foreground of the primary action on hover.",
  ),
  ...modeColour(
    "color.focus.ring",
    {
      light: "#0D0D0D",
      dark: "#C6A553",
      lightNote: "Source --focus #0D0D0D.",
      darkNote: "Source --focus #C6A553.",
    },
    "Keyboard focus ring.",
  ),
];

const borders: TokenInput[] = [
  ...modeColour(
    "color.border.default",
    {
      light: withAlpha("#0D0D0D", 0.1),
      dark: withAlpha("#FFFFFF", 0.1),
      lightNote: "Source --border rgba(13,13,13,.10).",
      darkNote: "Source --border rgba(255,255,255,.10).",
    },
    "Hairline border.",
  ),
  ...modeColour(
    "color.border.strong",
    {
      light: withAlpha("#0D0D0D", 0.45),
      dark: withAlpha("#FFFFFF", 0.4),
      lightNote: "Source --border-strong rgba(13,13,13,.45).",
      darkNote: "Source --border-strong rgba(255,255,255,.40).",
    },
    "Border of controls that must be seen (inputs, outlined buttons).",
  ),
  ...modeColour(
    "color.border.rule",
    {
      light: withAlpha("#0D0D0D", 0.45),
      dark: withAlpha("#FFFFFF", 0.4),
      lightNote: "Source --rule rgba(13,13,13,.45).",
      darkNote: "Source --rule rgba(255,255,255,.40).",
    },
    "Divider rule between sections.",
  ),
  ...modeColour(
    "color.border.card-edge",
    {
      light: withAlpha("#FFFFFF", 0.85),
      dark: withAlpha("#FFFFFF", 0.16),
      lightNote: "Source --card-edge rgba(255,255,255,.85).",
      darkNote: "Source --card-edge rgba(255,255,255,.16).",
    },
    "The bright 1px rim of a glass card.",
  ),
];

type StatusPair = readonly [text: string, surface: string];

const status = (
  id: string,
  label: string,
  source: string,
  light: StatusPair,
  dark: StatusPair,
  extra = "",
): TokenInput[] => [
  ...modeColour(
    `color.status.${id}.text`,
    {
      light: light[0],
      dark: dark[0],
      lightNote: `Source --${source} ${light[0]}.`,
      darkNote: `Source --${source} ${dark[0]}.`,
    },
    `${label} text, icon and outline.${extra} Status colour is for state only, always next to a text label and an icon.`,
  ),
  ...modeColour(
    `color.status.${id}.surface`,
    {
      light: light[1],
      dark: dark[1],
      lightNote: `Source --${source}-bg ${light[1]}.`,
      darkNote: `Source --${source}-bg ${dark[1]}.`,
    },
    `${label} background tint.`,
  ),
];

const statuses: TokenInput[] = [
  ...status("success", "Success", "success", ["#17693C", "#E3F2E8"], ["#5AD08F", "#12301F"]),
  ...status(
    "warning",
    "Warning (deviation)",
    "warn",
    ["#3B4CB8", "#E6E9FA"],
    ["#9AA8FF", "#1E2447"],
    " Warning is indigo, not yellow or gold.",
  ),
  ...status(
    "danger",
    "Danger (a person is needed)",
    "danger",
    ["#AE1F34", "#FBE4E7"],
    ["#FF8A97", "#3A171C"],
  ),
  ...status("budget", "Budget", "budget", ["#26606B", "#DFEFF1"], ["#6CC3D1", "#10313A"]),
  ...status("info", "Info", "info", ["#3A5573", "#E4EBF3"], ["#9DB8D9", "#1B2733"]),
  colour("color.status.danger.on", "#FFFFFF", "Text on a full danger fill. Source --on-danger."),
  colour("color.status.warning.on", "#FFFFFF", "Text on a full warning fill. Source --on-warn."),
];

const spacing: TokenInput[] = [
  ["s1", "4px"],
  ["s2", "8px"],
  ["s3", "12px"],
  ["s4", "16px"],
  ["s5", "20px"],
  ["s6", "24px"],
  ["s8", "32px"],
  ["s10", "40px"],
  ["s12", "48px"],
  ["s16", "64px"],
].map(([step, value]) =>
  css("spacing", `spacing.${step}`, value ?? "", `Spacing scale step ${step}. Source --${step}.`),
);

const layout: TokenInput[] = [
  css(
    "spacing",
    "spacing.gutter",
    "16px",
    "Page gutter. 16px on phones, 24px from 768px, 32px from 1024px. Source --gutter.",
  ),
  css(
    "spacing",
    "spacing.card-pad",
    "16px",
    "Card padding. 16px, 20px from 768px, 24px from 1280px. Source --pad-card.",
  ),
  css(
    "spacing",
    "spacing.card-gap",
    "20px",
    "Gap between cards. 20px, 24px from 768px, 32px from 1280px. Source --gap-card.",
  ),
  css(
    "spacing",
    "spacing.section-gap",
    "24px",
    "Gap between sections. 24px, 32px from 768px, 40px from 1280px. Source --gap-section.",
  ),
  css(
    "spacing",
    "spacing.control-height",
    "44px",
    "Control height. 44px by default (touch target), 40px for a fine pointer from 768px, 48px from 1920px. Source --h-ctl.",
  ),
  css("spacing", "spacing.nav-height", "48px", "Navigation item height. Source --h-nav."),
  css(
    "spacing",
    "spacing.header-height",
    "56px",
    "Header height. 56px, 64px from 768px, 72px from 1024px, 80px from 1920px. Source --h-head.",
  ),
  css(
    "spacing",
    "spacing.sidebar-width",
    "256px",
    "Sidebar width. 256px, 264px from 1280px, 288px from 1920px. Source --side-w.",
  ),
  css(
    "spacing",
    "spacing.measure",
    "68ch",
    "Reading measure. 68ch, 72ch from 1920px. Source --measure.",
  ),
];

const radius: TokenInput[] = [
  css("radius", "radius.r1", "12px", "Small radius: inputs and small controls. Source --r1."),
  css("radius", "radius.r2", "20px", "Cards and layout states. Source --r2."),
  css("radius", "radius.r3", "24px", "Large surfaces: dialogs and drawers. Source --r3."),
  css("radius", "radius.tag", "8px", "Tags and chips. Source --r-tag."),
  css(
    "radius",
    "radius.pill",
    "999px",
    "Pill: the primary action and selections. Source --r-pill.",
  ),
  css("radius", "radius.logo", "0", "The logo square stays square; it never takes a radius."),
];

const elevation: TokenInput[] = [
  css(
    "elevation",
    "elevation.card.light",
    "0 1px 1px rgba(13,13,13,.04), 0 10px 30px -10px rgba(13,13,13,.16)",
    "Card shadow, light mode. Source --shadow.",
  ),
  css(
    "elevation",
    "elevation.card.dark",
    "0 10px 30px -10px rgba(0,0,0,.6)",
    "Card shadow, dark mode. Source --shadow.",
  ),
  css(
    "elevation",
    "elevation.pop.light",
    "0 24px 48px -12px rgba(13,13,13,.26)",
    "Popover and dialog shadow, light mode. Source --shadow-pop.",
  ),
  css(
    "elevation",
    "elevation.pop.dark",
    "0 24px 48px -12px rgba(0,0,0,.7)",
    "Popover and dialog shadow, dark mode. Source --shadow-pop.",
  ),
  css(
    "elevation",
    "elevation.accent-lift",
    "0 4px 12px -6px rgba(198,165,83,.45)",
    "Soft gold lift under the primary action. Source --accent-lift.",
  ),
];

const border: TokenInput[] = [
  css(
    "border",
    "border.hairline",
    "1px solid",
    "Standard border width and style. The colour comes from color.border.*.",
  ),
  css(
    "border",
    "border.status-outline",
    "2px solid",
    "Outline of a status state (deviation, human needed). The colour is the state's text colour.",
  ),
];

const type = (
  id: string,
  family: "sans" | "mono",
  weight: number,
  size: number,
  line: string,
  description: string,
): TokenInput =>
  typography(
    `typography.${id}`,
    {
      fontFamily: family === "sans" ? SANS : MONO,
      fontSize: `${size}px`,
      fontWeight: weight,
      lineHeight: line,
    },
    description,
  );

const typeStyles: TokenInput[] = [
  type(
    "h1",
    "sans",
    700,
    30,
    "1.05",
    "Page title. Source fluid size clamp(30px, 24px + 1.6vw, 40px); stored at the 30px floor.",
  ),
  type("h2", "sans", 700, 22, "1.2", "Section heading. Source --t-h2 22px."),
  type("h3", "sans", 700, 16, "1.3", "Card heading."),
  type(
    "brand-name",
    "sans",
    700,
    18,
    "1.2",
    "The product name in running UI. The logo itself is never re-typeset.",
  ),
  type(
    "body",
    "sans",
    400,
    15,
    "1.55",
    "Body text in sentence case. Source --t-body 15px, 16px from 1280px.",
  ),
  type("label", "sans", 600, 15, "1.4", "Form and control labels."),
  type("button", "sans", 600, 14, "1.2", "Button text."),
  type("hint", "sans", 400, 13, "1.55", "Hint text under a field."),
  type("small", "sans", 400, 13, "1.5", "Small supporting text."),
  type(
    "eyebrow",
    "mono",
    400,
    12,
    "1.4",
    "Small label above a heading. Uppercase only via CSS. Source --t-xs 12px, 14px from 1920px.",
  ),
  type("chip", "mono", 400, 12, "1", "Chips."),
  type("term", "mono", 400, 12, "1.6", "Terms, ids and dates inline."),
  type("code", "mono", 400, 13, "1.5", "Code and identifiers."),
  type("stepper", "mono", 400, 12, "1.4", "Step counters."),
  type("tag", "mono", 700, 11, "1", "Status tags. Uppercase only via CSS."),
  type("code-entry", "mono", 700, 24, "1.2", "Large entry of a pairing or confirmation code."),
];

/** Every Holm token. Ids are unique and none is a prefix of another. */
export const HOLM_TOKENS: readonly TokenInput[] = [
  ...surfaces,
  ...text,
  ...accent,
  ...borders,
  ...statuses,
  ...spacing,
  ...layout,
  ...radius,
  ...elevation,
  ...border,
  ...typeStyles,
];
