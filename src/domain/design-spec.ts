import type { Actor, Id, IsoDate } from "@/domain/types";

/**
 * A design for an element the interface does not build yet. It is filled in gradually: a look first,
 * then the tokens and states that make it consistent with the rest of the style.
 * `slotId` is `html:<tag>` for an element or `input:<type>` for an input type.
 */
/**
 * Structured style for one element: per interaction state, a map of CSS property to value.
 * Property names come from a fixed allowlist and colour and font values are `var(--token)`.
 */
export type ElementCss = Record<string, Record<string, string>>;

export interface ElementSpec {
  projectId: Id;
  slotId: string;
  look: string;
  tokens: string[];
  states: string[];
  /** Absent in specs stored before it existed; read it through `applyDefinition` or `withCss`. */
  css: ElementCss;
  author: Actor;
  updatedAt: IsoDate;
}

/** Fields not given keep their current value, so a design can be completed one field at a time. */
export interface DefineElementInput {
  slotId: string;
  look?: string;
  tokens?: string[];
  states?: string[];
  /** Per state, replaces that state's declarations; `{}` for a state clears it. Other states are kept. */
  css?: ElementCss;
}
