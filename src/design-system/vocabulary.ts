import type { DesignToken } from "@/domain/types";
import { STATE_VOCABULARY, STYLE_TOKENS } from "@/design-system/style-guide";

/**
 * What a design may reference. The engine has one default (Stylemanach's own style guide); a project
 * that has defined foundations gets a vocabulary built from its tokens instead.
 */
export interface StyleVocabulary {
  /** Token names a design may list and reference as `var(--name)`. */
  tokens: readonly string[];
  /** Colour token names. */
  colours: readonly string[];
  /** Font token names. */
  fonts: readonly string[];
  states: readonly string[];
  /**
   * True when the identity is flat and square (no radius, no elevation), so a look that asks for
   * those is refused. False when the project defines non-zero radius or elevation tokens.
   */
  flat: boolean;
}

/** The CSS custom property that carries a token: dots become hyphens (`color.ink` -> `--color-ink`). */
export const tokenVar = (name: string): string => `--${name.replace(/\./g, "-")}`;

const ENGINE_FONTS = STYLE_TOKENS.filter((t) => t.startsWith("font-"));

export const ENGINE_VOCABULARY: StyleVocabulary = {
  tokens: STYLE_TOKENS,
  colours: STYLE_TOKENS.filter((t) => !t.startsWith("font-")),
  fonts: ENGINE_FONTS,
  states: STATE_VOCABULARY,
  flat: true,
};

const ZERO = /^\s*0(?:\.0+)?(?:px|rem|em|%)?\s*$/;

/** A radius or elevation token is non-zero when its value is anything other than 0 or none. */
function isRoundingOrDepth(token: Pick<DesignToken, "family" | "value">): boolean {
  if (token.family !== "radius" && token.family !== "elevation") return false;
  const value = typeof token.value === "string" ? token.value.trim() : "";
  return !(value === "" || value === "none" || ZERO.test(value));
}

/**
 * The vocabulary for a project. A project without colour or font tokens falls back to the engine's
 * default so designs can still be recorded; one with tokens is held to those tokens only.
 */
export function vocabularyFor(
  projectTokens: readonly Pick<DesignToken, "id" | "family" | "value">[],
): StyleVocabulary {
  const colours = projectTokens.filter((t) => t.family === "color").map((t) => t.id);
  const fonts = projectTokens.filter((t) => t.family === "typography").map((t) => t.id);
  if (colours.length === 0 && fonts.length === 0) return ENGINE_VOCABULARY;
  return {
    tokens: [...colours, ...fonts],
    colours,
    fonts,
    states: STATE_VOCABULARY,
    flat: !projectTokens.some(isRoundingOrDepth),
  };
}
