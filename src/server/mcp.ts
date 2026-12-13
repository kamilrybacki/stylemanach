import { z } from "zod";
import { PROJECT_DESCRIPTION_MAX, PROJECT_NAME_MAX, PROJECT_OWNER_MAX } from "@/domain/types";
import { ServiceError } from "@/services/adapter";
import type { DesignLifecycleService } from "@/services/adapter";
import {
  DESIGN_SYSTEM_TOOLS,
  callDesignSystemTool,
  isDesignSystemTool,
} from "@/server/mcp-design-system";
import {
  SKILLS_EXTENSION,
  readSkillResource,
  skillResources,
  skillUriHint,
  skillsGet,
  skillsList,
} from "@/server/mcp-skills";
import { FOUNDATION_TOOLS, callFoundationTool, isFoundationTool } from "@/server/mcp-foundations";

/**
 * A minimal, stateless MCP server (Streamable HTTP, JSON responses only).
 * It exposes the A2UI catalog and stream validation, and the tools that fill in the design system,
 * so an agent can use them itself.
 */

type McpService = Pick<
  DesignLifecycleService,
  "a2ui" | "projects" | "designSystem" | "foundations" | "components"
>;

const SUPPORTED_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"] as const;
const SERVER_INFO = { name: "design-lifecycle-engine", version: "0.1.0" } as const;
/** Request bodies above this are refused before parsing. */
export const MAX_BODY_CHARS = 2_000_000;

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const RESOURCE_NOT_FOUND = -32002;
const INTERNAL_ERROR = -32603;

const jsonRpcId = z.union([z.string(), z.number()]);
const requestSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: jsonRpcId.optional(),
  method: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
});

const catalogArgs = z.object({
  projectId: z.string().min(1),
  includeExperimental: z.boolean().optional(),
});
const validateArgs = z.object({
  projectId: z.string().min(1),
  messages: z.array(z.unknown()),
  complete: z.boolean().optional(),
  includeExperimental: z.boolean().optional(),
});
const createProjectArgs = z
  .object({
    name: z.string().trim().min(1).max(PROJECT_NAME_MAX),
    description: z.string().trim().max(PROJECT_DESCRIPTION_MAX).optional(),
    owner: z.string().trim().max(PROJECT_OWNER_MAX).optional(),
  })
  .strict();
const MCP_AUTHOR = { name: "MCP agent", kind: "agent" } as const;
const uriParams = z.object({ uri: z.string().min(1).max(500) });
const callParams = z.object({
  name: z.string(),
  arguments: z.record(z.string(), z.unknown()).optional(),
});

const TOOLS = [
  {
    name: "list_projects",
    description: "Lists the projects whose design contracts this service holds.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "create_project",
    description:
      "Creates a new project. This mutates data. The project starts empty at contract r0, with " +
      "no components, artifacts or decisions, and is identified by a slug of its name.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Project name, 1 to 80 characters." },
        description: { type: "string", description: "Optional one-line description." },
        owner: { type: "string", description: "Optional owner. Defaults to the agent." },
      },
      required: ["name"],
      additionalProperties: false,
    },
  },
  {
    name: "get_a2ui_catalog",
    description:
      "Returns the project's approved components as an A2UI v1.0 catalog, plus a summary of " +
      "what was left out and why. Build A2UI messages against this catalog's catalogId.",
    inputSchema: {
      type: "object",
      properties: {
        projectId: { type: "string", description: "Project id, from list_projects." },
        includeExperimental: {
          type: "boolean",
          description: "Also export experimental components. Default false.",
        },
      },
      required: ["projectId"],
      additionalProperties: false,
    },
  },
  {
    name: "validate_a2ui_messages",
    description:
      "Checks an A2UI message stream against the project's catalog. A stream is valid only " +
      "when nothing failed and nothing is unknown. Set complete=false for a stream prefix.",
    inputSchema: {
      type: "object",
      properties: {
        projectId: { type: "string" },
        messages: { type: "array", items: { type: "object" }, description: "A2UI messages." },
        complete: {
          type: "boolean",
          description: "False when the stream is unfinished. Default true.",
        },
        includeExperimental: { type: "boolean" },
      },
      required: ["projectId", "messages"],
      additionalProperties: false,
    },
  },
] as const;

