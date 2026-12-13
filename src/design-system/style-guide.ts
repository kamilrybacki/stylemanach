/**
 * The vocabulary a design for a not-yet-defined element may use.
 * It exists so that designs filled in one at a time, by people or by agents through MCP,
 * stay inside one style. Visual rules are in DESIGN.md; the colour tokens are in src/styles.css.
 * A test fails when a colour token listed here is missing from the stylesheet.
 */

/** Colour tokens a design may reference. Accent colours carry meaning only (DESIGN.md section 3). */
export const COLOUR_TOKENS = [
  "background",
  "paper",
  "plate",
  "foreground",
  "muted-foreground",
  "border",
  "rule-strong",
  "cobalt",
  "vermilion",
  "vermilion-ink",
  "mustard",
  "mustard-ink",
  "ink-panel",
] as const;

export const FONT_TOKENS = ["font-sans", "font-display", "font-mono"] as const;

export const STYLE_TOKENS: readonly string[] = [...COLOUR_TOKENS, ...FONT_TOKENS];

/** Interaction states a design may describe. A design for an element always includes `default`. */
export const STATE_VOCABULARY = [
  "default",
  "hover",
  "focus",
  "active",
  "disabled",
  "selected",
  "invalid",
  "loading",
  "empty",
] as const;

/** The identity is flat and square, so a description that asks for these is refused. */
export const FORBIDDEN_LOOK =
  /\b(?:shadows?|round(?:ed|ing|s)?|radius|pill(?:-shaped)?|capsule|circular|gradients?|blur\w*|glow\w*|translucen\w*|transparen\w*|opacity|frost\w*|backdrop|glass\w*|elevat\w*)\b/i;

/** A written-out colour value. Designs name tokens instead. */
export const COLOUR_LITERAL =
  /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color|color-mix|device-cmyk)a?\s*\(/i;

/** A negated term list, such as "no shadows or gradients", describes the style rather than breaking it. */
export const NEGATED = /\b(?:no|without|never|zero)\s+[\w-]+(?:\s*(?:,|or|and)\s+[\w-]+)*/gi;

/** True when a look asks for something the flat, square identity does not have. */
export function breaksIdentity(look: string): boolean {
  const plain = look
    .normalize("NFKC")
    .replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, "")
    .replace(NEGATED, " ");
  return FORBIDDEN_LOOK.test(plain);
}

export const STYLE_RULES: readonly string[] = [
  "Surfaces are flat and square: radius 0, no shadows, no gradients, no translucency.",
  "Neutral paper surfaces carry the interface; cobalt, vermilion and mustard carry meaning only and never fill a container.",
  "Mustard and vermilion are glyph and line colours; text uses their -ink variants.",
  "Colours come from tokens only; never write a colour value.",
  "A design describes the default state and every state it can be in.",
];
