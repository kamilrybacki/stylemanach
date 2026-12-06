import type { DesignLifecycleService } from "./adapter";
import { createDemoService } from "./demo/demo-service";
import { resolveMethod } from "./methods";
import { createPersistentService } from "./persistence/persistent-service";
import { openPostgresRepo } from "./persistence/postgres-repo";
import { serviceFromCalls } from "./proxy";

const PERSISTED_NOTE =
  "State is stored in the server's database and survives restarts. The starting data is still demonstration fixtures, and changes are not verification results.";

/** Marks the adapter as database-backed so the interface does not claim the data is lost on reload. */
function withPersistedSession(inner: DesignLifecycleService): DesignLifecycleService {
  return {
    ...inner,
    session: async () => {
      const session = await inner.session();
      return {
        ...session,
        adapter: { ...session.adapter, name: "Database adapter", note: PERSISTED_NOTE },
      };
    },
  };
}

async function openService(env: NodeJS.ProcessEnv): Promise<DesignLifecycleService> {
  const dsn = env["DATABASE_URL"];
  if (dsn) return withPersistedSession(await createPersistentService(await openPostgresRepo(dsn)));
  if (env["REQUIRE_PERSISTENCE"] === "1") {
    throw new Error(
      "DATABASE_URL is not set, and REQUIRE_PERSISTENCE=1 forbids running in memory.",
    );
  }
  return createDemoService();
}

/**
 * The service the server owns: the browser, the MCP endpoint and the loaders all reach this one.
 * It opens the database on first use, so importing it never touches the network; a failed open is
 * retried on the next call instead of being remembered.
 */
export function createServerService(env: NodeJS.ProcessEnv = process.env): DesignLifecycleService {
  let ready: Promise<DesignLifecycleService> | null = null;
  const open = () =>
    (ready ??= openService(env).catch((cause: unknown) => {
      ready = null;
      throw cause;
    }));
  return serviceFromCalls(async (path, args) => resolveMethod(await open(), path)(...args));
}
