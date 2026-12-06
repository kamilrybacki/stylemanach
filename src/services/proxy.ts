import type { DesignLifecycleService } from "./adapter";
import { READ_METHODS, WRITE_METHODS, type MethodPath } from "./methods";

/** Runs one service method somewhere else (over HTTP, or once a database is ready). */
export type MethodCall = (path: MethodPath, args: unknown[]) => Promise<unknown>;

/**
 * Builds a full DesignLifecycleService whose every method is forwarded to `call`.
 * The method lists are checked against the contract at compile time (see methods.ts),
 * so a method added to the contract cannot be missing here.
 */
export function serviceFromCalls(call: MethodCall): DesignLifecycleService {
  const root: Record<string, unknown> = {};
  for (const path of [...READ_METHODS, ...WRITE_METHODS]) {
    const [head, tail] = path.split(".") as [string, string | undefined];
    const forward = (...args: unknown[]) => call(path, args);
    if (tail === undefined) {
      root[head] = forward;
      continue;
    }
    const namespace = (root[head] ??= {}) as Record<string, unknown>;
    namespace[tail] = forward;
  }
  return root as unknown as DesignLifecycleService;
}
