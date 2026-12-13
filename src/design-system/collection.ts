import type { DefineElementInput, ElementSpec } from "@/domain/design-spec";
import type { Actor, Id, IsoDate } from "@/domain/types";
import {
  DESIGN_ELEMENTS,
  HTML_INPUT_TYPES,
  type HtmlCategory,
  type HtmlRelevance,
} from "@/design-system/html-elements";
import { COLOUR_LITERAL, breaksIdentity } from "@/design-system/style-guide";
import { mergeCss, validateCss } from "@/design-system/element-css";
import { ENGINE_VOCABULARY, type StyleVocabulary } from "@/design-system/vocabulary";

/**
 * The design system as a collection: every element and input type a design can use is a slot.
 * A slot the interface builds is unlocked. One that is not stays locked until a design is filled in:
 * a look, the tokens it uses and the states it can be in. A look alone is a sketch.
 */
export type SlotStatus = "locked" | "sketched" | "unlocked";
export type SlotBasis = "built" | "specified" | "sketched" | "none";
export type SpecField = "look" | "tokens" | "states";
export type SetGroup = HtmlCategory | "input-types";

export interface Slot {
  id: string;
  kind: "element" | "input-type";
  name: string;
  group: SetGroup;
  relevance: Exclude<HtmlRelevance, "non-visual">;
  purpose: string;
  status: SlotStatus;
  basis: SlotBasis;
  missing: SpecField[];
  spec: ElementSpec | null;
}

export interface CollectionSet {
  group: SetGroup;
  label: string;
  total: number;
  unlocked: number;
  sketched: number;
  locked: number;
  complete: boolean;
}

export interface Collection {
  slots: Slot[];
  sets: CollectionSet[];
  progress: { total: number; unlocked: number; sketched: number; locked: number; percent: number };
  rank: string;
}

export const GROUP_LABELS: Record<SetGroup, string> = {
  document: "Document",
  sections: "Sections and headings",
  grouping: "Grouping and lists",
  text: "Text-level",
  edits: "Edits",
  embedded: "Embedded media",
  tabular: "Tables",
  forms: "Form controls",
  interactive: "Interactive",
  scripting: "Canvas",
  "input-types": "Input types",
};

const RANKS: readonly (readonly [from: number, title: string])[] = [
  [0, "Blank page"],
  [25, "Sketchbook"],
  [50, "Working set"],
  [75, "Pattern library"],
  [100, "Complete specimen"],
];

interface BaseSlot {
  id: string;
  kind: Slot["kind"];
  name: string;
  group: SetGroup;
  relevance: Slot["relevance"];
  purpose: string;
  built: boolean;
}

const BASE_SLOTS: readonly BaseSlot[] = [
  ...DESIGN_ELEMENTS.map((el): BaseSlot => ({
    id: `html:${el.tag}`,
    kind: "element",
    name: `<${el.tag}>`,
    group: el.category,
    relevance: el.relevance === "structural" ? "structural" : "visual",
    purpose: el.purpose,
    built: el.inUse,
  })),
  ...HTML_INPUT_TYPES.map((t): BaseSlot => ({
    id: `input:${t.type}`,
    kind: "input-type",
    name: `input type="${t.type}"`,
    group: "input-types",
    relevance: "visual",
    purpose: t.purpose,
    built: t.inUse,
  })),
];

const BASE_BY_ID: ReadonlyMap<string, BaseSlot> = new Map(BASE_SLOTS.map((s) => [s.id, s]));

export const slotIds = (): string[] => BASE_SLOTS.map((s) => s.id);

/** Which parts of a design are still missing. A complete design has a look, a token and a state. */
function missingFields(spec: ElementSpec | null): SpecField[] {
  const missing: SpecField[] = [];
  if (!spec || spec.look.trim() === "") missing.push("look");
  if (!spec || spec.tokens.length === 0) missing.push("tokens");
  if (!spec || spec.states.length === 0) missing.push("states");
  return missing;
}

function toSlot(base: BaseSlot, spec: ElementSpec | null): Slot {
  const { built, ...rest } = base;
  if (built) return { ...rest, status: "unlocked", basis: "built", missing: [], spec: null };
  const missing = missingFields(spec);
  if (!spec) return { ...rest, status: "locked", basis: "none", missing, spec: null };
  if (missing.length === 0)
    return { ...rest, status: "unlocked", basis: "specified", missing, spec };
  return { ...rest, status: "sketched", basis: "sketched", missing, spec };
}

function toSet(group: SetGroup, slots: readonly Slot[]): CollectionSet {
  const mine = slots.filter((s) => s.group === group);
  const count = (status: SlotStatus) => mine.filter((s) => s.status === status).length;
  const unlocked = count("unlocked");
  return {
    group,
    label: GROUP_LABELS[group],
    total: mine.length,
    unlocked,
    sketched: count("sketched"),
    locked: count("locked"),
    complete: unlocked === mine.length,
  };
}

