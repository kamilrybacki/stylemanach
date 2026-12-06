import type { Actor, Id, IsoDate } from "@/domain/types";

/**
 * A design for an element the interface does not build yet. It is filled in gradually: a look first,
 * then the tokens and states that make it consistent with the rest of the style.
 * `slotId` is `html:<tag>` for an element or `input:<type>` for an input type.
 */
export interface ElementSpec {
  projectId: Id;
  slotId: string;
  look: string;
  tokens: string[];
  states: string[];
  author: Actor;
  updatedAt: IsoDate;
}

/** Fields not given keep their current value, so a design can be completed one field at a time. */
export interface DefineElementInput {
  slotId: string;
  look?: string;
  tokens?: string[];
  states?: string[];
}
