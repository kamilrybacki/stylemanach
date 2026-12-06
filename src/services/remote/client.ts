import { ServiceError, type DesignLifecycleService } from "@/services/adapter";
import { serviceFromCalls } from "@/services/proxy";

const CODES: readonly ServiceError["code"][] = ["not-found", "forbidden", "conflict", "invalid"];
const isServiceCode = (value: unknown): value is ServiceError["code"] =>
  CODES.includes(value as ServiceError["code"]);

interface RemoteOptions {
  /** Where the RPC route lives. */
  url?: string;
  /** For tests; defaults to the global fetch. */
  fetch?: typeof fetch;
}

type RpcBody =
  { ok: true; result: unknown } | { ok: false; error: { code?: unknown; message?: unknown } };

function parseBody(text: string): RpcBody | null {
  try {
    const body = JSON.parse(text) as Partial<RpcBody> | null;
    if (body && typeof body === "object" && typeof body.ok === "boolean") return body as RpcBody;
  } catch {
    // not JSON: a proxy or gateway answered instead of the app
  }
  return null;
}

/**
 * The service as the browser sees it: every method is a call to the server, which owns the state.
 * A refusal comes back as the same ServiceError the demo service throws.
 */
export function createRemoteService(options: RemoteOptions = {}): DesignLifecycleService {
  const url = options.url ?? "/api/rpc";
  return serviceFromCalls(async (method, args) => {
    const send = options.fetch ?? fetch;
    let response: Response;
    try {
      response = await send(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ method, args }),
      });
    } catch (cause) {
      throw new Error("The service could not be reached. Check the connection and try again.", {
        cause,
      });
    }
    const body = parseBody(await response.text());
    if (body?.ok) return body.result;
    if (body && !body.ok && isServiceCode(body.error.code)) {
      throw new ServiceError(body.error.code, String(body.error.message ?? "Request refused."));
    }
    throw new Error(`The service failed (HTTP ${response.status}). Try again in a moment.`);
  });
}
