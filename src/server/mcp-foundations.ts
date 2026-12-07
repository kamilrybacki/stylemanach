import { z } from "zod";
import {
  defineFoundationsInputSchema,
  proposeComponentInputSchema,
} from "@/domain/foundation-input";
import { ServiceError } from "@/services/adapter";
import type { DesignLifecycleService } from "@/services/adapter";

/**
 * MCP tools that write a project's foundations (brand, tokens, principles, rules, decisions) and
 * propose new components. There is deliberately no tool that decides a proposal: an agent proposes,
 * a human approves in the interface, so approved contracts stay protected.
 */

export type FoundationsMcpService = Pick<DesignLifecycleService, "foundations" | "components">;

export interface FoundationToolResult {
  readonly content: readonly { type: "text"; text: string }[];
  readonly isError?: boolean;
}

/** Proposals made over MCP are always attributed to an agent; the caller cannot name an author. */
const AGENT = { name: "MCP agent", kind: "agent" } as const;

const projectId = z.string().min(1);
const defineArgs = z.strictObject({
  projectId,
  ...defineFoundationsInputSchema.shape,
});
const proposeArgs = z.strictObject({
  projectId,
  ...proposeComponentInputSchema.omit({ author: true }).shape,
});

const inputSchemaOf = (schema: z.ZodType): Record<string, unknown> =>
  z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });

export const FOUNDATION_TOOLS = [
  {
    name: "define_foundations",
    description:
      "Writes foundations of a project: brand, design tokens (hex colours, typography objects, " +
      "CSS values for spacing, radius, elevation and border), principles, rules and decisions. " +
      "Every part is optional. Repeating an identical record is a no-op; a record that differs " +
      "from an existing one with the same id is refused and nothing is written. Token ids are " +
      "dotted paths and one id may not be a prefix of another (use color.surface.canvas.dark, " +
      "not color.surface.canvas plus a child).",
    inputSchema: inputSchemaOf(defineArgs),
  },
  {
    name: "propose_component",
    description:
      "Proposes a new component for a project. This opens a proposal for a human to review; " +
      "it never changes an approved contract and the component stays a draft (not in the A2UI " +
      "catalog) until a human approves it and it is implemented and tested. tokenIds must exist " +
      "in the project's foundations, so call define_foundations first.",
    inputSchema: inputSchemaOf(proposeArgs),
  },
] as const;

const NAMES: ReadonlySet<string> = new Set(FOUNDATION_TOOLS.map((t) => t.name));
export const isFoundationTool = (name: string): boolean => NAMES.has(name);

const text = (value: unknown): FoundationToolResult => ({
  content: [{ type: "text", text: JSON.stringify(value, null, 2) }],
});
const toolError = (message: string): FoundationToolResult => ({
  content: [{ type: "text", text: message }],
  isError: true,
});

/** Runs a foundation tool. Returns `{ invalid }` for arguments that do not match the schema. */
export async function callFoundationTool(
  service: FoundationsMcpService,
  name: string,
  rawArgs: Record<string, unknown>,
): Promise<FoundationToolResult | { invalid: string }> {
  try {
    if (name === "define_foundations") {
      const args = defineArgs.safeParse(rawArgs);
      if (!args.success) return { invalid: z.prettifyError(args.error) };
      const { projectId: id, ...input } = args.data;
      const foundations = await service.foundations.define(id, input);
      return text({
        tokens: foundations.tokens.map((t) => ({ id: t.id, family: t.family })),
        principles: foundations.principles.map((p) => p.id),
        rules: foundations.rules.map((r) => r.id),
        decisions: foundations.decisions.map((d) => d.id),
        hasBrand: foundations.brand !== null,
      });
    }
    if (name === "propose_component") {
      const args = proposeArgs.safeParse(rawArgs);
      if (!args.success) return { invalid: z.prettifyError(args.error) };
      const { projectId: id, ...input } = args.data;
      const proposal = await service.components.proposeComponent(id, { ...input, author: AGENT });
      return text({
        id: proposal.id,
        type: proposal.type,
        status: proposal.status,
        title: proposal.title,
        author: proposal.author,
        hint: "A human decides this proposal in the interface; nothing is approved yet.",
      });
    }
    return { invalid: `Unknown tool: ${name}` };
  } catch (cause) {
    if (cause instanceof ServiceError) return toolError(cause.message);
    console.error("MCP tool failed", name, cause);
    return toolError("The tool failed.");
  }
}
