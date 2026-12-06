import { z } from "zod";
import {
  GROUP_LABELS,
  buildCollection,
  nextUnlocks,
  type Slot,
  type SetGroup,
} from "@/design-system/collection";
import {
  COLOUR_TOKENS,
  FONT_TOKENS,
  STATE_VOCABULARY,
  STYLE_RULES,
  STYLE_TOKENS,
} from "@/design-system/style-guide";
import type { DefineElementInput } from "@/domain/design-spec";
import { ServiceError } from "@/services/adapter";
import type { DesignLifecycleService } from "@/services/adapter";

/**
 * MCP tools that fill in the design system gradually: see what is still locked, read the style
 * guide, and define one element at a time so every definition stays inside the same style.
 */

export type DesignSystemMcpService = Pick<DesignLifecycleService, "designSystem" | "projects">;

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
const defineArgs = z.object({
  projectId: z.string().min(1),
  slotId: z.string().min(1),
  look: z.string().max(2000).optional(),
  tokens: z.array(z.string().max(64)).max(STYLE_TOKENS.length).optional(),
  states: z.array(z.string().max(64)).max(STATE_VOCABULARY.length).optional(),
});

export const DESIGN_SYSTEM_TOOLS = [
  {
    name: "get_style_guide",
    description:
      "Returns the vocabulary every design must stay inside: colour and font tokens, the states " +
      "an element can be in, and the rules of the visual identity. Read it before define_design_element.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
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
      "tokens and states; fields not given keep their value, so a design can be filled in over " +
      "several calls. A design is complete, and the element unlocks, with a look, at least one " +
      "token and at least one state. Refused: unknown tokens or states, colour values, shadows, " +
      "rounding, gradients, translucency, elements the interface already builds.",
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
    ? { current: { look: slot.spec.look, tokens: slot.spec.tokens, states: slot.spec.states } }
    : {}),
});

const summary = (collection: ReturnType<typeof buildCollection>) => ({
  progress: collection.progress,
  rank: collection.rank,
});

/** Runs a design-system tool. Returns `{ invalid }` for arguments that do not match the schema. */
export async function callDesignSystemTool(
  service: DesignSystemMcpService,
  name: string,
  rawArgs: Record<string, unknown>,
): Promise<DesignToolResult | { invalid: string }> {
  try {
    if (name === "get_style_guide") {
      return text({
        colourTokens: COLOUR_TOKENS,
        fontTokens: FONT_TOKENS,
        states: STATE_VOCABULARY,
        rules: STYLE_RULES,
        reference: "DESIGN.md describes each token and rule in full.",
      });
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
        hint: "Call get_style_guide, then define_design_element for a slot above.",
      });
    }
    if (name === "define_design_element") {
      const args = defineArgs.safeParse(rawArgs);
      if (!args.success) return { invalid: z.prettifyError(args.error) };
      const { projectId, slotId, look, tokens, states } = args.data;
      const input: DefineElementInput = {
        slotId,
        ...(look !== undefined ? { look } : {}),
        ...(tokens !== undefined ? { tokens } : {}),
        ...(states !== undefined ? { states } : {}),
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