interface ToolResult {
  readonly content: readonly { type: "text"; text: string }[];
  readonly isError?: boolean;
}

const text = (value: string): ToolResult => ({ content: [{ type: "text", text: value }] });
const json = (value: unknown): string => JSON.stringify(value, null, 2);
const toolError = (message: string): ToolResult => ({ ...text(message), isError: true });

function summarize(exported: readonly string[], findingCount: number): string {
  const names = exported.length > 0 ? exported.join(", ") : "none";
  return `${exported.length} component(s) exported: ${names}. ${findingCount} finding(s) about what was left out.`;
}

async function callTool(
  service: McpService,
  name: string,
  rawArgs: Record<string, unknown>,
): Promise<ToolResult | { invalid: string }> {
  try {
    if (name === "list_projects") {
      const projects = await service.projects.list();
      return text(
        json(
          projects.map((p) => ({ id: p.id, name: p.name, contractRevision: p.contractRevision })),
        ),
      );
    }
    if (name === "create_project") {
      const args = createProjectArgs.safeParse(rawArgs);
      if (!args.success) return { invalid: z.prettifyError(args.error) };
      const project = await service.projects.create(
        {
          name: args.data.name,
          ...(args.data.description === undefined ? {} : { description: args.data.description }),
          ...(args.data.owner === undefined ? {} : { owner: args.data.owner }),
        },
        MCP_AUTHOR,
      );
      return text(
        json({ id: project.id, name: project.name, contractRevision: project.contractRevision }),
      );
    }
    if (isDesignSystemTool(name)) return await callDesignSystemTool(service, name, rawArgs);
    if (isFoundationTool(name)) return await callFoundationTool(service, name, rawArgs);
    if (name === "get_a2ui_catalog") {
      const args = catalogArgs.safeParse(rawArgs);
      if (!args.success) return { invalid: z.prettifyError(args.error) };
      const result = await service.a2ui.exportCatalog(args.data.projectId, {
        includeExperimental: args.data.includeExperimental ?? false,
      });
      return {
        content: [
          { type: "text", text: json(result.catalog) },
          { type: "text", text: summarize(result.exported, result.findings.length) },
        ],
      };
    }
    if (name === "validate_a2ui_messages") {
      const args = validateArgs.safeParse(rawArgs);
      if (!args.success) return { invalid: z.prettifyError(args.error) };
      const report = await service.a2ui.validateMessages(args.data.projectId, args.data.messages, {
        complete: args.data.complete ?? true,
        includeExperimental: args.data.includeExperimental ?? false,
      });
      return text(json(report));
    }
    return { invalid: `Unknown tool: ${name}` };
  } catch (cause) {
    if (cause instanceof ServiceError) return toolError(cause.message);
    console.error("MCP tool failed", name, cause);
    return toolError("The tool failed.");
  }
}

type RpcReply =
  | { jsonrpc: "2.0"; id: string | number | null; result: unknown }
  | { jsonrpc: "2.0"; id: string | number | null; error: { code: number; message: string } };

const failure = (id: string | number | null, code: number, message: string): RpcReply => ({
  jsonrpc: "2.0",
  id,
  error: { code, message },
});

