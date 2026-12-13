import { z } from "zod";
import {
  GROUP_LABELS,
  buildCollection,
  nextUnlocks,
  type Slot,
  type SetGroup,
} from "@/design-system/collection";
import { describeCssProperties } from "@/design-system/element-css";
import {
  COLOUR_LITERAL,
  COLOUR_TOKENS,
  FONT_TOKENS,
  FORBIDDEN_LOOK,
  NEGATED,
  STATE_VOCABULARY,
  STYLE_RULES,
} from "@/design-system/style-guide";
import {
  ENGINE_VOCABULARY,
  type StyleVocabulary,
  tokenVar,
  vocabularyFor,
} from "@/design-system/vocabulary";
import type { DefineElementInput } from "@/domain/design-spec";
import type { DesignToken } from "@/domain/types";
import { ServiceError } from "@/services/adapter";
import type { DesignLifecycleService } from "@/services/adapter";

/**
 * MCP tools that fill in the design system gradually: see what is still locked, read the style
 * guide, and define one element at a time so every definition stays inside the same style.
 */

export type DesignSystemMcpService = Pick<
  DesignLifecycleService,
  "designSystem" | "projects" | "foundations"
>;

export interface DesignToolResult {
  readonly content: readonly { type: "text"; text: string }[];
  readonly isError?: boolean;
}

const GROUPS = Object.keys(GROUP_LABELS) as [SetGroup, ...SetGroup[]];
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const AGENT = { name: "MCP client", kind: "agent" } as const;

const gapsArgs = z.object({
  projectId: z.string().min(1),
  group: z.enum(GROUPS).optional(),
  limit: z.number().int().min(1).max(MAX_LIMIT).optional(),
});
const styleGuideArgs = z.object({ projectId: z.string().min(1).optional() });
const MAX_VOCAB = 200;
const cssArg = z
  .record(z.string().max(32), z.record(z.string().max(48), z.string().max(200)))
  .refine((css) => Object.keys(css).length <= STATE_VOCABULARY.length, "Too many states.");
const defineArgs = z.object({
  projectId: z.string().min(1),
  slotId: z.string().min(1),
  look: z.string().max(2000).optional(),
  tokens: z.array(z.string().max(64)).max(MAX_VOCAB).optional(),
  states: z.array(z.string().max(64)).max(STATE_VOCABULARY.length).optional(),
  css: cssArg.optional(),
});

