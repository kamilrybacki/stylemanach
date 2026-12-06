import type { Store } from "@/services/demo/demo-service";

/**
 * Where the service state lives between restarts.
 * One entry per Store array, so a write saves only the arrays it changed.
 */
export interface StateRepo {
  /** The stored state, or null when nothing has been saved yet. */
  load(): Promise<Store | null>;
  /** Saves the given arrays in one atomic step. */
  save(patch: Partial<Store>): Promise<void>;
}

export const STORE_KEYS = [
  "projects",
  "artifacts",
  "evidence",
  "components",
  "tokens",
  "brands",
  "principles",
  "rules",
  "runs",
  "decisions",
  "proposals",
  "specs",
] as const satisfies readonly (keyof Store)[];

/** Compile error here means a Store array is missing from STORE_KEYS. */
const _keysAreComplete: Exclude<keyof Store, (typeof STORE_KEYS)[number]> extends never
  ? true
  : never = true;
void _keysAreComplete;

export type StoreKey = (typeof STORE_KEYS)[number];

/** The arrays whose content differs between two states. */
export function changedKeys(before: Store, after: Store): StoreKey[] {
  return STORE_KEYS.filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
}

/** Picks the named arrays out of a state. */
export function pickKeys(state: Store, keys: readonly StoreKey[]): Partial<Store> {
  const patch: Record<string, unknown> = {};
  for (const key of keys) patch[key] = state[key];
  return patch as Partial<Store>;
}

/** Keeps the state in memory. For tests and for runs without a database. */
export function createMemoryRepo(initial: Store | null = null): StateRepo {
  let stored: Store | null = initial ? structuredClone(initial) : null;
  return {
    load: async () => (stored ? structuredClone(stored) : null),
    save: async (patch) => {
      if (!stored) {
        if (!STORE_KEYS.every((key) => patch[key] !== undefined)) {
          throw new Error("The first save must contain the whole state.");
        }
        stored = structuredClone(patch as Store);
        return;
      }
      stored = { ...stored, ...structuredClone(patch) };
    },
  };
}
