import type { DesignLifecycleService } from "./adapter";

/**
 * Every method of the service contract as a dotted path, split into reads and writes.
 * The RPC route only accepts these paths, and persistence saves after the writes.
 * The compile-time check below fails when a method is added to the contract without being listed,
 * so a new mutation cannot silently skip persistence or the allowlist.
 */
export const READ_METHODS = [
  "session",
  "projects.list",
  "projects.get",
  "artifacts.list",
  "artifacts.inspect",
  "components.list",
  "components.inspect",
  "foundations.get",
  "decisions.list",
  "decisions.inspect",
  "validation.workspace",
  "evidence.list",
  "proposals.list",
  "proposals.inspect",
  "a2ui.exportCatalog",
  "a2ui.validateMessages",
  "designSystem.specs",
  "integrations.workspace",
  "integrations.export",
] as const;

export const WRITE_METHODS = [
  "projects.create",
  "artifacts.register",
  "components.proposeState",
  "components.proposeComponent",
  "foundations.define",
  "validation.proposeFromFinding",
  "evidence.registerStateReference",
  "proposals.review",
  "designSystem.defineElement",
] as const;

export type ReadMethod = (typeof READ_METHODS)[number];
export type WriteMethod = (typeof WRITE_METHODS)[number];
export type MethodPath = ReadMethod | WriteMethod;

type Fn = (...args: never[]) => unknown;
type PathsOf<T> = {
  [K in keyof T & string]: T[K] extends Fn ? K : `${K}.${PathsOf<T[K]>}`;
}[keyof T & string];
type ContractPath = PathsOf<DesignLifecycleService>;

type Unlisted = Exclude<ContractPath, MethodPath>;
type Unknown = Exclude<MethodPath, ContractPath>;
/** Compiles only while the lists and the contract name exactly the same methods. */
export const METHODS_ARE_COMPLETE: [Unlisted, Unknown] extends [never, never] ? true : never = true;

const WRITE_SET: ReadonlySet<string> = new Set(WRITE_METHODS);
const ALL_SET: ReadonlySet<string> = new Set<string>([...READ_METHODS, ...WRITE_METHODS]);

export const isMethodPath = (value: unknown): value is MethodPath =>
  typeof value === "string" && ALL_SET.has(value);
export const isWriteMethod = (path: string): path is WriteMethod => WRITE_SET.has(path);

/** Resolves a listed path to a bound function on the service. */
export function resolveMethod(
  service: DesignLifecycleService,
  path: MethodPath,
): (...args: unknown[]) => Promise<unknown> {
  const [head, tail] = path.split(".");
  const root = service as unknown as Record<string, unknown>;
  const owner = (tail === undefined ? root : root[head as string]) as Record<string, unknown>;
  const name = tail ?? (head as string);
  const fn = owner[name];
  if (typeof fn !== "function") throw new Error(`The service has no method ${path}.`);
  return (...args) => (fn as (...a: unknown[]) => Promise<unknown>).apply(owner, args);
}