export const DESIGN_SYSTEM_TOOLS = [
  {
    name: "get_style_guide",
    description:
      "Returns the vocabulary every design must stay inside: colour and font tokens, the states " +
      "an element can be in, the css properties allowed in define_design_element and the rules of " +
      "the visual identity. Pass projectId to get that project's own tokens (from its foundations); " +
      "without it you get the Stylemanach engine's own guide. Read it before define_design_element.",
    inputSchema: {
      type: "object",
      properties: {
        projectId: { type: "string", description: "Project id, from list_projects. Optional." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "list_design_gaps",
    description:
      "Shows how much of the design system is unlocked (progress, rank, sets) and the next " +
      "elements and input types to define, with what each is missing. Unlocked means built in " +
      "the interface or fully specified; locked has no design; sketched has an incomplete one.",
    inputSchema: {
      type: "object",
      properties: {
        projectId: { type: "string", description: "Project id, from list_projects." },
        group: {
          type: "string",
          enum: GROUPS,
          description: "Only gaps in this set, for example forms or input-types.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: MAX_LIMIT,
          description: `How many gaps to return. Default ${DEFAULT_LIMIT}.`,
        },
      },
      required: ["projectId"],
      additionalProperties: false,
    },
  },
  {
    name: "define_design_element",
    description:
      "Defines or completes the design of one locked or sketched element. Give any of look, " +
      "tokens, states and css; fields not given keep their value, so a design can be filled in over " +
      "several calls. A design is complete, and the element unlocks, with a look, at least one " +
      "token and at least one state. css is structured: { state: { property: value } }, replaced per " +
      "state ({} clears a state), colours and fonts written var(--token) with tokens from " +
      "get_style_guide(projectId). Refused: unknown tokens or states, colour literals, properties " +
      "outside the css allowlist, and for a flat project shadows, rounding, gradients, translucency.",
    inputSchema: {
      type: "object",
      properties: {
        projectId: { type: "string" },
        slotId: { type: "string", description: "Slot id from list_design_gaps, e.g. html:dialog." },
        look: {
          type: "string",
          description: "What it looks like, in plain words, up to 400 characters.",
        },
        tokens: {
          type: "array",
          items: { type: "string" },
          description: "Token names from get_style_guide that the design uses.",
        },
        states: {
          type: "array",
          items: { type: "string" },
          description: "States from get_style_guide that the design describes.",
        },
        css: {
          type: "object",
          description:
            "Structured css per state, e.g. { default: { 'background-color': 'var(--paper)' } }.",
          additionalProperties: { type: "object", additionalProperties: { type: "string" } },
        },
      },
      required: ["projectId", "slotId"],
      additionalProperties: false,
    },
  },
] as const;

const NAMES: ReadonlySet<string> = new Set(DESIGN_SYSTEM_TOOLS.map((t) => t.name));
export const isDesignSystemTool = (name: string): boolean => NAMES.has(name);

const text = (value: unknown): DesignToolResult => ({
  content: [{ type: "text", text: JSON.stringify(value, null, 2) }],
});
const toolError = (message: string): DesignToolResult => ({
  content: [{ type: "text", text: message }],
  isError: true,
});

const describeSlot = (slot: Slot) => ({
  id: slot.id,
  name: slot.name,
  set: GROUP_LABELS[slot.group],
  status: slot.status,
  missing: slot.missing,
  purpose: slot.purpose,
  ...(slot.spec
    ? {
        current: {
          look: slot.spec.look,
          tokens: slot.spec.tokens,
          states: slot.spec.states,
          css: slot.spec.css ?? {},
        },
      }
    : {}),
});

const summary = (collection: ReturnType<typeof buildCollection>) => ({
  progress: collection.progress,
  rank: collection.rank,
});

/** What each colour and font token resolves to, so a preview can paint with the project's real values. */
function tokenValues(
  tokens: readonly Pick<DesignToken, "id" | "value">[],
  vocab: StyleVocabulary,
): Record<string, string> {
  const wanted = new Set(vocab.tokens);
  const out: Record<string, string> = {};
  for (const t of tokens) {
    if (!wanted.has(t.id)) continue;
    out[t.id] = typeof t.value === "string" ? t.value : t.value.fontFamily;
  }
  return out;
}

const source = (re: RegExp) => ({ source: re.source, flags: re.flags.replace("g", "") });

/** The regexes validateDefinition applies to a look, so a client-side preview can refuse the same text. */
function lookChecks(flat: boolean) {
  return {
    colourLiteral: source(COLOUR_LITERAL),
    negated: source(NEGATED),
    forbidden: flat ? source(FORBIDDEN_LOOK) : null,
  };
}

async function styleGuide(service: DesignSystemMcpService, projectId: string | undefined) {
  const common = { states: STATE_VOCABULARY, cssProperties: describeCssProperties() };
  if (!projectId) {
    return {
      flat: true,
      lookChecks: lookChecks(true),
      source: "engine",
      colourTokens: COLOUR_TOKENS,
      fontTokens: FONT_TOKENS,
      tokenVars: Object.fromEntries(
        ENGINE_VOCABULARY.tokens.map((t) => [t, `var(${tokenVar(t)})`]),
      ),
      ...common,
      rules: STYLE_RULES,
      reference: "DESIGN.md describes each token and rule in full.",
    };
  }
  if (!(await service.projects.get(projectId))) {
    throw new ServiceError("not-found", `Project ${projectId} does not exist.`);
  }
  const foundations = await service.foundations.get(projectId);
  const vocab = vocabularyFor(foundations.tokens);
  const fromFoundations = vocab !== ENGINE_VOCABULARY;
  return {
    source: fromFoundations ? "project-foundations" : "engine",
    projectId,
    colourTokens: vocab.colours,
    fontTokens: vocab.fonts,
    tokenVars: Object.fromEntries(vocab.tokens.map((t) => [t, `var(${tokenVar(t)})`])),
    tokenValues: tokenValues(foundations.tokens, vocab),
    ...common,
    flat: vocab.flat,
    lookChecks: lookChecks(vocab.flat),
    rules: fromFoundations
      ? [
          ...foundations.principles.map((p) => `${p.title}: ${p.description}`),
          ...foundations.rules.map((r) => `[${r.severity}] ${r.description}`),
        ]
      : STYLE_RULES,
    ...(fromFoundations
      ? {}
      : { note: "The project has no colour or font tokens yet, so the engine guide applies." }),
  };
}

/** Runs a design-system tool. Returns `{ invalid }` for arguments that do not match the schema. */
export async function callDesignSystemTool(
  service: DesignSystemMcpService,
  name: string,
  rawArgs: Record<string, unknown>,
): Promise<DesignToolResult | { invalid: string }> {
  try {
    if (name === "get_style_guide") {
      const args = styleGuideArgs.safeParse(rawArgs);
      if (!args.success) return { invalid: z.prettifyError(args.error) };
      return text(await styleGuide(service, args.data.projectId));
    }
    if (name === "list_design_gaps") {
      const args = gapsArgs.safeParse(rawArgs);
      if (!args.success) return { invalid: z.prettifyError(args.error) };
      const collection = buildCollection(await service.designSystem.specs(args.data.projectId));
      const { group } = args.data;
      const next = nextUnlocks(collection, {
        ...(group ? { group } : {}),
        limit: args.data.limit ?? DEFAULT_LIMIT,
      });
      return text({
        ...summary(collection),
        sets: collection.sets.map((s) => ({
          group: s.group,
          label: s.label,
          unlocked: s.unlocked,
          sketched: s.sketched,
          locked: s.locked,
          total: s.total,
          complete: s.complete,
        })),
        next: next.map(describeSlot),
        hint: "Call get_style_guide(projectId), then define_design_element for a slot above (look, tokens, states, optional css).",
      });
    }
    if (name === "define_design_element") {
      const args = defineArgs.safeParse(rawArgs);
      if (!args.success) return { invalid: z.prettifyError(args.error) };
      const { projectId, slotId, look, tokens, states, css } = args.data;
      const input: DefineElementInput = {
        slotId,
        ...(look !== undefined ? { look } : {}),
        ...(tokens !== undefined ? { tokens } : {}),
        ...(states !== undefined ? { states } : {}),
        ...(css !== undefined ? { css } : {}),
      };
      await service.designSystem.defineElement(projectId, input, AGENT);
      const collection = buildCollection(await service.designSystem.specs(projectId));
      const slot = collection.slots.find((s) => s.id === input.slotId);
      return text({
        slot: slot ? describeSlot(slot) : null,
        ...summary(collection),
        next: nextUnlocks(collection, { limit: 3 }).map(describeSlot),
      });
    }
    return { invalid: `Unknown tool: ${name}` };
  } catch (cause) {
    if (cause instanceof ServiceError) return toolError(cause.message);
    console.error("MCP tool failed", name, cause);
    return toolError("The tool failed.");
  }
}