/** Handles one JSON-RPC message. Returns null for notifications and for responses. */
async function handleMessage(message: unknown, service: McpService): Promise<RpcReply | null> {
  const parsed = requestSchema.safeParse(message);
  if (!parsed.success) {
    // A response from the client (no method) needs no reply; anything else is malformed.
    const looksLikeResponse =
      typeof message === "object" &&
      message !== null &&
      ("result" in message || "error" in message);
    return looksLikeResponse ? null : failure(null, INVALID_REQUEST, "Invalid JSON-RPC request.");
  }
  const { id, method, params } = parsed.data;
  if (id === undefined) return null; // notification, e.g. notifications/initialized

  switch (method) {
    case "initialize": {
      const asked =
        typeof params?.["protocolVersion"] === "string" ? params["protocolVersion"] : "";
      const version = (SUPPORTED_VERSIONS as readonly string[]).includes(asked)
        ? asked
        : SUPPORTED_VERSIONS[0];
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: version,
          capabilities: {
            tools: { listChanged: false },
            resources: {},
            extensions: { [SKILLS_EXTENSION]: { directoryRead: false } },
          },
          serverInfo: SERVER_INFO,
          instructions:
            "Call list_projects, then get_a2ui_catalog for the project (to start a new, empty " +
            "project, call create_project first), build A2UI v1.0 " +
            "messages against that catalog, and check them with validate_a2ui_messages. To grow " +
            "the design system, call list_design_gaps, read get_style_guide, then define_design_element " +
            "for one element at a time. To bring in an existing design system, write its tokens and " +
            "rules with define_foundations, then propose each component with propose_component; " +
            "a human approves proposals in the interface." +
            (await skillUriHint()),
        },
      };
    }
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return {
        jsonrpc: "2.0",
        id,
        result: { tools: [...TOOLS, ...DESIGN_SYSTEM_TOOLS, ...FOUNDATION_TOOLS] },
      };
    case "skills/list":
      return { jsonrpc: "2.0", id, result: await skillsList() };
    case "skills/get": {
      const args = uriParams.safeParse(params ?? {});
      if (!args.success) return failure(id, INVALID_PARAMS, "skills/get needs a uri.");
      const skill = await skillsGet(args.data.uri);
      if (!skill) return failure(id, INVALID_PARAMS, `Unknown skill: ${args.data.uri}`);
      return { jsonrpc: "2.0", id, result: skill };
    }
    case "resources/list":
      return { jsonrpc: "2.0", id, result: { resources: await skillResources() } };
    case "resources/read": {
      const args = uriParams.safeParse(params ?? {});
      if (!args.success) return failure(id, INVALID_PARAMS, "resources/read needs a uri.");
      const contents = await readSkillResource(args.data.uri);
      if (!contents) return failure(id, RESOURCE_NOT_FOUND, `Resource not found: ${args.data.uri}`);
      return { jsonrpc: "2.0", id, result: { contents } };
    }
    case "tools/call": {
      const call = callParams.safeParse(params ?? {});
      if (!call.success) return failure(id, INVALID_PARAMS, "tools/call needs a tool name.");
      const outcome = await callTool(service, call.data.name, call.data.arguments ?? {});
      if ("invalid" in outcome) return failure(id, INVALID_PARAMS, outcome.invalid);
      return { jsonrpc: "2.0", id, result: outcome };
    }
    default:
      return failure(id, METHOD_NOT_FOUND, `Method not found: ${method}`);
  }
}

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" } as const;
const reply = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });

/** A browser page on another origin must not be able to drive this endpoint (DNS rebinding). */
function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser clients send none
  const host = request.headers.get("host") ?? new URL(request.url).host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** POST /api/mcp. Stateless: no session id, every request stands alone. */
export async function serveMcp(request: Request, service: McpService): Promise<Response> {
  if (!originAllowed(request)) {
    return reply(failure(null, INVALID_REQUEST, "Origin not allowed."), 403);
  }
  const body = await request.text();
  if (body.length > MAX_BODY_CHARS) {
    return reply(failure(null, INVALID_REQUEST, "Request body is too large."), 413);
  }
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return reply(failure(null, PARSE_ERROR, "Body is not valid JSON."), 400);
  }
  try {
    if (Array.isArray(payload)) {
      if (payload.length === 0) {
        return reply(failure(null, INVALID_REQUEST, "Empty batch."), 400);
      }
      const replies = (await Promise.all(payload.map((m) => handleMessage(m, service)))).filter(
        (r): r is RpcReply => r !== null,
      );
      return replies.length === 0 ? new Response(null, { status: 202 }) : reply(replies);
    }
    const single = await handleMessage(payload, service);
    return single === null ? new Response(null, { status: 202 }) : reply(single);
  } catch (cause) {
    console.error("MCP request failed", cause);
    return reply(failure(null, INTERNAL_ERROR, "Internal error."), 500);
  }
}

/** This server never opens an SSE stream and keeps no session, so GET and DELETE are refused. */
export function methodNotAllowed(): Response {
  return new Response(null, { status: 405, headers: { allow: "POST" } });
}