export function rankFor(percent: number): string {
  return [...RANKS].reverse().find(([from]) => percent >= from)?.[1] ?? RANKS[0]![1];
}

/** Builds the collection from the project's specs. Specs for unknown slots are ignored. */
export function buildCollection(specs: readonly ElementSpec[]): Collection {
  const bySlot = new Map(specs.map((s) => [s.slotId, s]));
  const slots = BASE_SLOTS.map((base) => toSlot(base, bySlot.get(base.id) ?? null));
  const groups = [...new Set(slots.map((s) => s.group))];
  const sets = groups.map((g) => toSet(g, slots));
  const count = (status: SlotStatus) => slots.filter((s) => s.status === status).length;
  const unlocked = count("unlocked");
  const percent = Math.floor((unlocked / slots.length) * 100);
  return {
    slots,
    sets,
    progress: {
      total: slots.length,
      unlocked,
      sketched: count("sketched"),
      locked: count("locked"),
      percent,
    },
    rank: rankFor(percent),
  };
}

export interface NextUnlocksOptions {
  group?: SetGroup;
  limit?: number;
}

/**
 * What to fill in next: sketches first (closest to done), then visual elements before structural
 * ones, then the sets that are nearest to completion.
 */
export function nextUnlocks(collection: Collection, options: NextUnlocksOptions = {}): Slot[] {
  const remaining = new Map(collection.sets.map((s) => [s.group, s.total - s.unlocked]));
  const rank = (slot: Slot) =>
    (slot.status === "sketched" ? 0 : 1) * 4 + (slot.relevance === "visual" ? 0 : 2);
  return collection.slots
    .filter((s) => s.status !== "unlocked" && (!options.group || s.group === options.group))
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (remaining.get(a.group) ?? 0) - (remaining.get(b.group) ?? 0) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, options.limit ?? 10);
}

export interface DefinitionCheck {
  ok: boolean;
  errors: string[];
}

/**
 * Refuses a definition that would break the identity or leave the vocabulary. The vocabulary is the
 * project's own; without one the engine's default applies.
 */
export function validateDefinition(
  input: DefineElementInput,
  vocab: StyleVocabulary = ENGINE_VOCABULARY,
): DefinitionCheck {
  const errors: string[] = [];
  const base = BASE_BY_ID.get(input.slotId);
  if (!base) {
    return {
      ok: false,
      errors: [`Unknown slot "${input.slotId}". Use an id from list_design_gaps.`],
    };
  }
  if (base.built) {
    errors.push(`${base.name} is already built in this interface; its design is in the registry.`);
  }
  if (
    input.look === undefined &&
    input.tokens === undefined &&
    input.states === undefined &&
    input.css === undefined
  ) {
    errors.push("Give at least one of look, tokens, states or css.");
  }
  if (input.look !== undefined) {
    const look = input.look.trim();
    if (look === "") errors.push("look must not be empty.");
    else if (look.length > 400) errors.push("look is longer than 400 characters.");
    if (vocab.flat && breaksIdentity(look)) {
      errors.push(
        "look asks for a shadow, rounding, gradient or translucency; the style is flat and square.",
      );
    }
    if (COLOUR_LITERAL.test(look)) errors.push("look writes a colour value; name a token instead.");
  }
  if (input.tokens?.length === 0) errors.push("tokens must not be empty.");
  if (input.states?.length === 0) errors.push("states must not be empty.");
  for (const token of input.tokens ?? []) {
    if (!vocab.tokens.includes(token)) errors.push(`Token "${token}" is not in the style guide.`);
  }
  for (const state of input.states ?? []) {
    if (!vocab.states.includes(state)) errors.push(`State "${state}" is not in the style guide.`);
  }
  if (input.css !== undefined) errors.push(...validateCss(input.css, vocab));
  return { ok: errors.length === 0, errors };
}

export interface DefinitionContext {
  projectId: Id;
  author: Actor;
  now: IsoDate;
}

const unique = (items: readonly string[]) => [...new Set(items)];

/** Returns the spec after the definition; the existing spec is not changed. */
export function applyDefinition(
  existing: ElementSpec | null,
  input: DefineElementInput,
  context: DefinitionContext,
): ElementSpec {
  const states = input.states ? unique(input.states) : (existing?.states ?? []);
  return {
    projectId: context.projectId,
    slotId: input.slotId,
    look: input.look === undefined ? (existing?.look ?? "") : input.look.trim(),
    tokens: input.tokens ? unique(input.tokens) : (existing?.tokens ?? []),
    states: states.length > 0 && !states.includes("default") ? ["default", ...states] : states,
    css: mergeCss(existing?.css, input.css),
    author: context.author,
    updatedAt: context.now,
  };
}

/** A spec stored before `css` existed has none; this reads it as an empty css block. */
export function withCss(spec: ElementSpec): ElementSpec {
  return spec.css === undefined ? { ...spec, css: {} } : spec;
}
