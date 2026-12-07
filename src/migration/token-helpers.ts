import type { TokenInput } from "@/domain/foundation-input";

/**
 * Small constructors for token lists. A colour that differs between themes becomes two sibling
 * leaves (`<id>.light`, `<id>.dark`): a token id may not be a prefix of another, so a mode is
 * never a child of a shared parent.
 */

export type ThemeMode = "light" | "dark";

export interface ModeColour {
  readonly light: string;
  readonly dark: string;
  readonly lightNote?: string;
  readonly darkNote?: string;
}

export const colour = (id: string, value: string, description: string): TokenInput => ({
  id,
  family: "color",
  value,
  description,
});

/** Two sibling colour tokens, one per theme mode. Notes carry the original source value. */
export function modeColour(id: string, mode: ModeColour, description: string): TokenInput[] {
  return [
    colour(`${id}.light`, mode.light, `${description} Light mode.${note(mode.lightNote)}`),
    colour(`${id}.dark`, mode.dark, `${description} Dark mode.${note(mode.darkNote)}`),
  ];
}

const note = (value: string | undefined): string => (value ? ` ${value}` : "");

export const css = (
  family: "spacing" | "radius" | "elevation" | "border",
  id: string,
  value: string,
  description: string,
): TokenInput => ({ id, family, value, description });

export interface TypeStyle {
  readonly fontFamily: string;
  readonly fontSize: string;
  readonly fontWeight: number;
  readonly lineHeight: string;
  readonly letterSpacing?: string;
}

export const typography = (id: string, style: TypeStyle, description: string): TokenInput => ({
  id,
  family: "typography",
  value: { letterSpacing: "normal", ...style },
  description,
});

/** Converts an alpha in 0..1 to the two hex digits of an 8-digit colour (rounds half up). */
export const alphaHex = (alpha: number): string =>
  Math.round(alpha * 255)
    .toString(16)
    .toUpperCase()
    .padStart(2, "0");
