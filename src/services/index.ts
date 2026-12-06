import type { DesignLifecycleService } from "./adapter";
import { createDemoService } from "./demo/demo-service";
import { createRemoteService } from "./remote/client";
import { serverService } from "@/services/server-instance";

/**
 * The service every view uses. It is chosen by where the code runs:
 * - on the server (SSR, loaders, MCP): the server's own service, backed by the database;
 * - in the browser of a deployed build (VITE_SERVICE_MODE=remote): calls to /api/rpc, so
 *   every change reaches the server instead of a private in-memory copy;
 * - otherwise (local development, tests): the in-memory demonstration adapter.
 */
export const service: DesignLifecycleService = import.meta.env.SSR
  ? serverService
  : import.meta.env["VITE_SERVICE_MODE"] === "remote"
    ? createRemoteService()
    : createDemoService();

export { ServiceError } from "./adapter";
export type { DesignLifecycleService } from "./adapter";
