import type { ElementCss } from "@/domain/design-spec";
import { UNSAFE_CSS } from "@/domain/foundation-input";
import { COLOUR_LITERAL } from "@/design-system/style-guide";
import { type StyleVocabulary, tokenVar } from "@/design-system/vocabulary";

/**
 * The CSS a design may carry. Every property here has a control in the element widget, so what a
 * person edits there is exactly what can be stored. Colours and fonts are tokens, never values.
 */
type Rule =
  | { kind: "colour" }
  | { kind: "font" }
  | { kind: "length"; unit: "px" | "em"; min: number; max: number }
  | { kind: "keyword"; options: readonly string[] };

const WEIGHTS = ["normal", "bold", "100", "200", "300", "400", "500", "600", "700", "800", "900"];

export const CSS_PROPERTIES: Readonly<Record<string, Rule>> = {
  "background-color": { kind: "colour" },
  color: { kind: "colour" },
  "border-color": { kind: "colour" },
  "border-width": { kind: "length", unit: "px", min: 0, max: 8 },
  "border-style": { kind: "keyword", options: ["none", "solid", "dashed", "dotted"] },
  "font-family": { kind: "font" },
  "font-size": { kind: "length", unit: "px", min: 8, max: 96 },
  "font-weight": { kind: "keyword", options: WEIGHTS },
  "letter-spacing": { kind: "length", unit: "em", min: -0.1, max: 0.5 },
  "text-transform": { kind: "keyword", options: ["none", "uppercase", "lowercase", "capitalize"] },
  "text-decoration-line": { kind: "keyword", options: ["none", "underline", "line-through"] },
  "padding-block": { kind: "length", unit: "px", min: 0, max: 96 },
  "padding-inline": { kind: "length", unit: "px", min: 0, max: 128 },
};

/** A one-line, human/agent readable description of what a property accepts. */
export function describeCssProperties(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(CSS_PROPERTIES).map(([name, rule]) => {
      switch (rule.kind) {
        case "colour":
          return [name, "var(--token) of a colour token"];
        case "font":
          return [name, "var(--token) of a font token"];
        case "length":
          return [name, `${rule.min}${rule.unit} to ${rule.max}${rule.unit}`];
        case "keyword":
          return [name, rule.options.join(" | ")];
      }
    }),
  );
}

const VAR_REF = /^var\(\s*(--[a-z0-9-]+)\s*\)$/;

function checkVar(value: string, allowed: readonly string[]): boolean {
  const match = VAR_REF.exec(value.trim());
  return match !== null && allowed.some((name) => tokenVar(name) === match[1]);
}

function checkLength(value: string, rule: Extract<Rule, { kind: "length" }>): boolean {
  const text = value.trim();
  if (text === "0") return rule.min <= 0;
  const match = new RegExp(`^(-?\\d+(?:\\.\\d+)?)${rule.unit}$`).exec(text);
  if (!match) return false;
  const n = Number(match[1]);
  return n >= rule.min && n <= rule.max;
}

function checkValue(value: string, rule: Rule, vocab: StyleVocabulary): boolean {
  switch (rule.kind) {
    case "colour":
      return checkVar(value, vocab.colours);
    case "font":
      return checkVar(value, vocab.fonts);
    case "length":
      return checkLength(value, rule);
    case "keyword":
      return rule.options.includes(value.trim().toLowerCase());
  }
}

/** Every problem in a css block; an empty list means it can be stored. */
export function validateCss(css: unknown, vocab: StyleVocabulary): string[] {
  if (typeof css !== "object" || css === null || Array.isArray(css)) {
    return ["css must be an object of states."];
  }
  const errors: string[] = [];
  for (const [state, declarations] of Object.entries(css)) {
    if (!vocab.states.includes(state)) {
      errors.push(`css state "${state}" is not in the style guide.`);
      continue;
    }
    if (typeof declarations !== "object" || declarations === null || Array.isArray(declarations)) {
      errors.push(`css for state "${state}" must be an object of properties.`);
      continue;
    }
    for (const [property, value] of Object.entries(declarations)) {
      errors.push(...validateDeclaration(state, property, value, vocab));
    }
  }
  return errors;
}

function validateDeclaration(
  state: string,
  property: string,
  value: unknown,
  vocab: StyleVocabulary,
): string[] {
  const where = `css ${state}.${property}`;
  const rule = Object.hasOwn(CSS_PROPERTIES, property) ? CSS_PROPERTIES[property] : undefined;
  if (!rule) return [`${where}: property is not allowed.`];
  if (typeof value !== "string") return [`${where}: value must be a string.`];
  if (UNSAFE_CSS.test(value))
    return [`${where}: value may not contain ; { } < > \\ @ url( or comments.`];
  if (COLOUR_LITERAL.test(value))
    return [`${where}: write a token as var(--token), not a colour value.`];
  if (!checkValue(value, rule, vocab)) return [`${where}: "${value}" is not a valid value.`];
  return [];
}

/** Per-state replacement: a state given replaces that state's map; `{}` clears it; others are kept. */
export function mergeCss(
  existing: ElementCss | undefined,
  incoming: ElementCss | undefined,
): ElementCss {
  const merged: ElementCss = { ...(existing ?? {}) };
  for (const [state, declarations] of Object.entries(incoming ?? {})) {
    if (Object.keys(declarations).length === 0) delete merged[state];
    else merged[state] = { ...declarations };
  }
  return merged;
}

/** The declaration text for one state, for views that set a `style` attribute. */
export function cssText(declarations: Readonly<Record<string, string>> | undefined): string {
  return Object.entries(declarations ?? {})
    .map(([property, value]) => `${property}:${value}`)
    .join(";");
}
