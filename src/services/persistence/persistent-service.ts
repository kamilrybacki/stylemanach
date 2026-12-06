import type { DesignLifecycleService } from "@/services/adapter";
import { createDemoServiceWithState, seedStore, type Store } from "@/services/demo/demo-service";
import { WRITE_METHODS, type WriteMethod } from "@/services/methods";
import { changedKeys, pickKeys, type StateRepo } from "./state-repo";

type Fn = (...args: unknown[]) => Promise<unknown>;

/**
 * The demo service with its state kept in a repository.
 * It loads the stored state (or seeds an empty repository), and after every write it saves the
 * arrays that changed. Writes run one at a time, so a save never mixes two changes.
 * A refused write changes nothing; a write that cannot be saved is rolled back and reported.
 */
export async function createPersistentService(repo: StateRepo): Promise<DesignLifecycleService> {
  const stored = await repo.load();
  const initial: Store = stored ?? seedStore();
  if (!stored) await repo.save(initial);

  const { service, getState, setState } = createDemoServiceWithState(initial);

  let queue: Promise<unknown> = Promise.resolve();
  const serialized = <T>(work: () => Promise<T>): Promise<T> => {
    const run = queue.then(work, work);
    queue = run.catch(() => undefined);
    return run;
  };

  async function restoreAfterFailedSave(before: Store): Promise<void> {
    try {
      setState((await repo.load()) ?? before);
    } catch {
      setState(before);
    }
  }

  async function guarded(call: () => Promise<unknown>): Promise<unknown> {
    const before = getState();
    let result: unknown;
    try {
      result = await call();
    } catch (error) {
      setState(before);
      throw error;
    }
    const after = getState();
    const keys = changedKeys(before, after);
    if (keys.length === 0) return result;
    try {
      await repo.save(pickKeys(after, keys));
    } catch (error) {
      await restoreAfterFailedSave(before);
      throw new Error("The change could not be saved, so it was not applied.", { cause: error });
    }
    return result;
  }

  const wrapped = { ...service } as Record<string, unknown>;
  for (const path of WRITE_METHODS) wrapMethod(wrapped, service, path);
  return wrapped as unknown as DesignLifecycleService;

  function wrapMethod(
    target: Record<string, unknown>,
    source: DesignLifecycleService,
    path: WriteMethod,
  ): void {
    const [namespace, name] = path.split(".") as [string, string];
    const original = (source as unknown as Record<string, Record<string, Fn>>)[namespace]?.[name];
    if (!original) throw new Error(`The service has no method ${path}.`);
    const owner = (source as unknown as Record<string, Record<string, Fn>>)[namespace]!;
    const copy = { ...((target[namespace] as Record<string, unknown>) ?? owner) };
    copy[name] = (...args: unknown[]) =>
      serialized(() => guarded(async () => original.apply(owner, args)));
    target[namespace] = copy;
  }
}
