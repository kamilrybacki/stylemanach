import { z } from "zod";
import { DECISION_STATUSES } from "./types";

/**
 * Inputs of the foundation write paths, as zod schemas. The service parses every input with these
 * (the RPC route forwards raw JSON), and the MCP tools reuse them, so there is one definition of
 * what a token, a principle, a rule, a decision or a new component may look like.
 */

const text = (max = 2000) => z.string().trim().min(1).max(max);
const optionalText = (max = 2000) => z.string().trim().max(max);
const list = <T extends z.ZodType>(item: T, max = 50) => z.array(item).max(max);

/** Dotted lowercase path, e.g. `color.surface.canvas.dark`. */
const TOKEN_ID = /^[a-z][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+$/;
const RECORD_ID = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$/;
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

const recordId = z.string().regex(RECORD_ID, "Use letters, digits, dots, hyphens and slashes.");
const tokenId = z
  .string()
  .regex(TOKEN_ID, "A token id is a dotted lowercase path such as color.surface.app.");

/**
 * A CSS value that views write into a `style` attribute. It may not end a declaration or open a
 * block (`;`, braces), carry markup or escapes, or load anything (`url(`, `@import`, comments), so a
 * stored value can never add declarations of its own.
 */
export const UNSAFE_CSS = /[;{}<>\\]|url\s*\(|@|\/\*|expression\s*\(/i;
const cssText = (max: number) =>
  text(max).refine((value) => !UNSAFE_CSS.test(value), {
    message: "A CSS value may not contain ; { } < > \\ @ url( or comments.",
  });

export const typographyValueSchema = z.strictObject({
  fontFamily: cssText(200),
  fontSize: cssText(40),
  fontWeight: z.number().int().min(100).max(900),
  lineHeight: cssText(40),
  letterSpacing: cssText(40),
});

const tokenBase = { id: tokenId, description: text(600) };
const cssValue = cssText(200);

/** A token with a value that suits its family: hex colours, a typography object, CSS values. */
export const tokenInputSchema = z.discriminatedUnion("family", [
  z.strictObject({
    ...tokenBase,
    family: z.literal("color"),
    value: z.string().regex(HEX, "A colour token holds a hex colour such as #C6A553."),
  }),
  z.strictObject({ ...tokenBase, family: z.literal("typography"), value: typographyValueSchema }),
  z.strictObject({ ...tokenBase, family: z.literal("spacing"), value: cssValue }),
  z.strictObject({ ...tokenBase, family: z.literal("radius"), value: cssValue }),
  z.strictObject({ ...tokenBase, family: z.literal("elevation"), value: cssValue }),
  z.strictObject({ ...tokenBase, family: z.literal("border"), value: cssValue }),
]);
export type TokenInput = z.infer<typeof tokenInputSchema>;

export const brandInputSchema = z.strictObject({
  name: text(120),
  statement: text(400),
  direction: text(2000),
  tone: list(text(60), 12),
  logos: list(z.strictObject({ id: recordId, label: text(120), usage: text(400) }), 12),
  motifs: list(z.strictObject({ id: recordId, label: text(120), description: text(600) }), 12),
  iconography: z.strictObject({ summary: text(600), rules: list(text(400), 20) }),
  layout: list(z.strictObject({ title: text(120), description: text(600) }), 20),
  geometry: list(z.strictObject({ title: text(120), description: text(600) }), 20),
});
export type BrandInput = z.infer<typeof brandInputSchema>;

export const principleInputSchema = z.strictObject({
  id: recordId,
  title: text(160),
  description: text(1200),
  rationale: text(1200),
  scope: text(240),
  verification: z.enum(["deterministic", "human-review", "advisory"]),
  ruleIds: list(recordId, 30),
  decisionIds: list(recordId, 30),
});
export type PrincipleInput = z.infer<typeof principleInputSchema>;

export const ruleInputSchema = z.strictObject({
  id: recordId,
  description: text(600),
  severity: z.enum(["error", "warning", "info"]),
  scope: text(240),
  parameters: z.record(z.string(), z.json()),
  requiredCapabilities: list(text(80), 20),
  principleId: recordId.optional(),
  remediation: text(600),
});
export type RuleInput = z.infer<typeof ruleInputSchema>;

export const decisionInputSchema = z.strictObject({
  id: recordId,
  title: text(200),
  status: z.enum(DECISION_STATUSES),
  date: z.iso.date(),
  authors: list(text(80), 10),
  context: text(2000),
  decision: text(2000),
  rationale: text(2000),
  alternatives: list(z.strictObject({ title: text(200), outcome: text(600) }), 10),
  consequences: list(text(600), 20),
  principleIds: list(recordId, 30),
});
export type DecisionInput = z.infer<typeof decisionInputSchema>;

export const defineFoundationsInputSchema = z.strictObject({
  brand: brandInputSchema.optional(),
  tokens: list(tokenInputSchema, 400).optional(),
  principles: list(principleInputSchema, 100).optional(),
  rules: list(ruleInputSchema, 100).optional(),
  decisions: list(decisionInputSchema, 100).optional(),
});
export type DefineFoundationsInput = z.input<typeof defineFoundationsInputSchema>;
export type ParsedFoundationsInput = z.output<typeof defineFoundationsInputSchema>;

const actorSchema = z.strictObject({ name: text(80), kind: z.enum(["human", "agent"]) });

export const proposeComponentInputSchema = z.strictObject({
  name: text(80),
  category: text(60),
  summary: text(600),
  motivation: text(1200),
  variants: list(z.strictObject({ name: text(80), description: text(400) }), 20),
  states: list(
    z.strictObject({
      name: text(80),
      description: text(400),
      required: z.boolean(),
      /** Names of the variants the state applies to. Empty means every variant. */
      variants: list(text(80), 20).default([]),
    }),
    30,
  ),
  props: list(
    z.strictObject({
      name: text(80),
      type: text(160),
      required: z.boolean(),
      default: optionalText(160).optional(),
      description: text(400),
    }),
    40,
  ),
  tokenIds: list(tokenId, 60),
  behaviour: list(text(400), 30),
  author: actorSchema,
});
export type ProposeComponentInput = z.input<typeof proposeComponentInputSchema>;
export type ParsedProposeComponentInput = z.output<typeof proposeComponentInputSchema>;

/** The machine-applicable part of an open new-component proposal. */
export type ComponentDraft = Omit<ParsedProposeComponentInput, "motivation" | "author">;
