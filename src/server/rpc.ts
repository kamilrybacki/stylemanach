import { ServiceError, type DesignLifecycleService } from "@/services/adapter";
import { isMethodPath, resolveMethod } from "@/services/methods";

/** Matches the MCP endpoint's body limit. */
export const MAX_RPC_BODY_CHARS = 2_000_000;

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" } as const;
const reply = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
const refuse = (status: number, code: string, message: string): Response =>
  reply({ ok: false, error: { code, message } }, status);

const STATUS_OF: Record<ServiceError["code"], number> = {
  "not-found": 404,
  forbidden: 403,
  conflict: 409,
  invalid: 400,
};

/** A page on another origin must not be able to drive the service with the visitor's session. */
export function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser clients send none
  const host = request.headers.get("host") ?? new URL(request.url).host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** A cross-site form can send text/plain but not application/json without a preflight. */
export const isJsonRequest = (request: Request): boolean =>
  (request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json");

/**
 * POST /api/rpc. The browser's view of the service: it calls one listed method and gets its result
 * or its ServiceError. Anything not in the method list is refused.
 */
export async function serveRpc(
  request: Request,
  service: DesignLifecycleService,
): Promise<Response> {
  if (!originAllowed(request)) return refuse(403, "forbidden", "Origin not allowed.");
  if (!isJsonRequest(request)) return refuse(415, "invalid", "Send application/json.");
  const text = await request.text();
  if (text.length > MAX_RPC_BODY_CHARS) return refuse(413, "invalid", "Request body is too large.");

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return refuse(400, "invalid", "Body is not valid JSON.");
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return refuse(400, "invalid", "Body must be an object with a method and args.");
  }
  const { method, args } = payload as { method?: unknown; args?: unknown };
  if (!isMethodPath(method)) return refuse(400, "invalid", "Unknown method.");
  if (!Array.isArray(args)) return refuse(400, "invalid", "args must be an array.");

  try {
    const result = await resolveMethod(service, method)(...args);
    return reply({ ok: true, result: result ?? null }, 200);
  } catch (cause) {
    if (cause instanceof ServiceError) {
      return refuse(STATUS_OF[cause.code], cause.code, cause.message);
    }
    console.error(`RPC ${method} failed`, cause);
    return refuse(500, "internal", "The service could not complete the request.");
  }
}
